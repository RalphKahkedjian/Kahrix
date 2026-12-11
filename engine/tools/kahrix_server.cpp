// Kahrix HTTP/JSON API server.
//
// Exposes the engine's three functions over HTTP:
//   GET  /api/health
//   POST /api/simulate     { home, config? }                      -> Forecast
//   POST /api/can_run      { home, appliance, config? }           -> RunCheck
//   POST /api/best_start   { home, watts, duration_min, config? } -> { start_min }
//
// The server is stateless: every request carries the whole home, so any
// client (the app, curl, the AI agent) gets the same answer for the same input.
// JSON keys are the C++ member names, units included (capacity_wh, start_min).

#include "kahrix/simulator.hpp"

#include <httplib.h>
#include <nlohmann/json.hpp>

#include <cmath>
#include <cstdio>
#include <exception>
#include <limits>
#include <stdexcept>
#include <string>

using nlohmann::json;

namespace
{
  // Limits that keep one request cheap. best_start runs up to two simulations
  // per candidate start, so its cost grows with (horizon / step)^2.
  constexpr int kMinStepMin = 5;
  constexpr int kMaxStepMin = 60;
  constexpr int kMaxHorizonMin = 2 * 1440;
  constexpr int kMaxStartMin = 1440;
  constexpr std::size_t kMaxGridSources = 10;
  constexpr std::size_t kMaxIntervals = 100;
  constexpr std::size_t kMaxLoads = 100;
  constexpr std::size_t kMaxHourlyFactors = 168; // one week of hours
  constexpr std::size_t kMaxBodyBytes = 1048576; // 1 MiB
  constexpr int kDefaultPort = 8090; // 8080 is often taken (e.g. by Jenkins)

  // A problem with the request itself: answered with HTTP 400.
  struct BadRequest : std::runtime_error
  {
    using std::runtime_error::runtime_error;
  };

  void require(bool ok, const std::string& message)
  {
    if (!ok) {
      throw BadRequest(message);
    }
  }

  // Reads an integer member, range-checked before narrowing to int.
  int read_int(const json& j, const char* key, int fallback)
  {
    if (!j.contains(key)) {
      return fallback;
    }

    const json& value = j.at(key);
    require(value.is_number_integer(), std::string(key) + " must be an integer");

    const auto n = value.get<long long>();
    require(n >= std::numeric_limits<int>::min() && n <= std::numeric_limits<int>::max(),
            std::string(key) + " is out of range");
    return static_cast<int>(n);
  }

  void check_amount(double value, const std::string& what)
  {
    require(std::isfinite(value) && value >= 0.0, what + " must be a number >= 0");
  }

  void check_interval(const kahrix::Interval& interval, const std::string& what)
  {
    require(interval.end_min >= interval.start_min, what + ": end_min must be >= start_min");
  }
} // namespace

// to_json / from_json must live in the types' namespace so nlohmann finds them.
namespace kahrix
{
  void from_json(const json& j, Interval& interval)
  {
    interval.start_min = read_int(j, "start_min", 0);
    interval.end_min = read_int(j, "end_min", 0);
  }

  void to_json(json& j, const Interval& interval)
  {
    j = json{{"start_min", interval.start_min}, {"end_min", interval.end_min}};
  }

  void from_json(const json& j, SimConfig& cfg)
  {
    const SimConfig defaults;
    cfg.start_min = read_int(j, "start_min", defaults.start_min);
    cfg.horizon_min = read_int(j, "horizon_min", defaults.horizon_min);
    cfg.step_min = read_int(j, "step_min", defaults.step_min);
  }

  // A missing key keeps the member's default value.
  NLOHMANN_DEFINE_TYPE_NON_INTRUSIVE_WITH_DEFAULT(GridSource, name, max_w, on)
  NLOHMANN_DEFINE_TYPE_NON_INTRUSIVE_WITH_DEFAULT(Load, name, watts, when)
  NLOHMANN_DEFINE_TYPE_NON_INTRUSIVE_WITH_DEFAULT(Battery, capacity_wh, charge_wh, min_soc,
                                                  max_charge_w, max_discharge_w)
  NLOHMANN_DEFINE_TYPE_NON_INTRUSIVE_WITH_DEFAULT(SolarArray, peak_w, hourly_factor)
  NLOHMANN_DEFINE_TYPE_NON_INTRUSIVE_WITH_DEFAULT(Home, battery, solar, grid, base_load_w, loads)

  // Results only travel out, so they only need to_json.
  void to_json(json& j, const Step& s)
  {
    j = json{
      {"t_min", s.t_min},
      {"load_w", s.load_w},
      {"solar_w", s.solar_w},
      {"grid_w", s.grid_w},
      {"grid_name", s.grid_name},
      {"battery_w", s.battery_w},
      {"soc", s.soc},
      {"unmet_w", s.unmet_w},
    };
  }

  void to_json(json& j, const Forecast& fc)
  {
    j = json{
      {"steps", fc.steps},
      {"min_soc", fc.min_soc},
      {"unmet_wh", fc.unmet_wh},
      {"first_outage_min", fc.first_outage_min},
    };
  }

  void to_json(json& j, const RunCheck& rc)
  {
    j = json{{"safe", rc.safe}, {"reason", rc.reason}, {"problem_at_min", rc.problem_at_min}};
  }
} // namespace kahrix

namespace
{
  void validate(const kahrix::Battery& battery)
  {
    check_amount(battery.capacity_wh, "battery.capacity_wh");
    check_amount(battery.charge_wh, "battery.charge_wh");
    check_amount(battery.max_charge_w, "battery.max_charge_w");
    check_amount(battery.max_discharge_w, "battery.max_discharge_w");
    require(battery.charge_wh <= battery.capacity_wh, "battery.charge_wh must be <= capacity_wh");
    require(std::isfinite(battery.min_soc) && battery.min_soc >= 0.0 && battery.min_soc <= 1.0,
            "battery.min_soc must be between 0 and 1");
  }

  void validate(const kahrix::Home& home)
  {
    validate(home.battery);
    check_amount(home.base_load_w, "base_load_w");
    check_amount(home.solar.peak_w, "solar.peak_w");

    require(home.solar.hourly_factor.size() <= kMaxHourlyFactors, "too many solar.hourly_factor values");
    for (const double factor : home.solar.hourly_factor) {
      require(std::isfinite(factor), "solar.hourly_factor values must be numbers");
    }

    require(home.grid.size() <= kMaxGridSources, "too many grid sources");
    for (const kahrix::GridSource& source : home.grid) {
      check_amount(source.max_w, "grid " + source.name + " max_w");
      require(source.on.size() <= kMaxIntervals, "too many intervals for grid " + source.name);
      for (const kahrix::Interval& interval : source.on) {
        check_interval(interval, "grid " + source.name);
      }
    }

    require(home.loads.size() <= kMaxLoads, "too many loads");
    for (const kahrix::Load& load : home.loads) {
      check_amount(load.watts, "load " + load.name + " watts");
      check_interval(load.when, "load " + load.name);
    }
  }

  void validate(const kahrix::SimConfig& cfg)
  {
    require(cfg.step_min >= kMinStepMin && cfg.step_min <= kMaxStepMin,
            "config.step_min must be between 5 and 60");
    require(cfg.horizon_min >= cfg.step_min && cfg.horizon_min <= kMaxHorizonMin,
            "config.horizon_min must be between step_min and 2880");
    require(cfg.start_min >= 0 && cfg.start_min <= kMaxStartMin,
            "config.start_min must be between 0 and 1440");
  }

  kahrix::Home read_home(const json& body)
  {
    require(body.contains("home") && body.at("home").is_object(), "missing \"home\" object");
    auto home = body.at("home").get<kahrix::Home>();
    validate(home);
    return home;
  }

  kahrix::SimConfig read_config(const json& body)
  {
    kahrix::SimConfig cfg;
    if (body.contains("config")) {
      require(body.at("config").is_object(), "\"config\" must be an object");
      cfg = body.at("config").get<kahrix::SimConfig>();
    }
    validate(cfg);
    return cfg;
  }

  // Endpoint bodies: request JSON in, response JSON out. They throw BadRequest
  // (or a nlohmann exception) when the input is wrong.
  json handle_simulate(const json& body)
  {
    return kahrix::simulate(read_home(body), read_config(body));
  }

  json handle_can_run(const json& body)
  {
    const kahrix::Home home = read_home(body);
    const kahrix::SimConfig cfg = read_config(body);

    require(body.contains("appliance") && body.at("appliance").is_object(), "missing \"appliance\" object");
    const auto appliance = body.at("appliance").get<kahrix::Load>();
    check_amount(appliance.watts, "appliance.watts");
    check_interval(appliance.when, "appliance");

    return kahrix::can_run(home, appliance, cfg);
  }

  json handle_best_start(const json& body)
  {
    const kahrix::Home home = read_home(body);
    const kahrix::SimConfig cfg = read_config(body);

    require(body.contains("watts") && body.at("watts").is_number(), "missing number \"watts\"");
    const auto watts = body.at("watts").get<double>();
    check_amount(watts, "watts");

    require(body.contains("duration_min"), "missing integer \"duration_min\"");
    const int duration_min = read_int(body, "duration_min", 0);
    require(duration_min > 0 && duration_min <= cfg.horizon_min,
            "duration_min must be between 1 and config.horizon_min");

    return json{{"start_min", kahrix::best_start(home, watts, duration_min, cfg)}};
  }

  void send_json(httplib::Response& res, int status, const json& payload)
  {
    res.status = status;
    res.set_content(payload.dump(), "application/json");
  }

  // Wraps an endpoint body with JSON parsing and error handling.
  template <typename Handler>
  void post_json(httplib::Server& server, const std::string& path, Handler handler)
  {
    server.Post(path, [handler](const httplib::Request& req, httplib::Response& res) {
      try {
        const json body = json::parse(req.body);
        require(body.is_object(), "request body must be a JSON object");
        send_json(res, 200, handler(body));
      } catch (const BadRequest& e) {
        send_json(res, 400, {{"error", e.what()}});
      } catch (const json::exception& e) {
        send_json(res, 400, {{"error", e.what()}});
      } catch (const std::exception& e) {
        std::fprintf(stderr, "error on %s: %s\n", req.path.c_str(), e.what());
        send_json(res, 500, {{"error", "internal error"}});
      }
    });
  }

  int read_port(int argc, char** argv)
  {
    if (argc < 2) {
      return kDefaultPort;
    }

    int port = 0;
    try {
      port = std::stoi(argv[1]);
    } catch (const std::exception& e) {
      std::fprintf(stderr, "invalid port \"%s\" (%s)\n", argv[1], e.what());
    }

    if (port <= 0 || port > 65535) {
      std::fprintf(stderr, "using default port %d\n", kDefaultPort);
      return kDefaultPort;
    }
    return port;
  }
} // namespace

int main(int argc, char** argv)
{
  try {
    const int port = read_port(argc, argv);

    httplib::Server server;
    server.set_payload_max_length(kMaxBodyBytes);

    // httplib's default (SO_REUSEPORT, or SO_REUSEADDR on Windows) lets a second
    // process bind a port that is already in use, so a clash goes unnoticed.
    // Claim the port exclusively instead, so listen() fails loudly.
    server.set_socket_options([](socket_t sock) {
#ifdef _WIN32
      httplib::set_socket_opt(sock, SOL_SOCKET, SO_EXCLUSIVEADDRUSE, 1);
#else
      httplib::set_socket_opt(sock, SOL_SOCKET, SO_REUSEADDR, 1);
#endif
    });

    // CORS: lets Expo web (served from another port) call the API.
    server.set_default_headers({
      {"Access-Control-Allow-Origin", "*"},
      {"Access-Control-Allow-Methods", "GET, POST, OPTIONS"},
      {"Access-Control-Allow-Headers", "Content-Type"},
    });
    server.Options(R"(/api/.*)", [](const httplib::Request&, httplib::Response& res) {
      res.status = 204;
    });

    server.set_logger([](const httplib::Request& req, const httplib::Response& res) {
      std::printf("%s %s -> %d\n", req.method.c_str(), req.path.c_str(), res.status);
      std::fflush(stdout);
    });

    server.Get("/api/health", [](const httplib::Request&, httplib::Response& res) {
      send_json(res, 200, {{"status", "ok"}});
    });

    post_json(server, "/api/simulate", handle_simulate);
    post_json(server, "/api/can_run", handle_can_run);
    post_json(server, "/api/best_start", handle_best_start);

    // 0.0.0.0: reachable from other devices on the network (e.g. a phone).
    if (!server.bind_to_port("0.0.0.0", port)) {
      std::fprintf(stderr, "could not listen on port %d (is it already in use?)\n", port);
      return 1;
    }

    std::printf("Kahrix API listening on http://0.0.0.0:%d\n", port);
    std::fflush(stdout);

    if (!server.listen_after_bind()) {
      std::fprintf(stderr, "server stopped with an error\n");
      return 1;
    }
  } catch (const std::exception& e) {
    std::fprintf(stderr, "fatal: %s\n", e.what());
    return 1;
  }

  return 0;
}

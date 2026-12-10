#include "kahrix/simulator.hpp"
#include "kahrix/solar.hpp"

#include <algorithm>

namespace kahrix
{

  namespace {

    constexpr double kEpsilonW = 1e-6;
    // Helper function
    double load_watts(const Home& home, int t)
    {
      double total = home.base_load_w;

      for (const Load& load: home.loads) {
        if (load.when.contains(t)) {
          total += load.watts;
        }
      }

      return total;
    }

    const GridSource* active_grid(const Home& home, int t) {
      for(const GridSource& g: home.grid) {
        if (g.available(t)) {
          return &g;
        }
      }

      return nullptr;
    }
  } // namespace

  Forecast simulate(const Home& home, const SimConfig& cfg)
  {
    Forecast fc;

    Battery bat = home.battery;
    const double dt_h = cfg.step_min / 60.0;
    fc.min_soc = bat.soc();

    for (int t = cfg.start_min; t < cfg.start_min + cfg.horizon_min; t += cfg.step_min) {
      Step s;
      s.t_min = t;
      s.load_w = load_watts(home, t);
      s.solar_w = solar_watts(home.solar, t);

      double deficit = std::max(0.0, s.load_w - s.solar_w);
      const GridSource* g = active_grid(home, t);
      
      double surplus = std::max(0.0, s.solar_w - s.load_w);
      double grid_spare = 0.0;

      if (g != nullptr) {
        s.grid_name = g->name;
        s.grid_w = std::min(deficit, g->max_w);
        grid_spare = g->max_w - s.grid_w;
      }

      deficit -= s.grid_w;
      if (deficit > kEpsilonW) {
        double usable_wh = std::max(0.0, bat.charge_wh - bat.reserve_wh());
        double max_w = std::min(bat.max_discharge_w, usable_wh / dt_h);
        double taken = std::min(deficit, max_w);
        bat.charge_wh -= taken * dt_h;
        s.battery_w = taken;
        deficit -= taken;
      }

      if (s.battery_w <= 0) {
        double room_left_wh = std::max(0.0, bat.capacity_wh - bat.charge_wh);
        double max_charging_power = std::min(bat.max_charge_w, room_left_wh / dt_h);
        double from_solar = std::min(max_charging_power, surplus);
        double from_grid = std::min(grid_spare, max_charging_power - from_solar);
        double total = from_solar + from_grid;
        bat.charge_wh += total * dt_h;
        s.grid_w += from_grid;
        s.battery_w = total > 0 ? -total : 0.0;
      }

      s.unmet_w = deficit > kEpsilonW ? deficit : 0.0;
      s.soc = bat.soc();
      fc.min_soc = std::min(fc.min_soc, s.soc);
      fc.unmet_wh += s.unmet_w * dt_h;

      if (s.unmet_w > 0 && fc.first_outage_min == -1) {
        fc.first_outage_min = t;
      }

      fc.steps.push_back(s);
    }

    return fc;
  }

  RunCheck can_run(const Home& home, const Load& appliance, const SimConfig& cfg) {

    Forecast before = simulate(home, cfg);
    Home with = home;

    with.loads.push_back(appliance);
    Forecast after = simulate(with, cfg);

    RunCheck rc;
    for (std::size_t i = 0; i < after.steps.size(); ++i) {
      if (after.steps[i].unmet_w > before.steps[i].unmet_w + kEpsilonW) {
        rc.safe = false;
        rc.problem_at_min = after.steps[i].t_min;
        rc.reason = "Not enough power for " + appliance.name;
        return rc;
      }
    }

    rc.safe = true;
    rc.reason = "Safe to run " + appliance.name;
    return rc;
  }

  int best_start(const Home& home, double watts, int duration_min, const SimConfig& cfg) {
    
    int last = cfg.start_min + cfg.horizon_min - duration_min;
    for(int t = cfg.start_min; t <= last; t += cfg.step_min) {
      Load trial{"appliance", watts, {t, t + duration_min}};
      if (can_run(home, trial, cfg).safe) {
        return t;
      }
    }

    return -1;
  }

} // namespace kahrix
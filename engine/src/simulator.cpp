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
      if (g != nullptr) {
        s.grid_name = g->name;
        s.grid_w = std::min(deficit, g->max_w);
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

} // namespace kahrix
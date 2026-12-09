#include "kahrix/simulator.hpp"
#include "kahrix/solar.hpp"

#include <algorithm>

namespace kahrix
{

  namespace {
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
  }

  Forecast simulate(const Home& home, const SimConfig& cfg)
  {
    Forecast fc;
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
      
      fc.steps.push_back(s);
    }

    return fc;
  }
} // namespace kahrix
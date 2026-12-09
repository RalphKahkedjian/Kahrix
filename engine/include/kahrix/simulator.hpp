#pragma once

#include "kahrix/model.hpp"

namespace kahrix 
{
  struct SimConfig
  {
    int start_min = 0;
    int horizon_min = 1440;
    int step_min = 15;
  };

  Forecast simulate(const Home& home, const SimConfig& cfg);

  RunCheck can_run(const Home& home, const Load& appliance, const SimConfig& cfg);

  int best_start(const Home& home, double watts, int duration_min, const SimConfig& cfg);

} // namespace kahrix
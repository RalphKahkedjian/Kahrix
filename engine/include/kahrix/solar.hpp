#pragma once

#include "kahrix/model.hpp"

namespace kahrix
{
  double clear_sky_factor(int minute_of_day);
  double solar_watts(const SolarArray& solar, int t);
}
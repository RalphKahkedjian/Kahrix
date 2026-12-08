#include "kahrix/solar.hpp"
#include <cmath>
#include <algorithm>

namespace kahrix
{
  double clear_sky_factor(int minute_of_day) {
    constexpr double kPi = 3.14159265358979323846;
    const int sunrise = 360;
    const int sunset = 1080;

    if (minute_of_day <= sunrise || minute_of_day >= sunset) {
      return 0.0;
    }

    return std::sin(kPi * (minute_of_day - sunrise) / static_cast<double>(sunset - sunrise));
  }

  double solar_watts(const SolarArray& solar, int t) {
    if (solar.peak_w <= 0) {
      return 0.0;
    }

    if (!solar.hourly_factor.empty()) {
      std::size_t hour = static_cast<std::size_t>(t / 60);
      if (hour >= solar.hourly_factor.size()) {
        return 0.0;
      }
      
      return solar.peak_w * std::clamp(solar.hourly_factor[hour], 0.0, 1.0);
    }

    return solar.peak_w * clear_sky_factor(t % 1440);
  }

} // namespace kahrix
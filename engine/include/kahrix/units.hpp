#pragma once

namespace kahrix
{
  constexpr double kMainsVoltage = 220.0;
  
  constexpr double amps_to_watts(double amps, double volts = kMainsVoltage) {
    return amps * volts;
  }

  constexpr double watts_to_amps(double watts, double volts = kMainsVoltage) {
    return volts <= 0 ? 0.0 : watts / volts;
  }

  constexpr double amp_hours_to_watt_hours(double amp_hours, double volts) {
    return amp_hours * volts;
  }
} // namespace kahri
// Watts <-> amps for display only. The engine and the API always use watts;
// the app converts at the last moment, when it formats a number.
//
// Keep in sync with engine/include/kahrix/units.hpp (kMainsVoltage,
// amps_to_watts, watts_to_amps).

/** Lebanese mains voltage. Same value as kahrix::kMainsVoltage. */
export const MAINS_VOLTAGE = 220;

export type PowerUnit = 'W' | 'A';

export function ampsToWatts(amps: number, volts = MAINS_VOLTAGE): number {
  return amps * volts;
}

export function wattsToAmps(watts: number, volts = MAINS_VOLTAGE): number {
  return volts <= 0 ? 0 : watts / volts;
}

/**
 * Power for display: "1100 W" or "5 A".
 * Amps get one decimal, dropped when it is zero ("5 A", "7.3 A"), which is how
 * generator subscriptions are spoken of.
 */
export function formatPower(watts: number, unit: PowerUnit): string {
  if (unit === 'W') return `${Math.round(watts)} W`;
  const amps = Math.round(wattsToAmps(watts) * 10) / 10;
  return `${amps.toFixed(1).replace(/\.0$/, '')} A`;
}

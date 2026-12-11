// The demo home from the README: a typical Beirut flat.
// Edit these numbers to model your own home.

import type { GridSource, Home, Interval, SimConfig } from '@/api/types';
import { MINUTES_PER_DAY, STEP_MIN } from '@/lib/time';
import { ampsToWatts } from '@/lib/units';

/** How far ahead the app forecasts. */
export const HORIZON_MIN = MINUTES_PER_DAY;

/** Battery charge right now, 0..1. */
const BATTERY_NOW = 0.6;
const BATTERY_CAPACITY_WH = 5000;

// Daily schedules, as minutes since midnight.
const EDL_DAILY: Interval[] = [{ start_min: 6 * 60, end_min: 9 * 60 }]; // 06:00-09:00
const GENERATOR_DAILY: Interval[] = [{ start_min: 17 * 60, end_min: 23 * 60 }]; // 17:00-23:00

/**
 * The engine's time windows are absolute (minutes since midnight of today),
 * so a daily schedule is repeated for tomorrow to cover overnight forecasts.
 */
function everyDay(daily: Interval[], days = 2): Interval[] {
  const result: Interval[] = [];
  for (let day = 0; day < days; day++) {
    for (const w of daily) {
      result.push({
        start_min: w.start_min + day * MINUTES_PER_DAY,
        end_min: w.end_min + day * MINUTES_PER_DAY,
      });
    }
  }
  return result;
}

const grid: GridSource[] = [
  // Order matters: the engine uses the first source that is on.
  { name: 'EDL', max_w: 4000, on: everyDay(EDL_DAILY) },
  // A 5 A generator subscription; the engine works in watts (5 A × 220 V = 1100 W).
  { name: 'Generator', max_w: ampsToWatts(5), on: everyDay(GENERATOR_DAILY) },
];

export const demoHome: Home = {
  base_load_w: 350,
  battery: {
    capacity_wh: BATTERY_CAPACITY_WH,
    charge_wh: BATTERY_CAPACITY_WH * BATTERY_NOW,
    min_soc: 0.2,
    max_charge_w: 2000,
    max_discharge_w: 3000,
  },
  solar: { peak_w: 2400 },
  grid,
  loads: [],
};

/** Simulate from `startMin` (now) for the next 24 hours. */
export function forecastConfig(startMin: number): SimConfig {
  return { start_min: startMin, horizon_min: HORIZON_MIN, step_min: STEP_MIN };
}

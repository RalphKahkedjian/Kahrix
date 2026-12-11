// TypeScript mirror of the engine types in engine/include/kahrix/model.hpp.
// Field names are identical to the C++ members (and the JSON the server sends),
// units included: _w = watts, _wh = watt-hours, _min = minutes since midnight
// of the first day (values past 1440 are the next day).

/** "No such time", as in the engine: e.g. first_outage_min when nothing is cut. */
export const NO_TIME = -1;

/** [start_min, end_min): includes the start, excludes the end. */
export interface Interval {
  start_min: number;
  end_min: number;
}

export interface GridSource {
  name: string;
  max_w: number;
  on: Interval[];
}

export interface Load {
  name: string;
  watts: number;
  when: Interval;
}

export interface Battery {
  capacity_wh: number;
  charge_wh: number;
  /** Reserve the battery never goes below, 0..1. */
  min_soc: number;
  max_charge_w: number;
  max_discharge_w: number;
}

export interface SolarArray {
  peak_w: number;
  /** Optional hourly weather factors (0..1); empty = clear-sky curve. */
  hourly_factor?: number[];
}

export interface Home {
  battery: Battery;
  solar: SolarArray;
  grid: GridSource[];
  base_load_w: number;
  loads: Load[];
}

export interface SimConfig {
  start_min?: number;
  horizon_min?: number;
  step_min?: number;
}

export interface Step {
  t_min: number;
  load_w: number;
  solar_w: number;
  grid_w: number;
  /** Name of the grid source that is on, or "" when none is. */
  grid_name: string;
  /** Positive = discharging, negative = charging. */
  battery_w: number;
  /** State of charge after this step, 0..1. */
  soc: number;
  /** Power nobody could supply: > 0 means a power cut. */
  unmet_w: number;
}

export interface Forecast {
  steps: Step[];
  min_soc: number;
  unmet_wh: number;
  first_outage_min: number;
}

export interface RunCheck {
  safe: boolean;
  reason: string;
  problem_at_min: number;
}

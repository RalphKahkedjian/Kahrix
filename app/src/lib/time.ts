// Time helpers. Like the engine, times are minutes since midnight of today;
// values of 1440 and more are tomorrow.

export const MINUTES_PER_DAY = 1440;

/** Matches the engine's default step (SimConfig::step_min). */
export const STEP_MIN = 15;

/** "05:30", or "05:30 tomorrow" for times past midnight. */
export function formatTime(min: number, withDay = true): string {
  const inDay = ((min % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY;
  const hh = String(Math.floor(inDay / 60)).padStart(2, '0');
  const mm = String(inDay % 60).padStart(2, '0');
  const tomorrow = withDay && min >= MINUTES_PER_DAY ? ' tomorrow' : '';
  return `${hh}:${mm}${tomorrow}`;
}

/** "1 h 30 min", "45 min". */
export function formatDuration(min: number): string {
  const h = Math.floor(min / 60);
  const m = min % 60;
  if (h === 0) return `${m} min`;
  return m === 0 ? `${h} h` : `${h} h ${m} min`;
}

/** Now, as minutes since midnight, rounded down to the simulation step. */
export function currentStepMin(date = new Date()): number {
  const minutes = date.getHours() * 60 + date.getMinutes();
  return Math.floor(minutes / STEP_MIN) * STEP_MIN;
}

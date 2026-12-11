// Which source powers the house at each step of a forecast.

import type { Step } from '@/api/types';
import { otherSourceColor, sourceColors } from '@/theme';

export type Source = string; // 'EDL' | 'Generator' | 'Solar' | 'Battery' | 'Cut' | another grid name

export function sourceOf(step: Step): Source {
  if (step.unmet_w > 0) return 'Cut';
  if (step.grid_name) return step.grid_name; // a grid source is on
  if (step.battery_w > 0) return 'Battery'; // the battery covers what solar can't
  if (step.solar_w > 0) return 'Solar';
  return 'Battery';
}

export function sourceColor(source: Source): string {
  return sourceColors[source] ?? otherSourceColor;
}

export function sourceLabel(source: Source): string {
  return source === 'Cut' ? 'Power cut' : source;
}

/** End of the run of cut steps that starts at index `from` (exclusive end, minutes). */
export function cutEndMin(steps: Step[], from: number, stepMin: number): number {
  let i = from;
  while (i < steps.length && steps[i].unmet_w > 0) i++;
  return i < steps.length ? steps[i].t_min : steps[steps.length - 1].t_min + stepMin;
}

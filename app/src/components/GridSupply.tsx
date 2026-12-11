// House load now, and each grid source against its limit:
// "Generator · 5 A subscription", "using 3.2 A of 5 A".
// If a source is off now, shows its next window and the peak draw in it.

import { StyleSheet, Text, View } from 'react-native';

import type { GridSource, Step } from '@/api/types';
import { usePowerFormat } from '@/lib/powerUnit';
import { sourceLabel, sourceOf } from '@/lib/sources';
import { formatTime } from '@/lib/time';
import { rad, space, srcColor, ui } from '@/tokens';

type Percent = `${number}%`;
const pct = (fraction: number): Percent => `${Math.round(Math.min(Math.max(fraction, 0), 1) * 100)}%`;

/** Near the limit: the breaker may trip if something else is switched on. */
const NEAR_LIMIT = 0.9;

type Usage =
  | { kind: 'now'; watts: number }
  | { kind: 'later'; fromMin: number; toMin: number | null; peakW: number }
  | { kind: 'off' };

/** How much the house draws from `name`, now or in its next window. */
function usageOf(name: string, steps: Step[]): Usage {
  const first = steps.findIndex((s) => s.grid_name === name);
  if (first === -1) return { kind: 'off' };
  if (first === 0) return { kind: 'now', watts: steps[0].grid_w };

  let peakW = 0;
  let i = first;
  for (; i < steps.length && steps[i].grid_name === name; i++) peakW = Math.max(peakW, steps[i].grid_w);
  return { kind: 'later', fromMin: steps[first].t_min, toMin: i < steps.length ? steps[i].t_min : null, peakW };
}

export function GridSupply({ grid, steps }: { grid: GridSource[]; steps: Step[] }) {
  const power = usePowerFormat();
  const now = steps[0];
  const sourceNow = now ? sourceOf(now) : 'Battery';

  return (
    <View>
      {now ? (
        <View style={styles.loadRow}>
          <Text style={styles.label}>HOUSE LOAD NOW</Text>
          <Text style={styles.loadValue}>{power(now.load_w)}</Text>
          <Text style={styles.muted}>from {sourceLabel(sourceNow)}</Text>
        </View>
      ) : null}

      {grid.map((g) => {
        const usage = usageOf(g.name, steps);
        const shownW = usage.kind === 'now' ? usage.watts : usage.kind === 'later' ? usage.peakW : 0;
        const ratio = g.max_w > 0 ? shownW / g.max_w : 0;
        const fill = ratio >= NEAR_LIMIT ? ui.warn : srcColor(g.name);
        const limit = power(g.max_w);
        const isGenerator = g.name === 'Generator';

        let line: string;
        if (usage.kind === 'now') {
          line = `using ${power(usage.watts)} of ${limit}`;
        } else if (usage.kind === 'later') {
          const until = usage.toMin === null ? '' : `–${formatTime(usage.toMin, false)}`;
          line = `off now · on ${formatTime(usage.fromMin)}${until}, peak ${power(usage.peakW)} of ${limit}`;
        } else {
          line = 'off for the next 24 h';
        }

        return (
          <View key={g.name} style={styles.source} accessible accessibilityLabel={`${g.name}, ${limit} limit, ${line}`}>
            <View style={styles.sourceHead}>
              <View style={[styles.dot, { backgroundColor: srcColor(g.name) }]} />
              <Text style={styles.sourceName}>{g.name}</Text>
              <Text style={styles.limit}>
                {limit} {isGenerator ? 'subscription' : 'limit'}
              </Text>
            </View>
            <View style={styles.meter}>
              <View
                style={[
                  styles.meterFill,
                  { width: pct(ratio), backgroundColor: fill, opacity: usage.kind === 'now' ? 1 : 0.4 },
                ]}
              />
            </View>
            <Text style={[styles.muted, usage.kind === 'now' && ratio >= NEAR_LIMIT && { color: ui.warn }]}>
              {line}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  loadRow: { marginBottom: space.sm },
  label: { fontSize: 11, fontWeight: '600', letterSpacing: 1, color: ui.textMuted },
  loadValue: { fontSize: 28, fontWeight: '700', color: ui.text, fontVariant: ['tabular-nums'], marginTop: 2 },
  muted: { fontSize: 13, color: ui.textMuted, marginTop: space.xs },
  source: { paddingTop: space.md, marginTop: space.md, borderTopWidth: 1, borderTopColor: ui.border },
  sourceHead: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  dot: { width: 8, height: 8, borderRadius: 4 },
  sourceName: { flex: 1, fontSize: 15, fontWeight: '600', color: ui.text },
  limit: { fontSize: 14, fontWeight: '700', color: ui.text, fontVariant: ['tabular-nums'] },
  meter: {
    height: 8,
    borderRadius: rad.pill,
    backgroundColor: ui.raised,
    overflow: 'hidden',
    marginTop: space.sm,
  },
  meterFill: { height: '100%', borderRadius: rad.pill },
});

// Battery charge over the forecast, one column per 15-minute step.
// Height = battery %, color = which source powers the house in that step.
// Tap (or hover, on web) a column to read its exact values.

import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { Step } from '@/api/types';
import { usePowerFormat } from '@/lib/powerUnit';
import { sourceLabel, sourceOf } from '@/lib/sources';
import { formatTime } from '@/lib/time';
import { mono, rad, space, srcColor, ui } from '@/tokens';

const CHART_HEIGHT = 168;
const LEGEND: string[] = ['EDL', 'Generator', 'Solar', 'Battery', 'Cut'];

type Percent = `${number}%`;
const pct = (fraction: number): Percent => `${Math.round(fraction * 1000) / 10}%`;

export function BatteryTimeline({ steps, reserveSoc }: { steps: Step[]; reserveSoc: number }) {
  const power = usePowerFormat();
  const [selected, setSelected] = useState<number | null>(null);
  const active = selected ?? 0;
  const sel = steps[active];
  const selSource = sel ? sourceOf(sel) : 'Battery';

  // X-axis labels every 6 hours.
  const ticks = steps
    .map((s, i) => ({ i, t: s.t_min }))
    .filter(({ t }) => t % 360 === 0);

  return (
    <View>
      {sel ? (
        <View style={styles.readout} accessibilityLiveRegion="polite">
          <Text style={styles.readoutTime}>{selected === null ? 'Now' : formatTime(sel.t_min)}</Text>
          <Text style={styles.readoutSoc}>{Math.round(sel.soc * 100)}%</Text>
          <View style={[styles.readoutPill, { borderColor: srcColor(selSource) }]}>
            <View style={[styles.legendDot, { backgroundColor: srcColor(selSource) }]} />
            <Text style={styles.readoutSource}>{sourceLabel(selSource)}</Text>
          </View>
          <Text style={styles.readoutLoad}>{power(sel.load_w)} load</Text>
        </View>
      ) : null}

      <View style={styles.plotRow}>
        <View style={styles.yAxis}>
          {[1, 0.5, 0].map((v) => (
            <Text
              key={v}
              style={[styles.axisLabel, { position: 'absolute', bottom: pct(v), transform: [{ translateY: 7 }] }]}
            >
              {Math.round(v * 100)}
            </Text>
          ))}
        </View>

        <View style={styles.plot}>
          {[0.5, 1].map((v) => (
            <View key={v} style={[styles.gridLine, { bottom: pct(v) }]} />
          ))}

          <View style={styles.columns}>
            {steps.map((s, i) => {
              const source = sourceOf(s);
              const isCut = source === 'Cut';
              return (
                <Pressable
                  key={s.t_min}
                  style={styles.hit}
                  onPressIn={() => setSelected(i)}
                  onHoverIn={() => setSelected(i)}
                  accessibilityLabel={`${formatTime(s.t_min)}, battery ${Math.round(s.soc * 100)} percent, ${sourceLabel(source)}`}
                >
                  <View
                    style={[
                      styles.bar,
                      {
                        height: isCut ? '100%' : pct(Math.max(s.soc, 0.02)),
                        backgroundColor: srcColor(source),
                        opacity: isCut ? 0.28 : active === i ? 1 : selected === null ? 0.85 : 0.4,
                      },
                    ]}
                  />
                </Pressable>
              );
            })}
          </View>

          {/* Battery reserve: the engine never drains below this. */}
          <View pointerEvents="none" style={[styles.reserveLine, { bottom: pct(reserveSoc) }]} />
          <Text pointerEvents="none" style={[styles.reserveLabel, { bottom: pct(reserveSoc) }]}>
            reserve {Math.round(reserveSoc * 100)}%
          </Text>
        </View>
      </View>

      <View style={styles.xAxis}>
        {ticks.map(({ i, t }) => (
          <Text key={t} style={[styles.axisLabel, styles.xTick, { left: pct(i / steps.length) }]}>
            {formatTime(t, false)}
          </Text>
        ))}
      </View>

      <View style={styles.legend}>
        {LEGEND.map((name) => (
          <View key={name} style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: srcColor(name) }]} />
            <Text style={styles.legendText}>{sourceLabel(name)}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const Y_AXIS_WIDTH = 28;

const styles = StyleSheet.create({
  readout: { flexDirection: 'row', alignItems: 'center', gap: space.md, marginBottom: space.lg },
  readoutTime: { fontFamily: mono, fontSize: 13, color: ui.textMuted, minWidth: 48 },
  readoutSoc: { fontSize: 22, fontWeight: '700', color: ui.text, fontVariant: ['tabular-nums'] },
  readoutPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderRadius: rad.pill,
    paddingHorizontal: space.md,
    paddingVertical: 4,
  },
  readoutSource: { fontSize: 13, fontWeight: '600', color: ui.text },
  readoutLoad: { fontFamily: mono, fontSize: 13, color: ui.textMuted, marginLeft: 'auto' },
  plotRow: { flexDirection: 'row', height: CHART_HEIGHT },
  yAxis: { width: Y_AXIS_WIDTH },
  plot: { flex: 1, position: 'relative' },
  gridLine: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: StyleSheet.hairlineWidth,
    backgroundColor: ui.border,
  },
  columns: { flex: 1, flexDirection: 'row', alignItems: 'flex-end' },
  hit: { flex: 1, height: '100%', justifyContent: 'flex-end', paddingHorizontal: 0.75 },
  bar: { width: '100%', borderTopLeftRadius: 3, borderTopRightRadius: 3 },
  reserveLine: {
    position: 'absolute',
    left: 0,
    right: 0,
    borderTopWidth: 1,
    borderStyle: 'dashed',
    borderColor: ui.textFaint,
  },
  reserveLabel: {
    position: 'absolute',
    right: 0,
    fontSize: 10,
    color: ui.textMuted,
    backgroundColor: ui.surface,
    paddingHorizontal: 4,
    marginBottom: 3,
  },
  axisLabel: { fontFamily: mono, fontSize: 10, color: ui.textFaint },
  xAxis: { height: 18, marginLeft: Y_AXIS_WIDTH, marginTop: space.sm, position: 'relative' },
  xTick: { position: 'absolute', width: 44, marginLeft: -2 },
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: space.lg, marginTop: space.lg },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legendDot: { width: 8, height: 8, borderRadius: 4 },
  legendText: { fontSize: 12, color: ui.textMuted },
});

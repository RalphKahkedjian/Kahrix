// The forecast as a table: one row per hour, plus every cut step
// (the same rows the CLI prints).

import { StyleSheet, Text, View } from 'react-native';

import type { Step } from '@/api/types';
import { usePowerFormat } from '@/lib/powerUnit';
import { sourceLabel, sourceOf } from '@/lib/sources';
import { formatTime } from '@/lib/time';
import { mono, rad, space, srcColor, ui } from '@/tokens';

export function HourlyTable({ steps }: { steps: Step[] }) {
  const power = usePowerFormat();
  const rows = steps.filter((s) => s.t_min % 60 === 0 || s.unmet_w > 0);

  return (
    <View style={styles.table}>
      <View style={[styles.row, styles.header]}>
        <Text style={[styles.time, styles.headText]}>TIME</Text>
        <Text style={[styles.num, styles.headText]}>BATTERY</Text>
        <Text style={[styles.num, styles.headText]}>LOAD</Text>
        <Text style={[styles.source, styles.headText]}>SOURCE</Text>
      </View>
      {rows.map((s, i) => {
        const source = sourceOf(s);
        const isCut = source === 'Cut';
        return (
          <View key={s.t_min} style={[styles.row, i % 2 === 1 && styles.zebra, isCut && styles.cutRow]}>
            <Text style={[styles.time, styles.cell]}>{formatTime(s.t_min, false)}</Text>
            <Text style={[styles.num, styles.cell]}>{Math.round(s.soc * 100)}%</Text>
            <Text style={[styles.num, styles.cell]}>{power(s.load_w)}</Text>
            <View style={[styles.source, styles.sourceCell]}>
              <View style={[styles.dot, { backgroundColor: srcColor(source) }]} />
              <Text style={[styles.sourceText, isCut && styles.cutText]}>{sourceLabel(source)}</Text>
            </View>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  table: { marginTop: space.md, borderRadius: rad.md, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 9, paddingHorizontal: space.md },
  header: { paddingVertical: space.sm, borderBottomWidth: 1, borderBottomColor: ui.border },
  zebra: { backgroundColor: ui.raised },
  cutRow: { backgroundColor: ui.dangerSoft },
  headText: { fontSize: 10, fontWeight: '600', letterSpacing: 1, color: ui.textMuted },
  cell: { fontFamily: mono, fontSize: 13, color: ui.text },
  time: { width: 56 },
  num: { width: 76, textAlign: 'right', paddingRight: space.lg },
  source: { flex: 1 },
  sourceCell: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  sourceText: { fontSize: 13, color: ui.text },
  cutText: { color: ui.danger, fontWeight: '700' },
});

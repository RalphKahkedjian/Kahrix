import type { ReactNode } from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { rad, space, ui } from '@/tokens';

export function Card({
  title,
  right,
  children,
  style,
}: {
  title?: string;
  right?: ReactNode;
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[styles.card, style]}>
      {title || right ? (
        <View style={styles.header}>
          {title ? <Text style={styles.title}>{title}</Text> : <View />}
          {right}
        </View>
      ) : null}
      {children}
    </View>
  );
}

/** A single headline number with a label, an optional color dot and a detail line. */
export function StatTile({
  label,
  value,
  detail,
  dot,
  valueColor,
}: {
  label: string;
  value: string;
  detail?: string;
  dot?: string;
  valueColor?: string;
}) {
  return (
    <View style={styles.tile} accessible accessibilityLabel={`${label}: ${value}${detail ? `, ${detail}` : ''}`}>
      <Text style={styles.tileLabel}>{label.toUpperCase()}</Text>
      <View style={styles.valueRow}>
        {dot ? <View style={[styles.dot, { backgroundColor: dot }]} /> : null}
        <Text style={[styles.tileValue, valueColor ? { color: valueColor } : null]} numberOfLines={1} adjustsFontSizeToFit>
          {value}
        </Text>
      </View>
      {detail ? <Text style={styles.tileDetail}>{detail}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: ui.surface,
    borderRadius: rad.lg,
    borderWidth: 1,
    borderColor: ui.border,
    padding: space.lg,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: space.md,
  },
  title: { fontSize: 15, fontWeight: '600', color: ui.text, letterSpacing: 0.2 },
  tile: {
    flex: 1,
    backgroundColor: ui.surface,
    borderRadius: rad.lg,
    borderWidth: 1,
    borderColor: ui.border,
    padding: space.lg,
    minHeight: 104,
  },
  tileLabel: { fontSize: 11, fontWeight: '600', color: ui.textMuted, letterSpacing: 1 },
  valueRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm, marginTop: space.sm },
  dot: { width: 10, height: 10, borderRadius: 5 },
  tileValue: { flexShrink: 1, fontSize: 24, fontWeight: '700', color: ui.text, fontVariant: ['tabular-nums'] },
  tileDetail: { fontSize: 12, color: ui.textMuted, marginTop: space.xs },
});
// The small W | A switch. Changes how power is shown everywhere.

import { Pressable, StyleSheet, Text, View } from 'react-native';

import { usePowerUnit } from '@/lib/powerUnit';
import type { PowerUnit } from '@/lib/units';
import { mono, rad, ui } from '@/tokens';

const OPTIONS: { unit: PowerUnit; label: string }[] = [
  { unit: 'W', label: 'Watts' },
  { unit: 'A', label: 'Amps' },
];

export function UnitToggle() {
  const { unit, setUnit } = usePowerUnit();

  return (
    <View style={styles.track} accessibilityRole="radiogroup" accessibilityLabel="Power unit">
      {OPTIONS.map((o) => {
        const active = o.unit === unit;
        return (
          <Pressable
            key={o.unit}
            onPress={() => setUnit(o.unit)}
            accessibilityRole="radio"
            accessibilityLabel={o.label}
            accessibilityState={{ selected: active }}
            hitSlop={6}
            style={[styles.option, active && styles.optionActive]}
          >
            <Text style={[styles.text, active && styles.textActive]}>{o.unit}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    flexDirection: 'row',
    backgroundColor: ui.raised,
    borderWidth: 1,
    borderColor: ui.border,
    borderRadius: rad.pill,
    padding: 3,
  },
  option: {
    minWidth: 36,
    height: 30,
    borderRadius: rad.pill,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
  },
  optionActive: { backgroundColor: ui.accentSoft },
  text: { fontFamily: mono, fontSize: 13, fontWeight: '700', color: ui.textMuted },
  textActive: { color: ui.accent },
});

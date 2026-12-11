// Screen 2: appliance check. Pick an appliance, see "safe now" or the
// earliest safe time. Two engine calls run in parallel:
//   can_run    - is it safe to start right now?
//   best_start - if not, when is the earliest safe start?

import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { bestStart, canRun } from '@/api/client';
import { NO_TIME, type RunCheck } from '@/api/types';
import { ErrorCard } from '@/components/ErrorCard';
import { UnitToggle } from '@/components/UnitToggle';
import { appliances, type Appliance } from '@/data/appliances';
import { demoHome, forecastConfig } from '@/data/demoHome';
import { usePowerFormat } from '@/lib/powerUnit';
import { currentStepMin, formatDuration, formatTime } from '@/lib/time';
import { mono, rad, space, ui } from '@/tokens';

type Result =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ok'; startMin: number; check: RunCheck; earliest: number };

export default function AppliancesScreen() {
  const insets = useSafeAreaInsets();
  const power = usePowerFormat();
  const [selected, setSelected] = useState<Appliance | null>(null);
  const [result, setResult] = useState<Result>({ status: 'idle' });
  const requestId = useRef(0);

  const check = useCallback(async (appliance: Appliance) => {
    const id = ++requestId.current; // ignore answers to older taps
    setSelected(appliance);
    setResult({ status: 'loading' });

    const startMin = currentStepMin();
    const config = forecastConfig(startMin);
    const load = {
      name: appliance.name,
      watts: appliance.watts,
      when: { start_min: startMin, end_min: startMin + appliance.durationMin },
    };

    try {
      const [runCheck, earliest] = await Promise.all([
        canRun(demoHome, load, config),
        bestStart(demoHome, appliance.watts, appliance.durationMin, config),
      ]);
      if (id === requestId.current) setResult({ status: 'ok', startMin, check: runCheck, earliest });
    } catch (e) {
      if (id === requestId.current) setResult({ status: 'error', message: (e as Error).message });
    }
  }, []);

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={[styles.content, { paddingTop: insets.top + space.lg }]}
    >
      <View style={styles.header}>
        <View style={styles.headerTop}>
          <Text style={styles.brand}>KAHRIX</Text>
          <UnitToggle />
        </View>
        <Text style={styles.title}>Can I run it?</Text>
        <Text style={styles.intro}>{"Pick an appliance to check it against today's forecast."}</Text>
      </View>

      <View style={styles.grid} accessibilityRole="radiogroup">
        {appliances.map((a) => {
          const isSelected = selected?.id === a.id;
          return (
            <Pressable
              key={a.id}
              onPress={() => check(a)}
              accessibilityRole="radio"
              accessibilityState={{ selected: isSelected }}
              style={({ pressed }) => [styles.item, isSelected && styles.itemSelected, pressed && styles.itemPressed]}
            >
              <View style={[styles.monogram, isSelected && styles.monogramSelected]}>
                <Text style={[styles.monogramText, isSelected && styles.monogramTextSelected]}>
                  {a.name.charAt(0).toUpperCase()}
                </Text>
              </View>
              <Text style={styles.itemName} numberOfLines={1}>
                {a.name}
              </Text>
              <Text style={styles.itemMeta}>
                {power(a.watts)} · {formatDuration(a.durationMin)}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {selected && <ResultView appliance={selected} result={result} onRetry={() => check(selected)} />}
    </ScrollView>
  );
}

function ResultView({ appliance, result, onRetry }: { appliance: Appliance; result: Result; onRetry: () => void }) {
  const power = usePowerFormat();
  if (result.status === 'idle') return null;
  if (result.status === 'loading') return <ActivityIndicator color={ui.accent} style={styles.loading} />;
  if (result.status === 'error') {
    return <ErrorCard title="Can't check right now" message={result.message} onRetry={onRetry} />;
  }

  const { check, earliest, startMin } = result;
  const usage = `${appliance.name} · ${power(appliance.watts)} for ${formatDuration(appliance.durationMin)}`;

  if (check.safe) {
    return (
      <View style={[styles.result, styles.safe]}>
        <View style={[styles.badge, { backgroundColor: ui.accent }]}>
          <Text style={styles.badgeText}>✓</Text>
        </View>
        <Text style={[styles.verdict, { color: ui.accent }]}>Safe to run now</Text>
        <Text style={styles.detail}>
          {usage}, starting {formatTime(startMin)}.
        </Text>
        <Text style={styles.detailMuted}>{"It won't cause a power cut in the next 24 hours."}</Text>
      </View>
    );
  }

  const waitFor = earliest === NO_TIME ? null : formatDuration(Math.max(earliest - startMin, 0));

  return (
    <View style={[styles.result, styles.unsafe]}>
      <View style={[styles.badge, { backgroundColor: ui.danger }]}>
        <Text style={styles.badgeText}>✕</Text>
      </View>
      <Text style={[styles.verdict, { color: ui.danger }]}>Not safe now</Text>
      <Text style={styles.detail}>{usage}.</Text>
      {check.problem_at_min !== NO_TIME && (
        <Text style={styles.detailMuted}>
          Starting now would cause a power cut at {formatTime(check.problem_at_min)}.
        </Text>
      )}

      <View style={styles.earliest}>
        <Text style={styles.earliestLabel}>EARLIEST SAFE START</Text>
        <Text style={styles.earliestValue}>{earliest === NO_TIME ? '—' : formatTime(earliest)}</Text>
        <Text style={styles.earliestDetail}>
          {waitFor === null ? 'No safe time in the next 24 hours' : `in ${waitFor}`}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { backgroundColor: ui.bg },
  content: {
    padding: space.lg,
    paddingBottom: space.xxl * 2,
    gap: space.lg,
    maxWidth: 720,
    width: '100%',
    alignSelf: 'center',
  },
  header: { marginBottom: space.sm },
  headerTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  brand: { fontFamily: mono, fontSize: 12, letterSpacing: 3, color: ui.accent },
  title: { fontSize: 34, fontWeight: '800', color: ui.text, marginTop: 2, letterSpacing: -0.5 },
  intro: { fontSize: 14, color: ui.textMuted, marginTop: space.sm },

  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md },
  item: {
    flexGrow: 1,
    flexBasis: '45%',
    backgroundColor: ui.surface,
    borderRadius: rad.lg,
    borderWidth: 1,
    borderColor: ui.border,
    padding: space.lg,
    minHeight: 120,
  },
  itemSelected: { borderColor: ui.accent, backgroundColor: ui.accentSoft },
  itemPressed: { opacity: 0.75 },
  monogram: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: ui.raised,
    borderWidth: 1,
    borderColor: ui.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: space.md,
  },
  monogramSelected: { backgroundColor: ui.accent, borderColor: ui.accent },
  monogramText: { fontSize: 15, fontWeight: '800', color: ui.text },
  monogramTextSelected: { color: ui.bg },
  itemName: { fontSize: 15, fontWeight: '700', color: ui.text },
  itemMeta: { fontFamily: mono, fontSize: 12, color: ui.textMuted, marginTop: 4 },

  loading: { marginTop: space.xl },
  result: { borderRadius: rad.lg, borderWidth: 1, padding: space.xl },
  safe: { backgroundColor: ui.accentSoft, borderColor: 'rgba(127, 209, 139, 0.35)' },
  unsafe: { backgroundColor: ui.dangerSoft, borderColor: 'rgba(255, 107, 107, 0.35)' },
  badge: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: space.md,
  },
  badgeText: { fontSize: 18, fontWeight: '800', color: ui.bg },
  verdict: { fontSize: 24, fontWeight: '800', marginBottom: space.sm, letterSpacing: -0.3 },
  detail: { fontSize: 15, color: ui.text, lineHeight: 21 },
  detailMuted: { fontSize: 14, color: ui.textMuted, marginTop: space.xs, lineHeight: 20 },
  earliest: {
    marginTop: space.lg,
    backgroundColor: ui.surface,
    borderRadius: rad.md,
    borderWidth: 1,
    borderColor: ui.border,
    padding: space.lg,
  },
  earliestLabel: { fontSize: 11, fontWeight: '600', letterSpacing: 1, color: ui.textMuted },
  earliestValue: {
    fontFamily: mono,
    fontSize: 40,
    fontWeight: '700',
    color: ui.text,
    marginTop: space.xs,
    fontVariant: ['tabular-nums'],
  },
  earliestDetail: { fontSize: 13, color: ui.accent, fontWeight: '600', marginTop: 2 },
});

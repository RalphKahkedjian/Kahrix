// Screen 1: today's timeline. Battery %, which source is on, first power cut.

import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { simulate } from '@/api/client';
import { NO_TIME, type Forecast } from '@/api/types';
import { BatteryTimeline } from '@/components/BatteryTimeline';
import { Card, StatTile } from '@/components/Card';
import { ErrorCard } from '@/components/ErrorCard';
import { GridSupply } from '@/components/GridSupply';
import { HourlyTable } from '@/components/HourlyTable';
import { UnitToggle } from '@/components/UnitToggle';
import { demoHome, forecastConfig } from '@/data/demoHome';
import { cutEndMin, sourceLabel, sourceOf } from '@/lib/sources';
import { currentStepMin, formatDuration, formatTime, STEP_MIN } from '@/lib/time';
import { levelColor, mono, rad, space, srcColor, ui } from '@/tokens';

type Percent = `${number}%`;
const pct = (fraction: number): Percent => `${Math.round(fraction * 100)}%`;

type State =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ok'; forecast: Forecast; startMin: number };

export default function TodayScreen() {
  const insets = useSafeAreaInsets();
  const [state, setState] = useState<State>({ status: 'loading' });
  const [refreshing, setRefreshing] = useState(false);
  const [showTable, setShowTable] = useState(false);
  const requestId = useRef(0);

  const load = useCallback(async () => {
    const id = ++requestId.current;
    const startMin = currentStepMin();
    try {
      const forecast = await simulate(demoHome, forecastConfig(startMin));
      if (id === requestId.current) setState({ status: 'ok', forecast, startMin });
    } catch (e) {
      if (id === requestId.current) setState({ status: 'error', message: (e as Error).message });
    }
  }, []);

  // Reload whenever the tab is shown, so "now" stays current.
  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={[styles.content, { paddingTop: insets.top + space.lg }]}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={ui.accent} />}
    >
      <View style={styles.header}>
        <View>
          <Text style={styles.brand}>KAHRIX</Text>
          <Text style={styles.title}>Today</Text>
        </View>
        <UnitToggle />
      </View>

      {state.status === 'loading' && <ActivityIndicator color={ui.accent} style={styles.loading} />}
      {state.status === 'error' && (
        <ErrorCard title="Can't load the forecast" message={state.message} onRetry={load} />
      )}
      {state.status === 'ok' && (
        <Today
          forecast={state.forecast}
          startMin={state.startMin}
          showTable={showTable}
          onToggleTable={() => setShowTable((v) => !v)}
        />
      )}
    </ScrollView>
  );
}

function Today({
  forecast,
  startMin,
  showTable,
  onToggleTable,
}: {
  forecast: Forecast;
  startMin: number;
  showTable: boolean;
  onToggleTable: () => void;
}) {
  const { steps } = forecast;
  const { battery } = demoHome;
  const socNow = battery.capacity_wh > 0 ? battery.charge_wh / battery.capacity_wh : 0;
  const color = levelColor(socNow, battery.min_soc);

  // Source now, and until when it stays on.
  const sourceNow = sourceOf(steps[0]);
  const changeAt = steps.findIndex((s) => sourceOf(s) !== sourceNow);
  const sourceUntil = changeAt === -1 ? 'all day' : `until ${formatTime(steps[changeAt].t_min)}`;

  // First power cut, how soon, and how long it lasts.
  const cutIndex = steps.findIndex((s) => s.t_min === forecast.first_outage_min);
  const hasCut = forecast.first_outage_min !== NO_TIME && cutIndex !== -1;
  const cutLength = hasCut ? formatDuration(cutEndMin(steps, cutIndex, STEP_MIN) - forecast.first_outage_min) : '';
  const cutIn = hasCut ? formatDuration(Math.max(forecast.first_outage_min - startMin, 0)) : '';

  return (
    <View style={styles.stack}>
      {/* Hero: the battery */}
      <View style={styles.hero}>
        <View style={styles.heroTop}>
          <View>
            <Text style={styles.heroLabel}>BATTERY</Text>
            <Text style={[styles.heroValue, { color }]}>{Math.round(socNow * 100)}%</Text>
          </View>
          <View style={styles.heroMeta}>
            <Text style={styles.heroMetaLabel}>Lowest today</Text>
            <Text style={styles.heroMetaValue}>{Math.round(forecast.min_soc * 100)}%</Text>
          </View>
        </View>

        <View style={styles.battery} accessibilityLabel={`Battery ${Math.round(socNow * 100)} percent`}>
          <View style={[styles.batteryFill, { width: pct(socNow), backgroundColor: color }]} />
          <View style={[styles.reserveTick, { left: pct(battery.min_soc) }]} />
        </View>
        <Text style={styles.heroFoot}>
          Reserve {Math.round(battery.min_soc * 100)}% · forecast from {formatTime(startMin)} for 24 h
        </Text>
      </View>

      {hasCut ? (
        <View style={styles.alert} accessibilityRole="alert">
          <View style={styles.alertIcon}>
            <Text style={styles.alertIconText}>!</Text>
          </View>
          <View style={styles.alertBody}>
            <Text style={styles.alertTitle}>
              Power cut in {cutIn} · {formatTime(forecast.first_outage_min)}
            </Text>
            <Text style={styles.alertText}>
              The battery reaches its reserve with no other source on. Lasts about {cutLength}.
            </Text>
          </View>
        </View>
      ) : (
        <View style={styles.okBanner}>
          <Text style={styles.okText}>No power cuts expected in the next 24 hours</Text>
        </View>
      )}

      <View style={styles.tiles}>
        <StatTile label="Power from" value={sourceLabel(sourceNow)} detail={sourceUntil} dot={srcColor(sourceNow)} />
        <StatTile
          label="Next cut"
          value={hasCut ? formatTime(forecast.first_outage_min, false) : 'None'}
          detail={hasCut ? `${forecast.first_outage_min >= 1440 ? 'tomorrow · ' : ''}for ${cutLength}` : 'next 24 h'}
          valueColor={hasCut ? ui.danger : ui.accent}
        />
      </View>

      <Card title="Power now">
        <GridSupply grid={demoHome.grid} steps={steps} />
      </Card>

      <Card title="Battery and power source">
        <BatteryTimeline steps={steps} reserveSoc={battery.min_soc} />
      </Card>

      <Card>
        <Pressable
          onPress={onToggleTable}
          accessibilityRole="button"
          style={({ pressed }) => [styles.tableToggle, pressed && { opacity: 0.7 }]}
        >
          <Text style={styles.tableToggleText}>Hourly breakdown</Text>
          <Text style={styles.link}>{showTable ? 'Hide' : 'Show'}</Text>
        </Pressable>
        {showTable && <HourlyTable steps={steps} />}
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { backgroundColor: ui.bg },
  content: { padding: space.lg, paddingBottom: space.xxl * 2, maxWidth: 720, width: '100%', alignSelf: 'center' },
  header: { marginBottom: space.xl, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' },
  brand: { fontFamily: mono, fontSize: 12, letterSpacing: 3, color: ui.accent },
  title: { fontSize: 34, fontWeight: '800', color: ui.text, marginTop: 2, letterSpacing: -0.5 },
  stack: { gap: space.md },
  loading: { marginTop: space.xxl * 2 },

  hero: {
    backgroundColor: ui.surface,
    borderRadius: rad.lg,
    borderWidth: 1,
    borderColor: ui.border,
    padding: space.xl,
  },
  heroTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' },
  heroLabel: { fontSize: 11, fontWeight: '600', letterSpacing: 1, color: ui.textMuted },
  heroValue: { fontSize: 64, fontWeight: '800', letterSpacing: -2, fontVariant: ['tabular-nums'], marginTop: 2 },
  heroMeta: { alignItems: 'flex-end', paddingBottom: space.md },
  heroMetaLabel: { fontSize: 12, color: ui.textMuted },
  heroMetaValue: { fontSize: 20, fontWeight: '700', color: ui.text, fontVariant: ['tabular-nums'], marginTop: 2 },
  battery: {
    height: 18,
    borderRadius: rad.pill,
    backgroundColor: ui.raised,
    borderWidth: 1,
    borderColor: ui.border,
    overflow: 'hidden',
    marginTop: space.md,
    position: 'relative',
  },
  batteryFill: { height: '100%', borderRadius: rad.pill },
  reserveTick: { position: 'absolute', top: 2, bottom: 2, width: 2, marginLeft: -1, backgroundColor: ui.text, opacity: 0.6 },
  heroFoot: { fontSize: 12, color: ui.textMuted, marginTop: space.md },

  alert: {
    flexDirection: 'row',
    gap: space.md,
    backgroundColor: ui.dangerSoft,
    borderRadius: rad.lg,
    borderWidth: 1,
    borderColor: 'rgba(255, 107, 107, 0.35)',
    padding: space.lg,
  },
  alertIcon: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: ui.danger,
    alignItems: 'center',
    justifyContent: 'center',
  },
  alertIconText: { fontSize: 16, fontWeight: '800', color: ui.bg },
  alertBody: { flex: 1 },
  alertTitle: { fontSize: 15, fontWeight: '700', color: ui.text },
  alertText: { fontSize: 13, color: ui.textMuted, marginTop: 2, lineHeight: 19 },
  okBanner: {
    backgroundColor: ui.accentSoft,
    borderRadius: rad.lg,
    borderWidth: 1,
    borderColor: 'rgba(127, 209, 139, 0.35)',
    padding: space.lg,
  },
  okText: { fontSize: 14, fontWeight: '600', color: ui.accent },

  tiles: { flexDirection: 'row', gap: space.md },
  tableToggle: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 44 },
  tableToggleText: { fontSize: 15, fontWeight: '600', color: ui.text },
  link: { fontSize: 14, color: ui.accent, fontWeight: '700' },
});

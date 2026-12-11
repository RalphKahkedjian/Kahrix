import { Pressable, StyleSheet, Text, View } from 'react-native';

import { rad, space, ui } from '@/tokens';

export function ErrorCard({ title, message, onRetry }: { title: string; message: string; onRetry: () => void }) {
  return (
    <View style={styles.card}>
      <View style={styles.badge}>
        <Text style={styles.badgeText}>!</Text>
      </View>
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.message}>{message}</Text>
      <Text style={styles.hint}>
        Start the engine server on your PC (build/engine/kahrix_server) and make sure your phone is on the same
        Wi-Fi.
      </Text>
      <Pressable
        onPress={onRetry}
        accessibilityRole="button"
        style={({ pressed }) => [styles.button, pressed && styles.pressed]}
      >
        <Text style={styles.buttonText}>Try again</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: ui.surface,
    borderRadius: rad.lg,
    borderWidth: 1,
    borderColor: ui.border,
    padding: space.xl,
    alignItems: 'center',
  },
  badge: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: ui.dangerSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: space.md,
  },
  badgeText: { fontSize: 22, fontWeight: '800', color: ui.danger },
  title: { fontSize: 17, fontWeight: '700', color: ui.text, textAlign: 'center' },
  message: { fontSize: 14, color: ui.danger, marginTop: space.sm, textAlign: 'center' },
  hint: { fontSize: 13, color: ui.textMuted, marginTop: space.sm, textAlign: 'center', lineHeight: 19 },
  button: {
    marginTop: space.lg,
    minHeight: 44,
    paddingHorizontal: space.xl,
    borderRadius: rad.pill,
    backgroundColor: ui.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { opacity: 0.8 },
  buttonText: { fontSize: 15, fontWeight: '700', color: '#0B0D10' },
});

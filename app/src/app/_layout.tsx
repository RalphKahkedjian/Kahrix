import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import { PowerUnitProvider } from '@/lib/powerUnit';

export default function RootLayout() {
  return (
    <PowerUnitProvider>
      <StatusBar style="dark" />
      <Stack>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      </Stack>
    </PowerUnitProvider>
  );
}

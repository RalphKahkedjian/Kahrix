// Design tokens for the dark Kahrix look.
// Put this file next to theme.ts so it imports as '@/tokens'.

import { Platform } from 'react-native';

import { sourceColor } from '@/lib/sources';

export const ui = {
  bg: '#0B0D10',
  surface: '#14171C',
  raised: '#1B1F26',
  border: '#252A32',
  borderStrong: '#343B47',

  text: '#ECEFF3',
  textMuted: '#9AA3B2',
  textFaint: '#7D8696',

  accent: '#7FD18B',
  accentSoft: 'rgba(127, 209, 139, 0.12)',
  warn: '#F2B33D',
  warnSoft: 'rgba(242, 179, 61, 0.12)',
  danger: '#FF6B6B',
  dangerSoft: 'rgba(255, 107, 107, 0.12)',
};

// One color per power source. Each differs in lightness too, not just hue.
const sourcePalette: Record<string, string> = {
  EDL: '#5B9DFF',
  Generator: '#F2A93B',
  Solar: '#F5D547',
  Battery: '#3FC7B4',
  Cut: '#FF6B6B',
};

export const srcColor = (name: string): string => sourcePalette[name] ?? sourceColor(name);

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 };
export const rad = { sm: 8, md: 14, lg: 20, pill: 999 };

export const mono = Platform.select({
  ios: 'Menlo',
  android: 'monospace',
  default: 'ui-monospace, SFMono-Regular, Menlo, monospace',
});

/** Battery level color: green when healthy, amber when getting low, red at the reserve. */
export const levelColor = (soc: number, reserve: number): string =>
  soc <= reserve + 0.01 ? ui.danger : soc < 0.5 ? ui.warn : ui.accent;
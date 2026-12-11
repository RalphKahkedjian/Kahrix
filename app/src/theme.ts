export const colors = {
  background: '#0B0D10',
  surface: '#14171C',
  border: '#252A32',
  textPrimary: '#ECEFF3',
  textSecondary: '#9AA3B2',
  accent: '#7FD18B',

  goodText: '#7FD18B',
  goodBg: 'rgba(127, 209, 139, 0.12)',
  critical: '#FF6B6B',
  criticalText: '#FF8A8A',
  criticalBg: 'rgba(255, 107, 107, 0.12)',
};

export const sourceColors: Record<string, string> = {
  EDL: '#5B9DFF',
  Generator: '#F2A93B',
  Solar: '#F5D547',
  Battery: '#3FC7B4',
  Cut: '#FF6B6B',
};

/** Fallback for grid sources with other names. */
export const otherSourceColor = '#B39DFF';

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24 };
export const radius = { sm: 8, md: 14 };
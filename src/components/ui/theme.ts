import { ViewStyle, TextStyle } from 'react-native';

import { Mp3Quality } from '../../types';

export const COLORS = {
  background: '#0a0a0a',
  surface: '#141414',
  surfaceElevated: '#1c1c1c',
  border: '#2a2a2a',
  borderFocus: '#ef4444',
  text: '#f5f5f5',
  textSecondary: '#a3a3a3',
  textMuted: '#737373',
  accent: '#ef4444',
  accentHover: '#dc2626',
  success: '#22c55e',
  warning: '#eab308',
  error: '#ef4444',
  overlay: 'rgba(0,0,0,0.6)',
} as const;

export const SPACING = { xs: 6, sm: 12, md: 16, lg: 24, xl: 32 };

export const RADIUS = { sm: 10, md: 16, lg: 24, full: 999 };

export const TYPOGRAPHY = {
  h1: { fontSize: 26, fontWeight: '800' as const, letterSpacing: -0.5 },
  h2: { fontSize: 20, fontWeight: '700' as const },
  h3: { fontSize: 16, fontWeight: '600' as const },
  body: { fontSize: 15, fontWeight: '400' as const },
  bodySmall: { fontSize: 13, fontWeight: '400' as const },
  caption: { fontSize: 12, fontWeight: '500' as const },
} as const;

export const MP3_QUALITIES: Mp3Quality[] = [128, 160, 192, 256, 320];

export const QUALITY_LABELS: Record<Mp3Quality, string> = {
  128: '128 kbps',
  160: '160 kbps',
  192: '192 kbps',
  256: '256 kbps',
  320: '320 kbps',
};

export type Theme = typeof COLORS;

export interface BaseStyleProps {
  style?: ViewStyle | TextStyle;
}

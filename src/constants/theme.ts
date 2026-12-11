import { Platform } from 'react-native';

// CABINET 07 — TILT. All screens and the slot cabinet follow design.md.
export const COLORS = {
  background: '#171226', surface: '#2a2140', surfaceLight: '#3a2b5e', surfaceHighlight: '#241a40',
  display: '#0b0913', mint: '#72F1BD', yellow: '#FFE475', pink: '#F073BB', lavender: '#BDA5ED', white: '#F9F5FF',
  textPrimary: '#F9F5FF', textSecondary: '#C5B9D9', textMuted: '#AA9BBD', cardBorder: '#4D3D67', divider: '#372B4C',
  overlay: 'rgba(11,9,19,0.7)', tabBar: '#171226', tabBarBorder: '#3a2b5e',
  success: '#72F1BD', successDark: '#1C775E', warning: '#FFE475', error: '#FFA5B5',
  gold: '#FFE475', goldDark: '#7D6740', goldLight: '#FFF2B8', goldMuted: '#CCBA83', textGold: '#FFE475',
  casinoRed: '#E34A9C', casinoRedDark: '#792750', casinoRedLight: '#F884C0',
  neonPink: '#F073BB', neonBlue: '#A9B8FF', neonGreen: '#72F1BD',
};
export const FONTS = { ui: Platform.select({ ios: 'System', android: 'sans-serif', default: 'system-ui' }) };
export const GRADIENTS = {
  background: ['#241a40', '#171226', '#0b0913'] as const,
  surface: ['#3a2b5e', '#2a2140'] as const,
  dark: ['#171226', '#0b0913'] as const,
  gold: ['#FFF1A4', '#FFE475'] as const,
  casinoRed: ['#F884C0', '#E34A9C'] as const,
  success: ['#9FFAD7', '#72F1BD'] as const,
};
export const SPACING = { xs: 4, compact: 8, sm: 16, md: 32, lg: 64, xl: 80, xxl: 96 };
export const BORDER_RADIUS = { sm: 4, md: 8, lg: 16, xl: 24, round: 999 };
export const FONT_SIZES = { xs: 11, sm: 13, md: 16, lg: 20, xl: 24, xxl: 32, hero: 40, mega: 56 };
export const CONTENT_WIDTH = 560;
export const SHADOWS = {
  dark: { shadowColor: '#000000', shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.3, shadowRadius: 12, elevation: 5 },
  glow: { shadowColor: '#BDA5ED', shadowOffset: { width: 0, height: 0 }, shadowOpacity: 0.18, shadowRadius: 18, elevation: 4 },
  gold: { shadowColor: '#FFE475', shadowOffset: { width: 0, height: 0 }, shadowOpacity: 0.25, shadowRadius: 12, elevation: 5 },
  goldSubtle: { shadowColor: '#FFE475', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.15, shadowRadius: 6, elevation: 3 },
  neon: { shadowColor: '#F073BB', shadowOffset: { width: 0, height: 0 }, shadowOpacity: 0.3, shadowRadius: 12, elevation: 5 },
};

// Casino-themed color palette and design tokens

export const COLORS = {
  // Backgrounds
  background: '#0A0A1A',
  surface: '#16142A',
  surfaceLight: '#221F3D',
  surfaceHighlight: '#2D2950',

  // Gold palette
  gold: '#FFD700',
  goldDark: '#B8860B',
  goldLight: '#FFF8DC',
  goldMuted: '#C5A55A',

  // Casino reds
  casinoRed: '#DC143C',
  casinoRedDark: '#8B0000',
  casinoRedLight: '#FF4060',

  // Neon accents
  neonPink: '#FF1493',
  neonBlue: '#00D4FF',
  neonGreen: '#39FF14',

  // Functional
  success: '#00C853',
  successDark: '#00952F',
  warning: '#FFA000',
  error: '#FF3D00',

  // Text
  white: '#FFFFFF',
  textPrimary: '#FFFFFF',
  textSecondary: '#A0A0C0',
  textMuted: '#6B6B8D',
  textGold: '#FFD700',

  // UI
  overlay: 'rgba(0,0,0,0.6)',
  tabBar: '#0F0D20',
  tabBarBorder: '#2A2745',
  divider: '#2A2745',
  cardBorder: '#3D3960',
};

export const GRADIENTS = {
  background: ['#0A0A1A', '#16142A', '#0A0A1A'] as const,
  gold: ['#FFD700', '#B8860B'] as const,
  casinoRed: ['#DC143C', '#8B0000'] as const,
  surface: ['#1E1B38', '#16142A'] as const,
  success: ['#00C853', '#00952F'] as const,
  dark: ['#16142A', '#0A0A1A'] as const,
};

export const SPACING = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
};

export const BORDER_RADIUS = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  round: 999,
};

export const FONT_SIZES = {
  xs: 10,
  sm: 12,
  md: 14,
  lg: 16,
  xl: 20,
  xxl: 28,
  hero: 36,
  mega: 48,
};

export const SHADOWS = {
  gold: {
    shadowColor: '#FFD700',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.5,
    shadowRadius: 10,
    elevation: 10,
  },
  goldSubtle: {
    shadowColor: '#FFD700',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 6,
    elevation: 6,
  },
  dark: {
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  neon: {
    shadowColor: '#FF1493',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.6,
    shadowRadius: 12,
    elevation: 12,
  },
};

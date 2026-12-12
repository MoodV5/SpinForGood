import { Platform } from 'react-native';

export const COLORS = {
  canvas: '#7a8aba',
  sky: '#9fbee7',
  ice: '#c0d5e6',
  lavender: '#acace7',
  indigo: '#3d4f97',
  muted: '#60619c',
  carbon: '#21242e',
  platinum: '#dedede',
  teal: '#206479',
  amber: '#ecab37',
  gold: '#e48600',
  orange: '#f68d1f',
  red: '#e60012',
  white: '#ffffff',
};

export const FONTS = {
  ui: Platform.select({ ios: 'System', android: 'sans-serif', default: 'system-ui' }),
};

export const raised = {
  borderWidth: 1, borderTopColor: COLORS.white, borderLeftColor: COLORS.ice,
  borderRightColor: COLORS.indigo, borderBottomColor: COLORS.indigo, borderBottomWidth: 3,
};

export const inset = {
  borderWidth: 1, borderTopColor: COLORS.indigo, borderLeftColor: COLORS.indigo,
  borderRightColor: COLORS.white, borderBottomColor: COLORS.white,
};

export const CONTENT_WIDTH = 560;

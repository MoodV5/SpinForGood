import { COLORS } from './theme';

export const CABINET = {
  green: '#72F1BD', yellow: '#FFE475', pink: '#F073BB',
  recess: '#101830', steel: '#677fb2',
};
export const CHROME = [COLORS.indigo, COLORS.sky, COLORS.white, COLORS.sky, CABINET.steel] as const;
export const CABINET_SIZE = {
  width: 288, bodyInset: 60, stageWidth: 408, stageHeight: 560, leverTop: 148, reelWidth: 68, symbolHeight: 52,
};

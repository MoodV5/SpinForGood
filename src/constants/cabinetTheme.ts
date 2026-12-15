import { COLORS } from './theme';

export const CABINET = {
  green: '#72F1BD', yellow: '#FFE475', pink: '#F073BB',
  recess: '#101830', steel: '#677fb2',
  enamel: '#19274D', brass: '#CE8426', cream: '#FFF4CD', ruby: '#B51932', wine: '#671127',
};
export const CHROME = [COLORS.indigo, COLORS.sky, COLORS.white, COLORS.sky, CABINET.steel] as const;
export const CABINET_SIZE = {
  width: 324, bodyInset: 60, stageWidth: 444, stageHeight: 452, leverTop: 136, reelWidth: 82, symbolHeight: 65,
};

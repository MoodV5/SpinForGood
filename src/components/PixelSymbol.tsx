import React from 'react';
import Svg, { Path, Rect } from 'react-native-svg';
import { SLOT_SYMBOLS } from '../constants/slotConfig';
import { CABINET } from '../constants/cabinetTheme';

/** Crisp arcade sprites. IDs also identify symbols in existing saved games. */
export function PixelSymbol({ id, size = 44 }: { id: string; size?: number }) {
  return <Svg width={size} height={size} viewBox="0 0 16 16" pointerEvents="none">
    {id === 'cherry' && <>
      <Path d="M5 8V5H7V3H9V1H11V3H9V5H8V9H6V8Z M9 3H13V5H9Z" fill={CABINET.green} />
      <Path d="M2 8H6V9H7V13H6V14H2V13H1V9H2Z M10 9H14V10H15V14H14V15H10V14H9V10H10Z" fill={CABINET.pink} />
      <Rect x={2} y={9} width={2} height={2} fill="#FFD8EC" /><Rect x={10} y={10} width={2} height={2} fill="#FFD8EC" />
    </>}
    {id === 'lemon' && <>
      <Path d="M5 3H10V4H12V6H14V11H12V13H7V12H4V10H2V5H4V4H5Z" fill={CABINET.yellow} />
      <Path d="M5 5H10V6H6V9H4V6H5Z" fill="#FFF5BD" /><Rect x={11} y={2} width={3} height={2} fill={CABINET.green} />
    </>}
    {id === 'bell' && <>
      <Path d="M7 1H9V3H11V5H12V10H14V12H2V10H4V5H5V3H7Z M6 13H10V15H6Z" fill={CABINET.yellow} />
      <Path d="M6 5H8V10H5V8H6Z" fill="#FFF5BD" />
    </>}
    {id === 'diamond' && <>
      <Path d="M4 2H12V4H14V6H16V8H14V10H12V12H10V14H6V12H4V10H2V8H0V6H2V4H4Z" fill={CABINET.green} />
      <Path d="M4 4H7V6H4V8H2V6H4Z M8 3H10V6H8Z" fill="#E8FFF6" />
      <Path d="M8 8H14V9H12V11H10V13H8Z" fill="#299D7C" />
    </>}
    {id === 'seven' && <>
      <Path d="M2 2H14V6H12V8H10V10H8V14H4V10H6V8H8V6H10V5H2Z" fill={CABINET.pink} />
      <Path d="M3 3H12V4H3Z" fill="#FFD8EC" />
    </>}
  </Svg>;
}

export function HistorySymbol({ emoji }: { emoji: string }) {
  const symbol = SLOT_SYMBOLS.find(item => item.emoji === emoji);
  return symbol ? <PixelSymbol id={symbol.id} size={24} /> : null;
}

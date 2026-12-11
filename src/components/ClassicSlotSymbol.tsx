import React from 'react';
import Svg, { Circle, Defs, Ellipse, LinearGradient, Path, Polygon, Stop } from 'react-native-svg';
import { useId } from 'react';

/** Conventional reel artwork, with the same five IDs as the existing engine. */
export function ClassicSlotSymbol({ id, size = 42 }: { id: string; size?: number }) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const red = `reel-red-${uid}`;
  const gold = `reel-gold-${uid}`;
  return <Svg width={size} height={size} viewBox="0 0 64 64">
    <Defs>
      <LinearGradient id={red} x1="0" y1="0" x2="1" y2="1"><Stop offset="0" stopColor="#FF6C50" /><Stop offset="0.5" stopColor="#E31923" /><Stop offset="1" stopColor="#830913" /></LinearGradient>
      <LinearGradient id={gold} x1="0" y1="0" x2="1" y2="1"><Stop offset="0" stopColor="#FFF4AA" /><Stop offset="0.4" stopColor="#FFCC33" /><Stop offset="1" stopColor="#B9750B" /></LinearGradient>
    </Defs>
    {id === 'cherry' && <>
      <Path d="M18 35C20 22 34 24 36 8M46 37C43 25 33 22 36 8" fill="none" stroke="#357531" strokeWidth={3.5} strokeLinecap="round" />
      <Path d="M36 11C41 0 53 4 55 6C52 15 43 19 36 11Z" fill="#4C9A3D" stroke="#276428" strokeWidth={1} />
      <Circle cx={18} cy={43} r={14} fill={`url(#${red})`} stroke="#8F1220" strokeWidth={1.5} />
      <Circle cx={45} cy={45} r={14} fill={`url(#${red})`} stroke="#8F1220" strokeWidth={1.5} />
      <Ellipse cx={13} cy={37} rx={3.5} ry={5} fill="#FFCCC1" opacity={0.85} transform="rotate(30 13 37)" />
      <Ellipse cx={40} cy={39} rx={3.5} ry={5} fill="#FFCCC1" opacity={0.85} transform="rotate(30 40 39)" />
    </>}
    {id === 'lemon' && <>
      <Path d="M9 38C6 34 4 35 5 31C7 29 9 30 11 25C18 7 40 9 52 24C55 28 58 27 59 31C58 35 55 34 53 39C45 56 23 57 12 43Z" fill={`url(#${gold})`} stroke="#B7890A" strokeWidth={1.5} />
      <Path d="M16 28C21 19 32 17 41 23" fill="none" stroke="#FFFAD0" strokeWidth={4} strokeLinecap="round" />
      <Path d="M42 15C43 5 52 5 58 8C55 17 49 20 42 15Z" fill="#3C8D35" />
    </>}
    {id === 'bell' && <>
      <Circle cx={32} cy={9} r={5} fill="#D79B21" stroke="#8A5A12" strokeWidth={1.5} />
      <Path d="M12 44C21 36 15 21 24 16C31 11 39 14 43 20C48 28 42 35 53 45L51 50H13Z" fill={`url(#${gold})`} stroke="#8A5A12" strokeWidth={2} />
      <Ellipse cx={32} cy={49} rx={21} ry={5} fill="#E3A526" stroke="#8A5A12" strokeWidth={1.5} />
      <Path d="M25 54Q32 65 39 54" fill="#AE7518" stroke="#8A5A12" strokeWidth={1.5} />
      <Path d="M24 23C20 29 23 35 20 39" fill="none" stroke="#FFF8C9" strokeWidth={4} strokeLinecap="round" />
    </>}
    {id === 'diamond' && <>
      <Polygon points="16,9 48,9 61,27 32,58 3,27" fill="#5FCFF0" stroke="#176B96" strokeWidth={2} strokeLinejoin="round" />
      <Polygon points="16,9 25,26 3,27" fill="#CFF7FF" /><Polygon points="16,9 48,9 39,26 25,26" fill="#B0ECFF" />
      <Polygon points="48,9 61,27 39,26" fill="#4FBEEC" /><Polygon points="3,27 25,26 32,58" fill="#379CCC" />
      <Polygon points="25,26 39,26 32,58" fill="#BDF4FF" /><Polygon points="39,26 61,27 32,58" fill="#177CB3" />
      <Path d="M7 27H58M16 10L25 26L32 55L39 26L48 10" fill="none" stroke="#277BA3" strokeWidth={1} />
    </>}
    {id === 'seven' && <>
      <Path d="M9 8H57L53 22C39 30 31 43 29 58H12C16 39 25 27 40 20H17L14 25H5Z" fill={`url(#${red})`} stroke="#AE7517" strokeWidth={5} strokeLinejoin="round" />
      <Path d="M9 8H57L53 22C39 30 31 43 29 58H12C16 39 25 27 40 20H17L14 25H5Z" fill={`url(#${red})`} stroke="#FFF4BF" strokeWidth={1.4} strokeLinejoin="round" />
      <Path d="M15 12H50M20 51C25 36 31 30 43 23" fill="none" stroke="#FFB9A3" strokeWidth={2.5} strokeLinecap="round" />
    </>}
  </Svg>;
}

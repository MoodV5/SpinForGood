import React from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Path } from 'react-native-svg';
import { Text } from './AppText';
import type { SpinResult } from '../services/slotEngine';
import { AwardPanel, CoinBurst, MissSweep, outcomeFor, ResultBanner } from './SpinEffects';
import { SlotReel } from './SlotReel';
import { ClassicSlotSymbol } from './ClassicSlotSymbol';
import { Grille, PixelHeart, useArcadePulse } from './ArcadeUI';
import { CABINET, CABINET_SIZE, CHROME } from '../constants/cabinetTheme';
import { COLORS, inset, raised } from '../constants/theme';
import { SLOT_SYMBOLS } from '../constants/slotConfig';

interface SlotMachineProps {
  results: number[];
  isSpinning: boolean;
  onReelStopped: () => void;
  result: SpinResult | null;
  reduced: boolean;
  credits?: number;
  skin: string;
  multipliers: number[];
  speed: number;
  reach: boolean;
  aurora: boolean;
}

function Beacon({ active }: { active: boolean }) {
  const opacity = useArcadePulse(active);
  return (
    <View style={styles.beaconMount} accessible accessibilityLabel={active ? '当選ランプ点灯' : '当選ランプ消灯'}>
      <LinearGradient colors={CHROME} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.lightBar}>
        <View style={styles.lens}>
          <Animated.View style={[styles.lights, { opacity: active ? opacity : 1 }]}>
            {Array.from({ length: 9 }, (_, index) => (
              <LinearGradient key={index} style={styles.light}
                colors={active ? [COLORS.white, CABINET.yellow, COLORS.orange] : [COLORS.sky, COLORS.indigo, CABINET.steel]} />
            ))}
          </Animated.View>
        </View>
      </LinearGradient>
    </View>
  );
}

function LineGuide({ right = false }: { right?: boolean }) {
  return (
    <View style={styles.guide}>
      <View style={styles.rail} />
      <View style={[styles.pointer, right && styles.reverse]} />
      <View style={styles.rail} />
    </View>
  );
}

function Meter({ label, value, active = false }: { label: string; value: number; active?: boolean }) {
  return (
    <View style={styles.meter}>
      <Text style={styles.meterLabel}>{label}</Text>
      <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.digits, active && styles.highlight]}>
        {String(value).padStart(3, '0')}
      </Text>
    </View>
  );
}

export const SlotMachine: React.FC<SlotMachineProps> = ({
  results, isSpinning, onReelStopped, result, reduced, credits = 0, skin, multipliers, speed, reach, aurora,
}) => {
  const outcome = result && outcomeFor(result);
  const active = Boolean(result?.isWin);
  const palette = skin === 'gold' ? ['#ffe699','#702535','#ba7818'] : skin === 'neon' ? ['#49ffd5','#4a1577','#b442ff'] : skin === 'premium' ? ['#ff9bdf','#393897','#55dcef'] : null;
  return (
    <View style={styles.machine}>
      <Beacon active={active || reach} />
      <LinearGradient colors={palette ? ['#ffffff',palette[0],palette[2],palette[1],palette[0]] : CHROME} locations={[0, 0.035, 0.12, 0.91, 1]}
        start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.frame}>
        <View style={[styles.body, palette && {backgroundColor:palette[1]}]}>
          <LinearGradient colors={[palette?.[1] ?? COLORS.indigo, CABINET.recess]} style={styles.marquee}>
            <Svg width="100%" height="100%" style={StyleSheet.absoluteFill} viewBox="0 0 264 64" pointerEvents="none">
              <Path d="M0 8H84L95 19H155L171 3H220 M0 56H49L64 41H156L175 60H264 M172 52L216 8H264"
                fill="none" stroke={COLORS.sky} strokeOpacity={0.38} strokeWidth={2} />
              <Path d="M0 0H38L0 38Z M264 64H228L264 28Z" fill={COLORS.sky} />
              <Path d="M0 42L42 0H50L0 50Z M264 24L224 64H216L264 16Z" fill={COLORS.amber} />
            </Svg>
            {reach ? <Text style={[styles.title,{color:COLORS.amber}]}>★ REACH ★</Text> : outcome ? <ResultBanner outcome={outcome} reduced={reduced} /> : <View style={styles.logo}>
              <PixelHeart size={24} color={COLORS.amber} />
              <Text numberOfLines={1} adjustsFontSizeToFit style={styles.title}>SpinForGood</Text>
            </View>}
          </LinearGradient>

          <View style={styles.payTable}>
            <View style={styles.payHeading}>
              <Text style={styles.legend}>PAYOUT</Text>
              <Text style={styles.legend}>3つ一致の倍率</Text>
            </View>
            <View style={styles.payItems}>
              {SLOT_SYMBOLS.map((symbol,i) => (
                <View key={symbol.id} style={styles.payItem}>
                  <ClassicSlotSymbol id={symbol.id} size={21} />
                  <Text style={styles.payValue}>×{multipliers[i]}</Text>
                </View>
              ))}
            </View>
          </View>

          <View style={[styles.reelBay, (active || reach) && styles.winningBay]}>
            <LineGuide />
            {[0, 1, 2].map(index => (
              <SlotReel speed={speed} key={index} targetIndex={results[index]} isSpinning={isSpinning}
                highlight={(reach && index < 2) || (active && results.some((id, other) => other !== index && id === results[index]))}
                reelIndex={index} onStopped={onReelStopped} symbolSize={CABINET_SIZE.symbolHeight}
                reelWidth={CABINET_SIZE.reelWidth} />
            ))}
            <LineGuide right />
            {outcome === 'miss' && !reduced && <MissSweep />}
          </View>

          <LinearGradient colors={[COLORS.ice, COLORS.sky, COLORS.canvas]} style={styles.deck}>
            <View style={styles.speaker}>
              {Array.from({ length: 5 }, (_, i) => <View key={i} style={styles.vent} />)}
            </View>
            <Meter label="CREDITS" value={credits} />
            <Meter label="PAID" value={result?.payout ?? 0} active={active} />
            <View style={styles.coinEntry}>
              <View style={styles.slit} />
              <Text style={styles.coinText}>仮想コイン</Text>
            </View>
          </LinearGradient>

          <View style={styles.lowerPanel}>
            <Grille />
            <Svg pointerEvents="none" style={StyleSheet.absoluteFill} width="100%" height="100%" viewBox="0 0 264 72">
              <Path d="M0 11H48L68 31H196L216 11H264 M0 61H48L68 41H196L216 61H264"
                stroke={COLORS.sky} strokeWidth={2} fill="none" />
              <Path d="M0 18H42L60 36L42 54H0L18 36Z M264 18H222L204 36L222 54H264L246 36Z" fill={COLORS.indigo} />
              <Path d="M20 24L32 36L20 48 M34 24L46 36L34 48 M244 24L232 36L244 48 M230 24L218 36L230 48"
                stroke={active ? CABINET.yellow : COLORS.orange} strokeWidth={6} fill="none" />
            </Svg>
            {result ? <AwardPanel result={result} reduced={reduced} /> : <>
              <View style={styles.leftSeven}><ClassicSlotSymbol id="seven" size={40} /></View>
              <ClassicSlotSymbol id="seven" size={54} />
              <View style={styles.rightSeven}><ClassicSlotSymbol id="seven" size={40} /></View>
            </>}
          </View>
          <LinearGradient colors={[COLORS.ice, COLORS.canvas, CABINET.steel]} style={styles.trayFrame}>
            <View style={styles.tray}>
              {Array.from({ length: 22 }, (_, i) => <View key={i} style={styles.rib} />)}
            </View>
          </LinearGradient>
        </View>
      </LinearGradient>
      <View style={styles.feet}><View style={styles.foot} /><View style={styles.foot} /></View>
      {active && aurora && <Text pointerEvents="none" style={{position:'absolute',top:8,fontSize:25,color:'#fff6aa'}}>✦  ✧  ★　　　　　 ★  ✧  ✦</Text>}
      {!reduced && ((active && aurora) || outcome === 'triple' || outcome === 'seven') && <CoinBurst jackpot={outcome === 'seven'} />}
    </View>
  );
};

const styles = StyleSheet.create({
  machine: { width: CABINET_SIZE.width, alignItems: 'center' },
  beaconMount: { height: 36, justifyContent: 'flex-end' },
  lightBar: { padding: 4, borderTopLeftRadius: 14, borderTopRightRadius: 14, width: 128 },
  lens: { backgroundColor: CABINET.recess, padding: 3, borderRadius: 7 },
  lights: { flexDirection: 'row', gap: 3 },
  light: { height: 13, flex: 1, borderRadius: 2 },
  frame: { ...raised, width: '100%', borderRadius: 14, padding: 6 },
  body: { backgroundColor: CABINET.steel, borderRadius: 8, padding: 5, gap: 5, ...inset },
  marquee: { height: 64, justifyContent: 'center', alignItems: 'center', ...inset, borderRadius: 6, overflow: 'hidden' },
  logo: { flexDirection: 'row', gap: 7, alignItems: 'center', maxWidth: '88%' },
  title: {
    fontWeight: '900', fontStyle: 'italic', fontSize: 29, flexShrink: 1, paddingRight: 4,
    color: COLORS.white, letterSpacing: -1, textShadowColor: CABINET.recess,
    textShadowOffset: { width: 2, height: 3 }, textShadowRadius: 0,
  },
  payTable: { ...inset, height: 52, backgroundColor: COLORS.white, borderRadius: 3, overflow: 'hidden' },
  payHeading: { backgroundColor: COLORS.sky, paddingHorizontal: 8, height: 19, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  legend: { color: COLORS.carbon, fontSize: 10, fontWeight: '800', letterSpacing: 0.6 },
  payItems: { flex: 1, flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 5 },
  payItem: { flexDirection: 'row', alignItems: 'center', gap: 1 },
  payValue: { fontSize: 10, color: COLORS.carbon, fontWeight: '800', fontVariant: ['tabular-nums'] },
  reelBay: {
    height: 178, backgroundColor: CABINET.recess, borderRadius: 6, borderWidth: 3,
    borderColor: COLORS.indigo, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4,
  },
  winningBay: { borderColor: CABINET.yellow },
  guide: { width: 12, gap: 10, alignItems: 'center' },
  rail: { width: 4, height: 52, borderRadius: 2, backgroundColor: CABINET.steel },
  pointer: { borderLeftWidth: 12, borderTopWidth: 9, borderBottomWidth: 9, borderColor: 'transparent', borderLeftColor: COLORS.amber },
  reverse: { transform: [{ rotate: '180deg' }] },
  deck: { ...raised, height: 52, borderRadius: 4, paddingHorizontal: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  speaker: { gap: 3, width: 34 },
  vent: { height: 3, width: 28, backgroundColor: COLORS.indigo, borderBottomWidth: 1, borderBottomColor: COLORS.ice },
  meter: { width: 70, gap: 2 },
  meterLabel: { fontSize: 9, color: CABINET.recess, fontWeight: '800', letterSpacing: 0.8, textAlign: 'center' },
  digits: { ...inset, backgroundColor: CABINET.recess, paddingHorizontal: 5, paddingVertical: 2, fontVariant: ['tabular-nums'], color: COLORS.ice, fontSize: 15, textAlign: 'right', fontWeight: '800' },
  highlight: { color: CABINET.yellow },
  coinEntry: { alignItems: 'center', gap: 4 },
  slit: { ...inset, width: 32, height: 7, borderRadius: 2, backgroundColor: CABINET.recess },
  coinText: { fontSize: 8, color: CABINET.recess, fontWeight: '700' },
  lowerPanel: { ...inset, height: 72, backgroundColor: COLORS.carbon, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', borderRadius: 4 },
  leftSeven: { transform: [{ rotate: '-9deg' }] },
  rightSeven: { transform: [{ rotate: '9deg' }] },
  trayFrame: { height: 38, borderRadius: 4, paddingHorizontal: 24, paddingVertical: 6, ...raised },
  tray: { ...inset, flex: 1, backgroundColor: CABINET.recess, flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-around', paddingHorizontal: 3 },
  rib: { width: 3, height: 7, backgroundColor: CABINET.steel },
  feet: { width: '85%', flexDirection: 'row', justifyContent: 'space-between' },
  foot: { width: 28, height: 4, backgroundColor: CABINET.recess },
});

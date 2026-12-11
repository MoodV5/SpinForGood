import React from 'react';
import { Animated, Platform, StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Path } from 'react-native-svg';
import { Text } from './AppText';
import { SlotReel } from './SlotReel';
import { ClassicSlotSymbol } from './ClassicSlotSymbol';
import { useArcadePulse } from './ArcadeUI';
import { CABINET, CABINET_SIZE, CHROME } from '../constants/cabinetTheme';
import { COLORS, SHADOWS } from '../constants/theme';
import { SLOT_SYMBOLS } from '../constants/slotConfig';

interface SlotMachineProps {
  results: number[];
  isSpinning: boolean;
  onReelStopped: () => void;
  isWin?: boolean;
  credits?: number;
  payout?: number;
}

const serif = Platform.select({ ios: 'Georgia', android: 'serif', default: 'Georgia, serif' });

function Ornament() {
  return <Svg pointerEvents="none" width="100%" height="100%" viewBox="0 0 264 72" style={StyleSheet.absoluteFill}>
    <Path d="M5 30V5H38M226 5H259V30M5 42V67H38M226 67H259V42" fill="none" stroke={CABINET.gold} strokeWidth={0.8} />
    <Path d="M8 24Q22 20 17 11Q12 7 9 13Q7 20 21 24Q30 24 32 13M8 48Q22 52 17 61Q12 65 9 59Q7 52 21 48Q30 48 32 59M256 24Q242 20 247 11Q252 7 255 13Q257 20 243 24Q234 24 232 13M256 48Q242 52 247 61Q252 65 255 59Q257 52 243 48Q234 48 232 59" fill="none" stroke={CABINET.goldDark} strokeWidth={1.3} />
  </Svg>;
}

function Beacon({ active }: { active: boolean }) {
  const opacity = useArcadePulse(active);
  return <View style={styles.beaconMount} accessible accessibilityLabel={active ? '当選ランプ点灯' : '当選ランプ消灯'}>
    {active && <Animated.View style={[styles.beaconGlow, { opacity }]} />}
    <LinearGradient colors={[...CHROME]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.beaconCap} />
    <View style={styles.beaconLens}>
      <LinearGradient colors={active ? ['#FFF3B8', '#FFE475', '#B2974C'] : ['#A59A73', '#B3A477', '#776B49']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.beaconBand} />
      <LinearGradient colors={active ? ['#B3FFE2', '#72F1BD', '#407E70'] : ['#829E98', '#517D72', '#384E49']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={[styles.beaconBand, { height: 7 }]} />
      <LinearGradient colors={active ? ['#FFD0EA', '#F073BB', '#844A73'] : ['#A8879E', '#80546E', '#4D3445']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={[styles.beaconBand, { height: 8 }]} />
      <View style={styles.beaconReflection} />
    </View>
    <LinearGradient colors={[...CHROME]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.beaconBase} />
  </View>;
}

/** Original mechanical silhouette; purple glass and cool chrome tie it to the app. */
export const SlotMachine: React.FC<SlotMachineProps> = ({ results, isSpinning, onReelStopped, isWin = false, credits = 0, payout = 0 }) => {
  const active = isWin && !isSpinning;
  return <View style={styles.machine}>
    <Beacon active={active} />
    <LinearGradient colors={[...CHROME]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.outerFrame}>
      <View style={styles.gasket}>
        <LinearGradient colors={[COLORS.surface, COLORS.background]} style={styles.marquee}>
          <Ornament />
          <Text style={styles.marqueeEyebrow}>THE LITTLE SPIN WITH A BIG HEART</Text>
          <Text style={styles.title}>SPIN FOR GOOD</Text>
          <View style={styles.titleRule}><View style={styles.rule} /><Text style={styles.titleCaption}>CLASSIC SLOT</Text><View style={styles.rule} /></View>
        </LinearGradient>
        <LinearGradient colors={[...CHROME]} start={{ x: 0, y: 0 }} end={{ x: 0, y: 1 }} style={styles.panelRim}>
          <View style={styles.payTable}>
            <View style={styles.payHeading}><Text style={styles.payHeadingText}>PAYOUT TABLE</Text><Text style={styles.payHeadingText}>3 MATCH</Text></View>
            <View style={styles.payItems}>{SLOT_SYMBOLS.map(symbol => <View key={symbol.id} style={styles.payItem}><ClassicSlotSymbol id={symbol.id} size={19} /><Text style={styles.payValue}>×{symbol.multiplier}</Text></View>)}</View>
            <Text style={styles.pairNote}>2 MATCH = 20% OF THE 3-MATCH AWARD</Text>
          </View>
        </LinearGradient>
        <LinearGradient colors={['#B8AECA', '#E4DEEB', '#8B7E9C']} style={styles.reelRim}>
          <View style={[styles.reelBay, active && styles.reelBayWin]}>
            <View style={styles.sidePlate}><Text style={styles.sideWord}>W</Text><Text style={styles.sideWord}>I</Text><Text style={styles.sideWord}>N</Text><Text style={styles.lineArrow}>▶</Text></View>
            <View style={styles.reels}>{[0, 1, 2].map(index => <SlotReel key={index} targetIndex={results[index]} isSpinning={isSpinning}
              reelIndex={index} onStopped={onReelStopped} symbolSize={CABINET_SIZE.symbolHeight} reelWidth={CABINET_SIZE.reelWidth} />)}</View>
            <View style={styles.sidePlate}><Text style={styles.sideWord}>L</Text><Text style={styles.sideWord}>I</Text><Text style={styles.sideWord}>N</Text><Text style={styles.sideWord}>E</Text><Text style={styles.lineArrow}>◀</Text></View>
          </View>
        </LinearGradient>
        <LinearGradient colors={['#D8D0E1', '#91869F', '#DDD6E5', '#756A83']} locations={[0, 0.35, 0.65, 1]} style={styles.controlDeck}>
          <View style={styles.speaker}>{Array.from({ length: 18 }, (_, i) => <View key={i} style={styles.speakerDot} />)}</View>
          <View style={styles.meters}><Meter label="CREDITS" value={credits} /><Meter label="PAID" value={payout} active={active} /></View>
          <View style={styles.coinEntry}><View style={styles.coinSlit} /><Text style={styles.coinText}>仮想コイン</Text></View>
        </LinearGradient>
        <LinearGradient colors={[COLORS.surfaceHighlight, COLORS.background]} style={styles.lowerGlass}>
          <Ornament />
          <Text style={styles.lowerOverline}>EVERY SPIN CAN MAKE A DIFFERENCE</Text>
          <View style={styles.tripleSeven}><View style={{ transform: [{ rotate: '-9deg' }] }}><ClassicSlotSymbol id="seven" size={35} /></View><ClassicSlotSymbol id="seven" size={43} /><View style={{ transform: [{ rotate: '9deg' }] }}><ClassicSlotSymbol id="seven" size={35} /></View></View>
          <Text style={styles.lowerTitle}>SMALL SPINS. BIG HEARTS.</Text>
        </LinearGradient>
        <LinearGradient colors={['#DDD6E5', '#81768E', '#C9C0D4']} style={styles.trayFrame}>
          <View style={styles.tray}><View style={styles.trayBack} /><View style={styles.trayRibs}>{Array.from({ length: 22 }, (_, i) => <View key={i} style={styles.trayRib} />)}</View></View>
          <View style={styles.baseLine} />
        </LinearGradient>
      </View>
    </LinearGradient>
    <View style={styles.feet}><View style={styles.foot} /><View style={styles.foot} /></View>
  </View>;
};

function Meter({ label, value, active = false }: { label: string; value: number; active?: boolean }) {
  return <View style={styles.meter}><Text style={styles.meterLabel}>{label}</Text><View style={styles.meterScreen}><Text numberOfLines={1} adjustsFontSizeToFit style={[styles.meterValue, active && { color: COLORS.yellow }]}>{String(value).padStart(3, '0')}</Text></View></View>;
}

const styles = StyleSheet.create({
  machine: { width: CABINET_SIZE.width, alignItems: 'center', ...SHADOWS.dark },
  beaconMount: { height: 36, width: 40, alignItems: 'center', justifyContent: 'flex-end', zIndex: 1 },
  beaconGlow: { position: 'absolute', width: 48, height: 42, top: -3, borderRadius: 22, backgroundColor: 'rgba(189,165,237,0.14)', shadowColor: COLORS.lavender, shadowOpacity: 0.7, shadowRadius: 16, shadowOffset: { width: 0, height: 0 } },
  beaconCap: { width: 30, height: 4, borderTopLeftRadius: 5, borderTopRightRadius: 5, borderWidth: 0.5, borderColor: '#736580' },
  beaconLens: { width: 28, overflow: 'hidden', borderLeftWidth: 1, borderRightWidth: 1, borderColor: '#736580' },
  beaconBand: { height: 12 },
  beaconReflection: { position: 'absolute', left: 4, top: 0, bottom: 0, width: 4, backgroundColor: 'rgba(255,255,255,0.45)' },
  beaconBase: { width: 35, height: 5, borderWidth: 0.5, borderColor: '#62556E' },
  outerFrame: { width: '100%', borderRadius: 11, padding: 5, borderWidth: 1, borderColor: '#756982' },
  gasket: { backgroundColor: CABINET.black, borderRadius: 7, borderWidth: 1, borderColor: COLORS.cardBorder, padding: 4, gap: 5 },
  marquee: { height: 72, justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: CABINET.goldDark, borderRadius: 3, gap: 4, overflow: 'hidden' },
  marqueeEyebrow: { fontSize: 5.3, color: COLORS.textSecondary, letterSpacing: 1.3, marginTop: 2 },
  title: { fontFamily: serif, fontWeight: '700', fontStyle: 'italic', fontSize: 27, color: CABINET.title, letterSpacing: -1, textShadowColor: '#675279', textShadowOffset: { width: 1, height: 2 }, textShadowRadius: 1 },
  titleRule: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  rule: { width: 31, height: 1, backgroundColor: CABINET.goldDark },
  titleCaption: { fontSize: 6, letterSpacing: 3, color: CABINET.gold },
  panelRim: { padding: 2, borderRadius: 2 },
  payTable: { height: 52, backgroundColor: CABINET.glass, paddingHorizontal: 8, paddingTop: 3, justifyContent: 'space-between', paddingBottom: 3 },
  payHeading: { flexDirection: 'row', justifyContent: 'space-between' },
  payHeadingText: { fontSize: 5, letterSpacing: 1.4, color: COLORS.textSecondary, fontWeight: '700' },
  payItems: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  payItem: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  payValue: { fontSize: 8, color: CABINET.title, fontWeight: '700', fontVariant: ['tabular-nums'] },
  pairNote: { color: COLORS.textMuted, fontSize: 4.7, letterSpacing: 0.7, textAlign: 'center' },
  reelRim: { height: 178, padding: 3, borderRadius: 3 },
  reelBay: { flex: 1, backgroundColor: CABINET.glass, borderWidth: 1, borderColor: COLORS.cardBorder, paddingHorizontal: 3, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 3 },
  reelBayWin: { borderColor: COLORS.lavender },
  reels: { flexDirection: 'row', gap: 4 },
  sidePlate: { width: 13, alignItems: 'center', justifyContent: 'center', gap: 2 },
  sideWord: { fontFamily: serif, fontWeight: '700', fontSize: 8, color: CABINET.gold },
  lineArrow: { fontSize: 9, color: CABINET.gold, marginTop: 5 },
  controlDeck: { height: 40, borderWidth: 1, borderColor: '#736580', paddingHorizontal: 7, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderRadius: 3 },
  speaker: { flexDirection: 'row', flexWrap: 'wrap', width: 24, gap: 2 },
  speakerDot: { height: 2, width: 2, backgroundColor: '#594C65', borderRadius: 1 },
  meters: { flexDirection: 'row', gap: 8 },
  meter: { gap: 2 },
  meterLabel: { fontSize: 4.5, color: COLORS.background, fontWeight: '700', letterSpacing: 0.8, textAlign: 'center' },
  meterScreen: { backgroundColor: COLORS.display, borderWidth: 1, borderColor: '#7C6F8B', paddingHorizontal: 4, paddingVertical: 1, minWidth: 53, maxWidth: 72 },
  meterValue: { fontVariant: ['tabular-nums'], color: CABINET.green, fontSize: 12, letterSpacing: 1.5, textAlign: 'right', fontWeight: '700' },
  coinEntry: { alignItems: 'center', gap: 4 },
  coinSlit: { width: 22, height: 5, borderWidth: 1, borderColor: '#7E708C', borderRadius: 2, backgroundColor: COLORS.display },
  coinText: { fontSize: 4.8, color: COLORS.background },
  lowerGlass: { height: 76, borderWidth: 1, borderColor: CABINET.goldDark, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  lowerOverline: { fontSize: 4.8, letterSpacing: 1.2, color: COLORS.textSecondary, marginTop: 4 },
  tripleSeven: { flexDirection: 'row', alignItems: 'center', gap: 1 },
  lowerTitle: { fontFamily: serif, fontWeight: '700', fontSize: 10, color: CABINET.title, letterSpacing: 0.7, marginBottom: 4 },
  trayFrame: { height: 38, borderRadius: 3, paddingHorizontal: 27, paddingTop: 5, paddingBottom: 6, borderWidth: 1, borderColor: '#736580', justifyContent: 'space-between' },
  tray: { height: 23, backgroundColor: COLORS.display, borderWidth: 2, borderTopColor: '#43374F', borderLeftColor: '#655771', borderRightColor: '#655771', borderBottomColor: '#82738E', borderRadius: 2, overflow: 'hidden' },
  trayBack: { height: 13, backgroundColor: '#15101F', borderBottomWidth: 1, borderBottomColor: '#665773' },
  trayRibs: { flexDirection: 'row', justifyContent: 'space-around', paddingHorizontal: 2 },
  trayRib: { width: 2, height: 5, backgroundColor: '#584A66' },
  baseLine: { position: 'absolute', bottom: 2, left: 7, right: 7, height: 1, backgroundColor: '#E9E2F1' },
  feet: { width: '85%', flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 6 },
  foot: { width: 24, height: 4, backgroundColor: COLORS.display, borderBottomLeftRadius: 2, borderBottomRightRadius: 2 },
});

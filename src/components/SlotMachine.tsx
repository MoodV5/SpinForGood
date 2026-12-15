import React from 'react';
import { StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { SlotMarquee } from './SlotMarquee';
import { Text } from './AppText';
import type { SpinResult } from '../services/slotEngine';
import { AwardPanel, CoinBurst, MissSweep, outcomeFor, ResultBanner } from './SpinEffects';
import { SlotReel } from './SlotReel';
import { ClassicSlotSymbol } from './ClassicSlotSymbol';
import { CABINET, CABINET_SIZE, CHROME } from '../constants/cabinetTheme';
import { COLORS, inset, raised } from '../constants/theme';
import { SLOT_SYMBOLS } from '../constants/slotConfig';

interface SlotMachineProps {
  results: number[];
  isSpinning: boolean;
  onReelStopped: (index: number) => void;
  stopped: number[];
  result: SpinResult | null;
  reduced: boolean;
  credits?: number;
  skin: string;
  multipliers: number[];
  speed: number;
  reach: boolean;
  aurora: boolean;
}

function Guide({ right = false, lit }: { right?: boolean; lit: boolean }) {
  return (
    <View style={styles.guide}>
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <React.Fragment key={i}>
          {i === 3 && <View style={[styles.pointer, right && styles.reverse]} />}
          <LinearGradient
            colors={lit ? [COLORS.white, CABINET.yellow, COLORS.orange] : [COLORS.sky, COLORS.indigo]}
            style={styles.lamp}
          />
        </React.Fragment>
      ))}
    </View>
  );
}

function Meter({ label, value }: { label: string; value: number }) {
  return (
    <View style={styles.meter}>
      <Text maxFontSizeMultiplier={1.1} style={styles.meterLabel}>
        {label}
      </Text>
      <Text allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit style={styles.digits}>
        {value.toLocaleString()}
      </Text>
    </View>
  );
}

export const SlotMachine: React.FC<SlotMachineProps> = ({
  results,
  isSpinning,
  onReelStopped,
  stopped,
  result,
  reduced,
  credits = 0,
  skin,
  multipliers,
  speed,
  reach,
  aurora,
}) => {
  const outcome = result && outcomeFor(result);
  const active = Boolean(result?.isWin);
  const lit = active || reach;
  const palette =
    skin === 'gold'
      ? ['#ffe699', '#702535', '#ba7818']
      : skin === 'neon'
        ? ['#49ffd5', '#4a1577', '#b442ff']
        : skin === 'premium'
          ? ['#ff9bdf', '#393897', '#55dcef']
          : null;
  return (
    <View style={styles.machine}>
      <View
        style={styles.beaconMount}
        accessible
        accessibilityLabel={reach ? 'リーチ' : active ? '当選ランプ点灯' : '当選ランプ消灯'}
      >
        {Array.from({ length: 13 }, (_, i) => (
          <LinearGradient
            key={i}
            style={styles.beacon}
            colors={lit ? [COLORS.white, CABINET.yellow, COLORS.orange] : [COLORS.sky, COLORS.indigo, CABINET.enamel]}
          />
        ))}
      </View>
      <LinearGradient
        colors={palette ? ['#ffffff', palette[0], palette[2], palette[1], palette[0]] : CHROME}
        locations={[0, 0.035, 0.12, 0.91, 1]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
        style={styles.frame}
      >
        <View style={[styles.body, palette && { backgroundColor: palette[1] }]}>
          <SlotMarquee lit={lit} tint={palette?.[1]}>
            {reach || outcome ? (
              <View style={styles.banner}>
                {reach ? (
                  <Text maxFontSizeMultiplier={1.1} style={styles.title}>
                    リーチ！
                  </Text>
                ) : (
                  outcome && <ResultBanner outcome={outcome} reduced={reduced} />
                )}
              </View>
            ) : null}
          </SlotMarquee>
          <View style={styles.payItems}>
            {SLOT_SYMBOLS.map((symbol, i) => (
              <View key={symbol.id} style={styles.payItem}>
                <ClassicSlotSymbol id={symbol.id} size={20} />
                <Text numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1.1} style={styles.payValue}>
                  ×{multipliers[i]}
                </Text>
              </View>
            ))}
          </View>
          <View style={[styles.reelBay, lit && styles.winningBay]}>
            <Guide lit={lit} />
            {results.map((targetIndex, index) => (
              <SlotReel
                speed={speed}
                key={index}
                targetIndex={targetIndex}
                isSpinning={isSpinning}
                highlight={
                  (reach && index < 2) || (active && results.some((id, other) => other !== index && id === targetIndex))
                }
                reelIndex={index}
                onStopped={onReelStopped}
                symbolSize={CABINET_SIZE.symbolHeight}
                reelWidth={CABINET_SIZE.reelWidth}
              />
            ))}
            <Guide right lit={lit} />
            {outcome === 'miss' && !reduced && <MissSweep />}
          </View>
          <View
            style={styles.indicators}
            accessible
            accessibilityLabel={isSpinning ? `${stopped.length}列停止` : '中央の横一列で判定'}
          >
            {results.map((_, i) => {
              const done = stopped.includes(i);
              return (
                <View key={i} style={styles.indicator}>
                  <View
                    style={[
                      styles.dot,
                      { backgroundColor: done ? CABINET.yellow : isSpinning ? CABINET.green : CABINET.pink },
                    ]}
                  />
                  <Text allowFontScaling={false} style={styles.stopText}>
                    {done ? 'STOP' : isSpinning ? 'SPIN' : 'READY'}
                  </Text>
                </View>
              );
            })}
          </View>
          <LinearGradient colors={[COLORS.white, COLORS.sky, CABINET.steel]} style={styles.deck}>
            <Meter label="CREDITS" value={credits} />
            <View style={styles.center}>
              {result ? (
                <AwardPanel result={result} reduced={reduced} />
              ) : (
                <Text maxFontSizeMultiplier={1.1} style={styles.ready}>
                  {isSpinning ? '回転中' : '中央ライン'}
                </Text>
              )}
            </View>
            <Meter label="PAID" value={result?.payout ?? 0} />
          </LinearGradient>
        </View>
      </LinearGradient>
      {active && aurora && (
        <Text pointerEvents="none" style={styles.sparkles}>
          ✦ ✧ ★　　　　　 ★ ✧ ✦
        </Text>
      )}
      {!reduced && ((active && aurora) || outcome === 'triple' || outcome === 'seven') && (
        <CoinBurst jackpot={outcome === 'seven'} />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  machine: { width: CABINET_SIZE.width, alignItems: 'center' },
  beaconMount: {
    height: 20,
    width: 192,
    flexDirection: 'row',
    padding: 3,
    gap: 3,
    borderTopLeftRadius: 9,
    borderTopRightRadius: 9,
    backgroundColor: CABINET.recess,
    borderWidth: 2,
    borderColor: COLORS.ice,
  },
  beacon: { flex: 1, borderRadius: 2 },
  frame: { ...raised, width: '100%', borderRadius: 15, padding: 6 },
  body: { ...inset, backgroundColor: CABINET.enamel, padding: 5, gap: 4, borderRadius: 9 },
  banner: {
    backgroundColor: CABINET.recess,
    width: '62%',
    borderColor: CABINET.yellow,
    borderWidth: 2,
    height: 50,
    alignItems: 'center',
    justifyContent: 'center',
    transform: [{ rotate: '-3deg' }],
  },
  title: { fontWeight: '900', fontStyle: 'italic', fontSize: 26, color: CABINET.yellow },
  payItems: { height: 28, flexDirection: 'row', backgroundColor: CABINET.recess, borderRadius: 4 },
  payItem: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  payValue: { fontSize: 12, fontWeight: '800', color: CABINET.cream, flexShrink: 1, fontVariant: ['tabular-nums'] },
  reelBay: {
    height: 206,
    backgroundColor: CABINET.recess,
    borderRadius: 6,
    borderWidth: 3,
    borderColor: CABINET.steel,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  winningBay: { borderColor: CABINET.yellow },
  guide: { width: 12, gap: 7, alignItems: 'center' },
  lamp: { width: 7, height: 20, borderRadius: 3 },
  pointer: {
    borderLeftWidth: 12,
    borderTopWidth: 10,
    borderBottomWidth: 10,
    borderColor: 'transparent',
    borderLeftColor: CABINET.yellow,
  },
  reverse: { transform: [{ rotate: '180deg' }] },
  indicators: { height: 18, flexDirection: 'row', justifyContent: 'center', gap: 4 },
  indicator: {
    width: CABINET_SIZE.reelWidth,
    flexDirection: 'row',
    gap: 5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dot: { width: 7, height: 7, borderRadius: 4 },
  stopText: { fontSize: 11, fontWeight: '800', color: COLORS.ice, letterSpacing: 1 },
  deck: {
    ...raised,
    height: 54,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 5,
    gap: 5,
    borderRadius: 5,
  },
  meter: { flex: 1, gap: 2 },
  meterLabel: { fontSize: 11, color: CABINET.recess, textAlign: 'center', fontWeight: '900', letterSpacing: 1 },
  digits: {
    ...inset,
    backgroundColor: CABINET.recess,
    color: CABINET.green,
    fontSize: 19,
    textAlign: 'right',
    fontWeight: '800',
    paddingHorizontal: 4,
    height: 26,
    fontVariant: ['tabular-nums'],
  },
  center: {
    ...inset,
    width: 108,
    height: 44,
    backgroundColor: CABINET.recess,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 4,
  },
  ready: { color: CABINET.yellow, fontWeight: '800', fontSize: 14 },
  sparkles: { position: 'absolute', top: 6, fontSize: 24, color: CABINET.cream },
});

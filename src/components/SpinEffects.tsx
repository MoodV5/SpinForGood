import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Platform, StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { COLORS } from '../constants/theme';
import { CABINET } from '../constants/cabinetTheme';
import type { SpinResult } from '../services/slotEngine';
import { Text } from './AppText';
import { PixelHeart } from './ArcadeUI';

export function outcomeFor(result: SpinResult) {
  if (!result.isWin) return 'miss';
  if (result.matchCount === 2) return 'pair';
  return result.symbols[0].id === 'seven' ? 'seven' : 'triple';
}

type Outcome = ReturnType<typeof outcomeFor>;
const banners = {
  miss: { title: 'NO MATCH', color: COLORS.ice, duration: 350 },
  pair: { title: 'PAIR', color: COLORS.sky, duration: 520 },
  triple: { title: 'TRIPLE!', color: CABINET.yellow, duration: 650 },
  seven: { title: '777 JACKPOT', color: CABINET.yellow, duration: 800 },
};

function useProgress(duration: number, onFinish?: (done: boolean) => void) {
  const progress = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const animation = Animated.timing(progress, {
      toValue: 1, duration, easing: Easing.linear, useNativeDriver: Platform.OS !== 'web',
    });
    animation.start(({ finished }) => {
      if (finished) onFinish?.(true);
    });
    return () => animation.stop();
  }, [duration, progress, onFinish]);
  return progress;
}

export function ResultBanner({ outcome, reduced }: { outcome: Outcome; reduced: boolean }) {
  const { title, color, duration } = banners[outcome];
  const progress = useProgress(reduced ? 0 : Math.min(duration, 620));
  const scale = progress.interpolate({
    inputRange: [0, 0.45, 0.75, 1], outputRange: [0.6, 1.12, 0.97, 1],
  });
  const translateY = progress.interpolate({ inputRange: [0, 1], outputRange: [-16, 0] });
  const motion = outcome === 'miss' ? { transform: [{ translateY }] } : { transform: [{ scale }] };
  return (
    <Animated.View style={[{maxWidth: '100%'}, !reduced && motion]}>
      <Text style={[styles.banner, { color }]} numberOfLines={1} adjustsFontSizeToFit>{title}</Text>
    </Animated.View>
  );
}

export function AwardPanel({ result, reduced }: { result: SpinResult; reduced: boolean }) {
  const { duration } = banners[outcomeFor(result)];
  const [count, setCount] = useState(0);
  useEffect(() => {
    if (reduced || !result.isWin) return;
    const start = Date.now();
    const timer = setInterval(() => {
      const elapsed = Math.max(0, Math.min(1, (Date.now() - start) / duration));
      setCount(Math.round(result.rawPayout * (1 - (1 - elapsed) ** 2)));
      if (elapsed === 1) clearInterval(timer);
    }, 40);
    return () => clearInterval(timer);
  }, [result, reduced, duration]);
  return (
    <View style={styles.award}>
      {result.isWin ? <>
        <Text allowFontScaling={false} style={styles.caption}>合計配当</Text>
        <Text numberOfLines={1} adjustsFontSizeToFit allowFontScaling={false} style={styles.amount}>
          {(reduced ? result.rawPayout : count).toLocaleString()}
        </Text>
      </> : <Text maxFontSizeMultiplier={1.2} style={styles.miss}>はずれ</Text>}
    </View>
  );
}

export function MissSweep() {
  const progress = useProgress(570);
  const translateY = progress.interpolate({ inputRange: [0, 1], outputRange: [-52, 206] });
  const opacity = progress.interpolate({ inputRange: [0, 0.35, 1], outputRange: [0, 0.5, 0] });
  return (
    <View style={styles.sweepWindow} pointerEvents="none">
      <Animated.View style={{ opacity, transform: [{ translateY }] }}>
        <LinearGradient colors={['transparent', COLORS.indigo, COLORS.sky]} style={styles.sweep} />
      </Animated.View>
    </View>
  );
}

// Sample the flight arc once per particle so the native driver can run it.
function Prize({ index, progress }: { index: number; progress: Animated.Value }) {
  const side = index % 2 === 0 ? -1 : 1;
  const wave = Math.floor(index / 2);
  const delay = wave * 0.032;
  const height = 150 + (wave * 53 % 180);
  const distance = 54 + (wave * 37 % 98);
  const times = Array.from({ length: 13 }, (_, i) => i / 12);
  const translateY = progress.interpolate({
    inputRange: times.map(t => delay + t * 0.58),
    outputRange: times.map(t => 40 * t - 4 * height * t * (1 - t)), extrapolate: 'clamp',
  });
  const translateX = progress.interpolate({
    inputRange: [delay, delay + 0.58], outputRange: [side * 36, side * (36 + distance)], extrapolate: 'clamp',
  });
  const opacity = progress.interpolate({
    inputRange: [delay, delay + 0.04, delay + 0.46, delay + 0.58], outputRange: [0, 1, 1, 0],
  });
  const spin = progress.interpolate({
    inputRange: [delay, delay + 0.58], outputRange: ['0deg', side === 1 ? '540deg' : '-540deg'],
  });
  const heart = wave % 3 === 1;
  return (
    <Animated.View style={[styles.prize, { opacity, transform: [
      { translateX }, { translateY }, { perspective: 300 }, heart ? { rotate: spin } : { rotateY: spin },
    ] }]}>
      {heart ? <PixelHeart size={18} color={CABINET.pink} /> :
        <LinearGradient colors={[CABINET.yellow, COLORS.orange]} style={styles.coin}>
          <Text allowFontScaling={false} style={styles.coinMark}>S</Text>
        </LinearGradient>}
    </Animated.View>
  );
}

export function CoinBurst({ jackpot }: { jackpot: boolean }) {
  const [finished, setFinished] = useState(false);
  const progress = useProgress(jackpot ? 680 : 570, setFinished);
  if (finished) return null;
  return (
    <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
      aria-hidden style={styles.burst}>
      {Array.from({ length: jackpot ? 26 : 14 }, (_, index) =>
        <Prize key={index} index={index} progress={progress} />)}
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    fontSize: 24, fontStyle: 'italic', fontWeight: '900', paddingHorizontal: 6,
    textShadowColor: CABINET.recess, textShadowOffset: { width: 2, height: 3 }, textShadowRadius: 0,
  },
  award: { width: 100, alignItems: 'center', justifyContent: 'center', backgroundColor: CABINET.recess },
  caption: { fontSize: 10, fontWeight: '700', letterSpacing: 1, color: COLORS.ice },
  amount: { fontSize: 20, fontWeight: '900', fontVariant: ['tabular-nums'], color: CABINET.yellow },
  miss: { fontSize: 18, fontWeight: '700', color: COLORS.ice },
  sweepWindow: { ...StyleSheet.absoluteFill, overflow: 'hidden' },
  sweep: { height: 52, borderBottomWidth: 2, borderBottomColor: COLORS.white },
  burst: { position: 'absolute', bottom: 90, height: 1, width: 1, left: '50%' },
  prize: { position: 'absolute', left: -10, top: -10 },
  coin: { width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: '#fff3a6', alignItems: 'center', justifyContent: 'center' },
  coinMark: { fontSize: 12, fontWeight: '900', color: '#794005' },
});

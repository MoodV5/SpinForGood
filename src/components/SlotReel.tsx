// SlotReel: A single animated reel that scrolls through symbols vertically

import React, { useEffect, useRef, useState } from 'react';
import { View, Animated, Easing, Platform, StyleSheet } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { SLOT_SYMBOLS, SYMBOL_SIZE, VISIBLE_SYMBOLS } from '../constants/slotConfig';
import { COLORS } from '../constants/theme';
import { generateStrip } from '../services/slotEngine';
import { ClassicSlotSymbol } from './ClassicSlotSymbol';
import { useReducedMotion } from './ArcadeUI';

import { SoundManager } from '../services/soundManager';

interface SlotReelProps {
  speed: number;
  targetIndex: number;
  highlight: boolean;
  isSpinning: boolean;
  reelIndex: number;
  onStopped: () => void;
  symbolSize?: number;
  reelWidth?: number;
}

export const SlotReel: React.FC<SlotReelProps> = ({ speed, targetIndex, highlight, isSpinning, reelIndex, onStopped, symbolSize = SYMBOL_SIZE, reelWidth = SYMBOL_SIZE + 20 }) => {
  const scrollY = useRef(new Animated.Value(0)).current;
  const reducedMotion = useReducedMotion();
  const [strip, setStrip] = useState<number[]>(() => {
    const initial: number[] = [];
    for (let i = 0; i < VISIBLE_SYMBOLS; i++) {
      initial.push(i === 1 ? targetIndex : (targetIndex + i + 1) % SLOT_SYMBOLS.length);
    }
    return initial;
  });
  const prevSpinningRef = useRef(false);
  useEffect(() => () => { scrollY.stopAnimation(); }, [scrollY]);

  useEffect(() => {
    if (isSpinning && !prevSpinningRef.current) {
      const fast = reducedMotion || speed === 0;
      const newStrip = generateStrip(targetIndex, fast ? VISIBLE_SYMBOLS : undefined);
      setStrip(newStrip);
      scrollY.setValue(0);

      const totalScroll = (newStrip.length - VISIBLE_SYMBOLS) * symbolSize;
      const duration = fast ? 60 + reelIndex * 40 : (1200 + reelIndex * 600) / speed;

      Animated.timing(scrollY, {
        toValue: -totalScroll,
        duration,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: Platform.OS !== 'web',
      }).start(({ finished }) => {
        if (finished) {
          SoundManager.play('stop');
          onStopped();
        }
      });
    }
    prevSpinningRef.current = isSpinning;
  }, [isSpinning, targetIndex]);

  return (
    <View style={styles.reelContainer} accessible
      accessibilityLabel={isSpinning ? `リール${reelIndex + 1}、回転中` : `リール${reelIndex + 1}、${SLOT_SYMBOLS[targetIndex].name}`}>
      <View style={[styles.reelWindow, { width: reelWidth, height: symbolSize * VISIBLE_SYMBOLS }]}>
        <Animated.View
          style={[styles.strip, { transform: [{ translateY: scrollY }] }]}
        >
          {strip.map((symbolIndex, i) => (
            <View key={i} style={[styles.symbolCell, { width: reelWidth - 2, height: symbolSize }]}>
              <ClassicSlotSymbol id={SLOT_SYMBOLS[symbolIndex].id} size={symbolSize * 0.78} />
            </View>
          ))}
        </Animated.View>
        <LinearGradient pointerEvents="none" colors={['rgba(61,79,151,0.24)', 'rgba(255,255,255,0)', 'rgba(61,79,151,0.22)']}
          locations={[0, 0.5, 1]} style={StyleSheet.absoluteFill} />
      </View>

      <View style={[styles.payline, highlight && styles.matched, { top: symbolSize, height: symbolSize }]} pointerEvents="none" />
    </View>
  );
};

const styles = StyleSheet.create({
  reelContainer: {
    position: 'relative',
  },
  reelWindow: {
    overflow: 'hidden',
    backgroundColor: COLORS.white,
    borderRadius: 3,
    borderWidth: 1,
    borderColor: COLORS.indigo,
  },
  strip: {
    flexDirection: 'column',
  },
  symbolCell: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  matched: { borderWidth: 3, borderTopWidth: 3, borderBottomWidth: 3, borderColor: COLORS.gold, backgroundColor: 'rgba(255,215,0,0.16)' },
  payline: {
    position: 'absolute',
    left: 0,
    right: 0,
    borderTopWidth: 1, borderBottomWidth: 1,
    borderColor: COLORS.amber,
    backgroundColor: 'rgba(236,171,55,0.07)',
  },
});

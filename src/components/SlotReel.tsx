// SlotReel: A single animated reel that scrolls through symbols vertically

import React, { useEffect, useRef, useState } from 'react';
import { View, Animated, Easing, Platform, StyleSheet } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { SLOT_SYMBOLS, SYMBOL_SIZE, VISIBLE_SYMBOLS } from '../constants/slotConfig';
import { CABINET } from '../constants/cabinetTheme';
import { generateStrip } from '../services/slotEngine';
import { ClassicSlotSymbol } from './ClassicSlotSymbol';
import { useReducedMotion } from './ArcadeUI';

import { SoundManager } from '../services/soundManager';

interface SlotReelProps {
  targetIndex: number;
  isSpinning: boolean;
  reelIndex: number;
  onStopped: () => void;
  symbolSize?: number;
  reelWidth?: number;
}

export const SlotReel: React.FC<SlotReelProps> = ({ targetIndex, isSpinning, reelIndex, onStopped, symbolSize = SYMBOL_SIZE, reelWidth = SYMBOL_SIZE + 20 }) => {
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
      const newStrip = generateStrip(targetIndex);
      setStrip(newStrip);
      scrollY.setValue(0);

      const totalScroll = (newStrip.length - VISIBLE_SYMBOLS) * symbolSize;
      const duration = reducedMotion ? 100 + reelIndex * 80 : 1200 + reelIndex * 600;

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
        <LinearGradient pointerEvents="none" colors={['rgba(45,34,58,0.24)', 'rgba(247,243,250,0)', 'rgba(45,34,58,0.22)']}
          locations={[0, 0.5, 1]} style={StyleSheet.absoluteFill} />
      </View>

      <View style={[styles.payline, { top: symbolSize * 1.5 }]} pointerEvents="none" />
    </View>
  );
};

const styles = StyleSheet.create({
  reelContainer: {
    position: 'relative',
  },
  reelWindow: {
    overflow: 'hidden',
    backgroundColor: CABINET.paper,
    borderRadius: 3,
    borderWidth: 1,
    borderColor: '#867B93',
  },
  strip: {
    flexDirection: 'column',
  },
  symbolCell: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  payline: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 1,
    backgroundColor: 'rgba(181,26,27,0.32)',
  },
});

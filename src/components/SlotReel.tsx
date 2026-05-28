// SlotReel: A single animated reel that scrolls through symbols vertically

import React, { useEffect, useRef, useState } from 'react';
import { View, Text, Animated, Easing, StyleSheet } from 'react-native';
import { SLOT_SYMBOLS, SYMBOL_SIZE, VISIBLE_SYMBOLS } from '../constants/slotConfig';
import { COLORS } from '../constants/theme';
import { generateStrip } from '../services/slotEngine';

import { SoundManager } from '../services/soundManager';

const WINDOW_HEIGHT = SYMBOL_SIZE * VISIBLE_SYMBOLS;

interface SlotReelProps {
  targetIndex: number;
  isSpinning: boolean;
  reelIndex: number;
  onStopped: () => void;
}

export const SlotReel: React.FC<SlotReelProps> = ({ targetIndex, isSpinning, reelIndex, onStopped }) => {
  const scrollY = useRef(new Animated.Value(0)).current;
  const [strip, setStrip] = useState<number[]>(() => {
    const initial: number[] = [];
    for (let i = 0; i < VISIBLE_SYMBOLS; i++) {
      initial.push(Math.floor(Math.random() * SLOT_SYMBOLS.length));
    }
    return initial;
  });
  const prevSpinningRef = useRef(false);

  useEffect(() => {
    if (isSpinning && !prevSpinningRef.current) {
      const newStrip = generateStrip(targetIndex);
      setStrip(newStrip);
      scrollY.setValue(0);

      const totalScroll = (newStrip.length - VISIBLE_SYMBOLS) * SYMBOL_SIZE;
      const duration = 1200 + reelIndex * 600;

      Animated.timing(scrollY, {
        toValue: -totalScroll,
        duration,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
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
    <View style={styles.reelContainer}>
      <View style={styles.reelWindow}>
        <Animated.View
          style={[styles.strip, { transform: [{ translateY: scrollY }] }]}
        >
          {strip.map((symbolIndex, i) => (
            <View key={i} style={styles.symbolCell}>
              <Text style={styles.symbolEmoji}>
                {SLOT_SYMBOLS[symbolIndex]?.emoji ?? '❓'}
              </Text>
            </View>
          ))}
        </Animated.View>
      </View>

      {/* Payline highlight */}
      <View style={styles.payline} pointerEvents="none" />
    </View>
  );
};

const styles = StyleSheet.create({
  reelContainer: {
    position: 'relative',
  },
  reelWindow: {
    width: SYMBOL_SIZE + 24,
    height: WINDOW_HEIGHT,
    overflow: 'hidden',
    backgroundColor: '#08081A',
    borderRadius: 10,
    borderWidth: 2,
    borderColor: COLORS.goldDark,
  },
  strip: {
    flexDirection: 'column',
  },
  symbolCell: {
    width: SYMBOL_SIZE + 20,
    height: SYMBOL_SIZE,
    justifyContent: 'center',
    alignItems: 'center',
  },
  symbolEmoji: {
    fontSize: 44,
  },
  payline: {
    position: 'absolute',
    top: SYMBOL_SIZE - 2,
    left: -3,
    right: -3,
    height: SYMBOL_SIZE + 4,
    borderWidth: 2,
    borderColor: COLORS.gold,
    borderRadius: 8,
    shadowColor: COLORS.gold,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.8,
    shadowRadius: 10,
    elevation: 10,
  },
});

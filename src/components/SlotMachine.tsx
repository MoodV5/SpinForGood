// SlotMachine: 3 reels in a golden casino-style frame

import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { SlotReel } from './SlotReel';
import { COLORS, SHADOWS } from '../constants/theme';

interface SlotMachineProps {
  results: number[];  // 3 symbol indices
  isSpinning: boolean;
  onReelStopped: () => void;
}

export const SlotMachine: React.FC<SlotMachineProps> = ({ results, isSpinning, onReelStopped }) => {
  return (
    <View style={styles.machine}>
      {/* Top decorative bar */}
      <View style={styles.topBar}>
        <Text style={styles.topBarText}>🎰 JACKPOT 🎰</Text>
      </View>

      {/* Machine frame */}
      <View style={styles.frame}>
        {/* Inner shadow / darkened inset */}
        <View style={styles.innerFrame}>
          <View style={styles.reelsContainer}>
            {[0, 1, 2].map(i => (
              <SlotReel
                key={i}
                targetIndex={results[i]}
                isSpinning={isSpinning}
                reelIndex={i}
                onStopped={onReelStopped}
              />
            ))}
          </View>
        </View>

        {/* Horizontal payline indicator across all reels */}
        <View style={styles.paylineBar} pointerEvents="none" />
      </View>

      {/* Bottom decorative bar */}
      <View style={styles.bottomBar}>
        <View style={styles.light} />
        <View style={[styles.light, { backgroundColor: COLORS.casinoRed }]} />
        <View style={styles.light} />
        <View style={[styles.light, { backgroundColor: COLORS.casinoRed }]} />
        <View style={styles.light} />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  machine: {
    alignItems: 'center',
    marginVertical: 8,
  },
  topBar: {
    backgroundColor: COLORS.surfaceLight,
    paddingVertical: 8,
    paddingHorizontal: 32,
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    borderWidth: 2,
    borderBottomWidth: 0,
    borderColor: COLORS.gold,
    ...SHADOWS.goldSubtle,
  },
  topBarText: {
    color: COLORS.gold,
    fontSize: 18,
    fontWeight: '900',
    letterSpacing: 4,
    textAlign: 'center',
  },
  frame: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    borderTopLeftRadius: 0,
    borderTopRightRadius: 0,
    padding: 16,
    borderWidth: 3,
    borderTopWidth: 2,
    borderColor: COLORS.gold,
    position: 'relative',
    ...SHADOWS.gold,
  },
  innerFrame: {
    backgroundColor: '#0D0B1E',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: COLORS.goldDark,
  },
  reelsContainer: {
    flexDirection: 'row',
    gap: 10,
  },
  paylineBar: {
    position: 'absolute',
    left: 10,
    right: 10,
    top: '50%',
    height: 2,
    backgroundColor: COLORS.gold,
    opacity: 0.3,
  },
  bottomBar: {
    flexDirection: 'row',
    gap: 12,
    paddingVertical: 8,
    paddingHorizontal: 24,
    backgroundColor: COLORS.surfaceLight,
    borderBottomLeftRadius: 12,
    borderBottomRightRadius: 12,
    borderWidth: 2,
    borderTopWidth: 0,
    borderColor: COLORS.gold,
  },
  light: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: COLORS.gold,
    shadowColor: COLORS.gold,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.8,
    shadowRadius: 4,
    elevation: 4,
  },
});

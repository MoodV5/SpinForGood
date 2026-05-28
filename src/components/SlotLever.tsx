import React, { useRef } from 'react';
import { View, Text, Animated, PanResponder, StyleSheet } from 'react-native';
import { COLORS, SHADOWS } from '../constants/theme';
import { SoundManager } from '../services/soundManager';

const LEVER_TOTAL_HEIGHT = 240;
const TRACK_HEIGHT = 180;
const KNOB_SIZE = 48;
const PULL_THRESHOLD = 90;
const MAX_PULL = 140;

interface SlotLeverProps {
  onPull: () => void;
  disabled: boolean;
  onDragStart?: () => void;
  onDragEnd?: () => void;
}

export const SlotLever: React.FC<SlotLeverProps> = ({ onPull, disabled, onDragStart, onDragEnd }) => {
  // Use refs so PanResponder always sees latest values
  const disabledRef = useRef(disabled);
  disabledRef.current = disabled;
  const onPullRef = useRef(onPull);
  onPullRef.current = onPull;
  const onDragStartRef = useRef(onDragStart);
  onDragStartRef.current = onDragStart;
  const onDragEndRef = useRef(onDragEnd);
  onDragEndRef.current = onDragEnd;

  const pullY = useRef(new Animated.Value(0)).current;
  const triggered = useRef(false);

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => !disabledRef.current,
      onMoveShouldSetPanResponder: (_, gs) =>
        !disabledRef.current && Math.abs(gs.dy) > 5,
      onPanResponderGrant: () => {
        triggered.current = false;
        if (onDragStartRef.current) onDragStartRef.current();
      },
      onPanResponderMove: (_, gestureState) => {
        // Only allow downward movement, clamped to MAX_PULL
        const dy = Math.max(0, Math.min(gestureState.dy, MAX_PULL));
        pullY.setValue(dy);
      },
      onPanResponderRelease: (_, gestureState) => {
        if (onDragEndRef.current) onDragEndRef.current();
        if (gestureState.dy >= PULL_THRESHOLD && !disabledRef.current && !triggered.current) {
          triggered.current = true;
          SoundManager.play('lever');

          // Snap to max, brief pause, then spring back (mechanical feel)
          Animated.sequence([
            Animated.timing(pullY, {
              toValue: MAX_PULL,
              duration: 80,
              useNativeDriver: true,
            }),
            Animated.delay(120),
            Animated.spring(pullY, {
              toValue: 0,
              friction: 5,
              tension: 80,
              useNativeDriver: true,
            }),
          ]).start();

          // Fire spin after the snap
          setTimeout(() => {
            onPullRef.current();
          }, 100);
        } else {
          // Didn't pull far enough — spring back
          Animated.spring(pullY, {
            toValue: 0,
            friction: 6,
            tension: 100,
            useNativeDriver: true,
          }).start();
        }
      },
      onPanResponderTerminate: () => {
        if (onDragEndRef.current) onDragEndRef.current();
        Animated.spring(pullY, {
          toValue: 0,
          friction: 6,
          tension: 100,
          useNativeDriver: true,
        }).start();
      },
    }),
  ).current;

  // Visual feedback: knob glows gold when past threshold
  const knobGlow = pullY.interpolate({
    inputRange: [0, PULL_THRESHOLD - 20, PULL_THRESHOLD, MAX_PULL],
    outputRange: [0, 0, 1, 1],
    extrapolate: 'clamp',
  });

  const knobBorderColor = pullY.interpolate({
    inputRange: [0, PULL_THRESHOLD],
    outputRange: [COLORS.casinoRedDark, COLORS.gold],
    extrapolate: 'clamp',
  });

  const armStretch = pullY.interpolate({
    inputRange: [0, MAX_PULL],
    outputRange: [0, MAX_PULL],
    extrapolate: 'clamp',
  });

  return (
    <View style={[styles.leverContainer, disabled && styles.leverDisabled]}>
      {/* Mounting bracket at top */}
      <View style={styles.mountBracket}>
        <View style={styles.mountScrew} />
      </View>

      {/* Track / rail */}
      <View style={styles.track}>
        <View style={styles.trackInner} />

        {/* Track markers */}
        <View style={[styles.trackMarker, { top: '20%' }]} />
        <View style={[styles.trackMarker, { top: '40%' }]} />
        <View style={[styles.trackMarker, { top: '60%' }]} />
        <View style={[styles.trackMarker, styles.trackMarkerActive, { top: '75%' }]} />
      </View>

      {/* Lever arm (stretches with pull) */}
      <Animated.View
        style={[
          styles.arm,
          { transform: [{ translateY: armStretch }] },
        ]}
      >
        {/* Connecting rod */}
        <View style={styles.rod} />

        {/* Knob / handle ball */}
        <Animated.View
          style={[
            styles.knob,
            {
              borderColor: knobBorderColor,
              shadowOpacity: knobGlow,
            },
          ]}
          {...panResponder.panHandlers}
        >
          <View style={styles.knobInner}>
            <View style={styles.knobHighlight} />
          </View>
          {!disabled && (
            <Text style={styles.pullHint}>↓</Text>
          )}
        </Animated.View>
      </Animated.View>

      {/* Base plate */}
      <View style={styles.basePlate}>
        <View style={styles.baseInner} />
      </View>

      {/* Label */}
      {!disabled && (
        <Text style={styles.pullLabel}>PULL</Text>
      )}
      {disabled && (
        <Text style={styles.spinningLabel}>...</Text>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  leverContainer: {
    alignItems: 'center',
    width: 56,
    height: LEVER_TOTAL_HEIGHT,
    justifyContent: 'flex-start',
  },
  leverDisabled: {
    opacity: 0.6,
  },

  // Mount bracket
  mountBracket: {
    width: 36,
    height: 16,
    backgroundColor: COLORS.goldDark,
    borderTopLeftRadius: 6,
    borderTopRightRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: COLORS.gold,
    borderBottomWidth: 0,
  },
  mountScrew: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: COLORS.surfaceLight,
    borderWidth: 1,
    borderColor: COLORS.goldMuted,
  },

  // Track
  track: {
    width: 20,
    height: TRACK_HEIGHT,
    backgroundColor: '#2A2745',
    borderRadius: 4,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.goldDark,
    position: 'relative',
    zIndex: 0,
  },
  trackInner: {
    width: 6,
    height: '100%',
    backgroundColor: '#1A1730',
    borderRadius: 3,
  },
  trackMarker: {
    position: 'absolute',
    left: 2,
    right: 2,
    height: 2,
    backgroundColor: COLORS.surfaceHighlight,
    borderRadius: 1,
  },
  trackMarkerActive: {
    backgroundColor: COLORS.casinoRed,
    height: 3,
    shadowColor: COLORS.casinoRed,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.8,
    shadowRadius: 4,
    elevation: 4,
  },

  // Arm (moves with pull)
  arm: {
    position: 'absolute',
    top: 10,
    alignItems: 'center',
    zIndex: 10,
  },
  rod: {
    width: 8,
    height: 20,
    backgroundColor: '#888',
    borderRadius: 2,
    borderWidth: 1,
    borderColor: '#999',
  },

  // Knob / handle
  knob: {
    width: KNOB_SIZE,
    height: KNOB_SIZE,
    borderRadius: KNOB_SIZE / 2,
    backgroundColor: COLORS.casinoRed,
    borderWidth: 3,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: COLORS.gold,
    shadowOffset: { width: 0, height: 0 },
    shadowRadius: 12,
    elevation: 10,
  },
  knobInner: {
    width: KNOB_SIZE - 16,
    height: KNOB_SIZE - 16,
    borderRadius: (KNOB_SIZE - 16) / 2,
    backgroundColor: COLORS.casinoRedLight,
    overflow: 'hidden',
  },
  knobHighlight: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: 'rgba(255,255,255,0.35)',
    marginTop: 3,
    marginLeft: 4,
  },
  pullHint: {
    position: 'absolute',
    bottom: -18,
    fontSize: 14,
    color: COLORS.gold,
    fontWeight: '800',
  },

  // Base plate
  basePlate: {
    position: 'absolute',
    bottom: 24,
    width: 36,
    height: 14,
    backgroundColor: COLORS.goldDark,
    borderBottomLeftRadius: 6,
    borderBottomRightRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: COLORS.gold,
    borderTopWidth: 0,
  },
  baseInner: {
    width: 20,
    height: 4,
    borderRadius: 2,
    backgroundColor: COLORS.goldMuted,
  },

  // Labels
  pullLabel: {
    position: 'absolute',
    bottom: 2,
    fontSize: 10,
    fontWeight: '800',
    color: COLORS.goldMuted,
    letterSpacing: 2,
  },
  spinningLabel: {
    position: 'absolute',
    bottom: 2,
    fontSize: 10,
    fontWeight: '800',
    color: COLORS.textMuted,
    letterSpacing: 2,
  },
});

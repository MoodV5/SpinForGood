import { Text } from './AppText';
import React, { useEffect, useRef } from 'react';
import { Animated, PanResponder, Platform, StyleSheet, View, type ViewStyle } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { COLORS } from '../constants/theme';
import { CHROME } from '../constants/cabinetTheme';
import { SoundManager } from '../services/soundManager';
import { useReducedMotion } from './ArcadeUI';

const PULL_THRESHOLD = 44;
const MAX_PULL = 80;
const NATIVE_DRIVER = Platform.OS !== 'web';
// Browsers decide whether to pan at touch-down, before scrollEnabled updates.
const touchStyle: ViewStyle & { touchAction?: string } = Platform.OS === 'web' ? { touchAction: 'none' } : {};

interface SlotLeverProps {
  onPull: () => void;
  disabled: boolean;
  onDragStart?: () => void;
  onDragEnd?: () => void;
}

export const SlotLever: React.FC<SlotLeverProps> = ({ onPull, disabled, onDragStart, onDragEnd }) => {
  const latest = useRef({ onPull, disabled, onDragStart, onDragEnd });
  latest.current = { onPull, disabled, onDragStart, onDragEnd };
  const reduced = useReducedMotion();
  const reducedRef = useRef(reduced);
  reducedRef.current = reduced;
  const pullY = useRef(new Animated.Value(0)).current;
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const triggered = useRef(false);
  const dragging = useRef(false);
  const beginDrag = () => {
    if (latest.current.disabled || dragging.current) return;
    dragging.current = true;
    latest.current.onDragStart?.();
  };
  const endDrag = () => {
    if (!dragging.current) return;
    dragging.current = false;
    latest.current.onDragEnd?.();
  };
  useEffect(() => () => { clearTimeout(timer.current); pullY.stopAnimation(); endDrag(); }, [pullY]);

  const returnLever = () => {
    if (reducedRef.current) { pullY.setValue(0); return; }
    Animated.spring(pullY, { toValue: 0, friction: 6, tension: 85, useNativeDriver: NATIVE_DRIVER }).start();
  };
  const panResponder = useRef(PanResponder.create({
    onStartShouldSetPanResponderCapture: () => !latest.current.disabled,
    onStartShouldSetPanResponder: () => !latest.current.disabled,
    onMoveShouldSetPanResponder: (_, gesture) => !latest.current.disabled && Math.abs(gesture.dy) > 4,
    onPanResponderGrant: () => { triggered.current = false; pullY.stopAnimation(); beginDrag(); },
    onPanResponderMove: (_, gesture) => { pullY.setValue(Math.max(0, Math.min(gesture.dy, MAX_PULL))); },
    onPanResponderRelease: (_, gesture) => {
      endDrag();
      if (gesture.dy < PULL_THRESHOLD || latest.current.disabled || triggered.current) { returnLever(); return; }
      triggered.current = true;
      SoundManager.play('lever');
      clearTimeout(timer.current);
      if (reducedRef.current) {
        pullY.setValue(0);
        latest.current.onPull();
        return;
      }
      Animated.sequence([
        Animated.timing(pullY, { toValue: MAX_PULL, duration: 70, useNativeDriver: NATIVE_DRIVER }),
        Animated.delay(90),
        Animated.spring(pullY, { toValue: 0, friction: 5, tension: 80, useNativeDriver: NATIVE_DRIVER }),
      ]).start();
      timer.current = setTimeout(() => { if (!latest.current.disabled) latest.current.onPull(); }, 90);
    },
    // Keep the gesture on the lever if an ancestor tries to start scrolling.
    onPanResponderTerminationRequest: () => false,
    onShouldBlockNativeResponder: () => true,
    onPanResponderTerminate: () => { endDrag(); returnLever(); },
  })).current;

  const rodShift = pullY.interpolate({ inputRange: [0, MAX_PULL], outputRange: [0, MAX_PULL / 2] });
  const rodScale = pullY.interpolate({ inputRange: [0, MAX_PULL], outputRange: [1, (120 - MAX_PULL) / 120] });
  const glow = pullY.interpolate({ inputRange: [0, PULL_THRESHOLD, MAX_PULL], outputRange: [0, 0.7, 1], extrapolate: 'clamp' });

  return <View style={[styles.container, disabled && { opacity: 0.65 }]}>
    <View style={styles.mountArm} />
    <LinearGradient colors={[...CHROME]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.pivotFrame}>
      <View style={styles.pivot}><View style={styles.pivotScrew} /></View>
    </LinearGradient>
    <Animated.View pointerEvents="none" style={[styles.rod, { transform: [{ translateY: rodShift }, { scaleY: rodScale }] }]}>
      <LinearGradient colors={['#3C3446', '#93889F', '#E7E1ED', '#554A61']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={StyleSheet.absoluteFill} />
    </Animated.View>
    <Animated.View style={[styles.handleTarget, touchStyle, { transform: [{ translateY: pullY }] }]}
      accessible accessibilityRole="button" accessibilityLabel="レバーを引いてスピン" accessibilityState={{ disabled }}
      accessibilityActions={[{ name: 'activate', label: 'スピンする' }]}
      onAccessibilityAction={event => { if (event.nativeEvent.actionName === 'activate' && !latest.current.disabled) latest.current.onPull(); }}
      onTouchStart={beginDrag}
      onTouchEnd={event => { if (event.nativeEvent.touches.length === 0) endDrag(); }}
      onTouchCancel={() => { endDrag(); returnLever(); }}
      {...panResponder.panHandlers}>
      <Animated.View pointerEvents="none" style={[styles.knobGlow, { opacity: glow }]} />
      <LinearGradient colors={['#FF6C55', '#ED292B', '#BB101C', '#720B14']} start={{ x: 0.15, y: 0 }} end={{ x: 0.8, y: 1 }} style={styles.knob}>
        <View style={styles.reflection} /><View style={styles.reflectionSmall} />
      </LinearGradient>
    </Animated.View>
    <Text style={styles.label}>{disabled ? 'WAIT' : 'PULL ↓'}</Text>
  </View>;
};

const styles = StyleSheet.create({
  container: { width: 62, height: 196, alignItems: 'center' },
  mountArm: { position: 'absolute', top: 148, left: -6, height: 14, width: 37, borderTopWidth: 2, borderBottomWidth: 2, borderColor: '#A79BB4', backgroundColor: '#494052' },
  pivotFrame: { position: 'absolute', top: 143, left: 14, width: 34, height: 34, padding: 4, borderRadius: 17, borderWidth: 1, borderColor: '#60536E' },
  pivot: { flex: 1, borderRadius: 13, backgroundColor: COLORS.surfaceHighlight, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#9283A1' },
  pivotScrew: { height: 8, width: 8, borderRadius: 4, backgroundColor: '#ADA2B8', borderWidth: 1, borderColor: '#60536E' },
  rod: { position: 'absolute', top: 40, left: 26, height: 120, width: 10, borderWidth: 1, borderColor: '#51445E', borderRadius: 4, overflow: 'hidden' },
  handleTarget: { position: 'absolute', top: 0, left: 0, width: 62, height: 62, alignItems: 'center', justifyContent: 'center' },
  knob: { width: 40, height: 40, borderRadius: 20, borderWidth: 1, borderColor: '#690B14', shadowColor: '#000', shadowOpacity: 0.5, shadowOffset: { width: 2, height: 4 }, shadowRadius: 5, elevation: 4, overflow: 'hidden' },
  knobGlow: { position: 'absolute', width: 48, height: 48, borderRadius: 24, backgroundColor: 'rgba(255,58,52,0.2)', shadowColor: '#FF4D46', shadowOpacity: 0.6, shadowRadius: 12, shadowOffset: { width: 0, height: 0 } },
  reflection: { position: 'absolute', top: 5, left: 7, width: 14, height: 9, borderRadius: 8, backgroundColor: 'rgba(255,255,255,0.72)', transform: [{ rotate: '-32deg' }] },
  reflectionSmall: { position: 'absolute', top: 14, left: 6, width: 4, height: 5, borderRadius: 3, backgroundColor: 'rgba(255,235,215,0.4)' },
  label: { position: 'absolute', top: 183, color: COLORS.textSecondary, fontSize: 8, letterSpacing: 1, fontWeight: '700' },
});

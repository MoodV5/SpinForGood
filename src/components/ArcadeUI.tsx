import { Text } from './AppText';
import React, { useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo, Animated, Platform, Pressable, ScrollView, StyleSheet, View,
  type StyleProp, type ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import Svg, { Rect } from 'react-native-svg';
import { COLORS, CONTENT_WIDTH, GRADIENTS, SHADOWS } from '../constants/theme';

export function useReducedMotion() {
  const [reduced, setReduced] = useState(true);
  useEffect(() => {
    let active = true;
    AccessibilityInfo.isReduceMotionEnabled().then(value => { if (active) setReduced(value); }).catch(() => {});
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduced);
    return () => { active = false; subscription.remove(); };
  }, []);
  return reduced;
}

export function useArcadePulse(active = true) {
  const opacity = useRef(new Animated.Value(1)).current;
  const reduced = useReducedMotion();
  useEffect(() => {
    opacity.setValue(1);
    if (!active || reduced) return;
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(opacity, { toValue: 0.45, duration: 1100, useNativeDriver: Platform.OS !== 'web' }),
      Animated.timing(opacity, { toValue: 1, duration: 1100, useNativeDriver: Platform.OS !== 'web' }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [active, reduced, opacity]);
  return opacity;
}

export function PixelHeart({ size = 32, color = COLORS.mint }: { size?: number; color?: string }) {
  const rows = ['01100110', '11111111', '11111111', '11111111', '01111110', '00111100', '00011000'];
  return (
    <Svg width={size} height={size} viewBox="0 0 8 8" pointerEvents="none">
      {rows.flatMap((row, y) => [...row].map((cell, x) => cell === '1'
        ? <Rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} fill={color} /> : null))}
    </Svg>
  );
}

export function ArcadeScreen({ children, footer, scrollEnabled = true, bottomInset = false, canCancelContentTouches = true }: {
  children: React.ReactNode; footer?: React.ReactNode; scrollEnabled?: boolean; bottomInset?: boolean; canCancelContentTouches?: boolean;
}) {
  return (
    <LinearGradient colors={[...GRADIENTS.background]} style={styles.fill}>
      <SafeAreaView style={styles.fill} edges={bottomInset ? ['top', 'bottom', 'left', 'right'] : ['top', 'left', 'right']}>
        <ScrollView showsVerticalScrollIndicator={false} scrollEnabled={scrollEnabled} canCancelContentTouches={canCancelContentTouches}
          contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <View style={styles.content}>{children}</View>
        </ScrollView>
        {footer && <View style={styles.footer}><View style={styles.footerInner}>{footer}</View></View>}
      </SafeAreaView>
    </LinearGradient>
  );
}

export function ArcadeHeader({ coins, onBack, disabled }: { coins: number; onBack?: () => void; disabled?: boolean }) {
  return (
    <View style={styles.header}>
      {onBack ? (
        <Pressable accessibilityRole="button" accessibilityLabel="支援先の選択に戻る" disabled={disabled}
          onPress={onBack} style={({ pressed }) => [styles.back, pressed && { opacity: 0.6 }]}>
          <Ionicons name="arrow-back" size={22} color={COLORS.textPrimary} />
        </Pressable>
      ) : <View style={styles.logo}><PixelHeart size={23} /><Text style={styles.wordmark}>SpinForGood<Text style={{ color: COLORS.mint }}>.</Text></Text></View>}
      {onBack && <Text style={styles.gameWordmark}>SPIN FOR GOOD</Text>}
      <View style={styles.credits} accessible accessibilityLabel={`所持コイン ${coins.toLocaleString()}`}>
        <View style={styles.coin}><Text style={styles.coinLetter}>S</Text></View>
        <Text style={styles.creditNumber}>{coins.toLocaleString()}</Text>
      </View>
    </View>
  );
}

export function Eyebrow({ children, color = COLORS.lavender }: { children: React.ReactNode; color?: string }) {
  return <Text style={[styles.eyebrow, { color }]}>{children}</Text>;
}

export function SectionHeading({ index, title, aside }: { index: string; title: string; aside?: string }) {
  return <View style={styles.sectionHeading}>
    <View style={styles.sectionLabel}><Text style={styles.index}>{index}</Text><Text style={styles.sectionTitle}>{title}</Text></View>
    {aside && <Text style={styles.aside}>{aside}</Text>}
  </View>;
}

export function ArcadeButton({ title, subtitle, onPress, disabled = false, icon = 'arrow-forward', style }: {
  title: string; subtitle?: string; onPress: () => void; disabled?: boolean;
  icon?: React.ComponentProps<typeof Ionicons>['name']; style?: StyleProp<ViewStyle>;
}) {
  return <Pressable accessibilityRole="button" accessibilityState={{ disabled }} disabled={disabled} onPress={onPress}
    style={({ pressed }) => [styles.button, style, disabled && styles.disabled, pressed && styles.buttonPressed]}>
    <View style={{ flex: 1 }}><Text style={styles.buttonTitle}>{title}</Text>{subtitle && <Text style={styles.buttonSubtitle}>{subtitle}</Text>}</View>
    <Ionicons name={icon} size={23} color={COLORS.display} />
  </Pressable>;
}

export function CabinetDisplay({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.cabinet, style]}>
    <View style={styles.rail} pointerEvents="none">{Array.from({ length: 22 }, (_, i) => <View key={i}
      style={[styles.railLight, { backgroundColor: [COLORS.pink, COLORS.mint, COLORS.yellow, COLORS.lavender][i % 4] }]} />)}</View>
    <View style={styles.glass}>{children}<Scanlines /></View>
    <View style={styles.rail} pointerEvents="none">{Array.from({ length: 22 }, (_, i) => <View key={i}
      style={[styles.railLight, { backgroundColor: [COLORS.lavender, COLORS.yellow, COLORS.mint, COLORS.pink][i % 4] }]} />)}</View>
  </View>;
}

export function Scanlines() {
  return <View pointerEvents="none" style={[StyleSheet.absoluteFill, { overflow: 'hidden' }]}>
    {Array.from({ length: 90 }, (_, i) => <View key={i} style={[styles.scanline, { top: i * 6 }]} />)}
    <LinearGradient colors={['rgba(189,165,237,0.06)', 'transparent', 'rgba(0,0,0,0.16)']} style={StyleSheet.absoluteFill} />
  </View>;
}

export function StatusLight({ label = 'READY TO PLAY' }: { label?: string }) {
  const opacity = useArcadePulse();
  return <View style={styles.status}><Animated.View style={[styles.statusDot, { opacity }]} /><Text style={styles.statusText}>{label}</Text></View>;
}

export const arcadeStyles = StyleSheet.create({
  title: { fontSize: 40, lineHeight: 46, fontWeight: '700', color: COLORS.textPrimary, letterSpacing: -1.5 },
  body: { fontSize: 16, lineHeight: 26, color: COLORS.textSecondary },
  note: { fontSize: 12, lineHeight: 20, color: COLORS.textMuted },
  panel: { backgroundColor: COLORS.surface, borderRadius: 16, borderWidth: 1, borderColor: COLORS.cardBorder, padding: 20, ...SHADOWS.dark },
});

const styles = StyleSheet.create({
  fill: { flex: 1 },
  scroll: { flexGrow: 1, paddingHorizontal: 24, paddingBottom: 32 },
  content: { width: '100%', maxWidth: CONTENT_WIDTH, alignSelf: 'center' },
  footer: { backgroundColor: COLORS.background, borderTopWidth: 1, borderTopColor: COLORS.divider, paddingHorizontal: 24, paddingVertical: 16 },
  footerInner: { width: '100%', maxWidth: CONTENT_WIDTH, alignSelf: 'center', gap: 12 },
  header: { minHeight: 64, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginBottom: 24 },
  logo: { flexDirection: 'row', alignItems: 'center', gap: 9, flexShrink: 1 },
  wordmark: { fontSize: 17, color: COLORS.textPrimary, fontWeight: '700', letterSpacing: -0.4 },
  gameWordmark: { fontSize: 12, color: COLORS.textPrimary, fontWeight: '700', letterSpacing: 0.7, flexShrink: 1 },
  credits: { flexDirection: 'row', gap: 8, alignItems: 'center', paddingVertical: 8, paddingHorizontal: 12, backgroundColor: COLORS.display, borderWidth: 1, borderColor: COLORS.cardBorder, borderRadius: 8 },
  creditNumber: { color: COLORS.yellow, fontSize: 14, fontWeight: '700', fontVariant: ['tabular-nums'] },
  coin: { width: 17, height: 17, borderRadius: 9, borderWidth: 1.5, borderColor: COLORS.yellow, alignItems: 'center', justifyContent: 'center' },
  coinLetter: { color: COLORS.yellow, fontSize: 10, fontWeight: '700' },
  back: { minHeight: 44, minWidth: 44, justifyContent: 'center', alignItems: 'center', backgroundColor: COLORS.surface, borderRadius: 8, borderWidth: 1, borderColor: COLORS.cardBorder },
  eyebrow: { fontSize: 10, letterSpacing: 2.5, fontWeight: '700', lineHeight: 16, marginBottom: 12 },
  sectionHeading: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginTop: 32, marginBottom: 16 },
  sectionLabel: { flexDirection: 'row', alignItems: 'center', gap: 10, flexShrink: 1 },
  index: { color: COLORS.mint, fontSize: 10, letterSpacing: 1, fontWeight: '700', borderWidth: 1, borderColor: COLORS.cardBorder, padding: 5, borderRadius: 4 },
  sectionTitle: { color: COLORS.textPrimary, fontSize: 18, fontWeight: '700', flexShrink: 1 },
  aside: { fontSize: 11, color: COLORS.textMuted },
  button: { minHeight: 58, paddingVertical: 14, paddingHorizontal: 20, backgroundColor: COLORS.yellow, borderRadius: 8, borderBottomWidth: 4, borderBottomColor: COLORS.goldDark, flexDirection: 'row', alignItems: 'center', gap: 12, ...SHADOWS.gold },
  buttonPressed: { transform: [{ translateY: 3 }], borderBottomWidth: 1 },
  disabled: { opacity: 0.55 },
  buttonTitle: { fontSize: 16, fontWeight: '700', color: COLORS.display, letterSpacing: 0.5 },
  buttonSubtitle: { fontSize: 11, color: '#4E421D', marginTop: 3 },
  cabinet: { flexDirection: 'row', backgroundColor: COLORS.surfaceHighlight, padding: 8, gap: 8, borderRadius: 16, borderWidth: 1, borderTopWidth: 2, borderColor: COLORS.cardBorder, ...SHADOWS.dark },
  rail: { width: 4, justifyContent: 'space-between', paddingVertical: 4, overflow: 'hidden' },
  railLight: { height: 3, width: 4, opacity: 0.7, marginVertical: 2 },
  glass: { flex: 1, backgroundColor: COLORS.display, borderRadius: 12, borderWidth: 2, borderColor: COLORS.cardBorder, overflow: 'hidden' },
  scanline: { position: 'absolute', left: 0, right: 0, height: 1, backgroundColor: 'rgba(0,0,0,0.18)' },
  status: { flexDirection: 'row', gap: 7, alignItems: 'center' },
  statusDot: { height: 5, width: 5, backgroundColor: COLORS.mint, shadowColor: COLORS.mint, shadowOpacity: 0.7, shadowRadius: 5, shadowOffset: { width: 0, height: 0 } },
  statusText: { fontSize: 9, letterSpacing: 1.5, fontWeight: '700', color: COLORS.mint },
});

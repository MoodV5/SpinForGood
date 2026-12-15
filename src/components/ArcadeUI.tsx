import { usePreferences } from '../context/Preferences';
import { Text } from './AppText';
import React, { useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo, Animated, Image, Platform, Pressable, ScrollView, StyleSheet, View,
  type StyleProp, type ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import Svg, { Rect, Path, Circle } from 'react-native-svg';
import { COLORS, CONTENT_WIDTH, raised, inset } from '../constants/theme';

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

export function PixelHeart({ size = 32, color = COLORS.red }: { size?: number; color?: string }) {
  const rows = ['01100110', '11111111', '11111111', '11111111', '01111110', '00111100', '00011000'];
  return (
    <Svg width={size} height={size} viewBox="0 0 8 8" pointerEvents="none">
      {rows.flatMap((row, y) => [...row].map((cell, x) => cell === '1'
        ? <Rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} fill={color} /> : null))}
    </Svg>
  );
}

export function ArcadeScreen({ children, footer, scrollRef, scrollEnabled = true, bottomInset = false, canCancelContentTouches = true }: {
  scrollRef?: React.Ref<React.ComponentRef<typeof ScrollView>>;
  children: React.ReactNode; footer?: React.ReactNode; scrollEnabled?: boolean; bottomInset?: boolean; canCancelContentTouches?: boolean;
}) {
  const { prefs } = usePreferences();
  return (
    <View style={styles.fill}>
      <SafeAreaView style={styles.fill} edges={bottomInset ? ['top', 'bottom', 'left', 'right'] : ['top', 'left', 'right']}>
        <ScrollView ref={scrollRef} showsVerticalScrollIndicator={false} scrollEnabled={scrollEnabled} canCancelContentTouches={canCancelContentTouches}
          contentContainerStyle={[styles.scroll, prefs.dark && { backgroundColor: "#101830" }]} keyboardShouldPersistTaps="handled">
          <View style={styles.content}>{children}</View>
        </ScrollView>
        {footer && <View style={styles.footer}><Grille /><View style={styles.footerInner}>{footer}</View></View>}
      </SafeAreaView>
    </View>
  );
}

export function Grille() {
  return <Image pointerEvents="none" accessible={false} source={require("../../assets/chrome-dots.png")}
    resizeMode="repeat" style={[StyleSheet.absoluteFill, { width: "100%", height: "100%" }]} />;
}

export function ArcadeHeader({ coins, onBack, disabled }: { coins: number; onBack?: () => void; disabled?: boolean }) {
  return (
    <View style={styles.header}>
      <Grille />
      {onBack ? (
        <Pressable accessibilityRole="button" accessibilityLabel="支援先の選択に戻る" disabled={disabled}
          onPress={onBack} style={({ pressed }) => [styles.back, pressed && { opacity: 0.6 }]}>
          <Ionicons name="arrow-back" size={22} color={COLORS.white} />
        </Pressable>
      ) : <View style={styles.logo}><PixelHeart size={23} /><Text style={styles.wordmark}>SpinForGood<Text style={{ color: COLORS.red }}>.</Text></Text></View>}
      {onBack && <Text style={styles.gameWordmark}>SPIN FOR GOOD</Text>}
      <View style={styles.credits} accessible accessibilityLabel={`所持コイン ${coins.toLocaleString()}`}>
        <View style={styles.coin}><Text style={styles.coinLetter}>S</Text></View>
        <Text style={styles.creditNumber}>{coins.toLocaleString()}</Text>
      </View>
    </View>
  );
}

export function Eyebrow({ children, color = COLORS.carbon }: { children: React.ReactNode; color?: string }) {
  return <Text style={[styles.eyebrow, { color }]}>{children}</Text>;
}

export function SectionHeading({ title, aside }: { title: string; aside?: string }) {
  const {prefs} = usePreferences();
  const ink = prefs.dark ? {color:COLORS.white}:undefined;
  return <View style={[styles.sectionHeading,prefs.dark && {backgroundColor:'#2b3f6a'}]}>
    <View style={styles.sectionLabel}><Ionicons name="grid" color={prefs.dark?COLORS.amber:COLORS.indigo} size={16} /><Text style={[styles.sectionTitle,ink]}>{title}</Text></View>
    {aside && <Text style={[styles.aside,ink]}>{aside}</Text>}
  </View>;
}

export function ArcadeButton({ title, subtitle, onPress, disabled = false, icon = 'arrow-forward', style }: {
  title: string; subtitle?: string; onPress: () => void; disabled?: boolean;
  icon?: React.ComponentProps<typeof Ionicons>['name']; style?: StyleProp<ViewStyle>;
}) {
  return <Pressable accessibilityRole="button" accessibilityState={{ disabled }} disabled={disabled} onPress={onPress}
    style={({ pressed }) => [styles.button, style, disabled && styles.disabled, pressed && styles.buttonPressed]}>
    <View style={{ flex: 1 }}><Text style={styles.buttonTitle}>{title}</Text>{subtitle && <Text style={styles.buttonSubtitle}>{subtitle}</Text>}</View>
    <View style={styles.arrow}><Ionicons name={icon} size={18} color={COLORS.carbon} /></View>
  </Pressable>;
}

export function CabinetDisplay({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.cabinet, style]}>
    <Svg pointerEvents="none" width="100%" height="100%" viewBox="0 0 360 160" preserveAspectRatio="xMidYMid slice" style={StyleSheet.absoluteFill}>
      <Path d="M0 10H56L92 46H162L200 8H258L277 27H360 M0 18H52L88 54H166L204 16H254L273 35H360 M0 148H40L76 112H132 M360 130H298L277 109H239L190 158H148 M360 138H294L273 117H243L200 160 M330 0V53L353 76V94" fill="none" stroke={COLORS.sky} opacity={0.23} strokeWidth={2} />
      <Circle cx={132} cy={112} r={4} fill={COLORS.sky} opacity={0.35} />
      <Circle cx={353} cy={94} r={4} fill={COLORS.sky} opacity={0.35} />
    </Svg>
    {children}
    <View pointerEvents="none" style={styles.cut} />
  </View>;
}

export function StatusLight({ label = 'READY TO PLAY', color = COLORS.carbon }: { label?: string; color?: string }) {
  const opacity = useArcadePulse();
  return <View style={styles.status}><Animated.View style={[styles.statusDot, { opacity, backgroundColor: color }]} /><Text style={[styles.statusText, { color }]}>{label}</Text></View>;
}


export const arcadeStyles = StyleSheet.create({
  title: { fontSize: 32, lineHeight: 40, fontWeight: '900', color: COLORS.white, textShadowColor: COLORS.carbon, textShadowOffset: { width: 2, height: 3 }, textShadowRadius: 0 },
  body: { fontSize: 14, lineHeight: 21, color: COLORS.carbon },
  note: { fontSize: 12, lineHeight: 18, color: COLORS.carbon },
  panel: { ...raised, backgroundColor: COLORS.platinum, borderRadius: 6, padding: 16 },
});

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: COLORS.carbon },
  scroll: { flexGrow: 1, backgroundColor: COLORS.canvas, paddingHorizontal: 16, paddingBottom: 24 },
  content: { width: '100%', maxWidth: CONTENT_WIDTH, alignSelf: 'center' },
  footer: { backgroundColor: COLORS.carbon, borderTopWidth: 2, borderTopColor: COLORS.sky, paddingHorizontal: 16, paddingVertical: 10 },
  footerInner: { width: '100%', maxWidth: CONTENT_WIDTH, alignSelf: 'center', gap: 8 },
  header: { backgroundColor: COLORS.carbon, marginHorizontal: -16, paddingHorizontal: 16, minHeight: 60, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 12, borderBottomColor: COLORS.sky, borderBottomWidth: 3 },
  logo: { flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1, backgroundColor: COLORS.white, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20 },
  wordmark: { fontSize: 19, color: COLORS.carbon, fontWeight: '900', fontStyle: 'italic', letterSpacing: -0.6, flexShrink: 1 },
  gameWordmark: { fontSize: 13, color: COLORS.amber, fontWeight: '800', letterSpacing: 0.5, flexShrink: 1 },
  credits: { ...inset, flexDirection: 'row', gap: 6, alignItems: 'center', paddingVertical: 6, paddingHorizontal: 8, backgroundColor: COLORS.carbon, borderRadius: 4 },
  creditNumber: { color: COLORS.white, fontSize: 15, fontWeight: '700', fontVariant: ['tabular-nums'] },
  coin: { width: 18, height: 18, borderRadius: 9, backgroundColor: COLORS.amber, alignItems: 'center', justifyContent: 'center' },
  coinLetter: { color: COLORS.carbon, fontSize: 11, fontWeight: '900' },
  back: { ...raised, minHeight: 44, minWidth: 44, justifyContent: 'center', alignItems: 'center', backgroundColor: COLORS.indigo, borderRadius: 4 },
  eyebrow: { fontSize: 11, letterSpacing: 0.5, fontWeight: '800', lineHeight: 16, marginBottom: 8 },
  sectionHeading: { ...raised, backgroundColor: COLORS.sky, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginTop: 16, marginBottom: 8, padding: 8 },
  sectionLabel: { flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 1 },
  sectionTitle: { color: COLORS.carbon, fontSize: 15, fontWeight: '800', flexShrink: 1 },
  aside: { fontSize: 11, color: COLORS.carbon, fontWeight: '700', letterSpacing: 0.5 },
  button: { ...raised, minHeight: 50, paddingVertical: 8, paddingHorizontal: 12, backgroundColor: COLORS.amber, borderRadius: 2, flexDirection: 'row', alignItems: 'center', gap: 12 },
  buttonPressed: { ...inset, borderTopWidth: 3, backgroundColor: COLORS.gold },
  disabled: { backgroundColor: COLORS.ice },
  buttonTitle: { fontSize: 16, fontWeight: '800', color: COLORS.carbon, letterSpacing: 0.5 },
  buttonSubtitle: { fontSize: 11, color: COLORS.carbon, marginTop: 2 },
  arrow: { width: 28, height: 28, borderRadius: 14, backgroundColor: COLORS.orange, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: COLORS.carbon },
  cabinet: { ...raised, backgroundColor: COLORS.indigo, borderRadius: 6, overflow: 'hidden' },
  cut: { position: 'absolute', width: 24, height: 24, top: -13, right: -13, backgroundColor: COLORS.canvas, transform: [{ rotate: '45deg' }], borderBottomWidth: 1, borderBottomColor: COLORS.white },
  status: { flexDirection: 'row', gap: 6, alignItems: 'center' },
  statusDot: { height: 6, width: 6 },
  statusText: { fontSize: 11, fontWeight: '700', letterSpacing: 0.5 },
});

import { Text } from '../components/AppText';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Animated, Platform, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { ArcadeButton, ArcadeHeader, ArcadeScreen, Eyebrow, PixelHeart, StatusLight, arcadeStyles, useReducedMotion } from '../components/ArcadeUI';
import { SlotMachine } from '../components/SlotMachine';
import { SlotLever } from '../components/SlotLever';
import { ProjectIcon } from '../components/ProjectCard';
import { ClassicSlotSymbol } from '../components/ClassicSlotSymbol';
import type { SpinResult } from '../services/slotEngine';
import { useGame } from '../context/GameContext';
import { BET_OPTIONS, SLOT_SYMBOLS } from '../constants/slotConfig';
import { COLORS, raised, inset, CONTENT_WIDTH } from '../constants/theme';
import { SoundManager } from '../services/soundManager';
import { CABINET_SIZE } from '../constants/cabinetTheme';
import type { RootStackParamList } from '../navigation/types';

export const SlotScreen: React.FC = () => {
  const { params: { project } } = useRoute<RouteProp<RootStackParamList, 'SlotGame'>>();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const game = useGame();
  const { width } = useWindowDimensions();
  const [machineWidth, setMachineWidth] = useState(() => Math.min(width - 32, CONTENT_WIDTH));
  const machineScale = Math.min(1, Math.max(0.3, machineWidth / CABINET_SIZE.stageWidth));
  const [bet, setBet] = useState(BET_OPTIONS[0]);
  const [isSpinning, setIsSpinning] = useState(false);
  const [isPreparing, setIsPreparing] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [results, setResults] = useState([0, 2, 4]);
  const [showResult, setShowResult] = useState(false);
  const [notEnoughCoins, setNotEnoughCoins] = useState(false);
  const [refilling, setRefilling] = useState(false);
  const spinning = useRef(false);
  const mounted = useRef(true);
  const stopped = useRef(0);
  const lastResult = useRef<SpinResult | null>(null);
  const resultOpacity = useRef(new Animated.Value(0)).current;
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; SoundManager.stop('spin'); resultOpacity.stopAnimation(); };
  }, [resultOpacity]);

  const handleStopped = useCallback(() => {
    if (!spinning.current || ++stopped.current < 3) return;
    spinning.current = false;
    setIsSpinning(false);
    setShowResult(true);
    SoundManager.stop('spin');
    SoundManager.play(lastResult.current?.isWin ? 'win' : 'lose');
    Animated.timing(resultOpacity, { toValue: 1, duration: reducedMotion ? 0 : 260, useNativeDriver: Platform.OS !== 'web' }).start();
  }, [reducedMotion, resultOpacity]);

  const handleSpin = useCallback(async () => {
    if (spinning.current || refilling) return;
    spinning.current = true;
    setIsPreparing(true);
    setNotEnoughCoins(false);
    setShowResult(false);
    resultOpacity.setValue(0);
    try {
      const result = await game.playSpin(bet, project.id);
      if (!mounted.current) return;
      if (!result) { spinning.current = false; setNotEnoughCoins(true); return; }
      lastResult.current = result;
      stopped.current = 0;
      setResults(result.reels);
      setIsSpinning(true);
      SoundManager.play('spin');
    } catch (error) {
      spinning.current = false;
      if (mounted.current) Alert.alert('操作を完了できませんでした', game.backendEnabled
        ? error instanceof Error ? error.message : '接続を確認して、同じ操作を再試行してください。'
        : '保存できませんでした。コインは消費されていません。もう一度お試しください。');
    } finally {
      if (mounted.current) setIsPreparing(false);
    }
  }, [bet, game.playSpin, game.backendEnabled, project.id, refilling, resultOpacity]);

  const refill = async () => {
    if (refilling || spinning.current) return;
    setRefilling(true);
    try { await game.refillCoins(); if (mounted.current) setNotEnoughCoins(false); }
    catch (error) { Alert.alert('追加できませんでした', error instanceof Error ? error.message : 'もう一度お試しください。'); }
    finally { if (mounted.current) setRefilling(false); }
  };
  const disabled = isSpinning || isPreparing || refilling;
  const donationPct = Math.round((1 - project.selfReturnRate) * 100);
  const result = lastResult.current;

  return <ArcadeScreen bottomInset scrollEnabled={!isDragging} canCancelContentTouches={false}>
    <ArcadeHeader coins={game.coins} disabled={disabled} onBack={() => { SoundManager.play('tap'); navigation.goBack(); }} />
    <View style={styles.topLine}><Eyebrow>支援先</Eyebrow><StatusLight label={disabled ? 'PLAY IN PROGRESS' : 'READY TO PLAY'} /></View>
    <View style={styles.project}>
      <View style={styles.projectIcon}><ProjectIcon id={project.id} /></View>
      <View style={{ flex: 1 }}><Text style={styles.projectName}>{project.name}</Text><Text style={styles.projectRates}>{project.country}  ·  寄付 {donationPct}% / 還元 {100 - donationPct}%</Text></View>
      <PixelHeart size={17} />
    </View>

    <View onLayout={event => setMachineWidth(event.nativeEvent.layout.width)} style={[styles.machineViewport, { height: CABINET_SIZE.stageHeight * machineScale }]}>
      <View testID="slot-machine-stage" style={[styles.machineRow, { transform: [{ scale: machineScale }] }]}>
        <SlotMachine results={results} isSpinning={isSpinning} onReelStopped={handleStopped}
          isWin={showResult && Boolean(result?.isWin)} credits={game.coins} payout={showResult ? result?.payout ?? 0 : 0} />
        <View style={styles.lever}><SlotLever onPull={handleSpin} disabled={disabled} onDragStart={() => setIsDragging(true)} onDragEnd={() => setIsDragging(false)} /></View>
      </View>
    </View>

    <View style={styles.result} accessibilityLiveRegion="polite">
      {notEnoughCoins ? <>
        <Text style={styles.resultTitle}>コインが足りません</Text>
        {game.backendEnabled && game.coins >= BET_OPTIONS[0] ? <Text style={styles.resultDetail}>ベット額を下げるとプレイできます。</Text> : <Pressable accessibilityRole="button" disabled={refilling} onPress={refill} style={styles.refill}>
          <Text style={styles.refillText}>{refilling ? '追加中…' : '無料で1,000コインを追加 ＋'}</Text>
        </Pressable>}
      </> : showResult && result ? <Animated.View style={{ opacity: resultOpacity, alignItems: 'center', gap: 7 }}>
        <Text style={[styles.resultTitle, { color: result.isWin ? COLORS.amber : COLORS.white }]}>{result.isWin ? result.matchCount === 3 ? 'BIG WIN. BIG HEART!' : 'A LITTLE WIN!' : 'NEXT SPIN, NEW CHANCE.'}</Text>
        <Text style={styles.resultDetail}>{result.isWin ? `あなたへ ＋${result.payout.toLocaleString()}  /  支援先へ ＋${result.donationAmount.toLocaleString()}` : '絵柄が2つ以上そろうと当たりです。'}</Text>
      </Animated.View> : <>
        <Text style={styles.readyTitle}>{disabled ? 'いいこと、まわっています。' : 'そのひと回しが、きっかけに。'}</Text>
        <Text style={styles.resultDetail}>レバーを引くか、下のボタンをタップ。</Text>
      </>}
    </View>

    <View style={styles.controls}>
      <View style={styles.betHeader}><Text style={styles.betLabel}>SELECT YOUR BET</Text><Text style={styles.betUnit}>COINS / SPIN</Text></View>
      <View style={styles.betOptions}>{BET_OPTIONS.map(option => <Pressable key={option} accessibilityRole="button" accessibilityLabel={`${option}コインをベット`} accessibilityState={{ selected: bet === option, disabled }}
        disabled={disabled} onPress={() => { if (!spinning.current) { SoundManager.play('tap'); setBet(option); } }}
        style={({ pressed }) => [styles.bet, bet === option && styles.betActive, pressed && { opacity: 0.7 }, disabled && { opacity: 0.6 }]}>
        <Text style={[styles.betText, bet === option && { color: COLORS.white }]}>{option}</Text>
      </Pressable>)}</View>
      <ArcadeButton title={isPreparing ? '準備中…' : isSpinning ? 'SPINNING…' : 'スピンする'} subtitle={`${bet} COINS · PLAY FOR GOOD`} icon="play" onPress={handleSpin} disabled={disabled} />
    </View>

    <View style={styles.impact}>
      <View style={styles.impactLabel}><PixelHeart size={17} /><Text style={styles.impactText}>あなたが届けたコイン</Text></View>
      <Text style={styles.impactValue}>{game.totalDonated.toLocaleString()}<Text style={styles.impactUnit}> COINS</Text></Text>
    </View>
    <View style={styles.stats}><Text style={styles.stat}>{game.totalSpins} PLAYS</Text><Text style={styles.stat}>{game.totalWins} WINS</Text><Text style={styles.stat}>{game.totalSpins ? Math.round(game.totalWins / game.totalSpins * 100) : 0}% WIN RATE</Text></View>
    <View style={styles.paytable}><Text style={styles.paytableLabel}>3つ一致の倍率 · 2つ一致はその20%</Text><View style={styles.symbols}>{SLOT_SYMBOLS.map(symbol => <View key={symbol.id} style={styles.symbol}><ClassicSlotSymbol id={symbol.id} size={26} /><Text style={styles.multiplier}>×{symbol.multiplier}</Text></View>)}</View></View>
    <Text style={[arcadeStyles.note, { textAlign: 'center', marginTop: 12, padding: 8, backgroundColor: COLORS.ice }]}>仮想コインのデモです。実際の送金は行いません。</Text>
  </ArcadeScreen>;
};

const styles = StyleSheet.create({
  topLine: { backgroundColor: COLORS.sky, paddingHorizontal: 12, paddingTop: 8, flexDirection: 'row', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap', alignItems: 'baseline' },
  project: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 10, ...raised, backgroundColor: COLORS.platinum, borderRadius: 4 },
  projectIcon: { width: 35, height: 35, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.ice, borderRadius: 4 },
  projectName: { fontSize: 13, fontWeight: '700', color: COLORS.carbon, lineHeight: 20 },
  projectRates: { fontSize: 11, color: COLORS.indigo, marginTop: 4, lineHeight: 16 },
  machineViewport: { ...inset, backgroundColor: COLORS.carbon, borderRadius: 6, alignItems: 'center', justifyContent: 'center', marginTop: 12 },
  machineRow: { width: CABINET_SIZE.stageWidth, height: CABINET_SIZE.stageHeight, paddingLeft: CABINET_SIZE.bodyInset, position: 'relative' },
  lever: { position: 'absolute', left: CABINET_SIZE.bodyInset + CABINET_SIZE.width - 2, top: CABINET_SIZE.leverTop },
  result: { backgroundColor: COLORS.carbon, padding: 8, minHeight: 80, justifyContent: 'center', alignItems: 'center', gap: 9 },
  resultTitle: { color: COLORS.white, fontSize: 20, fontWeight: '700', textAlign: 'center', letterSpacing: 0.5 },
  readyTitle: { color: COLORS.white, fontSize: 14, fontWeight: '700', textAlign: 'center' },
  resultDetail: { color: COLORS.ice, fontSize: 11, textAlign: 'center', lineHeight: 18 },
  refill: { ...raised, minHeight: 44, padding: 12, borderRadius: 2, backgroundColor: COLORS.amber },
  refillText: { fontSize: 12, color: COLORS.carbon, fontWeight: '700' },
  controls: { gap: 8, padding: 12, ...raised, backgroundColor: COLORS.platinum, borderRadius: 4 },
  betHeader: { flexDirection: 'row', justifyContent: 'space-between' },
  betLabel: { fontSize: 11, letterSpacing: 1.8, color: COLORS.indigo, fontWeight: '700' },
  betUnit: { color: COLORS.indigo, fontSize: 11, letterSpacing: 1 },
  betOptions: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  bet: { ...raised, flexGrow: 1, flexBasis: 44, minHeight: 44, borderRadius: 2, backgroundColor: COLORS.ice, alignItems: 'center', justifyContent: 'center' },
  betActive: { ...inset, backgroundColor: COLORS.indigo },
  betText: { color: COLORS.indigo, fontSize: 17, fontWeight: '700', fontVariant: ['tabular-nums'] },
  impact: { ...raised, backgroundColor: COLORS.ice, padding: 12, marginTop: 16, gap: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap' },
  impactLabel: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  impactText: { color: COLORS.indigo, fontSize: 11 },
  impactValue: { color: COLORS.carbon, fontSize: 23, fontWeight: '700', fontVariant: ['tabular-nums'] },
  impactUnit: { color: COLORS.indigo, fontSize: 11, letterSpacing: 1 },
  stats: { padding: 12, backgroundColor: COLORS.ice, flexWrap: 'wrap', flexDirection: 'row', justifyContent: 'space-between', borderStyle: 'dotted', borderTopWidth: 1, borderTopColor: COLORS.indigo, paddingTop: 16, gap: 10 },
  stat: { color: COLORS.indigo, fontSize: 11, letterSpacing: 0.5 },
  paytable: { marginTop: 12, gap: 16, padding: 16, backgroundColor: COLORS.ice, borderRadius: 4, borderWidth: 1, borderColor: COLORS.indigo },
  paytableLabel: { color: COLORS.indigo, fontSize: 11, textAlign: 'center' },
  symbols: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  symbol: { gap: 7, alignItems: 'center' },
  multiplier: { color: COLORS.indigo, fontSize: 11, fontVariant: ['tabular-nums'] },
});

import { Text } from '../components/AppText';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Animated, Vibration, Platform, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { ArcadeButton, ArcadeHeader, ArcadeScreen, Eyebrow, PixelHeart, StatusLight, arcadeStyles, useReducedMotion } from '../components/ArcadeUI';
import { outcomeFor } from '../components/SpinEffects';
import { SlotMachine } from '../components/SlotMachine';
import { SlotLever } from '../components/SlotLever';
import { ProjectIcon } from '../components/ProjectCard';
import { ClassicSlotSymbol } from '../components/ClassicSlotSymbol';
import type { SpinResult } from '../services/slotEngine';
import { useGame } from '../context/GameContext';
import { usePlayClock, usePreferences } from '../context/Preferences';
import { getWinProbability } from '../services/slotEngine';
import { SLOT_SYMBOLS } from '../constants/slotConfig';
import { COLORS, raised, inset, CONTENT_WIDTH } from '../constants/theme';
import { SoundManager } from '../services/soundManager';
import { CABINET_SIZE } from '../constants/cabinetTheme';
import type { RootStackParamList } from '../navigation/types';

const sounds = { miss: 'lose', pair: 'win', triple: 'triple', seven: 'jackpot' } as const;
function stopOutcomeSounds() {
  for (const name of Object.values(sounds)) SoundManager.stop(name);
}

export const SlotScreen: React.FC = () => {
  const { params: { project: initial } } = useRoute<RouteProp<RootStackParamList, 'SlotGame'>>();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const game = useGame();
  const { width } = useWindowDimensions();
  const [machineWidth, setMachineWidth] = useState(() => Math.min(width - 32, CONTENT_WIDTH));
  const machineScale = Math.min(1, Math.max(0.3, machineWidth / CABINET_SIZE.stageWidth));
  const { prefs } = usePreferences();
  const clock = usePlayClock();
  const project = game.projects.find(p => p.id === initial.id) ?? initial;
  const { player, rules } = game;
  const bets = rules.bets;
  const [choice, setBet] = useState(player.lastBet);
  const betKey = 'arcade.bet.'+(game.profile?.id ?? 'local');
  useEffect(()=>{
    let mounted=true;
    AsyncStorage.getItem(betKey).then(raw=>{if (mounted && raw) setBet(Number(raw));}).catch(console.warn);
    return ()=>{mounted=false;};
  },[betKey]);
  const free = player.free > 0;
  const bet = !free && bets.includes(choice) ? choice : bets[0];
  const [reach,setReach] = useState(false);
  const [message,setMessage] = useState('');
  const blocked = !game.projects.some(p=>p.id===project.id) ? 'この支援先は現在お休み中です。' : rules.maintenance ? 'メンテナンス中です。' : clock.limited ? '今日のプレイ時間の上限です。'
    : clock.reminder ? 'ひと休みしませんか？' : !free && player.budget && (player.day === game.day ? player.spent : 0) + bet > player.budget ? '今日のコイン上限を超えます。' : '';
  const weights = SLOT_SYMBOLS.map(s => game.weights?.[s.id] ?? s.probability);
  const sum = weights.reduce((a,b) => a+b,0);
  const chooseBonus = async (card:number) => {
    setRefilling(true);
    try { await game.action('bonus',String(card)); setMessage('宝箱を開けました。次のスピンから無料です！'); }
    catch(e) { setMessage((e as Error).message); }
    finally { setRefilling(false); }
  };
  const [isSpinning, setIsSpinning] = useState(false);
  const [isPreparing, setIsPreparing] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [beforeSpin, setBeforeSpin] = useState<Pick<typeof game, 'coins' | 'totalDonated' | 'totalSpins' | 'totalWins'> | null>(null);
  const [results, setResults] = useState([0, 2, 4]);
  const [showResult, setShowResult] = useState(false);
  const [notEnoughCoins, setNotEnoughCoins] = useState(false);
  const [refilling, setRefilling] = useState(false);
  const spinning = useRef(false);
  const mounted = useRef(true);
  const stopped = useRef(0);
  const lastResult = useRef<SpinResult | null>(null);
  const lastBet = useRef(0);
  const resultOpacity = useRef(new Animated.Value(0)).current;
  const reducedMotion = useReducedMotion() || prefs.speed === 0;

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; SoundManager.stop('spin'); stopOutcomeSounds(); resultOpacity.stopAnimation(); };
  }, [resultOpacity]);

  const handleStopped = useCallback(() => {
    if (!spinning.current) return;
    const reels = lastResult.current?.reels;
    if (++stopped.current === 2 && reels && reels[0] === reels[1] && !reducedMotion) setReach(true);
    if (stopped.current < 3) return;
    setReach(false);
    if (prefs.vibrate && lastResult.current?.isWin) Vibration.vibrate(50);
    spinning.current = false;
    setIsSpinning(false);
    setBeforeSpin(null);
    setShowResult(true);
    SoundManager.stop('spin');
    if (lastResult.current) SoundManager.play(sounds[outcomeFor(lastResult.current)]);
    Animated.timing(resultOpacity, { toValue: 1, duration: reducedMotion ? 0 : 260, useNativeDriver: Platform.OS !== 'web' }).start();
  }, [reducedMotion, resultOpacity, prefs.vibrate]);

  const handleSpin = useCallback(async () => {
    if (spinning.current || refilling || blocked) return;
    setMessage('');
    spinning.current = true;
    stopOutcomeSounds();
    const { coins, totalDonated, totalSpins, totalWins } = game;
    setBeforeSpin({ coins, totalDonated, totalSpins, totalWins });
    setIsPreparing(true);
    setNotEnoughCoins(false);
    setShowResult(false);
    resultOpacity.setValue(0);
    try {
      const result = await game.playSpin(bet, project.id);
      if (!mounted.current) return;
      if (!result) { spinning.current = false; setNotEnoughCoins(true); return; }
      lastResult.current = result;
      lastBet.current = result.free ? 0 : bet;
      stopped.current = 0;
      setResults(result.reels);
      setIsSpinning(true);
      SoundManager.play('spin');
    } catch (error) {
      spinning.current = false;
      if (mounted.current) setMessage(error instanceof Error ? error.message : '操作を完了できませんでした。');
    } finally {
      if (mounted.current) {
        setIsPreparing(false);
        if (!spinning.current) setBeforeSpin(null);
      }
    }
  }, [bet, blocked, game, project.id, refilling, resultOpacity]);

  const refill = async () => {
    if (refilling || spinning.current) return;
    setRefilling(true);
    try { await game.refillCoins(); if (mounted.current) setNotEnoughCoins(false); }
    catch (error) { Alert.alert('追加できませんでした', error instanceof Error ? error.message : 'もう一度お試しください。'); }
    finally { if (mounted.current) setRefilling(false); }
  };
  const disabled = isSpinning || isPreparing || refilling;
  const donationPct = Math.round((1 - project.selfReturnRate) * 100);
  const result = showResult ? lastResult.current : null;
  const net = result ? result.payout - lastBet.current : 0;
  const display = beforeSpin ?? game;

  return <ArcadeScreen bottomInset scrollEnabled={!isDragging} canCancelContentTouches={false}>
    <ArcadeHeader coins={display.coins} disabled={disabled} onBack={() => { SoundManager.play('tap'); navigation.goBack(); }} />
    <View style={styles.topLine}><Eyebrow>支援先</Eyebrow><StatusLight label={disabled ? 'PLAY IN PROGRESS' : 'READY TO PLAY'} /></View>
    <View style={styles.project}>
      <View style={styles.projectIcon}><ProjectIcon id={project.id} /></View>
      <View style={{ flex: 1 }}><Text style={styles.projectName}>{project.name}</Text><Text style={styles.projectRates}>{project.country}  ·  寄付 {donationPct}% / 還元 {100 - donationPct}%</Text></View>
      <PixelHeart size={17} />
    </View>

    <View onLayout={event => setMachineWidth(event.nativeEvent.layout.width)} style={[styles.machineViewport, { height: CABINET_SIZE.stageHeight * machineScale }]}>
      <View testID="slot-machine-stage" style={[styles.machineRow, { transform: [{ scale: machineScale }] }]}>
        <SlotMachine skin={player.skin} aurora={player.owned.includes('aurora')} reach={reach} speed={prefs.speed} multipliers={rules.multipliers} results={results} isSpinning={isSpinning} onReelStopped={handleStopped}
          result={result} reduced={reducedMotion} credits={display.coins} />
        <View style={styles.lever}><SlotLever onPull={handleSpin} disabled={disabled || Boolean(blocked)} onDragStart={() => setIsDragging(true)} onDragEnd={() => setIsDragging(false)} /></View>
      </View>
    </View>

    <View style={styles.result} accessibilityLiveRegion="polite">
      {notEnoughCoins ? <>
        <Text style={styles.resultTitle}>コインが足りません</Text>
        {display.coins >= bets[0] ? <Text style={styles.resultDetail}>ベット額を下げるとプレイできます。</Text> : <Pressable accessibilityRole="button" disabled={refilling} onPress={refill} style={styles.refill}>
          <Text style={styles.refillText}>{refilling ? '追加中…' : '無料で1,000コインを追加 ＋'}</Text>
        </Pressable>}
      </> : result ? <Animated.View style={{ opacity: resultOpacity, alignItems: 'center', gap: 7 }}>
        <Text style={[styles.resultTitle, { color: result.isWin ? COLORS.amber : COLORS.white }]}>
          {result.isWin ? `${result.matchCount}つ一致　配当 ${result.rawPayout.toLocaleString()} 枚` : 'はずれ'}
        </Text>
        <Text style={styles.resultDetail}>
          {result.isWin && `還元 ${result.payout.toLocaleString()} 枚　寄付 ${result.donationAmount.toLocaleString()} 枚　`}
          残高の増減 {net > 0 ? '+' : ''}{net.toLocaleString()} 枚
        </Text>
      </Animated.View> : <>
        <Text style={styles.readyTitle}>{disabled ? 'いいこと、まわっています。' : 'そのひと回しが、きっかけに。'}</Text>
        <Text style={styles.resultDetail}>レバーを引くか、下のボタンをタップ。</Text>
      </>}
    </View>

    {!disabled && player.bonus > 0 && <View style={[styles.controls,{backgroundColor:COLORS.sky}]}>
      <Text style={styles.betLabel}>BONUS GAME　／　残り {player.bonus} 回</Text>
      <Text style={arcadeStyles.body}>宝箱を1つ選ぼう。無料スピンが1〜3回入っています。</Text>
      <View style={styles.betOptions}>{[0,1,2].map(i => <Pressable key={i} accessibilityRole="button" onPress={() => chooseBonus(i)} style={styles.bet}><Text style={styles.betText}>🎁 {i+1}</Text></Pressable>)}</View>
    </View>}
    <View style={[styles.controls,prefs.dark && {backgroundColor:'#27334e'}]}>
      {Boolean(message || blocked) && <Text accessibilityLiveRegion="polite" style={[arcadeStyles.body,prefs.dark && {color:COLORS.white}]}>{blocked || message}</Text>}
      {clock.reminder && <ArcadeButton title="休憩を終える" onPress={clock.resume} />}
      {!disabled && free && <Text style={[styles.betText,prefs.dark && {color:COLORS.amber}]}>FREE SPIN　残り {player.free} 回・{bets[0]}枚相当</Text>}
      <View style={styles.betHeader}><Text style={[styles.betLabel,prefs.dark && {color:COLORS.ice}]}>SELECT YOUR BET</Text><Text style={[styles.betUnit,prefs.dark && {color:COLORS.ice}]}>COINS / SPIN</Text></View>
      <View style={styles.betOptions}>{bets.map(option => <Pressable key={option} accessibilityRole="button" accessibilityLabel={`${option}コインをベット`} accessibilityState={{ selected: bet === option, disabled:disabled || free }}
        disabled={disabled || free} onPress={() => { if (!spinning.current) { SoundManager.play('tap'); setNotEnoughCoins(false); setBet(option); void AsyncStorage.setItem(betKey,String(option)).catch(console.warn); } }}
        style={({ pressed }) => [styles.bet, bet === option && styles.betActive, pressed && { opacity: 0.7 }, disabled && { opacity: 0.6 }]}>
        <Text style={[styles.betText, bet === option && { color: COLORS.white }]}>{option}</Text>
      </Pressable>)}</View>
      <ArcadeButton title={isPreparing ? '準備中…' : isSpinning ? 'SPINNING…' : free ? '無料スピン' : 'スピンする'} subtitle={`${free ? 0 : bet} COINS · PLAY FOR GOOD`} icon="play" onPress={handleSpin} disabled={disabled || Boolean(blocked)} />
    </View>

    <View style={styles.impact}>
      <View style={styles.impactLabel}><PixelHeart size={17} /><Text style={styles.impactText}>あなたが届けたコイン</Text></View>
      <Text style={styles.impactValue}>{display.totalDonated.toLocaleString()}<Text style={styles.impactUnit}> COINS</Text></Text>
    </View>
    <View style={styles.stats}><Text style={styles.stat}>{display.totalSpins} PLAYS</Text><Text style={styles.stat}>{display.totalWins} WINS</Text><Text style={styles.stat}>{display.totalSpins ? Math.round(display.totalWins / display.totalSpins * 100) : 0}% WIN RATE</Text></View>
    <View style={styles.paytable}><Text style={styles.paytableLabel}>当選率 {Number((project.win ?? getWinProbability(project.selfReturnRate)*100).toFixed(2))}%　／　当選時の絵柄割合と3個の倍率{'\n'}2個揃いは倍率の20%・端数切り捨て</Text><View style={styles.symbols}>{SLOT_SYMBOLS.map((symbol,i) => <View key={symbol.id} style={styles.symbol}><ClassicSlotSymbol id={symbol.id} size={26} /><Text style={styles.multiplier}>×{rules.multipliers[i]}</Text><Text style={styles.multiplier}>{Number((100*weights[i]/sum).toFixed(2))}%</Text></View>)}</View></View>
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

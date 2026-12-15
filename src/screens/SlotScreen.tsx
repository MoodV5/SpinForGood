import { Text } from '../components/AppText';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Alert,
  Animated,
  type ScrollView,
  Vibration,
  Platform,
  Pressable,
  StyleSheet,
  View,
  useWindowDimensions,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import {
  ArcadeButton,
  ArcadeHeader,
  ArcadeScreen,
  PixelHeart,
  arcadeStyles,
  useReducedMotion,
} from '../components/ArcadeUI';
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
import { COLORS, raised, CONTENT_WIDTH } from '../constants/theme';
import { SoundManager } from '../services/soundManager';
import { SpinControls } from '../components/SpinControls';
import { CABINET, CABINET_SIZE } from '../constants/cabinetTheme';
import type { RootStackParamList } from '../navigation/types';

const sounds = { miss: 'lose', pair: 'win', triple: 'triple', seven: 'jackpot' } as const;
function stopOutcomeSounds() {
  for (const name of Object.values(sounds)) SoundManager.stop(name);
}

export const SlotScreen: React.FC = () => {
  const {
    params: { project: initial },
  } = useRoute<RouteProp<RootStackParamList, 'SlotGame'>>();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const game = useGame();
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const { width } = useWindowDimensions();
  const [machineWidth, setMachineWidth] = useState(() => Math.min(width, CONTENT_WIDTH + 32));
  const machineScale = Math.min(1, Math.max(0.3, machineWidth / CABINET_SIZE.stageWidth));
  const { prefs } = usePreferences();
  const clock = usePlayClock();
  const project = game.projects.find((p) => p.id === initial.id) ?? initial;
  const { player, rules } = game;
  const bets = rules.bets;
  const [choice, setBet] = useState(player.lastBet);
  const betChosen = useRef(false);
  const betKey = 'arcade.bet.' + (game.profile?.id ?? 'local');
  useEffect(() => {
    let mounted = true;
    AsyncStorage.getItem(betKey)
      .then((raw) => {
        if (mounted && !betChosen.current && raw) setBet(Number(raw));
      })
      .catch(console.warn);
    return () => {
      mounted = false;
    };
  }, [betKey]);
  // The API may have already committed this spin while its reels are still moving.
  const contribution = game.donationsByProject[project.id] ?? 0;
  const current = project.current + (project.currentIncludesContribution ? 0 : contribution);
  const snapshot = {
    coins: game.coins,
    totalDonated: game.totalDonated,
    totalSpins: game.totalSpins,
    totalWins: game.totalWins,
    current,
    contribution,
    free: player.free,
  };
  const [beforeSpin, setBeforeSpin] = useState<typeof snapshot | null>(null);
  const display = beforeSpin ?? snapshot;
  const progress = Math.floor((100 * display.current) / project.goal);
  const free = display.free > 0;
  const bet = !free && bets.includes(choice) ? choice : bets[0];
  const [reach, setReach] = useState(false);
  const [message, setMessage] = useState('');
  const blocked = !game.projects.some((p) => p.id === project.id)
    ? 'この支援先は現在お休み中です。'
    : rules.maintenance
      ? 'メンテナンス中です。'
      : clock.limited
        ? '今日のプレイ時間の上限です。'
        : clock.reminder
          ? 'ひと休みしませんか？'
          : !free && player.budget && (player.day === game.day ? player.spent : 0) + bet > player.budget
            ? '今日のコイン上限を超えます。'
            : '';
  const weights = SLOT_SYMBOLS.map((s) => game.weights?.[s.id] ?? s.probability);
  const sum = weights.reduce((a, b) => a + b, 0);
  const [isSpinning, setIsSpinning] = useState(false);
  const [isPreparing, setIsPreparing] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [results, setResults] = useState([0, 2, 4]);
  const [showResult, setShowResult] = useState(false);
  const [notEnoughCoins, setNotEnoughCoins] = useState(false);
  const [refilling, setRefilling] = useState(false);
  const spinning = useRef(false);
  const mounted = useRef(true);
  const stops = useRef<number[]>([]);
  const [stopped, setStopped] = useState<number[]>([]);
  const updating = useRef(false);
  const lastResult = useRef<SpinResult | null>(null);
  const lastBet = useRef(0);
  const resultOpacity = useRef(new Animated.Value(0)).current;
  const reducedMotion = useReducedMotion() || prefs.speed === 0;

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      SoundManager.stop('spin');
      stopOutcomeSounds();
      resultOpacity.stopAnimation();
    };
  }, [resultOpacity]);

  const handleStopped = useCallback(
    (index: number) => {
      if (!mounted.current || !spinning.current || stops.current.includes(index)) return;
      stops.current = [...stops.current, index];
      setStopped(stops.current);
      const reels = lastResult.current?.reels;
      if (stops.current.length < 3) {
        if (stops.current.includes(0) && stops.current.includes(1) && reels && reels[0] === reels[1] && !reducedMotion)
          setReach(true);
        return;
      }
      setReach(false);
      if (prefs.vibrate && lastResult.current?.isWin) Vibration.vibrate(50);
      spinning.current = false;
      setIsSpinning(false);
      setBeforeSpin(null);
      setShowResult(true);
      SoundManager.stop('spin');
      if (lastResult.current) SoundManager.play(sounds[outcomeFor(lastResult.current)]);
      Animated.timing(resultOpacity, {
        toValue: 1,
        duration: reducedMotion ? 0 : 260,
        useNativeDriver: Platform.OS !== 'web',
      }).start();
    },
    [reducedMotion, resultOpacity, prefs.vibrate],
  );

  const handleSpin = async () => {
    if (spinning.current || updating.current || refilling || blocked) return;
    setMessage('');
    spinning.current = true;
    stopOutcomeSounds();
    setBeforeSpin(snapshot);
    setIsPreparing(true);
    setNotEnoughCoins(false);
    setShowResult(false);
    resultOpacity.setValue(0);
    try {
      const result = await game.playSpin(bet, project.id);
      if (!mounted.current) return;
      if (!result) {
        spinning.current = false;
        setNotEnoughCoins(true);
        return;
      }
      lastResult.current = result;
      lastBet.current = result.free ? 0 : bet;
      stops.current = [];
      setStopped([]);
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
  };

  const chooseBonus = async (card: number) => {
    if (updating.current || spinning.current) return;
    updating.current = true;
    setRefilling(true);
    try {
      await game.action('bonus', String(card));
      if (!mounted.current) return;
      setNotEnoughCoins(false);
      setMessage('宝箱を開けました。次のスピンから無料です！');
    } catch (e) {
      if (mounted.current) setMessage((e as Error).message);
    } finally {
      updating.current = false;
      if (mounted.current) setRefilling(false);
    }
  };

  const refill = async () => {
    if (updating.current || spinning.current) return;
    updating.current = true;
    setRefilling(true);
    try {
      await game.refillCoins();
      if (mounted.current) setNotEnoughCoins(false);
    } catch (error) {
      Alert.alert('追加できませんでした', error instanceof Error ? error.message : 'もう一度お試しください。');
    } finally {
      updating.current = false;
      if (mounted.current) setRefilling(false);
    }
  };
  const disabled = isSpinning || isPreparing || refilling;
  const donationPct = Math.round((1 - project.selfReturnRate) * 100);
  const result = showResult ? lastResult.current : null;
  const net = result ? result.payout - lastBet.current : 0;
  // When there is already a result, keep the reason for a pause below the payout.
  const notice = blocked ? (result || notEnoughCoins ? blocked : '') : message;
  const status = isPreparing
    ? '準備中…'
    : isSpinning
      ? '回転中'
      : refilling
        ? '更新中…'
        : blocked
          ? 'プレイ休止中'
          : free
            ? '無料スピン'
            : 'スピンする';
  const changeBet = (option: number) => {
    if (spinning.current || updating.current || free) return;
    SoundManager.play('tap');
    setNotEnoughCoins(false);
    betChosen.current = true;
    setBet(option);
    void AsyncStorage.setItem(betKey, String(option)).catch(console.warn);
  };

  const spinFromButton = () => {
    // The fixed controls are also reachable while reading the payout table.
    scrollRef.current?.scrollTo({ y: 0, animated: !reducedMotion });
    void handleSpin();
  };

  return (
    <ArcadeScreen
      scrollRef={scrollRef}
      bottomInset
      scrollEnabled={!isDragging}
      canCancelContentTouches={false}
      footer={
        <SpinControls
          bets={bets}
          bet={bet}
          free={display.free}
          busy={disabled || isDragging}
          blocked={Boolean(blocked)}
          title={status}
          onBet={changeBet}
          onSpin={spinFromButton}
        />
      }
    >
      <ArcadeHeader
        coins={display.coins}
        disabled={disabled}
        onBack={() => {
          SoundManager.play('tap');
          navigation.goBack();
        }}
      />
      <View style={styles.project}>
        <View style={styles.projectHeader}>
          <View style={styles.projectIcon}>
            <ProjectIcon id={project.id} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.projectName}>{project.name}</Text>
            <Text style={styles.projectRates}>
              {project.country}　支援 {donationPct}% ／ 還元 {100 - donationPct}%
            </Text>
          </View>
          <View style={styles.target}>
            <Text style={styles.targetLabel}>目標達成率</Text>
            <Text style={styles.targetValue}>{progress}%</Text>
          </View>
        </View>
        <View
          style={styles.track}
          accessibilityRole="progressbar"
          accessibilityLabel="支援先の目標達成率"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.min(100, progress)}
        >
          <View style={[styles.progress, { width: `${Math.min(100, progress)}%` }]} />
        </View>
      </View>

      <View style={styles.stage}>
        <View
          onLayout={(event) => setMachineWidth(event.nativeEvent.layout.width)}
          style={[styles.machineViewport, { height: CABINET_SIZE.stageHeight * machineScale }]}
        >
          <View testID="slot-machine-stage" style={[styles.machineRow, { transform: [{ scale: machineScale }] }]}>
            <SlotMachine
              skin={player.skin}
              aurora={player.owned.includes('aurora')}
              reach={reach}
              speed={prefs.speed}
              multipliers={rules.multipliers}
              results={results}
              isSpinning={isSpinning}
              stopped={stopped}
              onReelStopped={handleStopped}
              result={result}
              reduced={reducedMotion}
              credits={display.coins}
            />
            <View style={styles.lever}>
              <SlotLever
                onPull={handleSpin}
                disabled={disabled || Boolean(blocked)}
                onDragStart={() => setIsDragging(true)}
                onDragEnd={() => setIsDragging(false)}
              />
            </View>
          </View>
        </View>
        <View style={styles.result} accessibilityLiveRegion="polite">
          {notEnoughCoins ? (
            <>
              <Text style={styles.resultTitle}>コインが足りません</Text>
              {display.coins >= bets[0] ? (
                <Text style={styles.resultDetail}>ベット額を下げるとプレイできます。</Text>
              ) : (
                <Pressable accessibilityRole="button" disabled={refilling} onPress={refill} style={styles.refill}>
                  <Text style={styles.refillText}>{refilling ? '追加中…' : '無料で1,000コインを追加 ＋'}</Text>
                </Pressable>
              )}
            </>
          ) : result ? (
            <Animated.View accessible style={{ opacity: resultOpacity, alignItems: 'center', gap: 5 }}>
              <Text style={styles.resultTitle}>
                {result.isWin ? `${result.matchCount}つ一致　配当 ${result.rawPayout.toLocaleString()} 枚` : 'はずれ'}
              </Text>
              <View style={styles.split}>
                <Text style={styles.resultDetail}>還元 {result.payout.toLocaleString()} 枚</Text>
                <View style={styles.impactLabel}>
                  <PixelHeart size={15} color={CABINET.pink} />
                  <Text style={styles.support}>支援 {result.donationAmount.toLocaleString()} 枚</Text>
                </View>
                <Text style={styles.resultDetail}>
                  差引 {net > 0 ? '+' : ''}
                  {net.toLocaleString()} 枚
                </Text>
              </View>
            </Animated.View>
          ) : (
            <>
              <Text style={styles.resultTitle}>
                {reach ? 'リーチ！' : disabled ? status : blocked ? 'プレイ休止中' : '中央の横一列で判定'}
              </Text>
              <Text style={styles.resultDetail}>
                {isSpinning
                  ? `${stopped.length} / 3 列停止`
                  : disabled
                    ? 'そのままお待ちください'
                    : blocked || '赤いレバーを引くか、スピンをタップ'}
              </Text>
            </>
          )}
          {Boolean(display.free) && (
            <Text style={styles.support}>
              無料スピン 残り {display.free} 回・{bets[0]}枚相当
            </Text>
          )}
          <Text style={styles.demo}>仮想コインのデモです。実際の送金は行いません。</Text>
        </View>
      </View>
      {!disabled && Boolean(notice || clock.reminder) && (
        <View style={styles.controls}>
          {Boolean(notice) && (
            <Text accessibilityLiveRegion="polite" style={arcadeStyles.body}>
              {notice}
            </Text>
          )}
          {clock.reminder && <ArcadeButton title="休憩を終える" onPress={clock.resume} />}
        </View>
      )}
      {!disabled && player.bonus > 0 && (
        <View style={[styles.controls, { backgroundColor: COLORS.sky }]}>
          <Text style={styles.betLabel}>ボーナスゲーム　残り {player.bonus} 回</Text>
          <Text style={arcadeStyles.body}>宝箱を1つ選ぼう。無料スピンが1〜3回入っています。</Text>
          <View style={styles.betOptions}>
            {[0, 1, 2].map((i) => (
              <Pressable key={i} accessibilityRole="button" onPress={() => chooseBonus(i)} style={styles.bet}>
                <Text style={styles.betText}>宝箱 {i + 1}</Text>
              </Pressable>
            ))}
          </View>
        </View>
      )}
      <View style={styles.impact}>
        <View style={styles.impactLabel}>
          <PixelHeart size={17} />
          <Text style={styles.impactText}>この支援先へのあなたの累計</Text>
        </View>
        <Text style={styles.impactValue}>
          {display.contribution.toLocaleString()}
          <Text style={styles.impactUnit}> 枚</Text>
        </Text>
      </View>
      <View style={styles.stats}>
        <Text style={styles.stat}>全支援先の累計　{display.totalDonated.toLocaleString()} 枚</Text>
      </View>
      <View style={styles.stats}>
        <Text style={styles.stat}>{display.totalSpins} PLAYS</Text>
        <Text style={styles.stat}>{display.totalWins} WINS</Text>
        <Text style={styles.stat}>
          {display.totalSpins ? Math.round((display.totalWins / display.totalSpins) * 100) : 0}% WIN RATE
        </Text>
      </View>
      <View style={styles.paytable}>
        <Text style={styles.paytableLabel}>
          当選率 {Number((project.win ?? getWinProbability(project.selfReturnRate) * 100).toFixed(2))}
          %　／　当選時の絵柄割合と3個の倍率{'\n'}2個揃いは倍率の20%・端数切り捨て
        </Text>
        <View style={styles.symbols}>
          {SLOT_SYMBOLS.map((symbol, i) => (
            <View key={symbol.id} style={styles.symbol}>
              <ClassicSlotSymbol id={symbol.id} size={32} />
              <Text style={styles.multiplier}>{symbol.name}</Text>
              <Text style={styles.multiplier}>×{rules.multipliers[i]}</Text>
              <Text style={styles.multiplier}>{Number(((100 * weights[i]) / sum).toFixed(2))}%</Text>
            </View>
          ))}
        </View>
      </View>
    </ArcadeScreen>
  );
};

const styles = StyleSheet.create({
  project: {
    marginHorizontal: -16,
    marginTop: -12,
    paddingHorizontal: 16,
    paddingVertical: 10,
    gap: 7,
    backgroundColor: CABINET.enamel,
  },
  projectHeader: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  projectIcon: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.ice,
    borderRadius: 8,
  },
  projectName: { fontSize: 14, color: COLORS.white, fontWeight: '800' },
  projectRates: { color: COLORS.ice, fontSize: 12, marginTop: 3 },
  target: { alignItems: 'flex-end' },
  targetLabel: { fontSize: 11, color: COLORS.ice },
  targetValue: { fontSize: 19, color: CABINET.green, fontWeight: '900', fontVariant: ['tabular-nums'] },
  track: { height: 6, backgroundColor: CABINET.recess, overflow: 'hidden', borderRadius: 3 },
  progress: { height: '100%', backgroundColor: CABINET.green },
  stage: { marginHorizontal: -16, backgroundColor: CABINET.recess, paddingTop: 8 },
  machineViewport: { alignItems: 'center', justifyContent: 'center' },
  machineRow: {
    width: CABINET_SIZE.stageWidth,
    height: CABINET_SIZE.stageHeight,
    paddingLeft: CABINET_SIZE.bodyInset,
    position: 'relative',
  },
  lever: { position: 'absolute', left: CABINET_SIZE.bodyInset + CABINET_SIZE.width - 2, top: CABINET_SIZE.leverTop },
  result: { padding: 12, minHeight: 94, justifyContent: 'center', alignItems: 'center', gap: 5 },
  resultTitle: { color: CABINET.yellow, fontWeight: '900', fontSize: 19, textAlign: 'center' },
  resultDetail: { color: COLORS.white, fontSize: 14, textAlign: 'center', fontVariant: ['tabular-nums'] },
  split: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'center', gap: 12 },
  support: { color: CABINET.green, fontWeight: '800', fontSize: 14, fontVariant: ['tabular-nums'] },
  demo: { color: COLORS.ice, fontSize: 12, textAlign: 'center', marginTop: 4 },
  refill: { ...raised, minHeight: 44, padding: 12, borderRadius: 2, backgroundColor: COLORS.amber },
  refillText: { fontSize: 12, color: COLORS.carbon, fontWeight: '700' },
  controls: { gap: 8, padding: 12, ...raised, backgroundColor: COLORS.platinum, borderRadius: 4 },
  betLabel: { fontSize: 11, letterSpacing: 1.8, color: COLORS.indigo, fontWeight: '700' },
  betOptions: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  bet: {
    ...raised,
    flexGrow: 1,
    flexBasis: 76,
    minHeight: 44,
    borderRadius: 2,
    backgroundColor: COLORS.ice,
    alignItems: 'center',
    justifyContent: 'center',
  },
  betText: { color: COLORS.indigo, fontSize: 17, fontWeight: '700', fontVariant: ['tabular-nums'] },
  impact: {
    ...raised,
    backgroundColor: COLORS.ice,
    padding: 12,
    marginTop: 16,
    gap: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
  },
  impactLabel: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  impactText: { color: COLORS.indigo, fontSize: 11 },
  impactValue: { color: COLORS.carbon, fontSize: 23, fontWeight: '700', fontVariant: ['tabular-nums'] },
  impactUnit: { color: COLORS.indigo, fontSize: 11, letterSpacing: 1 },
  stats: {
    padding: 12,
    backgroundColor: COLORS.ice,
    flexWrap: 'wrap',
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderStyle: 'dotted',
    borderTopWidth: 1,
    borderTopColor: COLORS.indigo,
    paddingTop: 16,
    gap: 10,
  },
  stat: { color: COLORS.indigo, fontSize: 11, letterSpacing: 0.5 },
  paytable: {
    marginTop: 12,
    gap: 16,
    padding: 16,
    backgroundColor: COLORS.ice,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: COLORS.indigo,
  },
  paytableLabel: { color: COLORS.indigo, fontSize: 13, lineHeight: 20, textAlign: 'center' },
  symbols: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 8 },
  symbol: { flexGrow: 1, gap: 7, alignItems: 'center' },
  multiplier: { color: COLORS.indigo, fontSize: 11, fontVariant: ['tabular-nums'] },
});

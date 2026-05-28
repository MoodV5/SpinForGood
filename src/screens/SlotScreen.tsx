// SlotScreen: Main gameplay screen — receives project via route params

import React, { useState, useCallback, useRef, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Animated,
  ScrollView,
  Dimensions,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRoute, useNavigation } from '@react-navigation/native';
import { SlotMachine } from '../components/SlotMachine';
import { SlotLever } from '../components/SlotLever';
import { spin, SpinResult } from '../services/slotEngine';
import { useGame } from '../context/GameContext';
import { BET_OPTIONS } from '../constants/slotConfig';
import { DonationProject } from '../services/mockData';
import { COLORS, GRADIENTS, SPACING, FONT_SIZES, BORDER_RADIUS, SHADOWS } from '../constants/theme';

import { SoundManager } from '../services/soundManager';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

export const SlotScreen: React.FC = () => {
  const route = useRoute<any>();
  const navigation = useNavigation<any>();
  const game = useGame();

  const project: DonationProject = route.params?.project;

  const [bet, setBet] = useState(BET_OPTIONS[0]);
  const [isSpinning, setIsSpinning] = useState(false);
  const [isDraggingLever, setIsDraggingLever] = useState(false);
  const [results, setResults] = useState<number[]>([0, 2, 4]);
  const [reelsStopped, setReelsStopped] = useState(0);
  const [showResult, setShowResult] = useState(false);
  const [notEnoughCoins, setNotEnoughCoins] = useState(false);

  const lastResultRef = useRef<SpinResult | null>(null);
  const betRef = useRef(bet);
  betRef.current = bet;
  const projectRef = useRef(project);
  projectRef.current = project;

  // Animations
  const resultOpacity = useRef(new Animated.Value(0)).current;
  const resultScale = useRef(new Animated.Value(0.5)).current;
  const coinGlow = useRef(new Animated.Value(0)).current;

  const pulseCoins = useCallback(() => {
    Animated.sequence([
      Animated.timing(coinGlow, { toValue: 1, duration: 300, useNativeDriver: false }),
      Animated.timing(coinGlow, { toValue: 0, duration: 600, useNativeDriver: false }),
    ]).start();
  }, [coinGlow]);

  const handleReelStopped = useCallback(() => {
    setReelsStopped(prev => prev + 1);
  }, []);

  useEffect(() => {
    if (reelsStopped >= 3 && isSpinning) {
      const result = lastResultRef.current;
      const proj = projectRef.current;
      setIsSpinning(false);
      setShowResult(true);
      SoundManager.stop('spin');

      if (result) {
        if (result.isWin) {
          SoundManager.play('win');
          game.addWinnings(
            result.payout,
            result.donationAmount,
            result.symbols.map(s => s.emoji),
            betRef.current,
            proj.id,
            proj.name,
          );
          pulseCoins();
        } else {
          SoundManager.play('lose');
          game.addLoss(
            result.symbols.map(s => s.emoji),
            betRef.current,
            proj.id,
            proj.name,
          );
        }
      }

      resultOpacity.setValue(0);
      resultScale.setValue(0.5);
      Animated.parallel([
        Animated.timing(resultOpacity, { toValue: 1, duration: 400, useNativeDriver: true }),
        Animated.spring(resultScale, { toValue: 1, friction: 4, tension: 60, useNativeDriver: true }),
      ]).start();
    }
  }, [reelsStopped]);

  const handleSpin = useCallback(() => {
    if (isSpinning) return;
    setNotEnoughCoins(false);

    if (!game.placeBet(bet)) {
      setNotEnoughCoins(true);
      return;
    }

    setIsSpinning(true);
    SoundManager.play('spin');
    setReelsStopped(0);
    setShowResult(false);
    resultOpacity.setValue(0);

    const result = spin(bet, project.selfReturnRate);
    lastResultRef.current = result;
    setResults(result.reels);
  }, [isSpinning, bet, game, project]);

  const lastResult = lastResultRef.current;

  const coinBorderColor = coinGlow.interpolate({
    inputRange: [0, 1],
    outputRange: [COLORS.goldDark, COLORS.gold],
  });

  const donationPct = Math.round((1 - project.selfReturnRate) * 100);
  const selfPct = Math.round(project.selfReturnRate * 100);

  const renderStars = (count: number) =>
    Array.from({ length: 5 }, (_, i) => (
      <Text key={i} style={{ fontSize: 12, color: i < count ? COLORS.gold : COLORS.surfaceHighlight }}>★</Text>
    ));

  return (
    <LinearGradient colors={[...GRADIENTS.background]} style={styles.container}>
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          scrollEnabled={!isDraggingLever}
          bounces={false}
        >
          {/* Header with back + project info */}
          <View style={styles.header}>
            <TouchableOpacity
              style={styles.backButton}
              onPress={() => {
                SoundManager.play('tap');
                navigation.goBack();
              }}
              disabled={isSpinning}
            >
              <Text style={styles.backText}>← 変更</Text>
            </TouchableOpacity>
            <Text style={styles.title}>SPIN FOR GOOD</Text>
          </View>

          {/* Active project banner */}
          <View style={styles.projectBanner}>
            <View style={styles.projectBannerLeft}>
              <Text style={styles.projectBannerFlag}>{project.flag}</Text>
              <View>
                <Text style={styles.projectBannerName}>{project.emoji} {project.name}</Text>
                <View style={styles.projectBannerRates}>
                  <Text style={styles.bannerRateText}>
                    還元 <Text style={{ color: COLORS.gold }}>{selfPct}%</Text>
                  </Text>
                  <Text style={styles.bannerDot}>・</Text>
                  <Text style={styles.bannerRateText}>
                    寄付 <Text style={{ color: COLORS.success }}>{donationPct}%</Text>
                  </Text>
                  <Text style={styles.bannerDot}>・</Text>
                  <View style={styles.bannerStars}>{renderStars(project.luckStars)}</View>
                </View>
              </View>
            </View>
          </View>

          {/* Coin Display */}
          <Animated.View style={[styles.coinContainer, { borderColor: coinBorderColor }]}>
            <Text style={styles.coinIcon}>💰</Text>
            <View style={styles.coinInfo}>
              <Text style={styles.coinAmount}>{game.coins.toLocaleString()}</Text>
              <Text style={styles.coinLabel}>COINS</Text>
            </View>
          </Animated.View>

          {/* Slot Machine + Lever */}
          <View style={styles.machineRow}>
            <SlotMachine
              results={results}
              isSpinning={isSpinning}
              onReelStopped={handleReelStopped}
            />
            <View style={styles.leverWrapper}>
              <SlotLever
                onPull={handleSpin}
                disabled={isSpinning}
                onDragStart={() => setIsDraggingLever(true)}
                onDragEnd={() => setIsDraggingLever(false)}
              />
            </View>
          </View>

          {/* Result Display */}
          <View style={styles.resultArea}>
            {showResult && lastResult && !isSpinning && (
              <Animated.View
                style={[
                  styles.resultContent,
                  { opacity: resultOpacity, transform: [{ scale: resultScale }] },
                ]}
              >
                {lastResult.isWin ? (
                  <>
                    <Text style={styles.winText}>
                      {lastResult.matchCount === 3 ? '🎉 BIG WIN! 🎉' : '✨ WIN! ✨'}
                    </Text>
                    <Text style={styles.payoutText}>
                      +{lastResult.payout.toLocaleString()} コイン（還元{selfPct}%）
                    </Text>
                    <Text style={styles.donationText}>
                      💚 {lastResult.donationAmount.toLocaleString()} コイン → {project.flag} {project.country}
                    </Text>
                  </>
                ) : (
                  <Text style={styles.loseText}>もう一度チャレンジ！ 🎲</Text>
                )}
              </Animated.View>
            )}
            {notEnoughCoins && (
              <View style={styles.resultContent}>
                <Text style={styles.errorText}>⚠️ コインが足りません</Text>
                <TouchableOpacity
                  style={styles.refillButton}
                  onPress={() => {
                    SoundManager.play('tap');
                    game.refillCoins();
                  }}
                >
                  <Text style={styles.refillText}>🎁 {1000}コイン追加</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>

          {/* Bet Selector */}
          <View style={styles.betContainer}>
            <Text style={styles.betLabel}>BET</Text>
            <View style={styles.betOptions}>
              {BET_OPTIONS.map(option => (
                <TouchableOpacity
                  key={option}
                  style={[styles.betButton, bet === option && styles.betButtonActive]}
                  onPress={() => {
                    if (!isSpinning) {
                      SoundManager.play('tap');
                      setBet(option);
                    }
                  }}
                  disabled={isSpinning}
                  activeOpacity={0.7}
                >
                  <Text style={[styles.betText, bet === option && styles.betTextActive]}>
                    {option}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          {/* Stats Bar */}
          <View style={styles.donationBar}>
            <View style={styles.donationInner}>
              <Text style={styles.donationBarIcon}>🌍</Text>
              <View>
                <Text style={styles.donationLabel}>トータル寄付</Text>
                <Text style={styles.donationValue}>
                  {game.totalDonated.toLocaleString()} コイン
                </Text>
              </View>
            </View>
            <View style={styles.statsRow}>
              <View style={styles.statItem}>
                <Text style={styles.statValue}>{game.totalSpins}</Text>
                <Text style={styles.statLabel}>回転数</Text>
              </View>
              <View style={styles.statDivider} />
              <View style={styles.statItem}>
                <Text style={styles.statValue}>{game.totalWins}</Text>
                <Text style={styles.statLabel}>当たり</Text>
              </View>
              <View style={styles.statDivider} />
              <View style={styles.statItem}>
                <Text style={styles.statValue}>
                  {game.totalSpins > 0 ? Math.round((game.totalWins / game.totalSpins) * 100) : 0}%
                </Text>
                <Text style={styles.statLabel}>勝率</Text>
              </View>
            </View>
          </View>
        </ScrollView>
      </SafeAreaView>
    </LinearGradient>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  safeArea: { flex: 1 },
  scrollContent: { alignItems: 'center', paddingBottom: 24 },

  // Header
  header: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 8,
    paddingBottom: 4,
    paddingHorizontal: SPACING.md,
    position: 'relative',
  },
  backButton: {
    position: 'absolute',
    left: SPACING.md,
    paddingVertical: 6,
    paddingHorizontal: 12,
    backgroundColor: COLORS.surface,
    borderRadius: BORDER_RADIUS.round,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    zIndex: 10,
  },
  backText: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.gold,
    fontWeight: '700',
  },
  title: {
    fontSize: FONT_SIZES.xxl,
    fontWeight: '900',
    color: COLORS.gold,
    letterSpacing: 3,
    textShadowColor: COLORS.goldDark,
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 8,
  },

  // Project banner
  projectBanner: {
    width: SCREEN_WIDTH - 32,
    backgroundColor: COLORS.surface,
    borderRadius: BORDER_RADIUS.md,
    padding: 10,
    marginVertical: 6,
    borderWidth: 1,
    borderColor: COLORS.gold,
    flexDirection: 'row',
    alignItems: 'center',
    ...SHADOWS.goldSubtle,
  },
  projectBannerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  projectBannerFlag: {
    fontSize: 28,
  },
  projectBannerName: {
    fontSize: FONT_SIZES.md,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  projectBannerRates: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 3,
  },
  bannerRateText: {
    fontSize: FONT_SIZES.xs,
    color: COLORS.textMuted,
    fontWeight: '600',
  },
  bannerDot: {
    color: COLORS.textMuted,
    marginHorizontal: 4,
    fontSize: FONT_SIZES.xs,
  },
  bannerStars: {
    flexDirection: 'row',
    gap: 1,
  },

  // Coin Display
  coinContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: BORDER_RADIUS.round,
    borderWidth: 2,
    marginVertical: 6,
    ...SHADOWS.goldSubtle,
  },
  coinIcon: { fontSize: 28, marginRight: 10 },
  coinInfo: { alignItems: 'center' },
  coinAmount: { fontSize: FONT_SIZES.xxl, fontWeight: '800', color: COLORS.gold },
  coinLabel: { fontSize: FONT_SIZES.xs, fontWeight: '700', color: COLORS.textMuted, letterSpacing: 2, marginTop: -2 },

  // Machine layout
  machineRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  leverWrapper: { marginLeft: -12, marginTop: 20 },

  // Result
  resultArea: { minHeight: 70, justifyContent: 'center', alignItems: 'center', paddingVertical: 4 },
  resultContent: { alignItems: 'center' },
  winText: { fontSize: FONT_SIZES.xl, fontWeight: '900', color: COLORS.gold, textShadowColor: COLORS.goldDark, textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 6 },
  payoutText: { fontSize: FONT_SIZES.lg, fontWeight: '700', color: COLORS.white, marginTop: 2 },
  donationText: { fontSize: FONT_SIZES.md, color: COLORS.success, marginTop: 2 },
  loseText: { fontSize: FONT_SIZES.lg, color: COLORS.textSecondary, fontWeight: '600' },
  errorText: { fontSize: FONT_SIZES.md, color: COLORS.warning, fontWeight: '600', marginBottom: 8 },
  refillButton: { backgroundColor: COLORS.surfaceLight, paddingHorizontal: 20, paddingVertical: 10, borderRadius: BORDER_RADIUS.round, borderWidth: 1, borderColor: COLORS.gold },
  refillText: { color: COLORS.gold, fontWeight: '700', fontSize: FONT_SIZES.md },

  // Bet Selector
  betContainer: { alignItems: 'center', marginVertical: 8 },
  betLabel: { fontSize: FONT_SIZES.sm, fontWeight: '700', color: COLORS.textMuted, letterSpacing: 3, marginBottom: 8 },
  betOptions: { flexDirection: 'row', gap: 10 },
  betButton: { width: 60, height: 40, borderRadius: BORDER_RADIUS.md, backgroundColor: COLORS.surface, borderWidth: 1.5, borderColor: COLORS.cardBorder, justifyContent: 'center', alignItems: 'center' },
  betButtonActive: { borderColor: COLORS.gold, backgroundColor: COLORS.surfaceLight, ...SHADOWS.goldSubtle },
  betText: { fontSize: FONT_SIZES.lg, fontWeight: '700', color: COLORS.textMuted },
  betTextActive: { color: COLORS.gold },

  // Donation Bar
  donationBar: { width: SCREEN_WIDTH - 40, backgroundColor: COLORS.surface, borderRadius: BORDER_RADIUS.lg, padding: SPACING.md, marginTop: 12, borderWidth: 1, borderColor: COLORS.cardBorder },
  donationInner: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  donationBarIcon: { fontSize: 32, marginRight: 12 },
  donationLabel: { fontSize: FONT_SIZES.sm, color: COLORS.textMuted, fontWeight: '600' },
  donationValue: { fontSize: FONT_SIZES.xl, fontWeight: '800', color: COLORS.success },
  statsRow: { flexDirection: 'row', justifyContent: 'space-around', borderTopWidth: 1, borderTopColor: COLORS.divider, paddingTop: 12 },
  statItem: { alignItems: 'center', flex: 1 },
  statValue: { fontSize: FONT_SIZES.lg, fontWeight: '800', color: COLORS.textPrimary },
  statLabel: { fontSize: FONT_SIZES.xs, color: COLORS.textMuted, marginTop: 2 },
  statDivider: { width: 1, backgroundColor: COLORS.divider },
});

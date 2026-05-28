// ReportScreen: Donation charts, statistics, and rankings

import React, { useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Dimensions,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LineChart } from 'react-native-chart-kit';
import { useGame } from '../context/GameContext';
import { MOCK_RANKINGS, generateMockDonationHistory } from '../services/mockData';
import { COLORS, GRADIENTS, SPACING, FONT_SIZES, BORDER_RADIUS, SHADOWS } from '../constants/theme';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const CHART_WIDTH = SCREEN_WIDTH - 48;

export const ReportScreen: React.FC = () => {
  const game = useGame();

  // Generate donation history for chart
  const donationHistory = useMemo(
    () => generateMockDonationHistory(game.totalDonated + 5000),
    [game.totalDonated],
  );

  // Merge user into rankings
  const rankings = useMemo(() => {
    const userEntry = {
      rank: 0,
      name: 'あなた',
      totalDonation: game.totalDonated,
      avatar: '⭐',
    };
    const merged = [...MOCK_RANKINGS, userEntry]
      .sort((a, b) => b.totalDonation - a.totalDonation)
      .map((entry, i) => ({ ...entry, rank: i + 1 }));
    return merged;
  }, [game.totalDonated]);

  const chartData = {
    labels: donationHistory.filter((_, i) => i % 3 === 0).map(d => d.date),
    datasets: [
      {
        data: donationHistory.filter((_, i) => i % 3 === 0).map(d => d.amount || 0),
        color: (opacity = 1) => `rgba(255, 215, 0, ${opacity})`,
        strokeWidth: 2,
      },
    ],
  };

  const chartConfig = {
    backgroundColor: 'transparent',
    backgroundGradientFrom: COLORS.surface,
    backgroundGradientTo: COLORS.surface,
    decimalCount: 0,
    color: (opacity = 1) => `rgba(255, 215, 0, ${opacity})`,
    labelColor: (opacity = 1) => `rgba(160, 160, 192, ${opacity})`,
    style: { borderRadius: 16 },
    propsForDots: {
      r: '4',
      strokeWidth: '2',
      stroke: COLORS.gold,
    },
    propsForBackgroundLines: {
      strokeDasharray: '',
      stroke: COLORS.divider,
      strokeWidth: 0.5,
    },
  };

  return (
    <LinearGradient colors={[...GRADIENTS.background]} style={styles.container}>
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {/* Header */}
          <View style={styles.header}>
            <Text style={styles.title}>📊 レポート</Text>
            <Text style={styles.subtitle}>あなたの貢献を確認しよう</Text>
          </View>

          {/* Stats Cards */}
          <View style={styles.statsGrid}>
            <View style={[styles.statCard, { borderColor: COLORS.gold }]}>
              <Text style={styles.statEmoji}>💰</Text>
              <Text style={[styles.statValue, { color: COLORS.gold }]}>
                {game.coins.toLocaleString()}
              </Text>
              <Text style={styles.statLabel}>所持コイン</Text>
            </View>
            <View style={[styles.statCard, { borderColor: COLORS.success }]}>
              <Text style={styles.statEmoji}>🌍</Text>
              <Text style={[styles.statValue, { color: COLORS.success }]}>
                {game.totalDonated.toLocaleString()}
              </Text>
              <Text style={styles.statLabel}>トータル寄付</Text>
            </View>
            <View style={[styles.statCard, { borderColor: COLORS.neonBlue }]}>
              <Text style={styles.statEmoji}>🎰</Text>
              <Text style={[styles.statValue, { color: COLORS.neonBlue }]}>
                {game.totalSpins}
              </Text>
              <Text style={styles.statLabel}>回転数</Text>
            </View>
            <View style={[styles.statCard, { borderColor: COLORS.neonPink }]}>
              <Text style={styles.statEmoji}>🏆</Text>
              <Text style={[styles.statValue, { color: COLORS.neonPink }]}>
                {game.totalSpins > 0
                  ? `${Math.round((game.totalWins / game.totalSpins) * 100)}%`
                  : '0%'}
              </Text>
              <Text style={styles.statLabel}>勝率</Text>
            </View>
          </View>

          {/* Donation Chart */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>📈 募金額の推移</Text>
            <View style={styles.chartContainer}>
              <LineChart
                data={chartData}
                width={CHART_WIDTH}
                height={200}
                chartConfig={chartConfig}
                bezier
                style={styles.chart}
                withInnerLines={true}
                withOuterLines={false}
                withVerticalLabels={true}
                withHorizontalLabels={true}
                fromZero
              />
            </View>
          </View>

          {/* Rankings */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>🏆 募金ランキング</Text>
            <View style={styles.rankingList}>
              {rankings.map((entry, index) => {
                const isUser = entry.name === 'あなた';
                return (
                  <View
                    key={index}
                    style={[
                      styles.rankingItem,
                      isUser && styles.rankingItemUser,
                    ]}
                  >
                    <View style={styles.rankBadge}>
                      <Text style={[
                        styles.rankNumber,
                        entry.rank <= 3 && styles.rankNumberTop,
                      ]}>
                        {entry.rank}
                      </Text>
                    </View>
                    <Text style={styles.rankAvatar}>{entry.avatar}</Text>
                    <View style={styles.rankInfo}>
                      <Text style={[
                        styles.rankName,
                        isUser && styles.rankNameUser,
                      ]}>
                        {entry.name}
                      </Text>
                      <Text style={styles.rankDonation}>
                        {entry.totalDonation.toLocaleString()} コイン
                      </Text>
                    </View>
                    {entry.rank <= 3 && (
                      <Text style={styles.rankMedal}>
                        {entry.rank === 1 ? '🥇' : entry.rank === 2 ? '🥈' : '🥉'}
                      </Text>
                    )}
                  </View>
                );
              })}
            </View>
          </View>

          {/* Recent History */}
          {game.slotLogs.length > 0 && (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>📝 最近の履歴</Text>
              <View style={styles.historyList}>
                {game.slotLogs.slice(0, 10).map((log, index) => (
                  <View key={log.id} style={styles.historyItem}>
                    <View style={styles.historyLeft}>
                      <View style={styles.historySymbols}>
                        {log.symbols.map((s, i) => (
                          <Text key={i} style={styles.historyEmoji}>{s}</Text>
                        ))}
                      </View>
                      {log.projectName ? (
                        <Text style={styles.historyProject}>→ {log.projectName}</Text>
                      ) : null}
                    </View>
                    <View style={styles.historyInfo}>
                      <Text style={[
                        styles.historyPayout,
                        log.payout > 0 ? styles.historyWin : styles.historyLoss,
                      ]}>
                        {log.payout > 0 ? `+${log.payout}` : `-${log.bet}`}
                      </Text>
                      {log.donation > 0 && (
                        <Text style={styles.historyDonation}>
                          寄付: {log.donation}
                        </Text>
                      )}
                    </View>
                  </View>
                ))}
              </View>
            </View>
          )}
        </ScrollView>
      </SafeAreaView>
    </LinearGradient>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  safeArea: { flex: 1 },
  scrollContent: { paddingBottom: 32 },

  // Header
  header: {
    alignItems: 'center',
    paddingTop: 12,
    paddingBottom: 16,
  },
  title: {
    fontSize: FONT_SIZES.xxl,
    fontWeight: '900',
    color: COLORS.gold,
    letterSpacing: 2,
  },
  subtitle: {
    fontSize: FONT_SIZES.md,
    color: COLORS.textSecondary,
    marginTop: 4,
  },

  // Stats Grid
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 12,
    paddingHorizontal: SPACING.md,
    marginBottom: 8,
  },
  statCard: {
    width: (SCREEN_WIDTH - 60) / 2,
    backgroundColor: COLORS.surface,
    borderRadius: BORDER_RADIUS.lg,
    padding: SPACING.md,
    alignItems: 'center',
    borderWidth: 1,
    ...SHADOWS.dark,
  },
  statEmoji: {
    fontSize: 28,
    marginBottom: 4,
  },
  statValue: {
    fontSize: FONT_SIZES.xl,
    fontWeight: '800',
  },
  statLabel: {
    fontSize: FONT_SIZES.xs,
    color: COLORS.textMuted,
    marginTop: 2,
    fontWeight: '600',
  },

  // Sections
  section: {
    paddingHorizontal: SPACING.md,
    marginTop: 20,
  },
  sectionTitle: {
    fontSize: FONT_SIZES.lg,
    fontWeight: '800',
    color: COLORS.textPrimary,
    marginBottom: 12,
  },

  // Chart
  chartContainer: {
    backgroundColor: COLORS.surface,
    borderRadius: BORDER_RADIUS.lg,
    padding: 8,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    overflow: 'hidden',
  },
  chart: {
    borderRadius: BORDER_RADIUS.lg,
  },

  // Rankings
  rankingList: {
    gap: 8,
  },
  rankingItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    borderRadius: BORDER_RADIUS.md,
    padding: 12,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
  },
  rankingItemUser: {
    borderColor: COLORS.gold,
    backgroundColor: COLORS.surfaceLight,
    ...SHADOWS.goldSubtle,
  },
  rankBadge: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: COLORS.surfaceHighlight,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
  },
  rankNumber: {
    fontSize: FONT_SIZES.md,
    fontWeight: '800',
    color: COLORS.textSecondary,
  },
  rankNumberTop: {
    color: COLORS.gold,
  },
  rankAvatar: {
    fontSize: 24,
    marginRight: 10,
  },
  rankInfo: {
    flex: 1,
  },
  rankName: {
    fontSize: FONT_SIZES.md,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  rankNameUser: {
    color: COLORS.gold,
  },
  rankDonation: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textMuted,
    marginTop: 2,
  },
  rankMedal: {
    fontSize: 24,
  },

  // History
  historyList: {
    gap: 6,
  },
  historyItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: BORDER_RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
  },
  historyLeft: {
    flex: 1,
  },
  historySymbols: {
    flexDirection: 'row',
    gap: 6,
  },
  historyEmoji: {
    fontSize: 22,
  },
  historyProject: {
    fontSize: FONT_SIZES.xs,
    color: COLORS.textMuted,
    marginTop: 3,
  },
  historyInfo: {
    alignItems: 'flex-end',
  },
  historyPayout: {
    fontSize: FONT_SIZES.md,
    fontWeight: '700',
  },
  historyWin: {
    color: COLORS.success,
  },
  historyLoss: {
    color: COLORS.casinoRedLight,
  },
  historyDonation: {
    fontSize: FONT_SIZES.xs,
    color: COLORS.success,
    marginTop: 2,
  },
});

import { Text } from '../components/AppText';
import React, { useCallback, useMemo, useState } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { LineChart } from 'react-native-chart-kit';
import { ArcadeHeader, ArcadeScreen, CabinetDisplay, Eyebrow, PixelHeart, SectionHeading, arcadeStyles } from '../components/ArcadeUI';
import { HistorySymbol } from '../components/PixelSymbol';
import { AccountPanel } from '../components/AccountPanel';
import { useGame } from '../context/GameContext';
import { MOCK_RANKINGS } from '../services/mockData';
import { getDonationHistory } from '../services/donationHistory';
import { COLORS, CONTENT_WIDTH, FONTS } from '../constants/theme';

export const ReportScreen: React.FC = () => {
  const game = useGame();
  const { width } = useWindowDimensions();
  const titleSize = Math.min(40, Math.floor((width - 48) / 8.5));
  const [chartWidth, setChartWidth] = useState(Math.min(width - 48, CONTENT_WIDTH) - 2);
  const [reportDate, setReportDate] = useState(() => new Date());
  useFocusEffect(useCallback(() => { setReportDate(new Date()); }, []));
  const history = useMemo(() => game.history ?? getDonationHistory(game.slotLogs, reportDate), [game.history, game.slotLogs, reportDate]);
  const rankings = useMemo(() => game.rankings ?? [...MOCK_RANKINGS, { rank: 0, name: 'あなた', totalDonation: game.totalDonated, avatar: '', isYou: true }]
    .sort((a, b) => b.totalDonation - a.totalDonation).map((entry, index) => ({ ...entry, rank: index + 1 })), [game.rankings, game.totalDonated]);
  const chartData = {
    labels: history.map((day, index) => (index % 4 === 0 && index < history.length - 2) || index === history.length - 1 ? day.date : ''),
    datasets: [{ data: history.map(day => day.amount), strokeWidth: 2, color: () => COLORS.mint }],
  };
  return <ArcadeScreen>
    <ArcadeHeader coins={game.coins} />
    <Eyebrow>YOUR PERSONAL HIGH SCORE</Eyebrow>
    <Text style={[arcadeStyles.title, { fontSize: titleSize, lineHeight: titleSize * 1.2 }]}>いいこと、{ '\n' }積みかさねよう。</Text>
    <Text style={[arcadeStyles.body, { marginTop: 16, marginBottom: 24 }]}>あなたのプレイがつくった、{ '\n' }小さな変化。</Text>

    <CabinetDisplay>
      <View style={styles.impact}>
        <View style={styles.impactLabel}><PixelHeart size={18} /><Text style={styles.impactEyebrow}>TOTAL IMPACT</Text></View>
        <Text style={styles.impactValue}>{game.totalDonated.toLocaleString()}<Text style={styles.impactUnit}> COINS</Text></Text>
        <Text style={styles.impactDescription}>これまでに届けた寄付相当コイン</Text>
      </View>
    </CabinetDisplay>
    <View style={styles.metrics}>
      <Metric icon="wallet-outline" label="所持コイン" value={game.coins.toLocaleString()} color={COLORS.yellow} />
      <Metric icon="game-controller-outline" label="プレイ回数" value={game.totalSpins.toLocaleString()} />
      <Metric icon="trophy-outline" label="当たり回数" value={game.totalWins.toLocaleString()} color={COLORS.pink} />
      <Metric icon="stats-chart-outline" label="勝率" value={game.totalSpins > 0 ? `${Math.round(game.totalWins / game.totalSpins * 100)}%` : '0%'} color={COLORS.mint} />
    </View>

    <SectionHeading index="01" title="貢献のあしあと" aside="LAST 14 DAYS" />
    <View style={styles.chart} onLayout={event => setChartWidth(event.nativeEvent.layout.width - 2)}>
      <LineChart width={Math.max(1, chartWidth)} height={210} data={chartData} fromZero withOuterLines={false} withVerticalLines={false}
        withShadow={false} withDots={game.totalDonated > 0}
        chartConfig={{
          backgroundGradientFrom: COLORS.display, backgroundGradientTo: COLORS.display,
          decimalPlaces: 0, color: (opacity = 1) => `rgba(114,241,189,${opacity})`,
          labelColor: () => COLORS.textMuted,
          propsForDots: { r: '3', stroke: COLORS.mint, strokeWidth: '1' },
          propsForLabels: { fontSize: 9, fontFamily: FONTS.ui },
          propsForBackgroundLines: { stroke: COLORS.divider, strokeDasharray: '4 6' },
        }} />
    </View>
    <Text style={[arcadeStyles.note, { marginTop: 12 }]}>{game.totalDonated === 0 ? 'まだ寄付の記録はありません。最初のスピンから始めよう。' : '実際のプレイ履歴による、日ごとの累計コイン。'}</Text>

    <SectionHeading index="02" title="みんなのハイスコア" aside="DONATION RANKING" />
    <View style={styles.rankingPanel}>
      <View style={styles.rankingHead}><Text style={styles.tableLabel}>PLAYER</Text><Text style={styles.tableLabel}>COINS</Text></View>
      {rankings.map(entry => <View key={entry.rank} style={[styles.rankRow, entry.isYou && styles.yourRow]}>
        <Text style={[styles.rank, entry.rank <= 3 && { color: COLORS.yellow }]}>{String(entry.rank).padStart(2, '0')}</Text>
        <Text style={[styles.player, entry.isYou && { color: COLORS.mint }]}>{entry.name}{entry.isYou ? '  ← YOU' : ''}</Text>
        <Text style={styles.rankValue}>{entry.totalDonation.toLocaleString()}</Text>
      </View>)}
    </View>
    <Text style={[arcadeStyles.note, { marginTop: 12 }]}>{game.backendEnabled ? 'プレイヤーの貢献額を集計しています。' : '他のプレイヤーはサンプルです。あなたのスコアは実際のプレイ履歴から集計しています。'}</Text>

    <SectionHeading index="03" title="最近のプレイ" aside="PLAY LOG" />
    {game.slotLogs.length === 0 ? <View style={[arcadeStyles.panel, styles.empty]}>
      <Ionicons name="ticket-outline" size={28} color={COLORS.lavender} />
      <Text style={arcadeStyles.note}>プレイの記録がここに並びます。</Text>
    </View> : <View style={styles.logs}>{game.slotLogs.slice(0, 10).map(log => {
      const net = log.payout - log.bet;
      return <View key={log.id} style={styles.log}>
        <View style={{ flex: 1, gap: 8 }}>
          <View style={styles.symbols}>{log.symbols.map((emoji, index) => <HistorySymbol key={index} emoji={emoji} />)}</View>
          <Text style={styles.logProject}>{log.projectName}</Text>
        </View>
        <View style={styles.logNumbers}><Text style={[styles.logNet, { color: net >= 0 ? COLORS.mint : COLORS.textSecondary }]}>{net >= 0 ? '+' : ''}{net.toLocaleString()}</Text><Text style={styles.logDonation}>寄付 ＋{log.donation.toLocaleString()}</Text></View>
      </View>;
    })}</View>}
    <AccountPanel />
  </ArcadeScreen>;
};

function Metric({ icon, label, value, color = COLORS.lavender }: {
  icon: React.ComponentProps<typeof Ionicons>['name']; label: string; value: string; color?: string;
}) {
  return <View style={styles.metric}><View style={styles.metricTop}><Ionicons name={icon} size={17} color={color} /><Text style={styles.metricLabel}>{label}</Text></View><Text style={[styles.metricValue, { color }]}>{value}</Text></View>;
}

const styles = StyleSheet.create({
  impact: { padding: 24, alignItems: 'center' },
  impactLabel: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  impactEyebrow: { fontSize: 10, fontWeight: '700', letterSpacing: 2, color: COLORS.mint },
  impactValue: { fontSize: 48, lineHeight: 64, fontWeight: '700', color: COLORS.mint, fontVariant: ['tabular-nums'], letterSpacing: -2 },
  impactUnit: { fontSize: 11, letterSpacing: 1, color: COLORS.textMuted },
  impactDescription: { color: COLORS.textSecondary, fontSize: 11, marginTop: 4 },
  metrics: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 20 },
  metric: { flexBasis: '46%', flexGrow: 1, backgroundColor: COLORS.surface, borderWidth: 1, borderTopWidth: 2, borderColor: COLORS.cardBorder, borderRadius: 8, padding: 16 },
  metricTop: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  metricLabel: { color: COLORS.textSecondary, fontSize: 11 },
  metricValue: { fontSize: 28, fontWeight: '700', marginTop: 12, fontVariant: ['tabular-nums'] },
  chart: { borderRadius: 16, backgroundColor: COLORS.display, borderWidth: 1, borderColor: COLORS.cardBorder, overflow: 'hidden', paddingTop: 16, paddingBottom: 8 },
  rankingPanel: { padding: 16, backgroundColor: COLORS.display, borderWidth: 1, borderColor: COLORS.cardBorder, borderRadius: 16 },
  rankingHead: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 10, paddingBottom: 12 },
  tableLabel: { color: COLORS.textMuted, fontSize: 9, letterSpacing: 2 },
  rankRow: { flexDirection: 'row', alignItems: 'center', minHeight: 48, gap: 12, paddingHorizontal: 10, borderRadius: 4 },
  yourRow: { backgroundColor: COLORS.surfaceHighlight, borderWidth: 1, borderColor: COLORS.cardBorder },
  rank: { color: COLORS.textMuted, fontSize: 12, fontVariant: ['tabular-nums'] },
  player: { flex: 1, color: COLORS.textSecondary, fontSize: 13, fontWeight: '700' },
  rankValue: { color: COLORS.yellow, fontSize: 13, fontWeight: '700', fontVariant: ['tabular-nums'] },
  empty: { alignItems: 'center', gap: 14, padding: 32 },
  logs: { gap: 8 },
  log: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16, backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.cardBorder, borderRadius: 8 },
  symbols: { flexDirection: 'row', gap: 8 },
  logProject: { color: COLORS.textMuted, fontSize: 10, lineHeight: 16 },
  logNumbers: { alignItems: 'flex-end', gap: 6 },
  logNet: { fontSize: 17, fontWeight: '700', fontVariant: ['tabular-nums'] },
  logDonation: { color: COLORS.mint, fontSize: 10 },
});

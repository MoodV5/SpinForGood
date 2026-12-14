import { Text } from '../components/AppText';
import React, { useCallback, useMemo, useState } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { LineChart } from 'react-native-chart-kit';
import { ArcadeHeader, ArcadeScreen, CabinetDisplay, PixelHeart, SectionHeading, arcadeStyles } from '../components/ArcadeUI';
import { HistorySymbol } from '../components/PixelSymbol';
import { AccountPanel } from '../components/AccountPanel';
import { useGame } from '../context/GameContext';
import { usePreferences } from '../context/Preferences';
import { ImpactCard } from '../components/ImpactCard';
import { row,Chip } from '../components/ArcadeControls';
import { gameApi } from '../services/gameApiClient';
import { jstDay } from '../../server/src/arcade';
import { MOCK_RANKINGS, type RankingEntry } from '../services/mockData';
import { getDonationHistory } from '../services/donationHistory';
import { COLORS, raised, inset, CONTENT_WIDTH, FONTS } from '../constants/theme';

export const ReportScreen: React.FC = () => {
  const game = useGame();
  const { prefs } = usePreferences();
  const panel = prefs.dark ? {backgroundColor:'#222c43'}:undefined;
  const ink = prefs.dark ? {color:'#eff5ff'}:undefined;
  const { width } = useWindowDimensions();
  const [chartWidth, setChartWidth] = useState(Math.min(width - 32, CONTENT_WIDTH) - 2);
  const [reportDate, setReportDate] = useState(() => new Date());
  useFocusEffect(useCallback(() => { setReportDate(new Date()); }, []));
  const history = useMemo(() => game.history ?? getDonationHistory(game.slotLogs, reportDate), [game.history, game.slotLogs, reportDate]);
  const [period,setPeriod] = useState('all');
  const [scores,setScores] = useState<RankingEntry[] | null>(null);
  const [error,setError] = useState('');
  useFocusEffect(useCallback(()=>{
    let active = true;
    setError('');setScores(null);
    if (period==='all') return;
    if (gameApi) {
      gameApi.rankings(period).then(data=>{ if (active) setScores(data); }).catch(e=>{ if(active) setError(e.message); });
    } else {
      const start = new Date(jstDay()+'T00:00:00Z');
      start.setUTCDate(period==='month'?1:start.getUTCDate()-(start.getUTCDay()+6)%7);
      const totalDonation = game.slotLogs.reduce((sum,l)=>sum+(l.timestamp.getTime()>=start.getTime()-32400000?l.donation:0),0);
      setScores([{name:game.nickname ?? 'あなた',avatar:game.player.avatar,isYou:true,rank:1,totalDonation}]);
    }
    return ()=>{active=false;};
  },[period,game.slotLogs,game.nickname,game.player.avatar]));
  const rankings = useMemo(() => game.rankings ?? [...MOCK_RANKINGS, { rank: 0, name: 'あなた', totalDonation: game.totalDonated, avatar: '', isYou: true }]
    .sort((a, b) => b.totalDonation - a.totalDonation).map((entry, index) => ({ ...entry, rank: index + 1 })), [game.rankings, game.totalDonated]);
  const chartData = {
    labels: history.map((day, index) => (index % 4 === 0 && index < history.length - 2) || index === history.length - 1 ? day.date : ''),
    datasets: [{ data: history.map(day => day.amount), strokeWidth: 2, color: () => COLORS.indigo }],
  };
  return <ArcadeScreen>
    <ArcadeHeader coins={game.coins} />
    <CabinetDisplay>
      <View style={styles.impact}>
        <View style={styles.impactLabel}><PixelHeart color={COLORS.white} size={18} /><Text style={styles.impactEyebrow}>TOTAL IMPACT</Text></View>
        <Text style={styles.impactValue}>{game.totalDonated.toLocaleString()}<Text style={styles.impactUnit}> COINS</Text></Text>
        <Text style={styles.impactDescription}>これまでに届けた寄付相当コイン</Text>
      </View>
    </CabinetDisplay>
    <View style={styles.metrics}>
      <Metric icon="wallet-outline" label="所持コイン" value={game.coins.toLocaleString()} />
      <Metric icon="game-controller-outline" label="プレイ回数" value={game.totalSpins.toLocaleString()} />
      <Metric icon="trophy-outline" label="当たり回数" value={game.totalWins.toLocaleString()} />
      <Metric icon="stats-chart-outline" label="勝率" value={game.totalSpins > 0 ? `${Math.round(game.totalWins / game.totalSpins * 100)}%` : '0%'} />
    </View>

    <SectionHeading title="貢献のあしあと" aside="LAST 14 DAYS" />
    <View style={styles.chart} onLayout={event => setChartWidth(event.nativeEvent.layout.width - 2)}>
      <LineChart width={Math.max(1, chartWidth)} height={210} data={chartData} fromZero withOuterLines={false} withVerticalLines={false}
        withShadow={false} withDots={game.totalDonated > 0}
        chartConfig={{
          backgroundGradientFrom: COLORS.platinum, backgroundGradientTo: COLORS.platinum,
          decimalPlaces: 0, color: (opacity = 1) => `rgba(61,79,151,${opacity})`,
          labelColor: () => COLORS.indigo,
          propsForDots: { r: '3', stroke: COLORS.white, strokeWidth: '1' },
          propsForLabels: { fontSize: 11, fontFamily: FONTS.ui },
          propsForBackgroundLines: { stroke: COLORS.canvas, strokeDasharray: '4 6' },
        }} />
    </View>
    <Text style={[arcadeStyles.note, { marginTop: 8, padding: 8, backgroundColor: COLORS.ice }]}>{game.totalDonated === 0 ? 'まだ寄付の記録はありません。最初のスピンから始めよう。' : '実際のプレイ履歴による、日ごとの累計コイン。'}</Text>

    <SectionHeading title="みんなのハイスコア" aside="DONATION RANKING" />
    <View style={[styles.rankingPanel,panel]}>
      <View style={[row,{marginBottom:12}]}>{['all','week','month'].map((v,i)=><Chip key={v} label={['累計','今週','今月'][i]} selected={period===v} onPress={()=>setPeriod(v)}/>)}</View>
      {period!=='all' && !scores && <Text style={arcadeStyles.note}>{error || '集計中…'}</Text>}
      <View style={styles.rankingHead}><Text style={[styles.tableLabel,ink]}>PLAYER</Text><Text style={[styles.tableLabel,ink]}>COINS</Text></View>
      {(period==='all'?rankings:scores ?? []).map(entry => <View key={entry.rank} style={[styles.rankRow, entry.isYou && styles.yourRow]}>
        <Text style={[styles.rank, entry.rank <= 3 && { color: COLORS.carbon, fontWeight: '900' },entry.isYou?undefined:ink]}>{String(entry.rank).padStart(2, '0')}</Text>
        <Text style={[styles.player, ink, entry.isYou && { color: COLORS.carbon }]}>{entry.avatar} {entry.name}{entry.isYou ? '  ← YOU' : ''}</Text>
        <Text style={[styles.rankValue,entry.isYou?undefined:ink]}>{entry.totalDonation.toLocaleString()}</Text>
      </View>)}
    </View>
    <Text style={[arcadeStyles.note, { marginTop: 8, padding: 8, backgroundColor: COLORS.ice }]}>{game.backendEnabled ? 'プレイヤーの貢献額を集計しています。' : '他のプレイヤーはサンプルです。あなたのスコアは実際のプレイ履歴から集計しています。'}</Text>

    <SectionHeading title="最近のプレイ" aside="PLAY LOG" />
    {game.slotLogs.length === 0 ? <View style={[arcadeStyles.panel, styles.empty]}>
      <Ionicons name="ticket-outline" size={28} color={COLORS.red} />
      <Text style={arcadeStyles.note}>プレイの記録がここに並びます。</Text>
    </View> : <View style={styles.logs}>{game.slotLogs.slice(0, 10).map(log => {
      const net = log.payout - log.bet;
      return <View key={log.id} style={[styles.log,panel]}>
        <View style={{ flex: 1, gap: 8 }}>
          <View style={styles.symbols}>{log.symbols.map((emoji, index) => <HistorySymbol key={index} emoji={emoji} />)}</View>
          <Text style={[styles.logProject,ink]}>{log.free?'FREE · ':''}{log.projectName}</Text>
        </View>
        <View style={styles.logNumbers}><Text style={[styles.logNet, { color: prefs.dark ? (net>=0?COLORS.sky:COLORS.amber) : net >= 0 ? COLORS.teal : COLORS.indigo }]}>{net >= 0 ? '+' : ''}{net.toLocaleString()}</Text><Text style={[styles.logDonation,ink]}>寄付 ＋{log.donation.toLocaleString()}</Text></View>
      </View>;
    })}</View>}
    <View nativeID="impact-card"><ImpactCard/></View>
    <AccountPanel />
  </ArcadeScreen>;
};

function Metric({ icon, label, value, color = COLORS.carbon }: {
  icon: React.ComponentProps<typeof Ionicons>['name']; label: string; value: string; color?: string;
}) {
  return <View style={styles.metric}><View style={styles.metricTop}><Ionicons name={icon} size={17} color={color} /><Text style={styles.metricLabel}>{label}</Text></View><Text style={[styles.metricValue, { color }]}>{value}</Text></View>;
}

const styles = StyleSheet.create({
  impact: { padding: 16, alignItems: 'center' },
  impactLabel: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  impactEyebrow: { fontSize: 11, fontWeight: '700', letterSpacing: 2, color: COLORS.white },
  impactValue: { fontSize: 48, lineHeight: 64, fontWeight: '700', color: COLORS.white, fontVariant: ['tabular-nums'], letterSpacing: -2 },
  impactUnit: { fontSize: 11, letterSpacing: 1, color: COLORS.white },
  impactDescription: { color: COLORS.white, fontSize: 11, marginTop: 4 },
  metrics: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 },
  metric: { flexBasis: '46%', flexGrow: 1, ...raised, backgroundColor: COLORS.platinum, borderRadius: 4, padding: 16 },
  metricTop: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  metricLabel: { color: COLORS.indigo, fontSize: 11 },
  metricValue: { fontSize: 28, fontWeight: '700', marginTop: 12, fontVariant: ['tabular-nums'] },
  chart: { borderRadius: 4, ...raised, backgroundColor: COLORS.platinum, overflow: 'hidden', paddingTop: 16, paddingBottom: 8 },
  rankingPanel: { padding: 16, ...raised, backgroundColor: COLORS.platinum, borderRadius: 4 },
  rankingHead: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 10, paddingBottom: 12 },
  tableLabel: { color: COLORS.indigo, fontSize: 11, letterSpacing: 2 },
  rankRow: { flexDirection: 'row', alignItems: 'center', minHeight: 48, gap: 12, paddingHorizontal: 10, borderRadius: 4 },
  yourRow: { ...inset, backgroundColor: COLORS.ice },
  rank: { color: COLORS.indigo, fontSize: 12, fontVariant: ['tabular-nums'] },
  player: { flex: 1, color: COLORS.indigo, fontSize: 13, fontWeight: '700' },
  rankValue: { color: COLORS.carbon, fontSize: 13, fontWeight: '700', fontVariant: ['tabular-nums'] },
  empty: { alignItems: 'center', gap: 14, padding: 32 },
  logs: { gap: 8, marginBottom: 8 },
  log: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16, ...raised, backgroundColor: COLORS.platinum, borderRadius: 4 },
  symbols: { flexDirection: 'row', gap: 8 },
  logProject: { color: COLORS.indigo, fontSize: 11, lineHeight: 16 },
  logNumbers: { alignItems: 'flex-end', gap: 6 },
  logNet: { fontSize: 17, fontWeight: '700', fontVariant: ['tabular-nums'] },
  logDonation: { color: COLORS.indigo, fontSize: 10 },
});

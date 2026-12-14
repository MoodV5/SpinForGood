import { Text } from '../components/AppText';
import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { ArcadeHeader, ArcadeScreen, CabinetDisplay, Eyebrow, SectionHeading, arcadeStyles } from '../components/ArcadeUI';
import { ProjectStory } from '../components/ProjectStory';
import { Card,Copy } from '../components/ArcadeControls';
import { ProjectCard } from '../components/ProjectCard';
import { useGame } from '../context/GameContext';
import { COLORS, raised, inset } from '../constants/theme';
import { SoundManager } from '../services/soundManager';



export const MapScreen: React.FC = () => {
  const game = useGame();
  const [selectedRegion, setSelectedRegion] = useState<string>('すべて');
  const [expandedProject, setExpandedProject] = useState<string | null>(null);
  const regions = [...new Set(['すべて','お気に入り',...game.projects.map(p=>p.region)])];
  const filtered = game.projects.filter(item => selectedRegion === 'お気に入り' ? game.player.favorites.includes(item.id) : selectedRegion === 'すべて' || item.region === selectedRegion);
  const goal = game.projects.reduce((sum, item) => sum + item.goal, 0);
  const current = game.projects.reduce((sum, item) => sum + item.current + (item.currentIncludesContribution ? 0 : game.donationsByProject[item.id] ?? 0), 0);
  const progress = goal ? Math.floor(current / goal * 100) : 0;

  return <ArcadeScreen>
    <ArcadeHeader coins={game.coins} />
    <CabinetDisplay style={styles.hero}>
      <View style={styles.summary}>
        <Eyebrow color={COLORS.white}>{game.backendEnabled ? 'みんなの支援状況' : 'みんなの支援状況（サンプル）'}</Eyebrow>
        <Text style={styles.total}>{current.toLocaleString()}<Text style={styles.unit}> COINS</Text></Text>
        <View style={styles.track}><View style={[styles.fill, { width: `${Math.min(100, progress)}%` }]} /></View>
        <View style={styles.summaryRow}><Text style={[arcadeStyles.note, { color: COLORS.white }]}>目標 {goal.toLocaleString()} コイン</Text><Text style={styles.percent}>{progress}%</Text></View>
        <View style={styles.contribution}><Text style={styles.contributionLabel}>あなたが届けたコイン</Text><Text style={styles.contributionValue}>{game.totalDonated.toLocaleString()}</Text></View>
      </View>
    </CabinetDisplay>

    {Boolean(game.rules.event) && <Card><Copy bold>{game.rules.event}</Copy>
      <Copy>{game.backendEnabled ? '全プレイヤー' : 'この端末'}の合計　{game.eventTotal.toLocaleString()} / {game.rules.goal.toLocaleString()} 枚</Copy>
      <View style={[styles.track,{marginTop:0}]}><View style={[styles.fill,{backgroundColor:COLORS.amber,width:`${Math.min(100,game.eventTotal*100/game.rules.goal)}%`}]}/></View>
      <Copy>{game.eventTotal>=game.rules.goal?'★ 目標達成！':'あと '+(game.rules.goal-game.eventTotal).toLocaleString()+' 枚'}</Copy>
      {Boolean(game.rules.sponsor && !game.player.owned.includes('noads')) && <Copy>協賛（デモ）　{game.rules.sponsor}</Copy>}
    </Card>}
    <SectionHeading title="支援プロジェクト" aside={`${filtered.length} PROJECTS`} />
    <View style={styles.filters}>
      {regions.map(region => <Pressable key={region} accessibilityRole="button" accessibilityState={{ selected: selectedRegion === region }}
        onPress={() => { SoundManager.play('tap'); setSelectedRegion(region); }}
        style={({ pressed }) => [styles.filter, selectedRegion === region && styles.filterActive, pressed && { opacity: 0.7 }]}>
        <Text style={[styles.filterText, selectedRegion === region && { color: COLORS.white }]}>{region}</Text>
      </Pressable>)}
    </View>
    <View style={styles.list}>{!filtered.length && <Card><Copy>支援先を開いて、★でお気に入りに登録できます。</Copy></Card>}
      {filtered.map(project => <View key={project.id}><ProjectCard project={project} contribution={game.donationsByProject[project.id] ?? 0}
      mode="browse" expanded={expandedProject === project.id} onPress={() => { SoundManager.play('tap'); setExpandedProject(expandedProject === project.id ? null : project.id); }} />
      {expandedProject === project.id && <ProjectStory project={project}/>}</View>)}</View>
    <Text style={[arcadeStyles.note, { marginTop: 12, backgroundColor: COLORS.ice, padding: 12 }]}>プロジェクト情報・初期達成額はサンプルです。{game.backendEnabled ? '全プレイヤーの貢献を加算しています。' : 'あなたの貢献を加算して表示しています。'}当選額の一部を寄付相当額として計算し、実際の送金は行いません。</Text>
  </ArcadeScreen>;
};

const styles = StyleSheet.create({
  hero: { backgroundColor: COLORS.teal },
  summary: { padding: 16 },
  total: { fontSize: 32, fontWeight: '700', color: COLORS.white, fontVariant: ['tabular-nums'], letterSpacing: -1 },
  unit: { fontSize: 11, letterSpacing: 1, color: COLORS.white },
  track: { marginTop: 24, height: 8, backgroundColor: COLORS.carbon, borderRadius: 3, overflow: 'hidden' },
  fill: { height: '100%', backgroundColor: COLORS.ice },
  summaryRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 10 },
  percent: { color: COLORS.white, fontWeight: '700', fontSize: 13 },
  contribution: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 20, paddingTop: 16, borderTopWidth: 1, borderTopColor: COLORS.ice },
  contributionLabel: { fontSize: 12, color: COLORS.white },
  contributionValue: { fontSize: 20, fontWeight: '700', color: COLORS.white, fontVariant: ['tabular-nums'] },
  filters: { flexDirection: 'row',flexWrap:'wrap', gap: 8, marginBottom: 8 },
  filter: { flexGrow:1, paddingHorizontal:6, minHeight: 44, borderRadius: 2, ...raised, backgroundColor: COLORS.platinum, alignItems: 'center', justifyContent: 'center' },
  filterActive: { ...inset, backgroundColor: COLORS.indigo },
  filterText: { color: COLORS.indigo, fontSize: 12, fontWeight: '700' },
  list: { gap: 8 },
});

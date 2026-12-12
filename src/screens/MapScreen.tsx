import { Text } from '../components/AppText';
import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { ArcadeHeader, ArcadeScreen, CabinetDisplay, Eyebrow, SectionHeading, arcadeStyles } from '../components/ArcadeUI';
import { ProjectCard } from '../components/ProjectCard';
import { useGame } from '../context/GameContext';
import { COLORS, raised, inset } from '../constants/theme';
import { SoundManager } from '../services/soundManager';

const REGIONS = ['すべて', 'アフリカ', 'アジア'] as const;

export const MapScreen: React.FC = () => {
  const game = useGame();
  const [selectedRegion, setSelectedRegion] = useState<string>('すべて');
  const [expandedProject, setExpandedProject] = useState<string | null>(null);
  const filtered = game.projects.filter(item => selectedRegion === 'すべて' || item.region === selectedRegion);
  const goal = game.projects.reduce((sum, item) => sum + item.goal, 0);
  const current = game.projects.reduce((sum, item) => sum + item.current + (item.currentIncludesContribution ? 0 : game.donationsByProject[item.id] ?? 0), 0);
  const progress = goal ? Math.round(current / goal * 100) : 0;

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

    <SectionHeading title="支援プロジェクト" aside={`${filtered.length} PROJECTS`} />
    <View style={styles.filters}>
      {REGIONS.map(region => <Pressable key={region} accessibilityRole="button" accessibilityState={{ selected: selectedRegion === region }}
        onPress={() => { SoundManager.play('tap'); setSelectedRegion(region); }}
        style={({ pressed }) => [styles.filter, selectedRegion === region && styles.filterActive, pressed && { opacity: 0.7 }]}>
        <Text style={[styles.filterText, selectedRegion === region && { color: COLORS.white }]}>{region}</Text>
      </Pressable>)}
    </View>
    <View style={styles.list}>{filtered.map(project => <ProjectCard key={project.id} project={project} contribution={game.donationsByProject[project.id] ?? 0}
      mode="browse" expanded={expandedProject === project.id} onPress={() => { SoundManager.play('tap'); setExpandedProject(expandedProject === project.id ? null : project.id); }} />)}</View>
    <Text style={[arcadeStyles.note, { marginTop: 12, backgroundColor: COLORS.ice, padding: 12 }]}>プロジェクト情報・初期達成額はサンプルです。{game.backendEnabled ? '全プレイヤーの貢献を加算しています。' : 'あなたの貢献を加算して表示しています。'}当選額の15〜75%を寄付相当額として計算し、実際の送金は行いません。</Text>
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
  filters: { flexDirection: 'row', gap: 8, marginBottom: 8 },
  filter: { flex: 1, minHeight: 44, borderRadius: 2, ...raised, backgroundColor: COLORS.platinum, alignItems: 'center', justifyContent: 'center' },
  filterActive: { ...inset, backgroundColor: COLORS.indigo },
  filterText: { color: COLORS.indigo, fontSize: 12, fontWeight: '700' },
  list: { gap: 8 },
});

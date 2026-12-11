import { Text } from '../components/AppText';
import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { ArcadeHeader, ArcadeScreen, CabinetDisplay, Eyebrow, SectionHeading, arcadeStyles } from '../components/ArcadeUI';
import { ProjectCard } from '../components/ProjectCard';
import { useGame } from '../context/GameContext';
import { COLORS } from '../constants/theme';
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
    <Eyebrow>CONNECTED BY A LITTLE GOOD</Eyebrow>
    <Text style={arcadeStyles.title}>世界と、{ '\n' }つながる。</Text>
    <Text style={[arcadeStyles.body, { marginTop: 16, marginBottom: 24 }]}>水も、学びも、緑も。{ '\n' }スピンの先にある、6つのストーリー。</Text>
    <CabinetDisplay>
      <View style={styles.summary}>
        <Eyebrow color={COLORS.mint}>{game.backendEnabled ? 'WORLD IMPACT' : 'WORLD IMPACT / SAMPLE'}</Eyebrow>
        <Text style={styles.total}>{current.toLocaleString()}<Text style={styles.unit}> COINS</Text></Text>
        <View style={styles.track}><View style={[styles.fill, { width: `${Math.min(100, progress)}%` }]} /></View>
        <View style={styles.summaryRow}><Text style={arcadeStyles.note}>目標 {goal.toLocaleString()} コイン</Text><Text style={styles.percent}>{progress}%</Text></View>
        <View style={styles.contribution}><Text style={styles.contributionLabel}>あなたが届けたコイン</Text><Text style={styles.contributionValue}>{game.totalDonated.toLocaleString()}</Text></View>
      </View>
    </CabinetDisplay>

    <SectionHeading index="03" title="支援プロジェクト" aside={`${filtered.length} PROJECTS`} />
    <View style={styles.filters}>
      {REGIONS.map(region => <Pressable key={region} accessibilityRole="button" accessibilityState={{ selected: selectedRegion === region }}
        onPress={() => { SoundManager.play('tap'); setSelectedRegion(region); }}
        style={({ pressed }) => [styles.filter, selectedRegion === region && styles.filterActive, pressed && { opacity: 0.7 }]}>
        <Text style={[styles.filterText, selectedRegion === region && { color: COLORS.display }]}>{region}</Text>
      </Pressable>)}
    </View>
    <View style={styles.list}>{filtered.map(project => <ProjectCard key={project.id} project={project} contribution={game.donationsByProject[project.id] ?? 0}
      mode="browse" expanded={expandedProject === project.id} onPress={() => { SoundManager.play('tap'); setExpandedProject(expandedProject === project.id ? null : project.id); }} />)}</View>
    <Text style={[arcadeStyles.note, { marginTop: 24 }]}>プロジェクト情報・初期達成額はサンプルです。{game.backendEnabled ? '全プレイヤーの貢献を加算しています。' : 'あなたの貢献を加算して表示しています。'}当選額の15〜75%を寄付相当額として計算し、実際の送金は行いません。</Text>
  </ArcadeScreen>;
};

const styles = StyleSheet.create({
  summary: { padding: 20 },
  total: { fontSize: 32, fontWeight: '700', color: COLORS.mint, fontVariant: ['tabular-nums'], letterSpacing: -1 },
  unit: { fontSize: 10, letterSpacing: 1, color: COLORS.textMuted },
  track: { marginTop: 24, height: 6, backgroundColor: COLORS.surface, borderRadius: 3, overflow: 'hidden' },
  fill: { height: '100%', backgroundColor: COLORS.mint },
  summaryRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 10 },
  percent: { color: COLORS.mint, fontWeight: '700', fontSize: 13 },
  contribution: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 20, paddingTop: 16, borderTopWidth: 1, borderTopColor: COLORS.divider },
  contributionLabel: { fontSize: 12, color: COLORS.textSecondary },
  contributionValue: { fontSize: 20, fontWeight: '700', color: COLORS.yellow, fontVariant: ['tabular-nums'] },
  filters: { flexDirection: 'row', gap: 8, marginBottom: 20 },
  filter: { flex: 1, minHeight: 44, borderRadius: 8, borderWidth: 1, borderColor: COLORS.cardBorder, backgroundColor: COLORS.surface, alignItems: 'center', justifyContent: 'center' },
  filterActive: { backgroundColor: COLORS.mint, borderColor: COLORS.mint },
  filterText: { color: COLORS.textSecondary, fontSize: 12, fontWeight: '700' },
  list: { gap: 16 },
});

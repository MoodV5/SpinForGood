import { Text } from './AppText';
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { DonationProject } from '../services/mockData';
import { getWinProbability } from '../services/slotEngine';
import { COLORS, SHADOWS } from '../constants/theme';

const PROJECT_VISUALS: Record<string, { icon: React.ComponentProps<typeof Ionicons>['name']; label: string; color: string }> = {
  '1': { icon: 'water-outline', label: 'KENYA / WATER', color: COLORS.mint },
  '2': { icon: 'school-outline', label: 'CAMBODIA / EDUCATION', color: COLORS.yellow },
  '3': { icon: 'nutrition-outline', label: 'ETHIOPIA / FOOD', color: COLORS.pink },
  '4': { icon: 'medkit-outline', label: 'BANGLADESH / HEALTH', color: COLORS.lavender },
  '5': { icon: 'leaf-outline', label: 'MADAGASCAR / FOREST', color: COLORS.mint },
  '6': { icon: 'home-outline', label: 'NEPAL / RECOVERY', color: COLORS.yellow },
};

export function ProjectIcon({ id, size = 24 }: { id: string; size?: number }) {
  const visual = PROJECT_VISUALS[id] ?? PROJECT_VISUALS['1'];
  return <Ionicons name={visual.icon} size={size} color={visual.color} />;
}

export function ProjectCard({ project, contribution, selected = false, expanded = false, mode = 'choose', onPress }: {
  project: DonationProject; contribution: number; selected?: boolean; expanded?: boolean;
  mode?: 'choose' | 'browse'; onPress: () => void;
}) {
  const current = project.current + (project.currentIncludesContribution ? 0 : contribution);
  const progress = Math.round(current / project.goal * 100);
  const visual = PROJECT_VISUALS[project.id] ?? PROJECT_VISUALS['1'];
  return <Pressable onPress={onPress} accessibilityRole={mode === 'choose' ? 'radio' : 'button'}
    accessibilityLabel={`${project.country}、${project.name}`}
    accessibilityState={mode === 'choose' ? { checked: selected } : { expanded }}
    style={({ pressed }) => [styles.card, selected && styles.selected, pressed && { opacity: 0.85, transform: [{ translateY: 2 }] }]}>
    <View style={styles.header}>
      <View style={styles.icon}><ProjectIcon id={project.id} /></View>
      <View style={styles.names}><Text style={styles.country}>{project.country} <Text style={styles.projectNumber}>/ 0{project.id}</Text></Text><Text style={styles.name}>{project.name.replace(/プロジェクト|プログラム/g, '')}</Text></View>
      {mode === 'choose'
        ? <View style={[styles.radio, selected && styles.radioSelected]}>{selected && <Ionicons name="checkmark" size={14} color={COLORS.display} />}</View>
        : <Ionicons name={expanded ? 'remove' : 'add'} size={22} color={COLORS.lavender} />}
    </View>
    {(selected || expanded) && <Text style={styles.description}>{project.description}</Text>}
    {mode === 'choose' && <View style={styles.rates}>
      <Rate label="寄付の割合" value={`${Math.round((1 - project.selfReturnRate) * 100)}%`} color={COLORS.mint} />
      <Rate label="あなたへの還元" value={`${Math.round(project.selfReturnRate * 100)}%`} />
      <Rate label="当選確率" value={`${Math.round(getWinProbability(project.selfReturnRate) * 100)}%`} color={COLORS.yellow} />
    </View>}
    <View style={styles.progressTrack}><View style={[styles.progress, { width: `${Math.min(100, progress)}%`, backgroundColor: selected ? COLORS.mint : visual.color }]} /></View>
    <View style={styles.progressLabels}><Text style={styles.progressText}>{current.toLocaleString()} <Text style={{ color: COLORS.textMuted }}>/ {project.goal.toLocaleString()}</Text></Text><Text style={styles.percent}>{progress}%</Text></View>
    {contribution > 0 && <Text style={styles.contribution}>あなたの貢献 ＋{contribution.toLocaleString()} コイン</Text>}
    {expanded && <Text style={styles.region}>{visual.label} · {project.region}</Text>}
  </Pressable>;
}

function Rate({ label, value, color = COLORS.textPrimary }: { label: string; value: string; color?: string }) {
  return <View style={styles.rate}><Text style={styles.rateLabel}>{label}</Text><Text style={[styles.rateValue, { color }]}>{value}</Text></View>;
}

const styles = StyleSheet.create({
  card: { backgroundColor: COLORS.surface, borderWidth: 1, borderTopWidth: 2, borderColor: COLORS.cardBorder, borderRadius: 16, padding: 18, gap: 14, ...SHADOWS.dark },
  selected: { borderColor: COLORS.mint, backgroundColor: '#2A2B3E', shadowColor: COLORS.mint, shadowOpacity: 0.12, shadowRadius: 16 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  icon: { width: 44, height: 44, borderRadius: 8, backgroundColor: COLORS.display, borderWidth: 1, borderColor: COLORS.cardBorder, alignItems: 'center', justifyContent: 'center' },
  names: { flex: 1 },
  country: { color: COLORS.textMuted, fontSize: 12, marginBottom: 4 },
  projectNumber: { color: COLORS.textMuted, fontSize: 10 },
  name: { color: COLORS.textPrimary, fontSize: 15, fontWeight: '700', lineHeight: 22 },
  radio: { width: 22, height: 22, borderRadius: 5, borderWidth: 1, borderColor: COLORS.textMuted, alignItems: 'center', justifyContent: 'center' },
  radioSelected: { backgroundColor: COLORS.mint, borderColor: COLORS.mint },
  description: { color: COLORS.textSecondary, fontSize: 13, lineHeight: 22 },
  rates: { flexDirection: 'row', backgroundColor: 'rgba(11,9,19,0.35)', borderRadius: 8, paddingVertical: 12 },
  rate: { flex: 1, alignItems: 'center', gap: 6 },
  rateLabel: { fontSize: 10, color: COLORS.textSecondary },
  rateValue: { fontSize: 22, fontWeight: '700', fontVariant: ['tabular-nums'] },
  progressTrack: { height: 5, backgroundColor: COLORS.divider, overflow: 'hidden', borderRadius: 1 },
  progress: { height: '100%' },
  progressLabels: { flexDirection: 'row', justifyContent: 'space-between', marginTop: -7 },
  progressText: { color: COLORS.textSecondary, fontSize: 10, fontVariant: ['tabular-nums'] },
  percent: { color: COLORS.textSecondary, fontSize: 10, fontWeight: '700' },
  contribution: { color: COLORS.mint, fontSize: 11 },
  region: { color: COLORS.lavender, fontSize: 9, letterSpacing: 1 },
});

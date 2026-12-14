import { Text } from './AppText';
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { DonationProject } from '../services/mockData';
import { usePreferences } from '../context/Preferences';
import { getWinProbability } from '../services/slotEngine';
import { COLORS, raised, inset } from '../constants/theme';

const PROJECT_VISUALS: Record<string, { icon: React.ComponentProps<typeof Ionicons>['name']; label: string }> = {
  '1': { icon: 'water-outline', label: 'KENYA / WATER' },
  '2': { icon: 'school-outline', label: 'CAMBODIA / EDUCATION' },
  '3': { icon: 'nutrition-outline', label: 'ETHIOPIA / FOOD' },
  '4': { icon: 'medkit-outline', label: 'BANGLADESH / HEALTH' },
  '5': { icon: 'leaf-outline', label: 'MADAGASCAR / FOREST' },
  '6': { icon: 'home-outline', label: 'NEPAL / RECOVERY' },
};

export function ProjectIcon({ id, size = 24, color = COLORS.indigo }: { id: string; size?: number; color?: string }) {
  const visual = PROJECT_VISUALS[id] ?? PROJECT_VISUALS['1'];
  return <Ionicons name={visual.icon} size={size} color={color} />;
}

export function ProjectCard({ project, contribution, selected = false, expanded = false, mode = 'choose', onPress }: {
  project: DonationProject; contribution: number; selected?: boolean; expanded?: boolean;
  mode?: 'choose' | 'browse'; onPress: () => void;
}) {
  const {prefs} = usePreferences();
  const ink = prefs.dark ? {color:'#edf5ff'} : undefined;
  const current = project.current + (project.currentIncludesContribution ? 0 : contribution);
  const progress = Math.floor(current / project.goal * 100);
  const visual = PROJECT_VISUALS[project.id] ?? {label:project.country};
  return <Pressable onPress={onPress} accessibilityRole={mode === 'choose' ? 'radio' : 'button'}
    accessibilityLabel={`${project.country}、${project.name}`}
    accessibilityState={mode === 'choose' ? { checked: selected } : { expanded }}
    style={({ pressed }) => [styles.card, selected && styles.selected, prefs.dark && {backgroundColor:selected?'#324782':'#222c43',borderColor:selected?COLORS.amber:COLORS.indigo}, pressed && { opacity: 0.85, transform: [{ translateY: 2 }] }]}>
    <View style={styles.header}>
      <View style={styles.icon}><ProjectIcon id={project.id} /></View>
      <View style={styles.names}><Text style={[styles.country,ink]}>{project.country}</Text><Text style={[styles.name,ink]}>{project.name.replace(/プロジェクト|プログラム/g, '')}</Text></View>
      {mode === 'choose'
        ? <View style={[styles.radio, selected && styles.radioSelected]}>{selected && <Ionicons name="checkmark" size={14} color={COLORS.white} />}</View>
        : <Ionicons name={expanded ? 'remove' : 'add'} size={22} color={COLORS.indigo} />}
    </View>
    {(selected || expanded) && <Text style={[styles.description,ink]}>{project.description}</Text>}
    {mode === 'choose' && <View style={styles.rates}>
      <Rate label="寄付の割合" value={`${Math.round((1 - project.selfReturnRate) * 100)}%`} color={COLORS.indigo} />
      <Rate label="あなたへの還元" value={`${Math.round(project.selfReturnRate * 100)}%`} />
      <Rate label="当選確率" value={`${Number((project.win ?? getWinProbability(project.selfReturnRate) * 100).toFixed(2))}%`} />
    </View>}
    <View style={styles.progressTrack}><View style={[styles.progress, { width: `${Math.min(100, progress)}%`, backgroundColor: selected ? COLORS.teal : COLORS.indigo }]} /></View>
    <View style={styles.progressLabels}><Text style={[styles.progressText,ink]}>{current.toLocaleString()} <Text style={{ color: prefs.dark ? COLORS.sky : COLORS.indigo }}>/ {project.goal.toLocaleString()}</Text></Text><Text style={[styles.percent,ink]}>{progress}%</Text></View>
    {contribution > 0 && <Text style={[styles.contribution,ink]}>あなたの貢献 ＋{contribution.toLocaleString()} コイン</Text>}
    {expanded && <Text style={[styles.region,ink]}>{visual.label} · {project.region}</Text>}
  </Pressable>;
}

function Rate({ label, value, color = COLORS.carbon }: { label: string; value: string; color?: string }) {
  return <View style={styles.rate}><Text style={styles.rateLabel}>{label}</Text><Text style={[styles.rateValue, { color }]}>{value}</Text></View>;
}

const styles = StyleSheet.create({
  card: { ...raised, backgroundColor: COLORS.platinum, borderRadius: 4, padding: 12, gap: 12 },
  selected: { backgroundColor: COLORS.white, borderColor: COLORS.indigo, borderWidth: 2, padding: 11 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  icon: { width: 44, height: 44, borderRadius: 4, backgroundColor: COLORS.ice, borderWidth: 1, borderColor: COLORS.indigo, alignItems: 'center', justifyContent: 'center' },
  names: { flex: 1 },
  country: { color: COLORS.indigo, fontSize: 12, marginBottom: 4 },
  name: { color: COLORS.carbon, fontSize: 18, fontWeight: '800', lineHeight: 26 },
  radio: { backgroundColor: COLORS.white, width: 22, height: 22, borderRadius: 11, borderWidth: 1, borderColor: COLORS.indigo, alignItems: 'center', justifyContent: 'center' },
  radioSelected: { backgroundColor: COLORS.indigo, borderColor: COLORS.indigo },
  description: { color: COLORS.carbon, fontSize: 13, lineHeight: 22 },
  rates: { ...inset, flexDirection: 'row', backgroundColor: COLORS.ice, borderRadius: 4, paddingVertical: 12 },
  rate: { flex: 1, alignItems: 'center', gap: 6 },
  rateLabel: { textAlign: 'center', color: COLORS.carbon, fontSize: 10 },
  rateValue: { fontSize: 22, fontWeight: '700', fontVariant: ['tabular-nums'] },
  progressTrack: { height: 7, backgroundColor: COLORS.sky, overflow: 'hidden', borderRadius: 1 },
  progress: { height: '100%' },
  progressLabels: { flexDirection: 'row', justifyContent: 'space-between', marginTop: -7 },
  progressText: { color: COLORS.indigo, fontSize: 11, fontVariant: ['tabular-nums'] },
  percent: { color: COLORS.indigo, fontSize: 11, fontWeight: '700' },
  contribution: { color: COLORS.indigo, fontSize: 11 },
  region: { color: COLORS.indigo, fontSize: 11, letterSpacing: 1 },
});

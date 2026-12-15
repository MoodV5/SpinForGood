import { Text } from '../components/AppText';
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { ArcadeButton, ArcadeHeader, ArcadeScreen, PixelHeart, SectionHeading, arcadeStyles } from '../components/ArcadeUI';
import { ProjectCard, ProjectIcon } from '../components/ProjectCard';
import { SlotMarquee } from '../components/SlotMarquee';
import { CABINET } from '../constants/cabinetTheme';
import { AccountPanel } from '../components/AccountPanel';
import { useGame } from '../context/GameContext';
import { COLORS, inset } from '../constants/theme';
import { SoundManager } from '../services/soundManager';
import type { RootStackParamList } from '../navigation/types';

export const ProjectSelectScreen: React.FC = () => {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const game = useGame();
  const [selectedId, setSelectedId] = useState(game.projects[0]?.id ?? '');
  const project = game.projects.find(item => item.id === selectedId) ?? game.projects[0];
  if (!project) return <ArcadeScreen><ArcadeHeader coins={game.coins} /><Text style={arcadeStyles.body}>現在プレイできる支援先がありません。</Text></ArcadeScreen>;
  const handleConfirm = () => {
    SoundManager.play('tap');
    navigation.navigate('SlotGame', { project });
  };

  return <ArcadeScreen footer={<>
    <View style={styles.selectedInfo}><View style={styles.selectedProject}><ProjectIcon id={project.id} size={17} color={COLORS.sky} /><Text style={styles.selectedName}>{project.country}を支援</Text></View><Text style={styles.selectedRate}>寄付 {Math.round((1 - project.selfReturnRate) * 100)}%</Text></View>
    <ArcadeButton title={game.rules.maintenance ? 'メンテナンス中' : 'この支援先でプレイ'} disabled={game.rules.maintenance} onPress={handleConfirm} />
  </>}>
    <ArcadeHeader coins={game.coins} />
    <AccountPanel />
    {Boolean(game.rules.notice || game.rules.maintenance) && <Text style={[arcadeStyles.body,styles.note]}>{game.rules.maintenance ? 'メンテナンス中です。' : ''}{game.rules.notice}</Text>}
    <View style={styles.preview}>
      <SlotMarquee />
      <View style={styles.tagline}>
        <PixelHeart size={18} color={CABINET.pink} />
        <Text style={styles.message}>スロットの配当を、応援したい先へ。</Text>
      </View>
      <Text style={styles.demo}>仮想コインで遊ぶデモです。実際の送金はありません。</Text>
    </View>

    <SectionHeading title="支援先を選ぶ" aside={`${game.projects.length} PROJECTS`} />
    <View style={styles.list} accessibilityRole="radiogroup" accessibilityLabel="支援先">
      {[...game.projects].sort((a,b) => Number(game.player.favorites.includes(b.id))-Number(game.player.favorites.includes(a.id))).map(item => <ProjectCard key={item.id} project={item}
        contribution={game.donationsByProject[item.id] ?? 0} selected={project.id === item.id}
        onPress={() => { SoundManager.play('tap'); setSelectedId(item.id); }} />)}
    </View>
    <View style={styles.note}><PixelHeart size={14} color={COLORS.red} /><Text style={[arcadeStyles.note, { flex: 1 }]}>支援先ごとに当選率と還元率が異なります。支援状況はサンプルです。</Text></View>
    {Boolean(game.rules.sponsor && !game.player.owned.includes('noads')) && <Text style={[arcadeStyles.note,styles.note]}>協賛広告（デモ）　{game.rules.sponsor}</Text>}
  </ArcadeScreen>;
};

const styles = StyleSheet.create({
  preview: { ...inset, padding: 6, paddingBottom: 12, backgroundColor: CABINET.enamel, borderRadius: 9 },
  tagline: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginVertical: 7 },
  message: { flexShrink: 1, color: CABINET.cream, fontSize: 15, fontWeight: '800' },
  demo: { color: COLORS.ice, textAlign: 'center', fontSize: 12, lineHeight: 18 },
  list: { gap: 8 },
  note: { ...inset, backgroundColor: COLORS.white, padding: 12, marginTop: 12, flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  selectedInfo: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  selectedProject: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  selectedName: { color: COLORS.white, fontSize: 12, fontWeight: '700' },
  selectedRate: { color: COLORS.ice, fontSize: 11, fontWeight: '700' },
});

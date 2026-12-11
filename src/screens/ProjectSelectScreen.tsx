import { Text } from '../components/AppText';
import React, { useState } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { ArcadeButton, ArcadeHeader, ArcadeScreen, CabinetDisplay, Eyebrow, PixelHeart, SectionHeading, StatusLight, arcadeStyles } from '../components/ArcadeUI';
import { ProjectCard, ProjectIcon } from '../components/ProjectCard';
import { AccountPanel } from '../components/AccountPanel';
import { useGame } from '../context/GameContext';
import { COLORS } from '../constants/theme';
import { SoundManager } from '../services/soundManager';
import type { RootStackParamList } from '../navigation/types';

export const ProjectSelectScreen: React.FC = () => {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const game = useGame();
  const { width } = useWindowDimensions();
  const titleSize = Math.min(40, Math.floor((width - 48) / 10));
  const compact = width < 360;
  const [selectedId, setSelectedId] = useState(game.projects[0]?.id ?? '');
  const project = game.projects.find(item => item.id === selectedId) ?? game.projects[0];
  if (!project) return <ArcadeScreen><ArcadeHeader coins={game.coins} /><Text style={arcadeStyles.body}>現在プレイできる支援先がありません。</Text></ArcadeScreen>;
  const handleConfirm = () => {
    SoundManager.play('tap');
    navigation.navigate('SlotGame', { project });
  };

  return <ArcadeScreen footer={<>
    <View style={styles.selectedInfo}><View style={styles.selectedProject}><ProjectIcon id={project.id} size={17} /><Text style={styles.selectedName}>{project.country}を支援</Text></View><Text style={styles.selectedRate}>寄付 {Math.round((1 - project.selfReturnRate) * 100)}%</Text></View>
    <ArcadeButton title="この支援先でプレイ" subtitle="LET'S MAKE A LITTLE GOOD" onPress={handleConfirm} />
  </>}>
    <ArcadeHeader coins={game.coins} />
    <AccountPanel />
    <Eyebrow>CABINET 07 / PLAY FOR GOOD</Eyebrow>
    <Text style={[arcadeStyles.title, { fontSize: titleSize, lineHeight: titleSize * 1.3 }]}>あそぶ。{ '\n' }いいことが、めぐる。</Text>
    <Text style={[arcadeStyles.body, { marginTop: 16, marginBottom: 24 }]}>小さなスピンを、世界の力に。{ '\n' }今日は、どんな未来を応援する？</Text>

    <CabinetDisplay>
      <View style={styles.preview}>
        <View style={styles.previewTop}><Text style={styles.screenLabel}>SPIN FOR GOOD</Text><Text style={styles.screenLabel}>1P</Text></View>
        <View style={styles.previewCenter}>
          <Text style={[styles.screenHeadline, compact && { fontSize: 24, lineHeight: 28 }]}>GOOD{ '\n' }THINGS{ '\n' }AHEAD.</Text>
          <View style={[styles.heartFrame, compact && { width: 60, height: 76 }]}><View style={styles.heartHalo} /><PixelHeart size={compact ? 52 : 70} /><View style={[styles.spark, { top: 0, right: 7 }]} /><View style={[styles.spark, { bottom: 2, left: -7, backgroundColor: COLORS.pink }]} /></View>
        </View>
        <View style={styles.previewBottom}><StatusLight /><Text style={styles.screenFooter}>SMALL SPIN. BIG HEART.</Text></View>
      </View>
    </CabinetDisplay>

    <SectionHeading index="01" title="応援する未来を選ぼう" aside={`${game.projects.length} PROJECTS`} />
    <View style={styles.list} accessibilityRole="radiogroup" accessibilityLabel="支援先">
      {game.projects.map(item => <ProjectCard key={item.id} project={item}
        contribution={game.donationsByProject[item.id] ?? 0} selected={selectedId === item.id}
        onPress={() => { SoundManager.play('tap'); setSelectedId(item.id); }} />)}
    </View>
    <View style={styles.note}><PixelHeart size={14} color={COLORS.lavender} /><Text style={[arcadeStyles.note, { flex: 1 }]}>寄付の割合が高いほど当たりやすくなります。仮想コインを使うデモです。実際の送金は行いません。支援状況はサンプルです。</Text></View>
  </ArcadeScreen>;
};

const styles = StyleSheet.create({
  preview: { padding: 18, gap: 22 },
  previewTop: { flexDirection: 'row', justifyContent: 'space-between' },
  screenLabel: { color: COLORS.textMuted, fontSize: 8, letterSpacing: 1.2, fontWeight: '700' },
  previewCenter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingRight: 12, gap: 8 },
  screenHeadline: { color: COLORS.yellow, fontSize: 30, fontWeight: '700', lineHeight: 32, letterSpacing: 3, textShadowColor: COLORS.goldDark, textShadowRadius: 10, textShadowOffset: { width: 2, height: 2 } },
  heartFrame: { width: 80, height: 88, justifyContent: 'center', alignItems: 'center' },
  heartHalo: { position: 'absolute', width: 68, height: 68, borderRadius: 34, backgroundColor: 'rgba(114,241,189,0.05)', shadowColor: COLORS.mint, shadowOpacity: 0.35, shadowRadius: 25, shadowOffset: { width: 0, height: 0 } },
  spark: { position: 'absolute', width: 4, height: 4, backgroundColor: COLORS.yellow },
  previewBottom: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 9 },
  screenFooter: { color: COLORS.textMuted, fontSize: 8, letterSpacing: 0.5 },
  list: { gap: 16 },
  note: { flexDirection: 'row', gap: 10, paddingVertical: 24, alignItems: 'flex-start' },
  selectedInfo: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  selectedProject: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  selectedName: { color: COLORS.textPrimary, fontSize: 12, fontWeight: '700' },
  selectedRate: { color: COLORS.mint, fontSize: 11, fontWeight: '700' },
});

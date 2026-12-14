import { Text } from '../components/AppText';
import React, { useState } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { ArcadeButton, ArcadeHeader, ArcadeScreen, CabinetDisplay, PixelHeart, SectionHeading, arcadeStyles } from '../components/ArcadeUI';
import { ProjectCard, ProjectIcon } from '../components/ProjectCard';
import { AccountPanel } from '../components/AccountPanel';
import { useGame } from '../context/GameContext';
import { COLORS, inset } from '../constants/theme';
import { SoundManager } from '../services/soundManager';
import type { RootStackParamList } from '../navigation/types';

export const ProjectSelectScreen: React.FC = () => {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const game = useGame();
  const { width } = useWindowDimensions();
  const titleSize = Math.min(38, Math.floor((width - 32) / 11));
  const compact = width < 360;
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
    <CabinetDisplay>
      <View style={styles.preview}>
        <View style={styles.headline}>
          <Text style={[arcadeStyles.title, { fontSize: titleSize, lineHeight: titleSize * 1.25 }]}>あそぶ。{"\n"}いいことが、{"\n"}めぐる。</Text>
        </View>
        <View style={styles.heartFrame}>
          <PixelHeart size={compact ? 66 : 88} color={COLORS.white} />
          <View style={styles.heart}><PixelHeart size={compact ? 54 : 72} /></View>
        </View>
      </View>
    </CabinetDisplay>

    <SectionHeading title="応援する未来を選ぼう" aside={`${game.projects.length} PROJECTS`} />
    <View style={styles.list} accessibilityRole="radiogroup" accessibilityLabel="支援先">
      {[...game.projects].sort((a,b) => Number(game.player.favorites.includes(b.id))-Number(game.player.favorites.includes(a.id))).map(item => <ProjectCard key={item.id} project={item}
        contribution={game.donationsByProject[item.id] ?? 0} selected={project.id === item.id}
        onPress={() => { SoundManager.play('tap'); setSelectedId(item.id); }} />)}
    </View>
    <View style={styles.note}><PixelHeart size={14} color={COLORS.red} /><Text style={[arcadeStyles.note, { flex: 1 }]}>支援先ごとに当選率と還元率が異なります。仮想コインを使うデモです。実際の送金は行いません。支援状況はサンプルです。</Text></View>
    {Boolean(game.rules.sponsor && !game.player.owned.includes('noads')) && <Text style={[arcadeStyles.note,styles.note]}>協賛広告（デモ）　{game.rules.sponsor}</Text>}
  </ArcadeScreen>;
};

const styles = StyleSheet.create({
  preview: { padding: 16, flexDirection: 'row', alignItems: 'center', gap: 8 },
  headline: { flex: 1 },
  heartFrame: { justifyContent: 'center', alignItems: 'center', transform: [{ rotate: '10deg' }] },
  heart: { position: 'absolute' },
  list: { gap: 8 },
  note: { ...inset, backgroundColor: COLORS.white, padding: 12, marginTop: 12, flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  selectedInfo: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  selectedProject: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  selectedName: { color: COLORS.white, fontSize: 12, fontWeight: '700' },
  selectedRate: { color: COLORS.ice, fontSize: 11, fontWeight: '700' },
});

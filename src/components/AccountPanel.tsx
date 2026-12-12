import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Text } from './AppText';
import { useGame } from '../context/GameContext';
import { COLORS, raised } from '../constants/theme';
import type { RootStackParamList } from '../navigation/types';

export function AccountPanel() {
  const game = useGame();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  if (!game.backendEnabled) return null;
  return <Pressable accessibilityRole="button" accessibilityLabel="アカウント管理" onPress={() => navigation.navigate('Account')} style={styles.panel}>
    <View style={styles.icon}><Ionicons name="person-outline" color={COLORS.indigo} size={20} /></View>
    <View style={styles.copy}><Text style={styles.name}>{game.profile?.isGuest ? 'ゲストでプレイ中' : game.profile?.name}</Text>
      <Text style={styles.caption}>{game.profile?.isGuest ? '登録してプレイデータを引き継ぐ' : 'アカウント管理'}</Text></View>
    <Ionicons name="chevron-forward" color={COLORS.carbon} size={18} />
  </Pressable>;
}
const styles = StyleSheet.create({
  panel: { flexDirection: 'row', alignItems: 'center', gap: 12, ...raised, backgroundColor: COLORS.sky, borderRadius: 4, padding: 8, marginVertical: 8 },
  icon: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.ice, borderRadius: 4 },
  copy: { flex: 1, gap: 4 }, name: { color: COLORS.carbon, fontSize: 13, fontWeight: '700' }, caption: { color: COLORS.indigo, fontSize: 11 },
});

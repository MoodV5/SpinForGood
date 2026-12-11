import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Text } from './AppText';
import { useGame } from '../context/GameContext';
import { COLORS } from '../constants/theme';
import type { RootStackParamList } from '../navigation/types';

export function AccountPanel() {
  const game = useGame();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  if (!game.backendEnabled) return null;
  return <Pressable accessibilityRole="button" accessibilityLabel="アカウント管理" onPress={() => navigation.navigate('Account')} style={styles.panel}>
    <View style={styles.icon}><Ionicons name="person-outline" color={COLORS.mint} size={20} /></View>
    <View style={styles.copy}><Text style={styles.name}>{game.profile?.isGuest ? 'ゲストでプレイ中' : game.profile?.name}</Text>
      <Text style={styles.caption}>{game.profile?.isGuest ? '登録してプレイデータを引き継ぐ' : 'アカウント管理'}</Text></View>
    <Ionicons name="chevron-forward" color={COLORS.lavender} size={18} />
  </Pressable>;
}
const styles = StyleSheet.create({
  panel: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.cardBorder, borderRadius: 12, padding: 14, marginBottom: 24 },
  icon: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.display, borderRadius: 10 },
  copy: { flex: 1, gap: 4 }, name: { color: COLORS.textPrimary, fontSize: 13, fontWeight: '700' }, caption: { color: COLORS.textMuted, fontSize: 11 },
});

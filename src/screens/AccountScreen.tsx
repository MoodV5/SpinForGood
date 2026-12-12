import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, StyleSheet, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { Text } from '../components/AppText';
import { ArcadeButton, ArcadeScreen, Eyebrow, arcadeStyles } from '../components/ArcadeUI';
import { AuthForm } from '../components/AuthForm';
import { useGame } from '../context/GameContext';
import { COLORS } from '../constants/theme';

export function AccountScreen() {
  const game = useGame();
  const navigation = useNavigation();
  const [mode, setMode] = useState<'profile' | 'register' | 'login' | 'logout'>('profile');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const act = async (action: () => Promise<void>, success: string) => {
    if (busy) return;
    setBusy(true); setMessage('');
    try { await action(); setMessage(success); }
    catch (error) { setMessage(error instanceof Error ? error.message : '操作を完了できませんでした。'); }
    finally { setBusy(false); }
  };
  return <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
    <ArcadeScreen bottomInset>
      <Pressable accessibilityRole="button" accessibilityLabel="前の画面に戻る" disabled={busy} onPress={() => navigation.goBack()} style={styles.back}>
        <Ionicons name="arrow-back" size={20} color={COLORS.white} /><Text style={styles.backText}>戻る</Text>
      </Pressable>
      <Eyebrow>PLAYER / ACCOUNT</Eyebrow>
      <Text style={styles.heading}>アカウント</Text>
      <View style={[arcadeStyles.panel, styles.panel]}>
        <View style={styles.avatar}><Ionicons name="person-outline" color={COLORS.indigo} size={28} /></View>
        <Text style={styles.name}>{game.profile?.isGuest ? 'ゲストでプレイ中' : game.profile?.name}</Text>
        <Text style={arcadeStyles.note}>{game.profile?.isGuest ? '今のコイン・寄付・履歴をそのまま保存できます。' : game.profile?.email}</Text>
      </View>
      {mode === 'profile' ? <View style={styles.actions}>
        {game.profile?.isGuest && <ArcadeButton title="今のデータで新規登録" icon="person-add-outline" disabled={busy} onPress={() => { setMode('register'); setMessage(''); }} />}
        {game.profile?.isGuest && <ArcadeButton title="アカウントにログイン" icon="log-in-outline" disabled={busy} onPress={() => { setMode('login'); setMessage(''); }} />}
        <ArcadeButton title={busy ? '更新中…' : 'プレイデータを更新'} icon="refresh" disabled={busy} onPress={() => act(game.refresh, '最新のプレイデータに更新しました。')} />
        <Pressable accessibilityRole="button" disabled={busy} onPress={() => { setMode('logout'); setMessage(''); }} style={styles.link}><Text style={styles.linkText}>ログアウト</Text></Pressable>
      </View> : mode === 'logout' ? <View style={[arcadeStyles.panel, styles.actions]}>
        <Text style={styles.name}>ログアウトしますか？</Text>
        <Text style={arcadeStyles.body}>{game.profile?.isGuest ? '未登録のゲストには戻れません。プレイデータを引き継ぐには、先に新規登録してください。' : '再びログインすると、今のプレイデータから続けられます。'}</Text>
        <ArcadeButton title="ログアウトする" icon="log-out-outline" disabled={busy} onPress={() => act(game.logout, '')} />
        <Pressable accessibilityRole="button" disabled={busy} onPress={() => setMode('profile')} style={styles.link}><Text style={styles.linkText}>キャンセル</Text></Pressable>
      </View> : <View style={[arcadeStyles.panel, styles.actions]}>
        <Text style={styles.name}>{mode === 'register' ? 'プレイデータを引き継いで登録' : '登録済みのアカウントへ'}</Text>
        <Text style={arcadeStyles.note}>{mode === 'register' ? '登録後は別の端末からもログインできます。' : 'ログイン先のプレイデータに切り替わります。ゲストのデータは統合されません。'}</Text>
        <AuthForm key={mode} mode={mode} onBusyChange={setBusy} onSubmit={async fields => {
          if (mode === 'register') await game.register(fields.name, fields.email, fields.password, fields.confirmation);
          else await game.login(fields.email, fields.password);
          setMode('profile'); setMessage(mode === 'register' ? 'アカウントを登録しました。' : 'ログインしました。');
        }} />
        <Pressable accessibilityRole="button" disabled={busy} onPress={() => setMode('profile')} style={styles.link}><Text style={styles.linkText}>キャンセル</Text></Pressable>
      </View>}
      {Boolean(message) && <Text accessibilityLiveRegion="polite" style={styles.message}>{message}</Text>}
    </ArcadeScreen>
  </KeyboardAvoidingView>;
}
const styles = StyleSheet.create({
  back: { backgroundColor: COLORS.carbon, paddingHorizontal: 12, minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: 8, alignSelf: 'flex-start', marginBottom: 12 }, backText: { color: COLORS.white, fontSize: 14 },
  heading: { fontSize: 30, fontWeight: '800', color: COLORS.white, marginBottom: 24 }, panel: { gap: 12, marginBottom: 24 },
  avatar: { width: 56, height: 56, borderRadius: 4, backgroundColor: COLORS.ice, alignItems: 'center', justifyContent: 'center' },
  name: { fontSize: 17, color: COLORS.carbon, fontWeight: '700' }, actions: { gap: 12 }, link: { minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  linkText: { fontWeight: '700', color: COLORS.carbon, fontSize: 14 }, message: { color: COLORS.carbon, backgroundColor: COLORS.white, padding: 12, lineHeight: 24, marginTop: 20 },
});

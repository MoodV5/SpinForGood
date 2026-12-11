import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, StyleSheet, View } from 'react-native';
import { Text } from '../components/AppText';
import { ArcadeScreen, Eyebrow, PixelHeart, arcadeStyles } from '../components/ArcadeUI';
import { AuthForm, type AuthFields } from '../components/AuthForm';
import { COLORS } from '../constants/theme';

export function AuthScreen({ onLogin, onRegister, onGuest, notice = '' }: {
  onLogin: (email: string, password: string) => Promise<void>;
  onRegister: (name: string, email: string, password: string, confirmation: string) => Promise<void>;
  onGuest: () => Promise<void>; notice?: string;
}) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const submit = async ({ name, email, password, confirmation }: AuthFields) => {
    setError('');
    if (mode === 'login') await onLogin(email, password);
    else await onRegister(name, email, password, confirmation);
  };
  const guest = async () => {
    if (busy) return;
    setBusy(true); setError('');
    try { await onGuest(); }
    catch (failure) { setError(failure instanceof Error ? failure.message : '接続できませんでした。'); }
    finally { setBusy(false); }
  };
  return <KeyboardAvoidingView style={styles.fill} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
    <ArcadeScreen bottomInset>
      <View style={styles.brand}><PixelHeart size={28} /><Text style={styles.wordmark}>SpinForGood<Text style={{ color: COLORS.mint }}>.</Text></Text></View>
      <Eyebrow>CABINET 07 / YOUR NEXT GOOD</Eyebrow>
      <Text style={[arcadeStyles.title, styles.title]}>小さなスピン。{ '\n' }つながる、いいこと。</Text>
      <Text style={[arcadeStyles.body, styles.description]}>あなたのプレイを、つづきから。</Text>
      <View style={[arcadeStyles.panel, styles.panel]}>
        <View style={styles.tabs}>
          {(['login', 'register'] as const).map(item => <Pressable key={item} accessibilityRole="tab" accessibilityState={{ selected: mode === item, disabled: busy }} disabled={busy}
            onPress={() => { setMode(item); setError(''); }} style={[styles.tab, mode === item && styles.tabActive]}>
            <Text style={[styles.tabText, mode === item && styles.tabTextActive]}>{item === 'login' ? 'ログイン' : '新規登録'}</Text>
          </Pressable>)}
        </View>
        {Boolean(notice) && <Text style={arcadeStyles.note}>{notice}</Text>}
        <AuthForm key={mode} mode={mode} onSubmit={submit} onBusyChange={setBusy} disabled={busy} />
      </View>
      {Boolean(error) && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
      <Pressable accessibilityRole="button" disabled={busy} onPress={guest} style={styles.guest}>
        <Text style={styles.guestText}>ゲストではじめる</Text>
      </Pressable>
      <Text style={[arcadeStyles.note, styles.note]}>ゲストのプレイは、あとからアカウントに保存できます。{ '\n' }仮想コインを使用するデモです。</Text>
    </ArcadeScreen>
  </KeyboardAvoidingView>;
}
const styles = StyleSheet.create({
  fill: { flex: 1 }, brand: { flexDirection: 'row', gap: 10, alignItems: 'center', paddingVertical: 28, marginBottom: 18 },
  wordmark: { color: COLORS.textPrimary, fontSize: 22, fontWeight: '700' }, title: { fontSize: 28, lineHeight: 40, letterSpacing: -0.7 },
  description: { marginTop: 12, marginBottom: 28, fontSize: 14 }, panel: { gap: 20 },
  tabs: { flexDirection: 'row', gap: 8, borderBottomWidth: 1, borderColor: COLORS.cardBorder },
  tab: { flex: 1, minHeight: 46, justifyContent: 'center', alignItems: 'center', borderBottomWidth: 2, borderBottomColor: 'transparent' },
  tabActive: { borderBottomColor: COLORS.mint }, tabText: { fontSize: 14, color: COLORS.textMuted, fontWeight: '700' }, tabTextActive: { color: COLORS.mint },
  guest: { minHeight: 52, alignItems: 'center', justifyContent: 'center', marginTop: 20 }, guestText: { color: COLORS.lavender, fontSize: 14, fontWeight: '700' },
  note: { textAlign: 'center', marginTop: 4 }, error: { color: COLORS.pink, lineHeight: 22, marginTop: 16 },
});

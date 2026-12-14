import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, StyleSheet, View } from 'react-native';
import { Text } from '../components/AppText';
import { ArcadeScreen, PixelHeart, arcadeStyles } from '../components/ArcadeUI';
import { AccessOptions } from '../components/AccessOptions';
import { AuthForm, type AuthFields } from '../components/AuthForm';
import { COLORS, raised, inset } from '../constants/theme';

export function AuthScreen({ onLogin, onRegister, onGuest, onSocial, notice = '' }: {
  onSocial:(code:string)=>Promise<void>;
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
      <View style={styles.brand}><PixelHeart size={28} /><Text style={styles.wordmark}>SpinForGood<Text style={{ color: COLORS.red }}>.</Text></Text></View>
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
        {mode==='login' && <AccessOptions login={onSocial}/>}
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
  fill: { flex: 1 }, brand: { flexDirection: 'row', gap: 10, alignItems: 'center', padding: 16, marginHorizontal: -16, backgroundColor: COLORS.carbon, marginBottom: 16 },
  wordmark: { color: COLORS.white, fontSize: 26, fontWeight: '800' }, title: { fontSize: 28, lineHeight: 40, letterSpacing: -0.7 },
  description: { backgroundColor: COLORS.lavender, padding: 8, marginTop: 12, marginBottom: 16, fontSize: 14 }, panel: { gap: 12 },
  tabs: { flexDirection: 'row', gap: 8, borderBottomWidth: 1, borderColor: COLORS.indigo },
  tab: { flex: 1, minHeight: 46, justifyContent: 'center', alignItems: 'center', ...raised, backgroundColor: COLORS.sky },
  tabActive: { ...inset, backgroundColor: COLORS.indigo }, tabText: { fontSize: 14, color: COLORS.carbon, fontWeight: '700' }, tabTextActive: { color: COLORS.white },
  guest: { ...raised, backgroundColor: COLORS.carbon, minHeight: 52, alignItems: 'center', justifyContent: 'center', marginTop: 20 }, guestText: { color: COLORS.white, fontSize: 14, fontWeight: '700' },
  note: { textAlign: 'center', marginTop: 12, padding: 8, backgroundColor: COLORS.ice }, error: { color: COLORS.carbon, backgroundColor: COLORS.white, padding: 8, lineHeight: 22, marginTop: 16 },
});

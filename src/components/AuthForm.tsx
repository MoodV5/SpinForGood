import React, { useRef, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { Text } from './AppText';
import { ArcadeButton, arcadeStyles } from './ArcadeUI';
import { COLORS, FONTS, inset } from '../constants/theme';

export interface AuthFields { name: string; email: string; password: string; confirmation: string }
export function AuthForm({ mode, onSubmit, onBusyChange, disabled = false }: {
  mode: 'login' | 'register'; onSubmit: (fields: AuthFields) => Promise<void>; onBusyChange?: (busy: boolean) => void; disabled?: boolean;
}) {
  const [fields, setFields] = useState<AuthFields>({ name: '', email: '', password: '', confirmation: '' });
  const [busy, setBusy] = useState(false);
  const submitting = useRef(false);
  const [visible, setVisible] = useState(false);
  const [error, setError] = useState('');
  const inactive = busy || disabled;
  const update = (key: keyof AuthFields, value: string) => { setFields(previous => ({ ...previous, [key]: value })); setError(''); };
  const submit = async () => {
    if (submitting.current || disabled) return;
    const normalized = { ...fields, name: fields.name.trim(), email: fields.email.trim().toLowerCase() };
    if (mode === 'register' && !normalized.name) { setError('表示名を入力してください。'); return; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized.email)) { setError('有効なメールアドレスを入力してください。'); return; }
    if (!fields.password) { setError('パスワードを入力してください。'); return; }
    if (mode === 'register' && [...fields.password].length < 10) { setError('パスワードは10文字以上で入力してください。'); return; }
    if (mode === 'register' && fields.password !== fields.confirmation) { setError('確認用のパスワードが一致しません。'); return; }
    submitting.current = true; setBusy(true); onBusyChange?.(true); setError('');
    try { await onSubmit(normalized); }
    catch (failure) { setError(failure instanceof Error ? failure.message : '操作を完了できませんでした。'); }
    finally { submitting.current = false; setBusy(false); onBusyChange?.(false); }
  };
  return <View style={styles.form}>
    {mode === 'register' && <View style={styles.field}>
      <Text style={styles.label}>表示名</Text>
      <TextInput accessibilityLabel="表示名" placeholder="あなたの名前" value={fields.name} onChangeText={value => update('name', value)}
        maxLength={40} editable={!inactive} style={styles.input} placeholderTextColor={COLORS.muted} textContentType="nickname" />
    </View>}
    <View style={styles.field}>
      <Text style={styles.label}>メールアドレス</Text>
      <TextInput accessibilityLabel="メールアドレス" placeholder="you@example.com" value={fields.email} onChangeText={value => update('email', value)}
        autoCapitalize="none" autoCorrect={false} keyboardType="email-address" textContentType="emailAddress" autoComplete="email"
        maxLength={254} editable={!inactive} style={styles.input} placeholderTextColor={COLORS.muted} />
    </View>
    <View style={styles.field}>
      <Text style={styles.label}>パスワード{mode === 'register' ? '（10文字以上）' : ''}</Text>
      <TextInput accessibilityLabel="パスワード" placeholder={mode === 'register' ? '10文字以上で入力' : 'パスワードを入力'} value={fields.password}
        onChangeText={value => update('password', value)} secureTextEntry={!visible} autoCapitalize="none" autoCorrect={false}
        textContentType={mode === 'register' ? 'newPassword' : 'password'} autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
        maxLength={128} editable={!inactive} style={styles.input} placeholderTextColor={COLORS.muted}
        onSubmitEditing={mode === 'login' ? submit : undefined} returnKeyType={mode === 'login' ? 'go' : 'next'} />
    </View>
    {mode === 'register' && <View style={styles.field}>
      <Text style={styles.label}>パスワードの確認</Text>
      <TextInput accessibilityLabel="パスワードの確認" placeholder="もう一度入力" value={fields.confirmation} onChangeText={value => update('confirmation', value)}
        secureTextEntry={!visible} autoCapitalize="none" autoCorrect={false} textContentType="newPassword" autoComplete="new-password"
        maxLength={128} editable={!inactive} style={styles.input} placeholderTextColor={COLORS.muted} onSubmitEditing={submit} returnKeyType="go" />
    </View>}
    <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: visible, disabled: inactive }} disabled={inactive}
      onPress={() => setVisible(value => !value)} style={styles.reveal}>
      <View style={[styles.check, visible && styles.checked]}><Text style={styles.checkText}>{visible ? '✓' : ''}</Text></View>
      <Text style={arcadeStyles.note}>パスワードを表示</Text>
    </Pressable>
    {Boolean(error) && <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={styles.error}>{error}</Text>}
    <ArcadeButton title={busy ? '接続中…' : mode === 'login' ? 'ログインする' : '登録してはじめる'} icon={mode === 'login' ? 'log-in-outline' : 'person-add-outline'} onPress={submit} disabled={inactive} />
  </View>;
}

const styles = StyleSheet.create({
  form: { gap: 12 }, field: { gap: 8 },
  label: { color: COLORS.indigo, fontSize: 12, fontWeight: '700' },
  input: { ...inset, minHeight: 46, padding: 12, backgroundColor: COLORS.white, borderRadius: 2, color: COLORS.carbon, fontSize: 16, fontFamily: FONTS.ui },
  reveal: { minHeight: 44, flexDirection: 'row', gap: 10, alignItems: 'center' },
  check: { width: 20, height: 20, borderWidth: 1, borderColor: COLORS.indigo, borderRadius: 4, alignItems: 'center', justifyContent: 'center' },
  checked: { backgroundColor: COLORS.indigo, borderColor: COLORS.indigo }, checkText: { color: COLORS.white, fontSize: 14, fontWeight: '700' },
  error: { borderLeftWidth: 2, borderLeftColor: COLORS.red, paddingLeft: 10, color: COLORS.carbon, lineHeight: 22, fontSize: 13 },
});

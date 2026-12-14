import React, { useEffect, useState } from 'react';
import { Linking, View } from 'react-native';
import { gameApi } from '../services/gameApiClient';
import { Chip, Copy, Field, row } from './ArcadeControls';

export function AccessOptions({ login }: { login: (code: string) => Promise<void> }) {
  const [providers, setProviders] = useState<string[]>([]);
  const [reset, setReset] = useState(false);
  const [code, setCode] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    gameApi
      ?.providers()
      .then(setProviders)
      .catch(() => setProviders([]));
  }, []);
  const perform = async (work: () => Promise<unknown>) => {
    if (busy) return;
    setBusy(true);
    setMessage('');
    try {
      await work();
    } catch (e) {
      setMessage((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <View style={{ gap: 9 }}>
      {providers.length > 0 && !reset && (
        <>
          <View style={row}>
            {providers.map((provider) => (
              <Chip
                key={provider}
                label={provider === 'apple' ? 'Appleでログイン' : 'Googleでログイン'}
                onPress={() =>
                  perform(() =>
                    Linking.openURL(process.env.EXPO_PUBLIC_API_URL!.replace(/\/$/, '') + '/auth/browser/' + provider),
                  )
                }
              />
            ))}
          </View>
          <Copy>ブラウザに表示されたコードを貼り付けてください。メール登録とは別のアカウントになります。</Copy>
          <Field placeholder="ログインコード" value={code} onChangeText={setCode} />
          <Chip label="ログインを完了" disabled={busy || !code} onPress={() => perform(() => login(code.trim()))} />
        </>
      )}
      <Chip
        label={reset ? '閉じる' : 'パスワードを忘れた場合'}
        onPress={() => {
          setReset(!reset);
          setCode('');
          setMessage('');
        }}
      />
      {reset && (
        <>
          <Copy>「マイページ → プロフィール」で発行済みの復旧コードを使います。</Copy>
          <Field placeholder="登録メールアドレス" value={email} onChangeText={setEmail} />
          <Field placeholder="復旧コード" value={code} onChangeText={setCode} />
          <Field
            placeholder="新しいパスワード（10文字以上）"
            secureTextEntry
            value={password}
            onChangeText={setPassword}
          />
          <Field
            placeholder="新しいパスワードの確認"
            secureTextEntry
            value={confirmation}
            onChangeText={setConfirmation}
          />
          <Chip
            label="パスワードを再設定"
            disabled={busy}
            onPress={() =>
              perform(async () => {
                await gameApi!.reset(email, code.trim(), password, confirmation);
                setCode('');
                setPassword('');
                setConfirmation('');
                setReset(false);
                setMessage('新しいパスワードでログインしてください。');
              })
            }
          />
        </>
      )}
      {Boolean(message) && <Copy>{message}</Copy>}
    </View>
  );
}

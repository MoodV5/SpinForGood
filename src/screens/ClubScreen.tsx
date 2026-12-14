import React, { useEffect, useState } from 'react';
import { View, Switch, StyleSheet, KeyboardAvoidingView, Platform } from 'react-native';
import { useGame } from '../context/GameContext';
import { usePreferences } from '../context/Preferences';
import { Text } from '../components/AppText';
import { ArcadeButton, ArcadeHeader, ArcadeScreen, CabinetDisplay, SectionHeading } from '../components/ArcadeUI';
import { Card, Copy, Chip, Field, row } from '../components/ArcadeControls';
import { COLORS } from '../constants/theme';
import { SLOT_SYMBOLS } from '../constants/slotConfig';
import { achievements, avatars, shop, titles } from '../../server/src/arcade';
import { ClassicSlotSymbol } from '../components/ClassicSlotSymbol';
import { gameApi } from '../services/gameApiClient';

const pages = ['受取箱', '実績', 'プロフィール', 'フレンド', 'ショップ', '設定', '遊び方'];
const hints = [
  '最初から選べます',
  '初めて支援',
  '累計1,000枚を支援',
  '公開中の全支援先に貢献',
  '累計100,000枚を支援',
  '777が揃う',
];
const skins = { classic: 'レトロ', neon: 'ネオン', gold: 'ゴールド', premium: 'レインボー' };
export function ClubScreen() {
  const g = useGame();
  const { player: p, rules: r } = g;
  const { prefs, update } = usePreferences();
  const [page, setPage] = useState(0);
  const [name, setName] = useState(g.profile?.name ?? g.nickname ?? '');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [recovery, setRecovery] = useState('');
  const [buy, setBuy] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [budget, setBudget] = useState(String(p.budget));
  useEffect(() => {
    setName(g.profile?.name ?? g.nickname ?? '');
    setBudget(String(p.budget));
  }, [g.profile?.name, g.nickname, p.budget]);
  const unlocked = achievements(
    p,
    g.totalDonated,
    g.projects.map((s) => s.id),
    g.donationsByProject,
  );
  const run = async (key: string, value = '', success = '保存しました。') => {
    if (busy) return;
    setBusy(true);
    setMessage('');
    try {
      if (key === 'refresh') await g.refresh();
      else if (key === 'recovery' && gameApi) {
        setRecovery(await gameApi.recovery(password));
        setPassword('');
      } else await g.action(key, value);
      setMessage(success);
      setBuy('');
    } catch (e) {
      setMessage((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const options = (
    label: string,
    key: 'effect' | 'music' | 'speed' | 'minutes' | 'remind',
    values: number[],
    labels?: string[],
  ) => (
    <View style={{ gap: 5 }}>
      <Copy bold>{label}</Copy>
      <View style={row}>
        {values.map((v, i) => (
          <Chip
            key={v}
            label={labels?.[i] ?? String(v)}
            selected={prefs[key] === v}
            onPress={() => update({ [key]: v })}
          />
        ))}
      </View>
    </View>
  );
  const xp = g.totalDonated;
  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ArcadeScreen>
        <ArcadeHeader coins={g.coins} />
        <CabinetDisplay style={styles.profile}>
          <Text style={styles.avatar}>{p.avatar}</Text>
          <View style={{ flex: 1, gap: 5 }}>
            <Text style={styles.light}>
              {p.title}　・　Lv.{1 + Math.floor(xp / 500)}
            </Text>
            <Text style={styles.name}>{g.profile?.name ?? g.nickname ?? 'プレイヤー'}</Text>
            <View style={styles.track}>
              <View style={{ width: `${(xp % 500) / 5}%`, height: 6, backgroundColor: COLORS.amber }} />
            </View>
            <Text style={styles.light}>次のレベルまで {500 - (xp % 500)} XP　／　支援1枚で1 XP</Text>
          </View>
        </CabinetDisplay>
        <View style={[row, { marginTop: 12 }]}>
          {pages.map((title, i) => (
            <Chip
              key={title}
              label={title}
              selected={page === i}
              onPress={() => {
                setPage(i);
                setMessage('');
                setBuy('');
                setPassword('');
                setRecovery('');
              }}
            />
          ))}
        </View>
        {Boolean(message) && (
          <Text accessibilityLiveRegion="polite" style={styles.message}>
            {message}
          </Text>
        )}
        {page === 0 && (
          <>
            <SectionHeading title="今日のミッション" aside="日本時間 0時更新" />
            <Card>
              <Copy bold>ログインボーナス　＋100枚</Copy>
              <ArcadeButton
                title={p.login === g.day ? '受け取り済み' : '今日の分を受け取る'}
                disabled={busy || p.login === g.day}
                onPress={() => run('login', '', '100枚を受け取りました。')}
              />
              <Copy bold>支援先の活動を知る　＋50枚</Copy>
              <Copy>「プロジェクト」で支援先を開き、活動報告を読んで「読んだ」を押そう。</Copy>
              <ArcadeButton
                title={p.mission === g.day ? '受け取り済み' : p.read === g.day ? '報酬を受け取る' : '未達成'}
                disabled={busy || p.read !== g.day || p.mission === g.day}
                onPress={() => run('mission', '', '50枚を受け取りました。')}
              />
            </Card>
            <SectionHeading title="お知らせとプレゼント" />
            <Card>
              <Copy>{r.notice || '新しいお知らせはありません。'}</Copy>
              {r.gift > 0 ? (
                <ArcadeButton
                  title={p.giftId === r.giftId ? '受け取り済み' : r.giftName + '　＋' + r.gift + '枚'}
                  disabled={busy || p.giftId === r.giftId}
                  onPress={() => run('gift', r.giftId, 'プレゼントを受け取りました。')}
                />
              ) : (
                <Copy>配布中のプレゼントはありません。</Copy>
              )}
              {g.backendEnabled && <Chip label="最新情報に更新" onPress={() => run('refresh', '', '更新しました。')} />}
            </Card>
          </>
        )}
        {page === 1 && (
          <>
            <SectionHeading title="実績・称号" aside={unlocked.filter(Boolean).length + ' / ' + titles.length} />
            <Card>
              {titles.map((title, i) => (
                <View key={title} style={styles.line}>
                  <View style={{ flex: 1 }}>
                    <Copy bold>{title}</Copy>
                    <Copy>{hints[i]}</Copy>
                  </View>
                  <Chip
                    label={p.title === title ? '使用中' : unlocked[i] ? '選ぶ' : '未達成'}
                    selected={p.title === title}
                    disabled={busy || !unlocked[i]}
                    onPress={() => run('title', title)}
                  />
                </View>
              ))}
            </Card>
            <SectionHeading title="役の図鑑" aside={p.collection.length + ' / 10'} />
            <Card>
              {SLOT_SYMBOLS.map((s) => (
                <View style={styles.line} key={s.id}>
                  <ClassicSlotSymbol id={s.id} size={30} />
                  <Copy bold>{s.name}</Copy>
                  {[2, 3].map((n) => (
                    <Copy key={n}>
                      {p.collection.includes(s.id + n) ? '★' : '☆'} {n}個
                    </Copy>
                  ))}
                </View>
              ))}
            </Card>
          </>
        )}
        {page === 2 && (
          <>
            <Card>
              <Copy bold>表示名</Copy>
              <Field value={name} maxLength={40} onChangeText={setName} placeholder="表示名" />
              <Chip label="名前を保存" disabled={busy || !name.trim()} onPress={() => run('name', name)} />
              <Copy bold>アイコン</Copy>
              <View style={row}>
                {avatars.map((a) => (
                  <Chip
                    label={a}
                    key={a}
                    selected={a === p.avatar}
                    disabled={a === '👑' && !p.owned.includes('premium')}
                    onPress={() => run('avatar', a)}
                  />
                ))}
              </View>
              <Copy>称号は「実績」で選べます。王冠はプレミアム会員用です。</Copy>
            </Card>
            {g.profile?.email && !g.profile.isAdmin && (
              <Card>
                <Copy bold>パスワード再設定用の復旧コード</Copy>
                <Copy>発行すると古いコードは無効になります。新しいコードは安全な場所に保管してください。</Copy>
                <Field value={password} onChangeText={setPassword} secureTextEntry placeholder="現在のパスワード" />
                <Chip
                  label="復旧コードを発行"
                  disabled={busy || !password}
                  onPress={() => run('recovery', '', '発行しました。')}
                />
                {Boolean(recovery) && (
                  <Text selectable style={styles.message}>
                    {recovery}
                  </Text>
                )}
              </Card>
            )}
          </>
        )}
        {page === 3 && (
          <Card>
            <Copy bold>フレンドの支援状況</Copy>
            {g.backendEnabled ? (
              <>
                <Copy>自分のコードを相手に渡して登録してもらいます。お互いに登録すると双方の支援額が見られます。</Copy>
                {g.friendCode && (
                  <Text selectable style={styles.message}>
                    {g.friendCode}
                  </Text>
                )}
                <Chip label={g.friendCode ? 'コードを再発行' : '招待コードを発行'} onPress={() => run('invite')} />
                <Field placeholder="相手の招待コード" value={code} onChangeText={setCode} />
                <Chip
                  label="フレンドを追加"
                  disabled={!code.trim() || busy}
                  onPress={() => run('friend', code, '登録しました。')}
                />
                {g.friends.map((f) => (
                  <View key={f.id} style={styles.line}>
                    <View style={{ flex: 1 }}>
                      <Copy bold>
                        {f.avatar} {f.name}
                      </Copy>
                      <Copy>
                        {f.title}　{f.total.toLocaleString()}枚
                      </Copy>
                    </View>
                    <Chip label="解除" onPress={() => run('remove', String(f.id))} />
                  </View>
                ))}
                <Chip label="支援状況を更新" onPress={() => run('refresh', '', '更新しました。')} />
              </>
            ) : (
              <Copy>サーバー接続時に利用できます。</Copy>
            )}
          </Card>
        )}
        {page === 4 && (
          <>
            <Card>
              <Copy bold>デモショップ　／　残高 {p.credit} Pt</Copy>
              <Copy>実際の請求はありません。デモポイントは無料で補充できます。</Copy>
              <Chip label="1,500 Ptまで補充" disabled={busy || p.credit >= 1500} onPress={() => run('charge')} />
              <Copy bold>使用する筐体</Copy>
              <View style={row}>
                {Object.entries(skins).map(([id, label]) => (
                  <Chip
                    key={id}
                    label={label}
                    disabled={id !== 'classic' && !p.owned.includes(id)}
                    selected={p.skin === id}
                    onPress={() => run('skin', id)}
                  />
                ))}
              </View>
            </Card>
            {shop.map((item) => (
              <Card key={item.id}>
                <View style={styles.line}>
                  <Copy bold>{item.name}</Copy>
                  <Copy>{p.owned.includes(item.id) ? '購入済み' : item.price + ' Pt'}</Copy>
                </View>
                <Copy>{item.info}</Copy>
                {!p.owned.includes(item.id) &&
                  (buy === item.id ? (
                    <>
                      <Copy>購入後の残高　{p.credit - item.price} Pt</Copy>
                      <ArcadeButton
                        title="購入を確定（デモ）"
                        disabled={busy}
                        onPress={() => run('buy', item.id, item.name + 'を購入しました。')}
                      />
                      <Chip label="キャンセル" onPress={() => setBuy('')} />
                    </>
                  ) : (
                    <Chip
                      label={p.credit < item.price ? 'ポイント不足' : '購入する'}
                      disabled={busy || p.credit < item.price}
                      onPress={() => setBuy(item.id)}
                    />
                  ))}
              </Card>
            ))}
          </>
        )}
        {page === 5 && (
          <>
            <Card>
              {options('BGM（%）', 'music', [0, 25, 50, 75, 100])}
              {options('効果音（%）', 'effect', [0, 25, 50, 75, 100])}
              {options('演出速度', 'speed', [1, 2, 0], ['通常', '2倍', 'スキップ'])}
              <View style={styles.line}>
                <Copy bold>当選時の振動</Copy>
                <Switch value={prefs.vibrate} onValueChange={(vibrate) => update({ vibrate })} />
              </View>
              <View style={styles.line}>
                <Copy bold>ダークモード</Copy>
                <Switch value={prefs.dark} onValueChange={(dark) => update({ dark })} />
              </View>
            </Card>
            <Card>
              {options('この端末の1日プレイ上限（分）', 'minutes', [0, 5, 15, 30, 60], ['なし', '5', '15', '30', '60'])}
              {options('休憩のお知らせ（分ごと）', 'remind', [0, 5, 15, 30], ['なし', '5', '15', '30'])}
              <Copy bold>1日のベット合計上限（0で解除）</Copy>
              <Copy>今日の使用量　{p.day === g.day ? p.spent : 0} 枚</Copy>
              <Field keyboardType="number-pad" value={budget} maxLength={7} onChangeText={setBudget} />
              <Chip label="上限を保存" onPress={() => run('budget', budget)} />
            </Card>
          </>
        )}
        {page === 6 && (
          <Card>
            <Copy bold>01　支援先を選ぶ</Copy>
            <Copy>「プレイ」で当選率と寄付率を見比べます。どの支援先も仮想コインのデモです。</Copy>
            <Copy bold>02　額を選びレバーを引く</Copy>
            <Copy>
              中央の横一列で判定します。2個一致で表示倍率の20%、3個で表示倍率どおりの配当。還元分が残高に加わり、残りが支援先に加算されます。
            </Copy>
            <Copy bold>03　宝箱を開く</Copy>
            <Copy>
              通常スピンで3個揃うとボーナスです。宝箱を選び、最小ベット相当の無料スピンを獲得しましょう。無料分は次回から優先して使われます。
            </Copy>
            <Copy bold>04　支援を振り返る</Copy>
            <Copy>「プロジェクト」で活動報告を読み、「レポート」で支援カードを保存できます。</Copy>
          </Card>
        )}
      </ArcadeScreen>
    </KeyboardAvoidingView>
  );
}
const styles = StyleSheet.create({
  profile: { flexDirection: 'row', alignItems: 'center', padding: 15, gap: 14 },
  avatar: { fontSize: 36, backgroundColor: COLORS.ice, padding: 8, borderRadius: 6 },
  name: { color: 'white', fontSize: 20, fontWeight: '900' },
  light: { color: 'white', fontSize: 11 },
  track: { height: 6, backgroundColor: '#101830' },
  line: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 6 },
  message: { backgroundColor: COLORS.ice, color: COLORS.carbon, padding: 12, marginTop: 10 },
});

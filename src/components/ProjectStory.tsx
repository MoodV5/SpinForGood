import React, { useState } from 'react';
import { Image, View } from 'react-native';
import Svg, { Path, Rect, G } from 'react-native-svg';
import { useGame } from '../context/GameContext';
import type { DonationProject } from '../services/mockData';
import { Chip, Card, Copy, row } from './ArcadeControls';

const stories: Record<string, [string, string]> = {
  '1': ['給水容器1個', '井戸の設置場所を住民と選び、給水所への道を整備しています。'],
  '2': ['学習ノート1冊', '校舎の基礎工事が進み、教材を集めています。'],
  '3': ['食事1食', '地域の協力者と食料パッケージを準備しています。'],
  '4': ['衛生用品1組', '診療所に衛生用品を届ける準備を進めています。'],
  '5': ['苗木1本', '地域に合う樹種を選び、苗木を育てています。'],
  '6': ['屋根材1枚', '家の再建に使う資材を集めています。'],
};

function Landscape({ stage, id }: { stage: number; id: string }) {
  const forest = id === '5';
  return (
    <Svg
      width="100%"
      height={116}
      viewBox="0 0 160 58"
      preserveAspectRatio="xMidYMid slice"
      accessibilityLabel={'支援の成長段階 ' + stage + '/4'}
    >
      <Rect width="160" height="58" fill="#94d7f8" />
      <Path fill="#fff" d="M8 15h6v-4h8V8h9v6h7v5H8zM90 9h7V5h10v4h9v5H90z" />
      <Rect x="133" y="7" width="12" height="12" fill="#ffda55" />
      <Path fill="#649eab" d="M0 40v-9h14v-4h12v-6h9v5h12v6h9v5h40v-7h10v-5h11v5h16v6h27v8H0z" />
      <Rect y="40" width="160" height="18" fill={stage ? '#76b763' : '#b88d68'} />
      <Path fill="#9a704d" d="M0 49h160v9H0z" />
      <Path fill="#dfb976" d="M0 50h160v3H0z" />
      {[12, 32, 53, 76, 97, 120, 143].map((x, i) => {
        const height = Math.min(4, Math.max(0, stage - (stage < 4 ? i % 3 : 0)));
        if (!height) return null;
        return (
          <G key={x} transform={`translate(${x} ${i % 2 ? 47 : 43})`}>
            <Rect x="-2" y={-height * 5} width="4" height={height * 5} fill="#704530" />
            <G transform={`scale(${height / 4})`}>
              <Path fill="#186151" d="M-11 -10v-10h4v-6h4v-5h7v5h4v6h4v10h-5v3H-7v-3z" />
              <Path fill="#2d9853" d="M-11 -13v-7h4v-6h4v-5h6v8h5v6H0v4z" />
              <Path fill="#a5da54" d="M-7 -20v-6h4v-5h6v6h-5v5z" />
            </G>
          </G>
        );
      })}
      {!forest && stage > 0 && (
        <G transform="translate(80 46)">
          <Rect x="-19" y={-stage * 5} width="38" height={stage * 5} fill="#fff1c4" />
          {stage >= 2 && <Rect x="-6" y="-10" width="12" height="10" fill="#845539" />}
          {stage >= 3 && <Path fill="#2c638d" d="M-16 -12h7v6h-7zM9 -12h7v6H9z" />}
          {stage === 4 && <Path fill="#cb3e44" d="M-24 -19v-5h5v-4h8v-4h22v4h8v4h5v5z" />}
        </G>
      )}
    </Svg>
  );
}
export function ProjectStory({ project: s }: { project: DonationProject }) {
  const g = useGame();
  const [error, setError] = useState('');
  const [failed, setFailed] = useState(false);
  const donated = g.donationsByProject[s.id] ?? 0;
  const current = s.current + (s.currentIncludesContribution ? 0 : donated);
  const stage = Math.min(4, Math.floor((4 * current) / s.goal));
  const [unit, report] = stories[s.id] ?? ['支援物資1組', '活動報告は準備中です。'];
  const run = (key: string) => {
    setError('');
    g.action(key, s.id).catch((e) => setError(e.message));
  };
  return (
    <Card>
      <Landscape stage={stage} id={s.id} />
      <Copy bold>
        成長段階 {stage}/4　{stage === 4 ? '目標達成！' : '次の変化は' + (stage + 1) * 25 + '%'}
      </Copy>
      {Boolean(s.photo && !failed) && (
        <Image
          source={{ uri: s.photo }}
          style={{ width: '100%', height: 170 }}
          accessibilityLabel={s.name}
          onError={() => setFailed(true)}
        />
      )}
      <Copy bold>活動報告（デモ）</Copy>
      <Copy>{s.report || report}</Copy>
      <Copy>
        あなたの支援　{donated.toLocaleString()}枚　／　約{Number((donated / (s.cost || 100)).toFixed(2))}単位
      </Copy>
      <Copy>
        「{s.unit || unit}」を{s.cost || 100}枚としたシミュレーションです。
      </Copy>
      <View style={row}>
        <Chip
          label={g.player.favorites.includes(s.id) ? '★ 登録済み' : '☆ お気に入り'}
          selected={g.player.favorites.includes(s.id)}
          onPress={() => run('favorite')}
        />
        <Chip
          label={g.player.read === g.day ? '今日の読了を記録済み' : '読んだ'}
          disabled={g.player.read === g.day}
          onPress={() => run('read')}
        />
      </View>
      {Boolean(error) && <Copy>{error}</Copy>}
    </Card>
  );
}

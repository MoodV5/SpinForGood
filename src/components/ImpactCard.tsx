import React, { useRef, useState } from 'react';
import { Platform, Share } from 'react-native';
import Svg, { Rect, Path, Text as Label } from 'react-native-svg';
import { Card, Chip, Copy } from './ArcadeControls';
import { useGame } from '../context/GameContext';

export function ImpactCard() {
  const g = useGame();
  const svg = useRef<Svg>(null);
  const [error, setError] = useState('');
  const share = async () => {
    try {
      if (Platform.OS === 'web') {
        const node = document.querySelector('#impact-card svg');
        if (!node) throw new Error();
        const content = new XMLSerializer().serializeToString(node);
        const link = document.createElement('a');
        link.href = URL.createObjectURL(new Blob([content], { type: 'image/svg+xml' }));
        link.download = 'SpinForGood.svg';
        link.click();
        setTimeout(() => URL.revokeObjectURL(link.href), 3000);
      } else {
        const data = await new Promise<string>((resolve) =>
          svg.current!.toDataURL(resolve, { width: 1080, height: 576 }),
        );
        const { File, Paths } = await import('expo-file-system');
        const file = new File(Paths.cache, 'SpinForGood.png');
        file.create({ overwrite: true });
        file.write(data, { encoding: 'base64' });
        await Share.share({ url: file.uri, message: 'SpinForGood 支援記録（仮想コインのデモ）' });
      }
    } catch {
      setError('画像を保存できませんでした。');
    }
  };
  return (
    <Card>
      <Svg ref={svg} height={160} width="100%" viewBox="0 0 300 160">
        <Rect width="300" height="160" fill="#162446" rx="6" />
        <Rect x="6" y="6" width="288" height="148" fill="none" stroke="#92bfee" />
        <Path fill="#ff6869" d="M240 20h12v6h6v-6h12v6h6v12h-6v6h-6v6h-6v6h-6v-6h-6v-6h-6v-6h-6V26h6z" />
        <Label x="20" y="34" fill="#ffca51" fontSize="19" fontWeight="bold">
          SpinForGood
        </Label>
        <Label x="20" y="61" fill="#acd9ff" fontSize="12">
          支援記録　／　{g.day}
        </Label>
        <Label x="20" y="100" fill="#fff" fontSize="29" fontWeight="bold">
          {g.totalDonated.toLocaleString()} COINS
        </Label>
        <Label x="20" y="135" fill="#cfdefa" fontSize="10">
          仮想コインのデモです。実際の寄付・送金はありません。
        </Label>
      </Svg>
      <Chip label={Platform.OS === 'web' ? '支援カードを保存' : '支援カードを保存・共有'} onPress={share} />
      {Boolean(error) && <Copy>{error}</Copy>}
    </Card>
  );
}

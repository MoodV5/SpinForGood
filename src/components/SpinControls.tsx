import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { CABINET } from '../constants/cabinetTheme';
import { COLORS, inset, raised } from '../constants/theme';
import { Text } from './AppText';

interface Props {
  bets: number[];
  bet: number;
  free: number;
  busy: boolean;
  blocked: boolean;
  title: string;
  onBet: (bet: number) => void;
  onSpin: () => void;
}

export function SpinControls({ bets, bet, free, busy, blocked, title, onBet, onSpin }: Props) {
  const [expanded, setExpanded] = useState(false);
  const locked = busy || free > 0;
  const disabled = busy || blocked;
  const open = expanded && !locked;
  return (
    <>
      {open && (
        <View style={styles.options}>
          {bets.map((value) => (
            <Pressable
              key={value}
              accessibilityRole="button"
              accessibilityLabel={`${value}コインをベット`}
              aria-selected={bet === value}
              onPress={() => {
                setExpanded(false);
                onBet(value);
              }}
              style={({ pressed }) => [styles.option, bet === value && styles.selected, pressed && styles.pressed]}
            >
              <Text style={styles.amount}>{value}</Text>
            </Pressable>
          ))}
        </View>
      )}
      <View style={styles.row}>
        <Pressable
          accessibilityRole="button"
          aria-expanded={open}
          accessibilityLabel={free ? `無料スピン残り${free}回、${bet}枚相当` : `ベット額を変更、現在${bet}枚`}
          disabled={locked}
          onPress={() => setExpanded(!open)}
          style={({ pressed }) => [styles.bet, pressed && styles.pressed]}
        >
          <Text style={styles.label}>{free ? '無料・残り' : open ? '閉じる ▲' : 'ベット変更 ▼'}</Text>
          <Text style={styles.amount}>{free ? `${free}回` : `${bet}枚`}</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          aria-busy={busy}
          accessibilityLabel={`${title}、消費${free ? 0 : bet}枚`}
          disabled={disabled}
          onPress={() => {
            setExpanded(false);
            onSpin();
          }}
          style={({ pressed }) => [styles.spin, disabled && styles.disabled, pressed && styles.pressed]}
        >
          <LinearGradient
            colors={disabled ? [CABINET.steel, CABINET.enamel] : ['#FF734D', '#D62231', CABINET.ruby]}
            style={styles.face}
          >
            <Ionicons name={busy ? 'hourglass' : 'play'} size={22} color={CABINET.cream} />
            <Text style={styles.title}>{title}</Text>
          </LinearGradient>
        </Pressable>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 12 },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  option: {
    ...raised,
    flexGrow: 1,
    flexBasis: 58,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 6,
    backgroundColor: COLORS.ice,
  },
  selected: { ...inset, backgroundColor: CABINET.yellow, borderColor: CABINET.brass },
  bet: {
    ...raised,
    width: '34%',
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.ice,
    gap: 2,
    paddingVertical: 5,
  },
  label: { fontWeight: '800', color: CABINET.enamel, fontSize: 12 },
  amount: { color: CABINET.recess, fontWeight: '900', fontSize: 18, fontVariant: ['tabular-nums'] },
  spin: {
    flex: 1,
    minHeight: 58,
    borderWidth: 2,
    borderRadius: 12,
    overflow: 'hidden',
    borderColor: CABINET.yellow,
    borderBottomWidth: 5,
    borderBottomColor: CABINET.brass,
  },
  disabled: { borderColor: CABINET.steel },
  face: { flex: 1, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', padding: 5, gap: 6 },
  title: {
    flexShrink: 1,
    color: COLORS.white,
    fontWeight: '900',
    fontSize: 20,
    textShadowColor: CABINET.wine,
    textShadowOffset: { width: 1, height: 2 },
    textShadowRadius: 0,
  },
  pressed: { transform: [{ translateY: 2 }], borderBottomWidth: 1 },
});

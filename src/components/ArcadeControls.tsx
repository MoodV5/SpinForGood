import React from 'react';
import { Pressable, StyleSheet, View, TextInput, type TextInputProps } from 'react-native';
import { Text } from './AppText';
import { COLORS, raised, inset } from '../constants/theme';
import { usePreferences } from '../context/Preferences';

export function Chip({
  label,
  selected = false,
  onPress,
  disabled = false,
}: {
  label: string;
  selected?: boolean;
  onPress: () => void;
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected, disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.chip,
        selected && styles.selected,
        pressed && { opacity: 0.7 },
        disabled && !selected && { opacity: 0.55 },
      ]}
    >
      <Text style={{ fontSize: 13, fontWeight: '700', color: selected ? COLORS.white : COLORS.carbon }}>{label}</Text>
    </Pressable>
  );
}
export function Card({ children }: { children: React.ReactNode }) {
  const { prefs } = usePreferences();
  return <View style={[styles.card, prefs.dark && { backgroundColor: '#27334e' }]}>{children}</View>;
}
export function Copy({ children, bold = false }: { children: React.ReactNode; bold?: boolean }) {
  const { prefs } = usePreferences();
  return (
    <Text
      style={{
        fontSize: bold ? 15 : 13,
        lineHeight: 21,
        fontWeight: bold ? '800' : '400',
        color: prefs.dark ? COLORS.white : COLORS.carbon,
      }}
    >
      {children}
    </Text>
  );
}
export function Field(props: TextInputProps) {
  return (
    <TextInput
      {...props}
      placeholderTextColor="#56617b"
      autoCapitalize="none"
      autoCorrect={false}
      style={styles.input}
    />
  );
}
export const row = { flexDirection: 'row', gap: 6, flexWrap: 'wrap', alignItems: 'center' } as const;
const styles = StyleSheet.create({
  card: { ...raised, backgroundColor: '#edf4ff', borderRadius: 6, padding: 13, gap: 10, marginTop: 10 },
  chip: {
    ...raised,
    backgroundColor: COLORS.ice,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 44,
    paddingHorizontal: 12,
    borderRadius: 4,
  },
  selected: { ...inset, backgroundColor: COLORS.indigo },
  input: {
    ...inset,
    backgroundColor: COLORS.white,
    minHeight: 46,
    color: COLORS.carbon,
    padding: 10,
    fontSize: 16,
    borderRadius: 3,
  },
});

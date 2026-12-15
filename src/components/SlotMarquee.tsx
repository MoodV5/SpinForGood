import React from 'react';
import { StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Circle, G, Path } from 'react-native-svg';
import { CABINET } from '../constants/cabinetTheme';
import { COLORS } from '../constants/theme';
import { ClassicSlotSymbol } from './ClassicSlotSymbol';

// Printed sunburst, layered gold wings and jewel lamps on the glass above the reels.
export function SlotMarquee({
  children,
  tint = CABINET.ruby,
  lit = false,
}: {
  children?: React.ReactNode;
  tint?: string;
  lit?: boolean;
}) {
  return (
    <LinearGradient colors={[CABINET.recess, tint, CABINET.wine]} style={styles.sign}>
      <Svg
        pointerEvents="none"
        width="100%"
        height="100%"
        style={StyleSheet.absoluteFill}
        viewBox="0 0 300 78"
        preserveAspectRatio="none"
      >
        {Array.from({ length: 24 }, (_, i) => (
          <Path
            key={i}
            d="M150 44L138 -126H162Z"
            fill={CABINET.yellow}
            opacity={0.13}
            transform={`rotate(${i * 15} 150 44)`}
          />
        ))}
        <Path d="M0 0H300V8H240L224 3H76L60 8H0Z M0 78V55L54 72H246L300 55V78Z" fill={CABINET.enamel} />
        <Path
          d="M0 9H60L76 4H224L240 9H300 M0 55L54 72H246L300 55"
          stroke={CABINET.yellow}
          strokeWidth={2}
          fill="none"
        />
        {[false, true].map((flipped) => (
          <G key={String(flipped)} transform={flipped ? 'translate(300 0) scale(-1 1)' : undefined}>
            <Path
              d="M84 29L4 13L16 32L9 31L26 48H21L42 61L82 66Z"
              fill={CABINET.brass}
              stroke={CABINET.wine}
              strokeWidth={2}
            />
            <Path
              d="M81 30L6 14L22 28L78 38Z M76 44L13 32L31 44L75 50Z M73 55L26 50L47 60L75 61Z"
              fill={CABINET.yellow}
            />
            <Path d="M8 15L76 29 M16 34L71 44 M29 51L72 56" fill="none" stroke={CABINET.cream} strokeWidth={2} />
            <Path
              d="M50 20L56 33L71 35L60 45L63 60L50 52L37 60L40 45L29 35L44 33Z"
              fill={lit ? CABINET.yellow : CABINET.ruby}
              stroke={CABINET.cream}
              strokeWidth={2}
            />
            <Path d="M50 30L53 39L61 40L53 43L50 51L47 43L39 40L47 38Z" fill={lit ? COLORS.white : CABINET.yellow} />
            {Array.from({ length: 5 }, (_, i) => (
              <Circle key={i} cx={7 + i * 11} cy={4} r={2.4} fill={lit ? COLORS.white : CABINET.yellow} />
            ))}
          </G>
        ))}
        <Path d="M0 0H300L300 18Q135 47 0 19Z" fill={COLORS.white} opacity={0.1} />
      </Svg>
      {children ?? (
        <View style={styles.sevens} accessible accessibilityLabel="スリーセブン">
          <View style={styles.left}>
            <ClassicSlotSymbol id="seven" size={56} />
          </View>
          <ClassicSlotSymbol id="seven" size={70} />
          <View style={styles.right}>
            <ClassicSlotSymbol id="seven" size={56} />
          </View>
        </View>
      )}
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  sign: {
    height: 78,
    width: '100%',
    borderRadius: 6,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: CABINET.brass,
    borderTopColor: CABINET.cream,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sevens: { flexDirection: 'row', alignItems: 'center' },
  left: { marginRight: -7, transform: [{ rotate: '-9deg' }] },
  right: { marginLeft: -7, transform: [{ rotate: '9deg' }] },
});

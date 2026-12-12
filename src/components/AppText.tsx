import React from 'react';
import { Text as NativeText } from 'react-native';
import { FONTS } from '../constants/theme';

export function Text({ style, ...props }: React.ComponentProps<typeof NativeText>) {
  return <NativeText {...props} style={[{ fontFamily: FONTS.ui }, style]} />;
}

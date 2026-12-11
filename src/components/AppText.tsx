import React from 'react';
import { Text as NativeText } from 'react-native';
import { FONTS } from '../constants/theme';

/** System typography from design.md, shared by labels and nested text. */
export function Text({ style, ...props }: React.ComponentProps<typeof NativeText>) {
  return <NativeText {...props} style={[{ fontFamily: FONTS.ui }, style]} />;
}

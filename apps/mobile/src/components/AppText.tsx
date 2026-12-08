import React from 'react';
import {
  Text as NativeText,
  TextInput as NativeTextInput,
  PixelRatio,
  StyleSheet,
  type TextProps,
  type TextInputProps,
  type TextStyle,
} from 'react-native';
import { fontFamilyForWeight } from '../theme/typography';

function resolveStyle(
  style: Readonly<Partial<TextStyle>> | null | undefined,
  allowFontScaling?: boolean,
  maxFontSizeMultiplier?: number,
) {
  const fontScale = allowFontScaling === false ? 1 : PixelRatio.getFontScale();
  const scaleLimit = maxFontSizeMultiplier && maxFontSizeMultiplier > 0
    ? maxFontSizeMultiplier
    : Number.POSITIVE_INFINITY;
  const lineHeightScale = Math.min(fontScale, scaleLimit);
  return {
    fontFamily: style?.fontFamily || fontFamilyForWeight(style?.fontWeight),
    fontWeight: 'normal' as const,
    ...(style?.lineHeight ? { lineHeight: style.lineHeight * lineHeightScale } : {}),
  };
}

export const AppText: React.FC<TextProps> = ({ style, allowFontScaling, maxFontSizeMultiplier, ...props }) => {
  const flattenedStyle = StyleSheet.flatten(style);
  return (
    <NativeText
      {...props}
      allowFontScaling={allowFontScaling}
      maxFontSizeMultiplier={maxFontSizeMultiplier}
      style={[style, resolveStyle(flattenedStyle, allowFontScaling, maxFontSizeMultiplier)]}
    />
  );
};

export const AppTextInput = React.forwardRef<
  React.ComponentRef<typeof NativeTextInput>,
  TextInputProps
>(({ style, allowFontScaling, maxFontSizeMultiplier, ...props }, ref) => {
  const flattenedStyle = StyleSheet.flatten(style);
  return (
    <NativeTextInput
      {...props}
      ref={ref}
      allowFontScaling={allowFontScaling}
      maxFontSizeMultiplier={maxFontSizeMultiplier}
      style={[style, resolveStyle(flattenedStyle, allowFontScaling, maxFontSizeMultiplier)]}
    />
  );
});

AppTextInput.displayName = 'AppTextInput';

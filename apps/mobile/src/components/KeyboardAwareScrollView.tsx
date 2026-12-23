import React, { useEffect, useRef } from 'react';
import {
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  TextInput,
  type KeyboardAvoidingViewProps,
  type ScrollViewProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

interface KeyboardAwareScrollViewProps extends ScrollViewProps {
  children: React.ReactNode;
  containerStyle?: StyleProp<ViewStyle>;
  /** Extra vertical offset in addition to safe-area top (e.g. header height ~56 on iOS). */
  headerOffset?: number;
  /** Extra space below focused input when auto-scrolling on keyboard show. */
  extraScrollHeight?: number;
  /** Enable KeyboardAvoidingView behavior on Android (use inside Modal windows that do not inherit adjustResize). */
  avoidOnAndroid?: boolean;
}

/**
 * Reusable keyboard-aware scrollable form container.
 * - Avoids double keyboard compensation on Android (uses windowSoftInputMode="adjustResize" for full screens,
 *   while allowing avoidOnAndroid={true} inside Modals).
 * - Uses padding behavior on iOS with safe-area offset and automaticallyAdjustKeyboardInsets.
 * - Scrolls the currently focused TextInput into view when the keyboard opens.
 */
export const KeyboardAwareScrollView: React.FC<KeyboardAwareScrollViewProps> = ({
  children,
  containerStyle,
  contentContainerStyle,
  headerOffset = 0,
  extraScrollHeight = 76,
  avoidOnAndroid = false,
  keyboardShouldPersistTaps = 'handled',
  keyboardDismissMode = 'on-drag',
  showsVerticalScrollIndicator = false,
  ...rest
}) => {
  const insets = useSafeAreaInsets();
  const scrollViewRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const scrollOffsetRef = useRef(0);

  useEffect(() => {
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const sub = Keyboard.addListener(showEvent, (event) => {
      const focusedInput = TextInput.State?.currentlyFocusedInput?.();
      const scrollNode = scrollViewRef.current;
      if (!focusedInput || !scrollNode || typeof focusedInput.measureInWindow !== 'function') {
        return;
      }

      const keyboardTop = event?.endCoordinates?.screenY;
      if (!keyboardTop) return;

      focusedInput.measureInWindow((_x, y, _width, height) => {
        const inputBottom = y + height + extraScrollHeight;
        if (inputBottom > keyboardTop) {
          const delta = inputBottom - keyboardTop;
          scrollNode.scrollTo({
            y: Math.max(0, scrollOffsetRef.current + delta),
            animated: true,
          });
        }
      });
    });

    return () => sub.remove();
  }, [extraScrollHeight]);

  const behavior: KeyboardAvoidingViewProps['behavior'] =
    Platform.OS === 'ios' ? 'padding' : avoidOnAndroid ? 'padding' : undefined;

  const keyboardVerticalOffset =
    Platform.OS === 'ios' ? insets.top + headerOffset : 0;

  return (
    <KeyboardAvoidingView
      style={[styles.flex, containerStyle]}
      behavior={behavior}
      keyboardVerticalOffset={keyboardVerticalOffset}
    >
      <ScrollView
        ref={scrollViewRef}
        style={styles.flex}
        contentContainerStyle={[
          { paddingBottom: Math.max(insets.bottom, 16) + 12 },
          contentContainerStyle,
        ]}
        keyboardShouldPersistTaps={keyboardShouldPersistTaps}
        keyboardDismissMode={keyboardDismissMode}
        automaticallyAdjustKeyboardInsets={Platform.OS === 'ios'}
        showsVerticalScrollIndicator={showsVerticalScrollIndicator}
        onScroll={(e) => {
          scrollOffsetRef.current = e.nativeEvent.contentOffset.y;
          rest.onScroll?.(e);
        }}
        scrollEventThrottle={16}
        {...rest}
      >
        {children}
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

interface KeyboardAwareModalViewProps {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  contentContainerStyle?: StyleProp<ViewStyle>;
}

/**
 * Keyboard-avoiding wrapper for modal bottom sheets & dialogs containing inputs.
 * Wraps content in a ScrollView + KeyboardAvoidingView so Android Modal windows
 * (which do not inherit windowSoftInputMode) and iOS modals keep inputs & buttons accessible.
 */
export const KeyboardAwareModalView: React.FC<KeyboardAwareModalViewProps> = ({
  children,
  style,
  contentContainerStyle,
}) => {
  return (
    <KeyboardAvoidingView
      style={[styles.flex, style]}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 16 : 0}
    >
      <ScrollView
        contentContainerStyle={[styles.modalScrollContent, contentContainerStyle]}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        showsVerticalScrollIndicator={false}
        bounces={false}
      >
        {children}
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  modalScrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
  },
});

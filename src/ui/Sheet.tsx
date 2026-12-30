import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PAD, useTheme } from '../theme';
import { IconBtn, T } from './kit';

export const close = () => (router.canGoBack() ? router.back() : router.replace('/'));

/** Alttan açılan pencere; klavyenin üstünde kalır */
export function Sheet({ title, right, footer, children }: { title: string; right?: ReactNode; footer?: ReactNode; children: ReactNode }) {
  const t = useTheme();
  const { top, bottom } = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView behavior="padding" style={styles.fill}>
      <Pressable accessibilityLabel="Kapat" style={[styles.fill, { backgroundColor: '#0B0C1F99' }]} onPress={close} />
      <Animated.View entering={FadeInDown.duration(200)} accessibilityViewIsModal style={[styles.box, { backgroundColor: t.bg, marginTop: top + 24 }]}>
        <View style={styles.head}>
          <T size="l" w="b" style={{ flex: 1 }} accessibilityRole="header">{title}</T>
          {right}
          <IconBtn name="kapat" size={20} label="Kapat" onPress={close} style={{ marginRight: -10 }} />
        </View>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: PAD, paddingBottom: footer ? 16 : 16 + bottom }}>{children}</ScrollView>
        {footer && <View style={[styles.foot, { borderColor: t.line, paddingBottom: 12 + bottom }]}>{footer}</View>}
      </Animated.View>
    </KeyboardAvoidingView>
  );
}
const styles = StyleSheet.create({
  fill: { ...StyleSheet.absoluteFill, justifyContent: 'flex-end' },
  box: { borderTopLeftRadius: 10, borderTopRightRadius: 10, flexShrink: 1 },
  head: { flexDirection: 'row', alignItems: 'center', paddingLeft: PAD, paddingRight: PAD, minHeight: 60 },
  foot: { flexDirection: 'row', gap: 10, paddingHorizontal: PAD, paddingTop: 12, borderTopWidth: StyleSheet.hairlineWidth },
});

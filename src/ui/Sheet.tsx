import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PAD, useTheme } from '../theme';
import { IconBtn, Serif } from './kit';
import { SheetEdge, useEdge } from './Page';

export const close = () => (router.canGoBack() ? router.back() : router.replace('/'));

/** Alttan açılan pencere; klavyenin üstünde kalır */
export function Sheet({ title, right, footer, children }: { title: string; right?: ReactNode; footer?: ReactNode; children: ReactNode }) {
  const t = useTheme();
  const { top, bottom } = useSafeAreaInsets();
  const edge = useEdge();
  return (
    <KeyboardAvoidingView behavior="padding" style={styles.fill}>
      <Pressable accessibilityLabel="Kapat" style={[styles.fill, { backgroundColor: t.dark ? '#0A0706B3' : '#2B1D1880' }]} onPress={close} />
      <Animated.View entering={FadeInDown.duration(240)} accessibilityViewIsModal style={[styles.box, { backgroundColor: t.bg, marginTop: top + 24, paddingLeft: edge }]}>
        <SheetEdge />
        <View style={styles.head}>
          <Serif size={27} numberOfLines={1} style={{ flex: 1 }} accessibilityRole="header">{title}</Serif>
          {right}
          <IconBtn name="kapat" size={18} label="Kapat" onPress={close} style={{ marginRight: -14 }} />
        </View>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: PAD, paddingBottom: footer ? 20 : 20 + bottom }}>{children}</ScrollView>
        {footer && <View style={[styles.foot, { borderColor: t.line, paddingBottom: 12 + bottom }]}>{footer}</View>}
      </Animated.View>
    </KeyboardAvoidingView>
  );
}
const styles = StyleSheet.create({
  fill: { ...StyleSheet.absoluteFill, justifyContent: 'flex-end' },
  box: { flexShrink: 1, overflow: 'hidden' },
  head: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: PAD, minHeight: 68 },
  foot: { flexDirection: 'row', alignItems: 'center', gap: 10, marginHorizontal: PAD, paddingTop: 12, borderTopWidth: 1 },
});

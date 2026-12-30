import { useEffect } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import Animated, { FadeInDown, FadeOutDown } from 'react-native-reanimated';
import { useStore } from '../store';
import { useTheme } from '../theme';
import { T } from './kit';

/** Geri alınabilir son iş */
export function Toast() {
  const t = useTheme();
  const undo = useStore((s) => s.undo);
  const at = undo?.at;
  useEffect(() => {
    if (!at) return;
    const timer = setTimeout(() => useStore.getState().clearUndo(), 6000);
    return () => clearTimeout(timer);
  }, [at]);
  if (!undo) return null;
  return (
    <Animated.View key={at} entering={FadeInDown.duration(180)} exiting={FadeOutDown.duration(140)} accessibilityLiveRegion="polite" style={[styles.box, { backgroundColor: t.ink }]}>
      <T size="s" w="m" color={t.bg} style={{ flex: 1 }} numberOfLines={2}>{undo.text}</T>
      <Pressable accessibilityRole="button" onPress={() => useStore.getState().revert()} style={styles.act}>
        <T size="s" w="b" color={t.dark ? '#23266B' : '#F2B705'}>Geri al</T>
      </Pressable>
    </Animated.View>
  );
}
const styles = StyleSheet.create({
  box: { position: 'absolute', left: 12, right: 12, bottom: 12, borderRadius: 6, flexDirection: 'row', alignItems: 'center', paddingLeft: 16, minHeight: 52 },
  act: { minHeight: 52, paddingHorizontal: 16, justifyContent: 'center' },
});

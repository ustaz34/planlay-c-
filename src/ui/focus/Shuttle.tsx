import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { interpolate, useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { useTheme } from '../../theme';
import { Icon } from '../Icon';
import { buzz, T } from '../kit';

const THUMB = 84;
const H = 60;
/** Mekik sona kadar kaydırılınca oturum başlar */
export function Shuttle({ onStart }: { onStart: () => void }) {
  const t = useTheme();
  const [w, setW] = useState(0);
  const x = useSharedValue(0);
  const max = Math.max(1, w - THUMB - 8);
  const fire = () => { buzz('done'); onStart(); };
  const pan = usePanGesture({
    minDistance: 2,
    onUpdate: (e) => {
      'worklet';
      x.value = Math.max(0, Math.min(max, e.translationX));
    },
    onDeactivate: () => {
      'worklet';
      if (x.value > max * 0.75) {
        x.value = withTiming(max, { duration: 90 }, () => { x.value = withTiming(0, { duration: 350 }); });
        scheduleOnRN(fire);
      } else x.value = withSpring(0, { damping: 18, stiffness: 220 });
    },
  });
  const thumb = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));
  const thread = useAnimatedStyle(() => ({ width: x.value + THUMB / 2 }));
  const hint = useAnimatedStyle(() => ({ opacity: interpolate(x.value, [0, max * 0.5], [1, 0], 'clamp') }));
  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)} style={[styles.track, { borderColor: t.ink }]}
      accessible accessibilityRole="button" accessibilityLabel="Odağı başlat" onAccessibilityTap={fire}
      // dokunup bırakan görsün: mekik biraz oynar, kaydırılması gerektiği anlaşılır
      onTouchEnd={() => { if (x.get() === 0) x.set(withSequence(withTiming(26, { duration: 130 }), withSpring(0))); }}>
      <Animated.View style={[styles.thread, { backgroundColor: t.kind.beden }, thread]} />
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.hint, hint]}><T w="m" soft>Mekiği kaydır, başla</T></Animated.View>
      <GestureDetector gesture={pan}>
        <Animated.View style={[styles.thumb, { backgroundColor: t.main }, thumb]}><Icon name="odak" size={40} color={t.onMain} weight={1.3} /></Animated.View>
      </GestureDetector>
    </View>
  );
}
const styles = StyleSheet.create({
  track: { height: H, borderRadius: H / 2, borderWidth: 1, justifyContent: 'center', overflow: 'hidden' },
  thread: { position: 'absolute', left: 6, height: 3 },
  hint: { alignItems: 'center', justifyContent: 'center', paddingLeft: THUMB },
  thumb: { position: 'absolute', left: 4, width: THUMB, height: H - 10, borderRadius: H / 2, alignItems: 'center', justifyContent: 'center' },
});

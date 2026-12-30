import { createContext, useContext, type ComponentProps, type ReactNode, type Ref } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { useAnimatedScrollHandler, useAnimatedStyle, useReducedMotion, useSharedValue, type SharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { REPEAT } from '../lib/motif';
import { useTheme } from '../theme';
import { Border } from './Kilim';

const ScrollY = createContext<SharedValue<number> | null>(null);

/** Açık sayfanın kaydırması */
export const usePageScroll = () => useContext(ScrollY)!;

/** Kenar bordürünün eni; dar telefonda yazıya yer kalsın diye incelir */
export const useEdge = () => (useWindowDimensions().width < 350 ? 20 : 26);
/** Bordürün yanında kalan sayfa eni */
export const useInner = () => useWindowDimensions().width - useEdge();

/** Üst güvenli alanı ve soldaki bordürü bırakan sayfa zemini */
export function Page({ children }: { children: ReactNode }) {
  const t = useTheme();
  const { top } = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const edge = useEdge();
  const still = useReducedMotion();
  const y = useSharedValue(0);
  const step = (edge / 8) * REPEAT;
  // bordür sayfayla birlikte kayar; desen tekrar ettiği için bir tekrar boyu yeter
  const move = useAnimatedStyle(() => ({ transform: [{ translateY: still ? 0 : -(((y.value % step) + step) % step) }] }));
  return (
    <ScrollY.Provider value={y}>
      <View style={{ flex: 1, backgroundColor: t.bg, paddingLeft: edge }}>
        <View pointerEvents="none" style={[styles.edge, { width: edge }]}>
          <Animated.View style={move}><Border width={edge} height={height + step * 6} dye="kok" /></Animated.View>
        </View>
        <View style={{ flex: 1, paddingTop: top }}>{children}</View>
      </View>
    </ScrollY.Provider>
  );
}

/** Kenar bordürünü yürüten kaydırma alanı */
export function Scroll({ ref, ...p }: Omit<ComponentProps<typeof Animated.ScrollView>, 'ref'> & { ref?: Ref<Animated.ScrollView> }) {
  const own = useSharedValue(0);
  const y = useContext(ScrollY) ?? own;
  const on = useAnimatedScrollHandler((e) => { y.value = e.contentOffset.y; });
  return <Animated.ScrollView ref={ref} onScroll={on} scrollEventThrottle={16} {...p} />;
}

/** Pencerenin sol kenarı: sayfadaki bordürün devamı */
export function SheetEdge() {
  const { height } = useWindowDimensions();
  const edge = useEdge();
  return <View pointerEvents="none" style={[styles.edge, { width: edge }]}><Border width={edge} height={height} dye="kok" /></View>;
}
const styles = StyleSheet.create({ edge: { position: 'absolute', left: 0, top: 0, bottom: 0, overflow: 'hidden' } });

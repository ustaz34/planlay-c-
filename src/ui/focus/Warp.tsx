import { useMemo, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import type { Dye } from '../../lib/kinds';
import { threads } from '../../lib/motif';
import { useTheme } from '../../theme';
import { Icon } from '../Icon';
import { Runner } from '../Kilim';
import { T } from '../kit';

/** Tezgâhın boyu: kısa turda bir saat, uzunda iki; daha uzunu yarım saat yarım saat büyür */
export const spanOf = (min: number) => (min < 60 ? 60 : min <= 120 ? 120 : Math.ceil(min / 30) * 30);
export const TICK = 26;

/**
 * Tezgâh. Boyu sabit bir süredir, bu yüzden kumaşın kenarı ile dakika birebir aynı yerdedir.
 * Dokunacak yer soluk desendir, dokunan yer dolu; her dakika bir sıra. Gerisi çıplak çözgü.
 */
export function Warp({ width, height, span, bands, done = 0, edge }: { width: number; height: number; span: number; bands: { min: number; dye: Dye }[]; done?: number; /** Çekilen kenarın yeri, nokta cinsinden; verilirse kenarda tutamak durur */ edge?: SharedValue<number> }) {
  const t = useTheme();
  const px = height / span;
  const part = span / 4;
  const rows = useMemo(() => bands.map((b) => ({ rows: Math.max(1, Math.round(b.min)), dye: b.dye })), [bands]);
  const plan = rows.reduce((n, b) => n + b.rows, 0);
  // çekerken desen yeniden çizilmesin: soluk kumaş bütün boyuyla durur, yalnız penceresi uzar
  const whole = useMemo(() => [{ rows: span, dye: rows[0].dye }], [span, rows]);
  const open = useAnimatedStyle(() => ({ height: edge ? edge.value : 0 }));
  const grip = useAnimatedStyle(() => ({ transform: [{ translateY: edge ? edge.value : 0 }] }));
  const soft = t.dark ? 0.34 : 0.26;
  let cloth: ReactNode;
  if (edge) cloth = <Animated.View style={[styles.cut, { width, opacity: soft }, open]}><Runner bare width={width} rowH={px} bands={whole} done={span} /></Animated.View>;
  else cloth = <>
    <View style={[styles.cut, { opacity: soft }]}><Runner bare width={width} rowH={px} bands={rows} done={plan} /></View>
    <View style={styles.cut}><Runner bare width={width} rowH={px} bands={rows} done={done} /></View>
  </>;
  return (
    <View pointerEvents="none" style={{ width: width + TICK, height, flexDirection: 'row' }}>
      <View style={{ width: TICK }}>
        {[1, 2, 3, 4].map((i) => <T key={i} size="xs" soft maxFontSizeMultiplier={1} style={[styles.tick, { top: i * part * px - (i === 4 ? 15 : 8) }]}>{i * part}</T>)}
      </View>
      <View style={{ width, height }}>
        <Svg width={width} height={height} style={StyleSheet.absoluteFill}><Path d={threads(width, height, 4)} stroke={t.warp} strokeWidth={0.7} /></Svg>
        {cloth}
        <View style={[styles.beam, { top: -2, backgroundColor: t.soft }]} />
        <View style={[styles.beam, { bottom: -2, backgroundColor: t.soft }]} />
        {edge && <Animated.View style={[styles.edge, grip]}>
          <View style={[styles.bar, { backgroundColor: t.ink }]} />
          <View style={[styles.grip, { backgroundColor: t.ink }]}>
            <View style={{ transform: [{ rotate: '90deg' }] }}><Icon name="geri" size={12} color={t.bg} weight={2.2} /></View>
            <View style={{ transform: [{ rotate: '-90deg' }] }}><Icon name="geri" size={12} color={t.bg} weight={2.2} /></View>
          </View>
        </Animated.View>}
      </View>
    </View>
  );
}
const styles = StyleSheet.create({
  cut: { position: 'absolute', left: 0, top: 0, overflow: 'hidden' },
  tick: { position: 'absolute', right: 8 },
  beam: { position: 'absolute', left: -4, right: -4, height: 3, borderRadius: 2 },
  edge: { position: 'absolute', left: -6, right: -6, top: 0, height: 0, alignItems: 'center', justifyContent: 'center' },
  bar: { position: 'absolute', left: 0, right: 0, height: 3, top: -1.5, borderRadius: 2 },
  grip: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', gap: 1 },
});

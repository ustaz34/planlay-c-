import { memo, useEffect, useMemo, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import Svg, { G, Path } from 'react-native-svg';
import { COLS, eyeLine, eyePath, eyeRows, GLYPHS, rowPath, stitch, weave } from '../lib/kilim';
import { useTheme } from '../theme';

/** Rakamın bir satırı; değişince mekik gibi sağdan soldan girer */
const Row = memo(function Row({ row, y, cell, color, still }: { row: string; y: number; cell: number; color: string; still: boolean }) {
  const w = row.length * cell;
  const x = useSharedValue(0);
  const last = useRef(row);
  useEffect(() => {
    if (last.current === row) return;
    last.current = row;
    if (still) return;
    x.value = y % 2 ? -w : w;
    x.value = withDelay(y * 22, withTiming(0, { duration: 210, easing: Easing.out(Easing.cubic) }));
  }, [row, y, w, still, x]);
  const move = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));
  return (
    // satırlar arasında kıl payı çizgi kalmasın diye bir piksel bindirilir
    <Animated.View style={[{ position: 'absolute', top: y * cell, left: 0, width: w, height: cell + 0.6 }, move]}>
      <Svg width={w} height={cell + 0.6} viewBox={`0 0 ${row.length} 1`} preserveAspectRatio="none">
        <Path d={rowPath(row)} fill={color} />
      </Svg>
    </Animated.View>
  );
});

export function Digits({ text, cell, color, label }: { text: string; cell: number; color: string; label: string }) {
  const still = useReducedMotion();
  return (
    <View accessible accessibilityRole="timer" accessibilityLabel={label} style={{ flexDirection: 'row', gap: cell }}>
      {[...text].map((c, i) => {
        const g = GLYPHS[c];
        return (
          <View key={`${text.length}:${i}`} style={{ width: g[0].length * cell, height: 7 * cell, overflow: 'hidden' }}>
            {g.map((row, y) => <Row key={y} row={row} y={y} cell={cell} color={color} still={still} />)}
          </View>
        );
      })}
    </View>
  );
}

export type Band = { rows: number; color: string };
/**
 * Dokuma. bands alttan değil üstten sayılır; done dokunmuş sıra sayısıdır (kesirli olabilir),
 * kalanı soluk iplik olarak görünür.
 */
export const Cloth = memo(function Cloth({ width, bands, done }: { width: number; bands: Band[]; done: number }) {
  const t = useTheme();
  const cell = width / COLS;
  const rows = bands.reduce((n, b) => n + b.rows, 0);
  const full = Math.floor(done);
  const part = Math.round((done - full) * COLS);
  const tones = [null, t.dark ? '#E7E9F2' : '#F7F8FC', '#F2B705', t.dark ? '#0B0C1F' : '#1B1D4D'];

  const drawn = useMemo(() => {
    const out: { key: string; d: string; fill: string }[] = [];
    let y0 = 0;
    bands.forEach((b, i) => {
      const to = Math.min(y0 + b.rows, full);
      if (to > y0) weave(y0, to, stitch).forEach((d, tone) => out.push({ key: `${i}:${tone}`, d, fill: tones[tone] ?? b.color }));
      y0 += b.rows;
    });
    return out;
    // tones temaya bağlıdır
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bands, full, t.dark]);

  // mekik sırayı gidip gelerek dokur
  const now = useMemo(() => {
    if (full >= rows || part === 0) return [];
    let y0 = 0;
    const band = bands.find((b) => (y0 += b.rows) > full)!;
    const back = full % 2 === 1;
    return [...weave(full, full + 1, (x, y) => ((back ? COLS - 1 - x : x) < part ? stitch(x, y) : null))]
      .map(([tone, d]) => ({ key: `n${tone}`, d, fill: tones[tone] ?? band.color }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bands, full, part, rows, t.dark]);

  const bare = useMemo(() => {
    let p = '';
    for (let x = 0; x < COLS; x++) p += `M${x + 0.5} 0v${rows}`;
    return p;
  }, [rows]);

  const h = rows * cell;
  return (
    <Svg width={width} height={h} viewBox={`0 0 ${COLS} ${rows}`}>
      <Path d={bare} stroke={t.line} strokeWidth={0.12} />
      <G>{drawn.map((p) => <Path key={p.key} d={p.d} fill={p.fill} />)}</G>
      <G>{now.map((p) => <Path key={p.key} d={p.d} fill={p.fill} />)}</G>
    </Svg>
  );
});

/** Basamaklı göz: onay kutusu, ay hücresi ve hedef ilerlemesi */
export const Eye = memo(function Eye({ size, ratio, color, line }: { size: number; ratio: number; color: string; line?: string }) {
  const n = eyeRows(ratio);
  return (
    <Svg width={size} height={size} viewBox="-.4 -.4 7.8 7.8">
      {n > 0 && <Path d={eyePath(n)} fill={color} />}
      <Path d={eyeLine} fill="none" stroke={n === 7 ? color : line ?? color} strokeWidth={0.55} />
      {n === 7 && <Path d="M3 3h1v1h-1z" fill={color === '#F2B705' ? '#23266B' : '#F2B705'} />}
    </Svg>
  );
});

/** Bölüm ayırıcı: ince su yolu */
export function Teeth({ color, height = 4 }: { color: string; height?: number }) {
  const d = useMemo(() => Array.from({ length: 80 }, (_, i) => `M${i * 2} 0h1v1h-1z`).join(''), []);
  return (
    <View style={[styles.teeth, { height }]} pointerEvents="none">
      <Svg width={160 * height} height={height} viewBox="0 0 160 1"><Path d={d} fill={color} /></Svg>
    </View>
  );
}
const styles = StyleSheet.create({ teeth: { overflow: 'hidden' } });

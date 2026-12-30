import * as Haptics from 'expo-haptics';
import { type ReactNode } from 'react';
import { Platform, Pressable, StyleSheet, Text, View, type StyleProp, type TextProps, type TextStyle, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Kind } from '../lib/types';
import { FONT, KIND_NAME, KINDS, PAD, useTheme } from '../theme';
import { Icon, type IconName } from './Icon';

export const buzz = (kind: 'tick' | 'done' | 'grab' = 'tick') => {
  if (Platform.OS !== 'android') return;
  const A = Haptics.AndroidHaptics;
  Haptics.performAndroidHapticsAsync(kind === 'tick' ? A.Clock_Tick : kind === 'done' ? A.Confirm : A.Long_Press).catch(() => {});
};

type Size = 'xs' | 's' | 'm' | 'l' | 'xl';
const SIZE: Record<Size, TextStyle> = {
  xs: { fontSize: 13, lineHeight: 17 }, s: { fontSize: 15, lineHeight: 20 }, m: { fontSize: 17, lineHeight: 23 },
  l: { fontSize: 21, lineHeight: 27 }, xl: { fontSize: 30, lineHeight: 35, letterSpacing: -0.5 },
};
export function T({ size = 'm', w = 'r', color, soft, style, ...p }: TextProps & { size?: Size; w?: keyof typeof FONT; color?: string; soft?: boolean }) {
  const t = useTheme();
  return <Text maxFontSizeMultiplier={1.4} {...p} style={[SIZE[size], { fontFamily: FONT[w], color: color ?? (soft ? t.soft : t.ink) }, style]} />;
}

export function IconBtn({ name, label, onPress, color, size = 24, style, disabled }: { name: IconName; label: string; onPress: () => void; color?: string; size?: number; style?: StyleProp<ViewStyle>; disabled?: boolean }) {
  const t = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={disabled} onPress={onPress} hitSlop={6}
      style={({ pressed }) => [styles.iconBtn, { opacity: disabled ? 0.3 : pressed ? 0.5 : 1 }, style]}>
      <Icon name={name} size={size} color={color ?? t.ink} />
    </Pressable>
  );
}

export function Btn({ text, onPress, quiet, danger, small, icon, style, disabled }: { text: string; onPress: () => void; quiet?: boolean; danger?: boolean; small?: boolean; icon?: IconName; style?: StyleProp<ViewStyle>; disabled?: boolean }) {
  const t = useTheme();
  const ink = danger ? t.danger : quiet ? t.ink : t.onMain;
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ disabled: !!disabled }} disabled={disabled} onPress={onPress} hitSlop={small ? 6 : 0}
      style={({ pressed }) => [styles.btn, small && styles.btnSmall, { backgroundColor: quiet || danger ? t.sunk : t.main, opacity: disabled ? 0.4 : pressed ? 0.75 : 1 }, style]}>
      {icon && <Icon name={icon} size={small ? 16 : 20} color={ink} />}
      <T size={small ? 's' : 'm'} w="s" color={ink} numberOfLines={1}>{text}</T>
    </Pressable>
  );
}

export function Chip({ text, on, onPress, icon, color, onColor, label }: { text: string; on?: boolean; onPress: () => void; icon?: IconName; color?: string; onColor?: string; label?: string }) {
  const t = useTheme();
  const bg = on ? color ?? t.ink : t.panel;
  const ink = on ? onColor ?? t.bg : t.ink;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label ?? text} accessibilityState={{ selected: !!on }} onPress={onPress} hitSlop={{ top: 4, bottom: 4 }}
      style={({ pressed }) => [styles.chip, { backgroundColor: bg, borderColor: on ? bg : t.line, opacity: pressed ? 0.7 : 1 }]}>
      {icon && <Icon name={icon} size={16} color={ink} />}
      <T size="s" w="m" color={ink}>{text}</T>
    </Pressable>
  );
}

export function KindPick({ value, onPick }: { value: Kind; onPick: (k: Kind) => void }) {
  const t = useTheme();
  return (
    <View style={styles.wrap}>
      {KINDS.map((k) => <Chip key={k} text={KIND_NAME[k]} on={k === value} color={t.kind[k]} onColor={t.onKind[k]} onPress={() => onPick(k)} />)}
    </View>
  );
}

/** − değer + */
export function Step({ value, onMinus, onPlus, label }: { value: string; onMinus: () => void; onPlus: () => void; label: string }) {
  const t = useTheme();
  return (
    <View style={[styles.step, { backgroundColor: t.sunk }]}>
      <IconBtn name="eksi" size={18} label={`${label}: azalt`} onPress={onMinus} />
      <T size="s" w="s" style={styles.stepText} accessibilityLabel={`${label}: ${value}`}>{value}</T>
      <IconBtn name="arti" size={18} label={`${label}: artır`} onPress={onPlus} />
    </View>
  );
}

export function Seg<V extends string>({ value, options, onPick }: { value: V; options: readonly (readonly [V, string])[]; onPick: (v: V) => void }) {
  const t = useTheme();
  return (
    <View accessibilityRole="tablist" style={[styles.seg, { backgroundColor: t.sunk }]}>
      {options.map(([v, name]) => (
        <Pressable key={v} accessibilityRole="tab" accessibilityState={{ selected: v === value }} onPress={() => onPick(v)}
          style={[styles.segItem, v === value && { backgroundColor: t.panel }]}>
          <T size="s" w={v === value ? 's' : 'm'} soft={v !== value}>{name}</T>
        </Pressable>
      ))}
    </View>
  );
}

export function Head({ title, children, back }: { title: string; children?: ReactNode; back?: () => void }) {
  return (
    <View style={styles.head}>
      {back && <IconBtn name="geri" label="Geri" onPress={back} style={{ marginLeft: -12 }} />}
      <T size="xl" w="b" style={{ flex: 1 }} numberOfLines={1} accessibilityRole="header">{title}</T>
      {children}
    </View>
  );
}
export function Section({ title, right }: { title: string; right?: ReactNode }) {
  return (
    <View style={styles.section}>
      <T size="l" w="s" accessibilityRole="header" style={{ flex: 1 }}>{title}</T>
      {right}
    </View>
  );
}

/** Üst güvenli alanı bırakan sayfa zemini */
export function Page({ children }: { children: ReactNode }) {
  const t = useTheme();
  const { top } = useSafeAreaInsets();
  return <View style={{ flex: 1, backgroundColor: t.bg, paddingTop: top }}>{children}</View>;
}

export const styles = StyleSheet.create({
  iconBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  btn: { minHeight: 52, paddingHorizontal: 20, borderRadius: 4, flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center' },
  btnSmall: { minHeight: 38, paddingHorizontal: 14 },
  chip: { minHeight: 38, paddingHorizontal: 13, borderRadius: 4, borderWidth: 1, flexDirection: 'row', alignItems: 'center', gap: 6 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  step: { flexDirection: 'row', alignItems: 'center', borderRadius: 4 },
  stepText: { minWidth: 64, textAlign: 'center', fontVariant: ['tabular-nums'] },
  seg: { flexDirection: 'row', padding: 3, borderRadius: 6 },
  segItem: { flex: 1, minHeight: 40, alignItems: 'center', justifyContent: 'center', borderRadius: 4 },
  head: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: PAD, minHeight: 60 },
  section: { flexDirection: 'row', alignItems: 'center', minHeight: 44, marginTop: 20 },
});

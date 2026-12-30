import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useEffect, useRef, type ReactNode } from 'react';
import { Platform, Pressable, StyleSheet, Text, TextInput, useWindowDimensions, View, type StyleProp, type TextInputProps, type TextProps, type TextStyle, type ViewStyle } from 'react-native';
import type { Kind } from '../lib/types';
import { FONT, PAD, useTheme } from '../theme';
import { Icon, type IconName } from './Icon';

export const buzz = (kind: 'tick' | 'done' | 'grab' = 'tick') => {
  if (Platform.OS !== 'android') return;
  const A = Haptics.AndroidHaptics;
  Haptics.performAndroidHapticsAsync(kind === 'tick' ? A.Clock_Tick : kind === 'done' ? A.Confirm : A.Long_Press).catch(() => {});
};

type Size = 'xs' | 's' | 'm';
const SIZE: Record<Size, TextStyle> = { xs: { fontSize: 13, lineHeight: 17 }, s: { fontSize: 15, lineHeight: 20 }, m: { fontSize: 17, lineHeight: 23 } };
type Weight = 'r' | 'm' | 's' | 'b';
export function T({ size = 'm', w = 'r', color, soft, style, ...p }: TextProps & { size?: Size; w?: Weight; color?: string; soft?: boolean }) {
  const t = useTheme();
  return <Text maxFontSizeMultiplier={1.4} {...p} style={[SIZE[size], { fontFamily: FONT[w], color: color ?? (soft ? t.soft : t.ink) }, style]} />;
}
/** Kitap harfi: başlık, cümle ve saat */
export function Serif({ size, color, italic, thin, style, ...p }: TextProps & { size: number; color?: string; italic?: boolean; thin?: boolean }) {
  const t = useTheme();
  return <Text maxFontSizeMultiplier={1.3} {...p} style={[{ fontFamily: italic ? FONT.italic : thin ? FONT.thin : FONT.serif, fontSize: size, lineHeight: Math.round(size * (size < 20 ? 1.42 : 1.2)), letterSpacing: size < 24 ? 0 : -size * 0.012, color: color ?? t.ink }, style]} />;
}

export function IconBtn({ name, label, onPress, color, size = 24, style, disabled }: { name: IconName; label: string; onPress: () => void; color?: string; size?: number; style?: StyleProp<ViewStyle>; disabled?: boolean }) {
  const t = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={disabled} onPress={onPress}
      style={({ pressed }) => [styles.iconBtn, { opacity: disabled ? 0.3 : pressed ? 0.5 : 1 }, style]}>
      <Icon name={name} size={size} color={color ?? t.ink} weight={1.6} />
    </Pressable>
  );
}

/** Dolu düğme bir ekranda bir tanedir; quiet ve danger altı çizili yazıdır. Hepsinin dokunma alanı en az 48. */
export function Btn({ text, onPress, quiet, danger, small, icon, style, disabled, color, wide }: { text: string; onPress: () => void; quiet?: boolean; danger?: boolean; small?: boolean; icon?: IconName; style?: StyleProp<ViewStyle>; disabled?: boolean; color?: string; wide?: boolean }) {
  const t = useTheme();
  const link = quiet || danger;
  const ink = color ?? (danger ? t.danger : quiet ? t.ink : t.onMain);
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ disabled: !!disabled }} disabled={disabled} onPress={onPress}
      style={({ pressed }) => [styles.btn, link && styles.link, link && wide && styles.mid, { opacity: disabled ? 0.4 : pressed ? 0.6 : 1 }, style]}>
      <View style={[styles.face, link ? styles.linkFace : { backgroundColor: t.main, minHeight: small ? 42 : 50, paddingHorizontal: small ? 18 : 24 }]}>
        {icon && <Icon name={icon} size={small ? 16 : 20} color={ink} />}
        <T size={small ? 's' : 'm'} w="s" color={ink} numberOfLines={1} style={link && styles.under}>{text}</T>
      </View>
    </Pressable>
  );
}

export function Chip({ text, on, onPress, icon, color, onColor, label }: { text: string; on?: boolean; onPress: () => void; icon?: IconName; color?: string; onColor?: string; label?: string }) {
  const t = useTheme();
  const bg = on ? color ?? t.main : t.panel;
  const ink = on ? onColor ?? t.onMain : t.ink;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label ?? text} accessibilityState={{ selected: !!on }} onPress={onPress} hitSlop={4}
      style={({ pressed }) => [styles.chip, { backgroundColor: bg, borderColor: on ? bg : t.line, opacity: pressed ? 0.7 : 1 }]}>
      {icon && <Icon name={icon} size={16} color={ink} weight={1.6} />}
      <T size="s" w="m" color={ink} style={{ flexShrink: 1 }}>{text}</T>
    </Pressable>
  );
}

export function KindPick({ value, onPick }: { value: Kind; onPick: (k: Kind) => void }) {
  const t = useTheme();
  // buradan eklenen tür, pencere kapanınca seçili gelir
  const asked = useRef(0);
  useEffect(() => {
    if (!asked.current || t.kinds.length <= asked.current) return;
    asked.current = 0;
    onPick(t.kinds[t.kinds.length - 1].id);
  }, [t.kinds, onPick]);
  return (
    <View style={styles.wrap}>
      {t.kinds.map((k) => <Chip key={k.id} text={k.name} on={k.id === value} color={t.kind[k.id]} onColor={t.onKind[k.id]} onPress={() => onPick(k.id)} />)}
      <Chip icon="arti" text="Yeni tür" onPress={() => { asked.current = t.kinds.length; router.push('/tur'); }} />
      <Chip text="Düzenle" label="Seçili türü düzenle" onPress={() => router.push({ pathname: '/tur', params: { id: value } })} />
    </View>
  );
}

/** − değer + */
export function Step({ value, onMinus, onPlus, label }: { value: string; onMinus: () => void; onPlus: () => void; label: string }) {
  const t = useTheme();
  return (
    <View style={styles.step}>
      <IconBtn name="eksi" size={16} color={t.soft} label={`${label}: azalt`} onPress={onMinus} />
      <T w="m" style={styles.stepText} accessibilityLabel={`${label}: ${value}`}>{value}</T>
      <IconBtn name="arti" size={16} color={t.soft} label={`${label}: artır`} onPress={onPlus} />
    </View>
  );
}

/** Açık kapalı düğmesi: köşeli yuvada bir göz */
export function Toggle({ on, label, onPress }: { on: boolean; label: string; onPress: () => void }) {
  const t = useTheme();
  return (
    <Pressable accessibilityRole="switch" accessibilityLabel={label} accessibilityState={{ checked: on }} onPress={() => { buzz(); onPress(); }} style={styles.toggle}>
      <View style={[styles.slot, { alignItems: on ? 'flex-end' : 'flex-start', backgroundColor: on ? t.main : t.panel, borderColor: on ? t.main : t.soft }]}>
        <View style={{ width: 12, height: 12, marginHorizontal: 5, transform: [{ rotate: '45deg' }], backgroundColor: on ? t.onMain : t.soft }} />
      </View>
    </Pressable>
  );
}

/** Altı çizili sekmeler */
export function Seg<V extends string>({ value, options, onPick }: { value: V; options: readonly (readonly [V, string])[]; onPick: (v: V) => void }) {
  const t = useTheme();
  return (
    <View accessibilityRole="tablist" style={[styles.seg, { borderColor: t.line }]}>
      {options.map(([v, name]) => (
        <Pressable key={v} accessibilityRole="tab" accessibilityState={{ selected: v === value }} onPress={() => onPick(v)} hitSlop={{ left: 11, right: 11 }}
          style={[styles.segItem, { borderColor: v === value ? t.accent : 'transparent' }]}>
          <T w={v === value ? 's' : 'r'} soft={v !== value} numberOfLines={1}>{name}</T>
        </Pressable>
      ))}
    </View>
  );
}

/** Altı çizgili yazı alanı */
export function Field({ style, ...p }: TextInputProps) {
  const t = useTheme();
  return <TextInput placeholderTextColor={t.soft} selectionColor={t.accent} maxFontSizeMultiplier={1.3} {...p} style={[styles.field, { color: t.ink, borderColor: t.ink }, style]} />;
}

/** Sayfa başlığı; sığmayan başlık kısalmadan önce küçülür */
export function Title({ text }: { text: string }) {
  const { width } = useWindowDimensions();
  return <Serif size={text.length > 9 && width < 370 ? 27 : 34} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} accessibilityRole="header">{text}</Serif>;
}
export function Head({ title, children, back }: { title: string; children?: ReactNode; back?: () => void }) {
  return (
    <View style={styles.head}>
      {back && <IconBtn name="geri" label="Geri" onPress={back} style={{ marginLeft: -16 }} />}
      <View style={{ flex: 1 }}><Title text={title} /></View>
      {children}
    </View>
  );
}
export function Section({ title, right }: { title: string; right?: ReactNode }) {
  return (
    <View style={styles.section}>
      <Serif size={23} accessibilityRole="header" style={{ flex: 1 }}>{title}</Serif>
      {right}
    </View>
  );
}

const styles = StyleSheet.create({
  iconBtn: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  btn: { minHeight: 48, minWidth: 48, justifyContent: 'center' },
  face: { borderRadius: 26, flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center' },
  link: { alignItems: 'flex-start' },
  mid: { flex: 1, alignItems: 'center' },
  linkFace: { borderRadius: 0 },
  under: { textDecorationLine: 'underline' },
  chip: { minHeight: 42, maxWidth: '100%', paddingHorizontal: 13, paddingVertical: 6, borderRadius: 4, borderWidth: 1, flexDirection: 'row', alignItems: 'center', gap: 6 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  toggle: { width: 56, height: 48, alignItems: 'flex-end', justifyContent: 'center' },
  slot: { width: 48, height: 26, borderRadius: 4, borderWidth: 1, justifyContent: 'center' },
  step: { flexDirection: 'row', alignItems: 'center', marginRight: -14 },
  stepText: { minWidth: 56, textAlign: 'center', fontVariant: ['tabular-nums'] },
  seg: { flexDirection: 'row', gap: 22, borderBottomWidth: 1 },
  segItem: { minHeight: 48, justifyContent: 'center', borderBottomWidth: 2, marginBottom: -1 },
  field: { minHeight: 56, paddingHorizontal: 0, paddingVertical: 8, borderBottomWidth: 1.5, fontFamily: FONT.serif, fontSize: 22, outlineStyle: 'solid', outlineWidth: 0 },
  head: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: PAD, minHeight: 68 },
  section: { flexDirection: 'row', alignItems: 'center', minHeight: 48, marginTop: 24 },
});

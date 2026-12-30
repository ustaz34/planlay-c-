import { createContext, useContext, useMemo } from 'react';
import { useColorScheme } from 'react-native';
import { BUILTIN, type Dye, type KindDef, type Motif } from './lib/kinds';
import type { Kind } from './lib/types';
import { useStore } from './store';

type Base = {
  dark: boolean;
  bg: string; panel: string; sunk: string; line: string;
  ink: string; soft: string;
  /** Ana düğme zemini ve üstündeki yazı */
  main: string; onMain: string;
  /** Vurgu: seçili sekme, bölüm adı, öneri */
  accent: string;
  danger: string;
  /** İplik renkleri: ink çizgi ve göz, on üstündeki yazı, yarn dokuma (koyu temada parlamasın diye kısık) */
  dye: Record<Dye, { ink: string; on: string; yarn: string }>;
  /** Dokumadaki açık iplik ve çıplak çözgü */
  light: string; warp: string;
  /** Tür renginin zemine karışma oranı, iki haneli saydamlık */
  tint: string;
};
export type Theme = Base & {
  kinds: KindDef[];
  kind: Record<Kind, string>;
  /** Tür rengi üstünde okunan yazı */
  onKind: Record<Kind, string>;
  dyeOf: Record<Kind, Dye>;
  motif: Record<Kind, Motif>;
};

const CREAM = '#FAF3E5';
const day = (ink: string, on = CREAM, yarn = ink) => ({ ink, on, yarn });
// Zemin tam beyaz değil, sıcak kırık beyazdır; tam beyaz hiçbir yerde kullanılmaz
export const LIGHT: Base = {
  dark: false, bg: '#F3EADA', panel: '#F9F2E5', sunk: '#E7DBC5', line: '#D6C7AC', ink: '#2B1D18', soft: '#69594E',
  main: '#2B1D18', onMain: CREAM, accent: '#9A2B20', danger: '#9A2B20', light: '#F6ECD8', warp: '#CDBC9C', tint: '1F',
  dye: {
    civit: day('#2B3A67'), petrol: day('#2F6877'), kok: day('#9A2B20'), zeytin: day('#5A6636', CREAM, '#66733F'), safran: day('#A66D12', '#1F1410', '#BF8420'), gul: day('#B04A72'),
    zumrut: day('#12785A'), kiremit: day('#BC4F1C'), toprak: day('#6B4A35'), erguvan: day('#6B3F86'), gok: day('#3578B8'), kul: day('#6E6B66'),
  },
};
const NIGHT = '#1C1512';
const night = (ink: string, yarn: string) => ({ ink, on: NIGHT, yarn });
export const DARK: Base = {
  dark: true, bg: NIGHT, panel: '#271E19', sunk: '#32271F', line: '#453830', ink: '#F0E5D4', soft: '#B5A292',
  main: '#F0E5D4', onMain: NIGHT, accent: '#E07A68', danger: '#E98876', light: '#B9A68A', warp: '#4E4036', tint: '2B',
  dye: {
    civit: night('#93A3D9', '#33426F'), petrol: night('#63A9B5', '#336373'), kok: night('#E0695C', '#752A21'), zeytin: night('#A3B476', '#565F38'), safran: night('#DDA648', '#A0722A'), gul: night('#EA9ABB', '#8A3E5C'),
    zumrut: night('#57C7A0', '#23614D'), kiremit: night('#FA9558', '#97481F'), toprak: night('#C6A085', '#634A3A'), erguvan: night('#C695E6', '#573A6B'), gok: night('#86C6F7', '#2E5C86'), kul: night('#BDB8B0', '#5B5751'),
  },
};

export function withKinds(b: Base, kinds: KindDef[]): Theme {
  const map = <T,>(f: (k: KindDef) => T) => Object.fromEntries(kinds.map((k) => [k.id, f(k)])) as Record<Kind, T>;
  return { ...b, kinds, kind: map((k) => b.dye[k.dye].ink), onKind: map((k) => b.dye[k.dye].on), dyeOf: map((k) => k.dye), motif: map((k) => k.motif) };
}
export const ThemeCtx = createContext<Theme>(withKinds(LIGHT, BUILTIN));
export const useTheme = () => useContext(ThemeCtx);
export function useThemeValue(): Theme {
  const sys = useColorScheme();
  const pick = useStore((s) => s.settings.theme);
  const kinds = useStore((s) => s.kinds);
  const dark = pick === 'auto' ? sys === 'dark' : pick === 'dark';
  return useMemo(() => withKinds(dark ? DARK : LIGHT, kinds), [dark, kinds]);
}

export const FONT = {
  r: 'FamiljenGrotesk_400Regular', m: 'FamiljenGrotesk_500Medium', s: 'FamiljenGrotesk_600SemiBold', b: 'FamiljenGrotesk_700Bold',
  /** Kitap harfi: başlık, cümle ve saat. 17'den küçük yazıda kullanılmaz, ince çizgisi kaybolur */
  serif: 'Fraunces_400Regular', italic: 'Fraunces_400Regular_Italic', thin: 'Fraunces_300Light',
} as const;
export const PAD = 22;

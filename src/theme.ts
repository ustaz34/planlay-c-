import { createContext, useContext } from 'react';
import { useColorScheme } from 'react-native';
import type { Kind } from './lib/types';
import { useStore } from './store';

export type Theme = {
  dark: boolean;
  bg: string; panel: string; sunk: string; line: string;
  ink: string; soft: string;
  /** Ana düğme zemini ve üstündeki yazı */
  main: string; onMain: string;
  kind: Record<Kind, string>;
  /** Tür rengi üstünde okunan yazı */
  onKind: Record<Kind, string>;
  danger: string;
  /** Dokuma iplikleri; koyu temada parlamasın diye yazı renklerinden kısıktır */
  yarn: Record<Kind, string> & { light: string; warp: string };
  /** Tür renginin zemine karışma oranı, iki haneli saydamlık */
  tint: string;
};

const CREAM = '#FAF3E5';
// Zemin tam beyaz değil, sıcak kırık beyazdır; tam beyaz hiçbir yerde kullanılmaz
export const LIGHT: Theme = {
  dark: false, bg: '#F3EADA', panel: '#F9F2E5', sunk: '#E7DBC5', line: '#D6C7AC', ink: '#2B1D18', soft: '#69594E',
  main: '#2B1D18', onMain: CREAM, danger: '#9A2B20',
  kind: { is: '#2B3A67', ogren: '#2F6877', beden: '#9A2B20', ev: '#5A6636', keyif: '#A66D12' },
  onKind: { is: CREAM, ogren: CREAM, beden: CREAM, ev: CREAM, keyif: '#1F1410' },
  yarn: { is: '#2B3A67', ogren: '#2F6877', beden: '#9A2B20', ev: '#66733F', keyif: '#BF8420', light: '#F6ECD8', warp: '#CDBC9C' },
  tint: '1F',
};
const NIGHT = '#1C1512';
export const DARK: Theme = {
  dark: true, bg: NIGHT, panel: '#271E19', sunk: '#32271F', line: '#453830', ink: '#F0E5D4', soft: '#B5A292',
  main: '#F0E5D4', onMain: NIGHT, danger: '#E98876',
  kind: { is: '#93A3D9', ogren: '#74B2C4', beden: '#E07A68', ev: '#A3B476', keyif: '#DDA648' },
  onKind: { is: NIGHT, ogren: NIGHT, beden: NIGHT, ev: NIGHT, keyif: NIGHT },
  yarn: { is: '#33426F', ogren: '#336373', beden: '#752A21', ev: '#565F38', keyif: '#A0722A', light: '#B9A68A', warp: '#4E4036' },
  tint: '2B',
};

export const ThemeCtx = createContext<Theme>(LIGHT);
export const useTheme = () => useContext(ThemeCtx);
export function useThemeValue(): Theme {
  const sys = useColorScheme();
  const pick = useStore((s) => s.settings.theme);
  return (pick === 'auto' ? sys === 'dark' : pick === 'dark') ? DARK : LIGHT;
}

export const FONT = {
  r: 'FamiljenGrotesk_400Regular', m: 'FamiljenGrotesk_500Medium', s: 'FamiljenGrotesk_600SemiBold', b: 'FamiljenGrotesk_700Bold',
  /** Kitap harfi: başlık, cümle ve saat. 17'den küçük yazıda kullanılmaz, ince çizgisi kaybolur */
  serif: 'Fraunces_400Regular', italic: 'Fraunces_400Regular_Italic', thin: 'Fraunces_300Light',
} as const;
export const KINDS: Kind[] = ['is', 'ogren', 'beden', 'ev', 'keyif'];
export const KIND_NAME: Record<Kind, string> = { is: 'İş', ogren: 'Öğrenme', beden: 'Beden', ev: 'Ev', keyif: 'Keyif' };
export const REPEAT_NAME = { none: 'Tekrar yok', daily: 'Her gün', weekdays: 'Hafta içi', weekly: 'Her hafta' } as const;
export const PAD = 22;

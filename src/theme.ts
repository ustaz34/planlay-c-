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
};

export const LIGHT: Theme = {
  dark: false, bg: '#E7E9F2', panel: '#F7F8FC', sunk: '#D9DCEA', line: '#CACEE0', ink: '#1B1D4D', soft: '#565A82',
  main: '#23266B', onMain: '#F7F8FC', danger: '#B8183B',
  kind: { is: '#23266B', ogren: '#5B8DEF', beden: '#D3214B', ev: '#0E8A6A', keyif: '#F2B705' },
  onKind: { is: '#F7F8FC', ogren: '#11122B', beden: '#FFFFFF', ev: '#FFFFFF', keyif: '#1B1D4D' },
};
export const DARK: Theme = {
  dark: true, bg: '#11122B', panel: '#1C1E42', sunk: '#0B0C1F', line: '#31346A', ink: '#E7E9F2', soft: '#A6AAD0',
  main: '#F2B705', onMain: '#1B1D4D', danger: '#FF6B8A',
  kind: { is: '#8F95F2', ogren: '#5B8DEF', beden: '#EC4A6E', ev: '#2DB08B', keyif: '#F2B705' },
  onKind: { is: '#11122B', ogren: '#11122B', beden: '#11122B', ev: '#11122B', keyif: '#1B1D4D' },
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
} as const;
export const KINDS: Kind[] = ['is', 'ogren', 'beden', 'ev', 'keyif'];
export const KIND_NAME: Record<Kind, string> = { is: 'İş', ogren: 'Öğrenme', beden: 'Beden', ev: 'Ev', keyif: 'Keyif' };
export const REPEAT_NAME = { none: 'Tekrar yok', daily: 'Her gün', weekdays: 'Hafta içi', weekly: 'Her hafta' } as const;
export const PAD = 20;

// Türler: hazır gelenler ve kullanıcının ekledikleri aynı listede durur; hepsi düzenlenir ya da silinir.
import type { Goal, Kind, Log, Session, Task } from './types';

/** İplik renkleri; iki temadaki karşılıkları src/theme.ts içinde */
export const DYES = ['civit', 'petrol', 'kok', 'zeytin', 'safran', 'gul', 'zumrut', 'kiremit', 'toprak', 'erguvan', 'gok', 'kul'] as const;
export type Dye = (typeof DYES)[number];
export const DYE_NAME: Record<Dye, string> = {
  civit: 'Çivit', petrol: 'Petrol', kok: 'Kök boya', zeytin: 'Zeytin', safran: 'Safran', gul: 'Gül', zumrut: 'Zümrüt', kiremit: 'Kiremit', toprak: 'Toprak', erguvan: 'Erguvan', gok: 'Gök', kul: 'Kül',
};
export const MOTIFS = ['goz', 'boynuz', 'agac', 'saat', 'halka', 'heybe', 'kelebek', 'ucgen', 'tarak'] as const;
export type Motif = (typeof MOTIFS)[number];
export const MOTIF_NAME: Record<Motif, string> = {
  goz: 'Göz', boynuz: 'Koçboynuzu', agac: 'Hayat ağacı', saat: 'Kum saati', halka: 'Halka', heybe: 'Heybe', kelebek: 'Kelebek', ucgen: 'Üçgen', tarak: 'Tarak',
};
export type KindDef = { id: Kind; name: string; dye: Dye; motif: Motif };

export const BUILTIN: KindDef[] = [
  { id: 'is', name: 'İş', dye: 'civit', motif: 'goz' },
  { id: 'ogren', name: 'Öğrenme', dye: 'petrol', motif: 'goz' },
  { id: 'beden', name: 'Beden', dye: 'kok', motif: 'goz' },
  { id: 'ev', name: 'Ev', dye: 'zeytin', motif: 'goz' },
  { id: 'keyif', name: 'Keyif', dye: 'safran', motif: 'goz' },
  { id: 'aile', name: 'Aile', dye: 'gul', motif: 'boynuz' },
  { id: 'saglik', name: 'Sağlık', dye: 'zumrut', motif: 'saat' },
  { id: 'alisveris', name: 'Alışveriş', dye: 'kiremit', motif: 'heybe' },
  { id: 'para', name: 'Para', dye: 'toprak', motif: 'halka' },
  { id: 'ibadet', name: 'İbadet', dye: 'erguvan', motif: 'agac' },
  { id: 'sosyal', name: 'Sosyal', dye: 'gok', motif: 'kelebek' },
];
/** Bilinmeyen tür "İş"e, o da silindiyse listenin başına düşer */
export const safeKind = (kinds: KindDef[], k: Kind): Kind => (kinds.some((x) => x.id === k) ? k : kinds.some((x) => x.id === 'is') ? 'is' : kinds[0].id);

type Holder = { kinds: KindDef[]; tasks: Task[]; goals: Goal[]; logs: Log[]; session: Session | null };
/** Türü siler; işler, hedefler, kayıtlar ve süren oturum başka türe geçer */
export function dropKind(s: Holder, id: Kind, to: Kind): Holder {
  const move = <T extends { kind: Kind }>(x: T): T => (x.kind === id ? { ...x, kind: to } : x);
  return { kinds: s.kinds.filter((k) => k.id !== id), tasks: s.tasks.map(move), goals: s.goals.map(move), logs: s.logs.map(move), session: s.session && move(s.session) };
}
/** Yeni türe, kullanılmayan ilk renk */
export const freeDye = (kinds: KindDef[]): Dye => DYES.find((d) => !kinds.some((k) => k.dye === d)) ?? DYES[kinds.length % DYES.length];

import { lower } from './parse';
import type { List, ListItem, ListStyle } from './types';

/** "süt, ekmek #mutfak": virgülle ayrılan her parça ayrı satır; # sözcüğü bölümü verir */
export function readItems(text: string, old: ListItem[], byComma: boolean): Pick<ListItem, 'name' | 'cat'>[] {
  const parts = byComma ? text.split(',') : [text];
  let last = '';
  // etiket sondaysa öncekilere de uygulanır: "süt, ekmek #mutfak"
  const tag = /#([\p{L}\d-]+)/u;
  const only = parts.filter((p) => tag.test(p)).length === 1 ? tag.exec(text)?.[1] : undefined;
  return parts.map((p) => {
    const m = tag.exec(p);
    if (m) last = m[1];
    const name = p.replace(new RegExp(tag, 'gu'), '').replace(/\s+/g, ' ').trim();
    const raw = m?.[1] ?? only ?? last;
    // bölüm yazılmadıysa aynı ürünün önceki bölümü kullanılır
    const cat = raw || old.find((i) => lower(i.name) === lower(name))?.cat || '';
    return { name, cat: capital(cat) };
  }).filter((x) => x.name);
}

/** Listenin bölümleri: elle açılanlar ve satırlarda geçenler */
export const catsOf = (l: Pick<List, 'cats' | 'items'>): string[] => [...new Set([...(l.cats ?? []), ...l.items.map((i) => i.cat)])].filter(Boolean);

/** Bölümsüz satırlar başta, sonra bölümler açılış sırasıyla; widget'taki sıranın aynısı. Boş bölümler de gelir. */
export function groups(items: ListItem[], cats: string[]): { cat: string; items: ListItem[] }[] {
  return ['', ...cats].map((cat) => ({ cat, items: items.filter((i) => i.cat === cat) })).filter((g) => g.cat || g.items.length);
}
export const capital = (s: string) => (s ? s[0].toLocaleUpperCase('tr-TR') + s.slice(1) : '');

export const STYLE_NAME: Record<ListStyle, string> = { shop: 'Alışveriş', todo: 'Yapılacaklar', track: 'Takip', plain: 'Düz liste' };
/** Tarz değişince, adı elle verilmemiş liste yeni tarzın adını alır */
export const restyle = (l: List, style: ListStyle): Pick<List, 'style' | 'name'> => ({ style, name: Object.values(STYLE_NAME).includes(l.name) ? STYLE_NAME[style] : l.name });

/** Tarz seçilen yerlerde görünen sıra ve kısa açıklama */
export const STYLES: [ListStyle, string][] = [
  ['shop', 'Bölümlere ayrılır, alınanlar alta iner'],
  ['todo', 'Bittikçe işaretlenir'],
  ['track', 'Her gün işaretlenir, son yedi günü gösterir'],
  ['plain', 'İşaretsiz notlar'],
];

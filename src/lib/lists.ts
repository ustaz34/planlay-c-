import { lower } from './parse';
import type { ListItem } from './types';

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
    return { name, cat: cat ? cat[0].toLocaleUpperCase('tr-TR') + cat.slice(1) : '' };
  }).filter((x) => x.name);
}

export function groups(items: ListItem[]): { cat: string; items: ListItem[] }[] {
  const by = new Map<string, ListItem[]>();
  for (const i of items) by.set(i.cat, [...(by.get(i.cat) ?? []), i]);
  return [...by].map(([cat, list]) => ({ cat, items: list })).sort((a, b) => Number(!a.cat) - Number(!b.cat) || a.cat.localeCompare(b.cat, 'tr'));
}

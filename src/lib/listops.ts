// Ana ekran widget'ında yapılan değişiklikler. Widget uygulama kapalıyken de çalışır; yaptıklarını sırayla
// yazar, uygulama açılınca kendi verisine işler. İşlemler hedef durumu taşır, iki kez uygulanınca sonuç değişmez.
// Aynı hesap modules/widget içindeki Lists.kt'de ikizdir; birlikte değişmeli (ortak örnekler: modules/widget/fixtures/ops.json).
import { catsOf } from './lists';
import type { Day } from './dates';
import type { List, ListStyle } from './types';

export type ListOp = { seq: number; list: string } & (
  | { t: 'done'; item: string; on: boolean }
  | { t: 'day'; item: string; day: Day; on: boolean }
  | { t: 'drop'; item: string }
  | { t: 'clear'; items: string[] }
  | { t: 'style'; style: ListStyle; name: string }
  | { t: 'dropCat'; cat: string }
  | { t: 'dropList' }
);

function one(l: List, op: ListOp): List {
  switch (op.t) {
    case 'done': return { ...l, items: l.items.map((i) => (i.id === op.item ? { ...i, done: op.on } : i)) };
    case 'day': return { ...l, items: l.items.map((i) => (i.id === op.item && i.days.includes(op.day) !== op.on ? { ...i, days: op.on ? [...i.days, op.day] : i.days.filter((d) => d !== op.day) } : i)) };
    // satırı giden bölüm boş olarak durur; ayrıca silinir
    case 'drop': return { ...l, cats: catsOf(l), items: l.items.filter((i) => i.id !== op.item) };
    case 'clear': return { ...l, cats: catsOf(l), items: l.items.filter((i) => !(op.items.includes(i.id) && i.done)) };
    case 'style': return { ...l, style: op.style, name: op.name };
    case 'dropCat': return l.items.some((i) => i.cat === op.cat) ? l : { ...l, cats: (l.cats ?? []).filter((c) => c !== op.cat) };
    default: return l;
  }
}
export const applyOps = (lists: List[], ops: ListOp[]): List[] =>
  ops.reduce((all, op) => (op.t === 'dropList' ? all.filter((l) => l.id !== op.list) : all.map((l) => (l.id === op.list ? one(l, op) : l))), lists);

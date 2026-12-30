// Ana ekran widget'ında yapılan değişiklikler. Widget uygulama kapalıyken de çalışır; yaptıklarını sırayla
// yazar, uygulama açılınca kendi verisine işler. İşlemler hedef durumu taşır, iki kez uygulanınca sonuç değişmez.
// Aynı hesap modules/widget içindeki Lists.kt'de ikizdir; birlikte değişmeli (ortak örnekler: modules/widget/fixtures/ops.json).
import { catsOf } from './lists';
import type { Day } from './dates';
import type { List, ListStyle, Task } from './types';

export type ListOp = { seq: number; list: string } & (
  | { t: 'done'; item: string; on: boolean }
  | { t: 'day'; item: string; day: Day; on: boolean }
  | { t: 'drop'; item: string }
  | { t: 'clear'; items: string[] }
  | { t: 'style'; style: ListStyle; name: string }
  | { t: 'dropCat'; cat: string }
  | { t: 'dropList' }
  /** Bugün widget'ında işaretlenen iş; list boştur */
  | { t: 'task'; item: string; day: Day; on: boolean }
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

/** Bugün widget'ındaki işaretler; store.toggleTask ile aynı kayıt */
export const applyTasks = (tasks: Task[], ops: ListOp[]): Task[] =>
  ops.reduce((all, op) => (op.t !== 'task' ? all : all.map((t) => {
    if (t.id !== op.item || t.done.includes(op.day) === op.on) return t;
    if (!op.on) return { ...t, done: t.done.filter((d) => d !== op.day) };
    return t.repeat ? { ...t, done: [...t.done, op.day] } : { ...t, day: t.day ?? op.day, done: [op.day] };
  })), tasks);

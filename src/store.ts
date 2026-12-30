// Kalıcı durum. Bütün değişiklikler buradan geçer; ekranlar yalnız okur ve bu işlevleri çağırır.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { logDay, type State } from './lib/assistant';
import { addDays, today, type Day } from './lib/dates';
import type { Placement } from './lib/plan';
import type { Session } from './lib/session';
import type { Goal, List, ListStyle, Log, Settings, Task } from './lib/types';

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

export const DEFAULTS: Settings = {
  name: '', focus: 25, rest: 5, longRest: 15, rounds: 4, dayStart: 540, dayEnd: 1320,
  brief: 510, review: 1260, lead: 5, theme: 'auto', onboarded: false,
};

export type Ended = { id: string; taskId: string; title: string; kind: Task['kind']; ms: number; at: number; full: boolean };
type Undo = { text: string; back: Partial<State>; at: number };

type Store = State & {
  ready: boolean;
  /** Yalnız canlı bildirim modülü olmayan yerde (web, iOS) burada tutulur */
  session: Session | null;
  /** Ana ekran widget'ından işlenen son değişikliğin sırası; listelerle birlikte saklanır */
  widgetSeq: number;
  /** Gizlenen öneriler */
  hidden: string[];
  undo: Undo | null;
  ended: Ended | null;
  addTask: (t: Omit<Task, 'id' | 'done' | 'skip'>) => string;
  editTask: (id: string, p: Partial<Task>, undoText?: string) => void;
  moveTask: (id: string, day: Day, p: { day?: Day | null; start?: number | null }, undoText?: string) => void;
  removeTask: (id: string, day?: Day) => void;
  toggleTask: (id: string, day: Day) => void;
  carry: (ids: string[], to: Day, undoText: string) => void;
  place: (p: Placement[], day: Day) => void;
  hide: (tip: string) => void;
  saveGoal: (g: Goal) => void;
  bumpGoal: (id: string, n: number) => void;
  removeGoal: (id: string) => void;
  addList: (name: string, style: ListStyle) => string;
  editList: (id: string, p: Partial<List>, undoText?: string) => void;
  removeList: (id: string) => void;
  addLogs: (l: Ended[]) => void;
  setSession: (s: Session | null) => void;
  setEnded: (e: Ended | null) => void;
  set: (p: Partial<Settings>) => void;
  revert: () => void;
  clearUndo: () => void;
};

export const useStore = create<Store>()(persist((set, get) => {
  /** Geri alınabilir değişiklik: dokunulan bölümlerin önceki hâli saklanır */
  const undoable = (text: string | undefined, next: Partial<State>) => {
    if (!text) return set(next);
    const s = get();
    const back = Object.fromEntries(Object.keys(next).map((k) => [k, s[k as keyof State]])) as Partial<State>;
    set({ ...next, undo: { text, back, at: Date.now() } });
  };
  const mapTask = (id: string, f: (t: Task) => Task) => get().tasks.map((t) => (t.id === id ? f(t) : t));

  return {
    tasks: [], goals: [], logs: [], lists: [], settings: DEFAULTS,
    ready: false, session: null, widgetSeq: 0, hidden: [], undo: null, ended: null,

    addTask: (t) => {
      const id = uid();
      set({ tasks: [...get().tasks, { ...t, id, done: [], skip: [] }] });
      return id;
    },
    editTask: (id, p, text) => undoable(text, { tasks: mapTask(id, (t) => ({ ...t, ...p })) }),
    // tekrarlayan işin tek günü taşınırsa o gün atlanır, yerine tek seferlik iş gelir
    moveTask: (id, day, p, text) => {
      const t = get().tasks.find((x) => x.id === id);
      if (!t) return;
      if (t.repeat === 'none') return undoable(text, { tasks: mapTask(id, (x) => ({ ...x, ...p })) });
      const one: Task = { ...t, id: uid(), repeat: 'none', day, skip: [], done: [], ...p };
      undoable(text, { tasks: [...mapTask(id, (x) => ({ ...x, skip: [...x.skip, day] })), one] });
    },
    removeTask: (id, day) => {
      const t = get().tasks.find((x) => x.id === id);
      if (!t) return;
      if (day && t.repeat !== 'none') return undoable(`${t.title} bu gün için silindi`, { tasks: mapTask(id, (x) => ({ ...x, skip: [...x.skip, day] })) });
      undoable(`${t.title} silindi`, { tasks: get().tasks.filter((x) => x.id !== id) });
    },
    toggleTask: (id, day) => set({
      tasks: mapTask(id, (t) => {
        if (t.done.includes(day)) return { ...t, done: t.done.filter((d) => d !== day) };
        // sepetteki iş bitince o güne yazılır; ay ve yıl kiliminde görünsün
        return t.repeat === 'none' ? { ...t, day: t.day ?? day, done: [day] } : { ...t, done: [...t.done, day] };
      }),
    }),
    carry: (ids, to, text) => undoable(text, {
      tasks: get().tasks.map((t) => (ids.includes(t.id) ? { ...t, day: to, start: null } : t)),
    }),
    place: (list, day) => {
      let tasks = get().tasks;
      for (const p of list) {
        const t = tasks.find((x) => x.id === p.id);
        if (!t) continue;
        if (t.repeat === 'none') tasks = tasks.map((x) => (x.id === p.id ? { ...x, day, start: p.start } : x));
        else tasks = [...tasks.map((x) => (x.id === p.id ? { ...x, skip: [...x.skip, day] } : x)),
          { ...t, id: uid(), repeat: 'none' as const, day, start: p.start, skip: [], done: [] }];
      }
      undoable(list.length === 1 ? `${list[0].title} yerleşti` : `${list.length} iş yerleşti`, { tasks });
    },
    hide: (tip) => set({ hidden: [...get().hidden.slice(-60), tip] }),

    saveGoal: (g) => set({ goals: get().goals.some((x) => x.id === g.id) ? get().goals.map((x) => (x.id === g.id ? g : x)) : [...get().goals, g] }),
    bumpGoal: (id, n) => set({ goals: get().goals.map((g) => (g.id === id ? { ...g, extra: Math.max(0, g.extra + n) } : g)) }),
    removeGoal: (id) => undoable('Hedef silindi', {
      goals: get().goals.filter((g) => g.id !== id).map((g) => (g.parent === id ? { ...g, parent: null } : g)),
      tasks: get().tasks.map((t) => (t.goal === id ? { ...t, goal: null } : t)),
    }),

    addList: (name, style) => {
      const id = uid();
      set({ lists: [...get().lists, { id, name, style, items: [] }] });
      return id;
    },
    editList: (id, p, text) => undoable(text, { lists: get().lists.map((l) => (l.id === id ? { ...l, ...p } : l)) }),
    removeList: (id) => undoable('Liste silindi', { lists: get().lists.filter((l) => l.id !== id) }),

    addLogs: (list) => {
      const known = new Set(get().logs.map((l) => l.id));
      const fresh = list.filter((e) => !known.has(e.id));
      if (!fresh.length) return;
      const logs: Log[] = fresh.map((e) => ({ id: e.id, day: logDay(e.at), at: e.at, ms: e.ms, kind: e.kind, taskId: e.taskId, title: e.title }));
      set({ logs: [...get().logs, ...logs], ended: fresh[fresh.length - 1] });
    },
    setSession: (session) => set({ session }),
    setEnded: (ended) => set({ ended }),
    set: (p) => set({ settings: { ...get().settings, ...p } }),
    revert: () => {
      const u = get().undo;
      if (u) set({ ...u.back, undo: null });
    },
    clearUndo: () => set({ undo: null }),
  };
}, {
  name: 'planlay',
  version: 1,
  storage: createJSONStorage(() => AsyncStorage),
  partialize: (s) => ({ tasks: s.tasks, goals: s.goals, logs: s.logs, lists: s.lists, settings: s.settings, session: s.session, widgetSeq: s.widgetSeq, hidden: s.hidden }),
  // sonradan eklenen ayarlar eski kayıtta eksik kalmasın
  merge: (saved, now) => {
    const p = (saved ?? {}) as Partial<Store>;
    return { ...now, ...p, settings: { ...now.settings, ...p.settings } };
  },
  onRehydrateStorage: () => () => useStore.setState({ ready: true }),
}));

export const tomorrow = (d: Day = today()) => addDays(d, 1);

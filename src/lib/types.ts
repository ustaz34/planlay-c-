import type { Day } from './dates';
import type { Rule } from './repeat';
export type { Session } from './session';

/** Tür kimliği; tanımı src/lib/kinds.ts içinde */
export type Kind = string;
export type Repeat = Rule | null;
export type Scope = 'week' | 'month' | 'year';

export type Task = {
  id: string;
  title: string;
  kind: Kind;
  /** Boşsa sepettedir. Tekrarlayan işte başladığı gün. */
  day: Day | null;
  /** Gece yarısından dakika; boşsa saati yok */
  start: number | null;
  /** Dakika; 0 süresiz iştir: saati varsa yalnız bir andır, zamanı doldurmaz ve kimseyle çakışmaz */
  dur: number;
  repeat: Repeat;
  /** Bittiği günler. Tekrarsız işte en çok bir gün olur. */
  done: Day[];
  /** Tekrarın atlandığı günler */
  skip: Day[];
  goal: string | null;
  remind: boolean;
};

/** Bir işin belli bir günkü hâli */
export type Item = { task: Task; day: Day; start: number | null; end: number | null; done: boolean };

/** parent: hafta hedefi aya, ay hedefi yıla bağlanabilir; alttaki ilerleme üste eklenir */
export type Goal = { id: string; title: string; kind: Kind; scope: Scope; key: string; target: number; extra: number; parent: string | null };
export type Log = { id: string; day: Day; at: number; ms: number; kind: Kind; taskId: string; title: string };

export type ListStyle = 'shop' | 'todo' | 'track' | 'plain';
export type ListItem = { id: string; name: string; cat: string; done: boolean; days: Day[] };
/** cats: elle açılan bölümler; içi boşalınca da durur, silinince gider */
export type List = { id: string; name: string; style: ListStyle; items: ListItem[]; cats?: string[] };

export type Settings = {
  name: string;
  focus: number;
  rest: number;
  longRest: number;
  rounds: number;
  dayStart: number;
  dayEnd: number;
  brief: number | null;
  review: number | null;
  lead: number;
  theme: 'auto' | 'light' | 'dark';
  /** Takip kayıtları Bugün ekranında ve Bugün widget'ında görünür */
  trackToday: boolean;
  onboarded: boolean;
};

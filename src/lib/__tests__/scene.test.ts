import { addDays, monthOf } from '../dates';
import { BUILTIN } from '../kinds';
import { MONTH, monthCell, rowOf, WEEK, weekCol, YEAR, yearTick } from '../grid';
import { pack, scene, type SceneIn, type Sprite } from '../scene';
import { DARK, LIGHT, withKinds } from '../../theme';
import type { Settings, Task } from '../types';

jest.mock('../../store', () => ({ useStore: () => null }));
const NOW = '2026-12-30';
const { mkdirSync, writeFileSync } = jest.requireActual('fs');
let n = 0;
const task = (p: Partial<Task>): Task => ({ id: `t${++n}`, title: 'İş', kind: 'is', day: NOW, start: null, dur: 30, repeat: null, done: [], skip: [], goal: null, remind: true, ...p });
const settings = { dayStart: 540, dayEnd: 1320 } as Settings;
const tasks = [
  task({ title: 'Haftalık rapor', start: 600, dur: 90 }), task({ title: 'Diş hekimi, kontrol ve uzun bir başlık daha', kind: 'saglik', start: 870, dur: 45 }), task({ title: 'Annemi ara', kind: 'aile', start: 945, dur: 0 }),
  task({ title: 'Koşu', kind: 'beden', start: 450, day: '2026-10-01', repeat: { unit: 'week', every: 1, days: [0, 2, 4] }, done: Array.from({ length: 80 }, (_, i) => addDays('2026-10-01', i)) }),
  ...Array.from({ length: 200 }, (_, i) => task({ day: addDays(NOW, -i - 1), start: 540 + (i % 6) * 60, dur: 60, kind: BUILTIN[i % 9].id, done: i % 3 ? [addDays(NOW, -i - 1)] : [] })),
];
const input = (p: Partial<SceneIn> = {}): SceneIn => ({ t: withKinds(LIGHT, BUILTIN), tasks, settings, W: 358, H: 600, day: NOW, now: { day: NOW, min: 625 }, near: null, far: 0, font: 1, ...p });
const nums = (s: Sprite) => [...Object.values(s.a), ...Object.values(s.b), ...s.o];

test('bütün sahneler sonlu sayılarla kurulur, saydamlık 0 ile 1 arasında', () => {
  for (const day of [NOW, '2026-02-01', '2028-02-29']) for (const i of [0, 1, 2]) {
    const all = scene(i, input({ day }));
    expect(all.length).toBeGreaterThan(20);
    for (const s of all) {
      expect(nums(s).every(Number.isFinite)).toBe(true);
      expect(s.o[1] >= 0 && s.o[1] <= 1 && s.o[3] >= 0 && s.o[3] <= 1 && s.o[2] > s.o[0]).toBe(true);
    }
  }
});
test('sahnenin iki ucu gerçek görünümlerin yerinde başlar ve biter', () => {
  const W = 358, box = (list: Sprite[], x: number, y: number) => list.some((s) => !('kids' in s) && Math.abs(s.b.x - x) < 0.01 && Math.abs(s.b.y - y) < 0.01);
  // hafta: günün şeridi kendi sütununda
  expect(box(scene(0, input()), weekCol(W, 2).x, WEEK.top)).toBe(true);
  // ay: günün hücresi, kaydırma kadar yukarıda
  const cell = monthCell(W, rowOf(NOW), 2);
  expect(box(scene(1, input({ far: 40 })), cell.x, cell.y - 40)).toBe(true);
  // yıl: 30 Aralık ilmeği
  const k = yearTick(W, 11, 30);
  expect(scene(2, input()).some((s) => !('kids' in s) && s.b.x >= k.x && s.b.x < k.x + k.w && s.b.y >= k.y && s.b.y + s.b.h <= k.y + YEAR.svg + 0.01)).toBe(true);
  expect(MONTH.cell).toBe(64);
});
test('sıkı biçim: yollar yinelenmez, süresiz işin zemini yoktur', () => {
  const list = scene(2, input()), o = JSON.parse(pack(list));
  expect(o.body).toHaveLength(list.length);
  expect(new Set(o.paths).size).toBe(o.paths.length);
  const tinted = (s: Sprite) => !('kids' in s) && s.c === `${LIGHT.dye.gul.ink}${LIGHT.tint}`;
  expect(scene(0, input({ tasks: [task({ kind: 'aile', start: 945, dur: 0 })] })).some(tinted)).toBe(false);
  expect(scene(0, input({ tasks: [task({ kind: 'aile', start: 945, dur: 30 })] })).some(tinted)).toBe(true);
  expect(monthOf(NOW)).toBe('2026-12');
});
// yerel tuvalin sınandığı örnekler: SCENE_OUT=modules/scene/fixtures npx jest scene
test('örnek dosyalar', () => {
  const out = process.env.SCENE_OUT;
  if (!out) return;
  mkdirSync(out, { recursive: true });
  for (const [name, t] of [['acik', LIGHT], ['koyu', DARK]] as const) for (const i of [0, 1, 2]) writeFileSync(`${out}/${name}-${i}.json`, pack(scene(i, input({ t: withKinds(t, BUILTIN) }))));
});
test('hazırlama süresi', () => {
  const t0 = performance.now();
  const sizes = [0, 1, 2].map((i) => [scene(i, input({ tasks: [...tasks] })).length, Math.round(pack(scene(i, input())).length / 1024)]);
  if (process.env.SCENE_OUT) console.log(sizes, performance.now() - t0);
});

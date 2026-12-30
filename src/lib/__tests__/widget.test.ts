import AsyncStorage from '@react-native-async-storage/async-storage';
import { useStore } from '../../store';
import type { Agenda } from '../agenda';
import { today } from '../dates';
import type { List, Task } from '../types';
import { useWidgetSync } from '../../widget';

const mockNative = { sync: jest.fn(() => Promise.resolve()), settle: jest.fn(), ops: jest.fn((_: number) => '[]'), addListener: jest.fn((_: string, f: () => void) => { mockNative.tell = f; return { remove() {} }; }), tell: () => {} };
jest.mock('../../../modules/widget', () => ({ __esModule: true, get default() { return mockNative; } }));
jest.mock('@react-native-async-storage/async-storage', () => ({ getItem: jest.fn(() => Promise.resolve(null)), setItem: jest.fn(() => Promise.resolve()), removeItem: jest.fn() }));
// kanca yalnız bir etkiden oluşur; bileşen kurmadan çalıştırılır
jest.mock('react', () => ({ ...jest.requireActual('react'), useEffect: (f: () => void) => { f(); } }));
jest.mock('zustand', () => ({ ...jest.requireActual('zustand'), create: () => (init: never) => {
  const api = jest.requireActual('zustand').createStore(init);
  return Object.assign((pick: (s: unknown) => unknown) => pick(api.getState()), api);
} }));

jest.useFakeTimers();
const list = (id: string): List => ({ id, name: id, style: 'shop', items: [{ id: 'x', name: 'Süt', cat: '', done: false, days: [] }, { id: 'y', name: 'Un', cat: '', done: true, days: [] }] });

test('widget değişiklikleri işlenir, geri alma onları silmez, sıra diske yazılır', () => {
  useStore.setState({ ready: true, lists: [list('a')], widgetSeq: 4 });
  // uygulama kapalıyken yapılan
  mockNative.ops.mockReturnValueOnce(JSON.stringify([{ seq: 5, t: 'done', list: 'a', item: 'x', on: true }]));
  useWidgetSync();
  expect(mockNative.settle).toHaveBeenCalledWith(4);
  expect(mockNative.ops).toHaveBeenCalledWith(4);
  expect(useStore.getState().lists[0].items[0].done).toBe(true);
  expect(mockNative.sync).toHaveBeenLastCalledWith(JSON.stringify(useStore.getState().lists), expect.any(String), 5);

  // uygulamada silinen satır, ardından açıkken widget'tan gelen
  useStore.getState().editList('a', { items: useStore.getState().lists[0].items.slice(0, 1) }, 'Un silindi');
  mockNative.ops.mockReturnValueOnce(JSON.stringify([{ seq: 6, t: 'done', list: 'a', item: 'x', on: false }]));
  mockNative.tell();
  expect(mockNative.sync).toHaveBeenLastCalledWith(JSON.stringify(useStore.getState().lists), expect.any(String), 6);
  useStore.getState().revert();
  expect(useStore.getState().lists[0].items.map((i) => [i.id, i.done])).toEqual([['x', false], ['y', true]]);

  const saved = JSON.parse(jest.mocked(AsyncStorage.setItem).mock.lastCall![1]);
  expect(saved.state.widgetSeq).toBe(6);
});

const sent = () => JSON.parse((mockNative.sync.mock.lastCall as unknown as string[])[1]) as Agenda;
test('Bugün widget\'ındaki işaret işe işlenir, takip ayarı hemen gider', () => {
  const day = today();
  const task: Task = { id: 't1', title: 'Diş hekimi', kind: 'saglik', day, start: 870, dur: 45, repeat: null, done: [], skip: [], goal: null, remind: true };
  useStore.setState({ tasks: [task], widgetSeq: 6, undo: null });
  jest.runAllTimers();
  expect(sent().days[day]).toEqual([{ i: 't1', n: 'Diş hekimi', s: 870, d: 45, k: useStore.getState().kinds.findIndex((k) => k.id === 'saglik'), x: false }]);
  expect(sent().track).toBe(true);
  useStore.getState().editTask('t1', { title: 'Dişçi' }, 'ad değişti');
  mockNative.ops.mockReturnValueOnce(JSON.stringify([{ seq: 7, t: 'task', list: '', item: 't1', day, on: true }]));
  mockNative.tell();
  expect(useStore.getState().tasks[0].done).toEqual([day]);
  // ad geri alınır, işaret durur
  useStore.getState().revert();
  expect(useStore.getState().tasks[0]).toMatchObject({ title: 'Diş hekimi', done: [day] });
  const before = mockNative.sync.mock.calls.length;
  useStore.getState().set({ trackToday: false });
  expect(mockNative.sync.mock.calls.length).toBe(before + 1);
  expect(sent().track).toBe(false);
});

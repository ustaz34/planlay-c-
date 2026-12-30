import AsyncStorage from '@react-native-async-storage/async-storage';
import { useStore } from '../../store';
import type { List } from '../types';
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

const list = (id: string): List => ({ id, name: id, style: 'shop', items: [{ id: 'x', name: 'Süt', cat: '', done: false, days: [] }, { id: 'y', name: 'Un', cat: '', done: true, days: [] }] });

test('widget değişiklikleri işlenir, geri alma onları silmez, sıra diske yazılır', () => {
  useStore.setState({ ready: true, lists: [list('a')], widgetSeq: 4 });
  // uygulama kapalıyken yapılan
  mockNative.ops.mockReturnValueOnce(JSON.stringify([{ seq: 5, t: 'done', list: 'a', item: 'x', on: true }]));
  useWidgetSync();
  expect(mockNative.settle).toHaveBeenCalledWith(4);
  expect(mockNative.ops).toHaveBeenCalledWith(4);
  expect(useStore.getState().lists[0].items[0].done).toBe(true);
  expect(mockNative.sync).toHaveBeenLastCalledWith(JSON.stringify(useStore.getState().lists), 5);

  // uygulamada silinen satır, ardından açıkken widget'tan gelen
  useStore.getState().editList('a', { items: useStore.getState().lists[0].items.slice(0, 1) }, 'Un silindi');
  mockNative.ops.mockReturnValueOnce(JSON.stringify([{ seq: 6, t: 'done', list: 'a', item: 'x', on: false }]));
  mockNative.tell();
  expect(mockNative.sync).toHaveBeenLastCalledWith(JSON.stringify(useStore.getState().lists), 6);
  useStore.getState().revert();
  expect(useStore.getState().lists[0].items.map((i) => [i.id, i.done])).toEqual([['x', false], ['y', true]]);

  const saved = JSON.parse(jest.mocked(AsyncStorage.setItem).mock.lastCall![1]);
  expect(saved.state.widgetSeq).toBe(6);
});

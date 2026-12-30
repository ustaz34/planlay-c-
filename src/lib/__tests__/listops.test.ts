import twin from '../../../modules/widget/fixtures/ops.json';
import { applyOps, type ListOp } from '../listops';
import { catsOf, groups, restyle } from '../lists';
import type { List } from '../types';

const lists = twin.lists as List[];
const ops = twin.ops as ListOp[];
test('widget işlemleri Kotlin ikiziyle aynı sonucu verir', () => expect(applyOps(lists, ops)).toEqual(twin.result));
test('aynı işlemler ikinci kez uygulanınca bir şey değişmez', () => expect(applyOps(applyOps(lists, ops), ops)).toEqual(twin.result));
test('uygulamada sonradan açılan satıra dokunmaz', () => {
  const more = lists.map((l) => (l.id === 'a' ? { ...l, items: [...l.items, { id: '9', name: 'Un', cat: '', done: true, days: [] }] } : l));
  expect(applyOps(more, ops)[0].items.map((i) => i.id)).toEqual(['1', '9']);
});
test('boş bölüm görünür, satırlardaki bölümlerle birleşir', () => {
  const l = { cats: ['Banyo', 'Mutfak'], items: [lists[0].items[0], lists[0].items[2]] };
  expect(catsOf(l)).toEqual(['Banyo', 'Mutfak']);
  expect(groups(l.items, catsOf(l)).map((g) => [g.cat, g.items.length])).toEqual([['', 1], ['Banyo', 0], ['Mutfak', 1]]);
});
test('tarz değişince yalnız adı verilmemiş liste adını değiştirir', () => {
  expect(restyle(lists[0], 'track')).toEqual({ style: 'track', name: 'Takip' });
  expect(restyle(lists[1], 'shop')).toEqual({ style: 'shop', name: 'Alışkanlıklar' });
});

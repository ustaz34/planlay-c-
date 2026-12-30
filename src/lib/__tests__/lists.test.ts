import { groups, readItems } from '../lists';

const item = (name: string, cat: string) => ({ id: name, name, cat, done: false, days: [] });
test('etiket bölüm olur', () => expect(readItems('süt #mutfak', [], true)).toEqual([{ name: 'süt', cat: 'Mutfak' }]));
test('tek etiket virgülle ayrılan hepsine uygulanır', () => {
  expect(readItems('süt, ekmek #mutfak', [], true)).toEqual([{ name: 'süt', cat: 'Mutfak' }, { name: 'ekmek', cat: 'Mutfak' }]);
  expect(readItems('süt #mutfak, sabun #banyo', [], true).map((x) => x.cat)).toEqual(['Mutfak', 'Banyo']);
});
test('bölümü önceki üründen hatırlar, i harfi büyürken İ olur', () => {
  expect(readItems('Süt', [item('süt', 'Mutfak')], true)[0].cat).toBe('Mutfak');
  expect(readItems('aspirin #ilaç', [], true)[0].cat).toBe('İlaç');
});
test('düz listede virgül ayırmaz, boş satır girmez', () => {
  expect(readItems('al, getir', [], false)).toHaveLength(1);
  expect(readItems(' , #x', [], true)).toEqual([]);
});
test('bölümsüzler sonda', () => expect(groups([item('a', ''), item('b', 'Z'), item('c', 'Ç')]).map((g) => g.cat)).toEqual(['Ç', 'Z', '']));

import { BUILTIN } from '../kinds';
import { guessKind, parse } from '../parse';
import type { Rule } from '../repeat';

// çarşamba, 30 Aralık 2026, 10:00
const now = new Date(2026, 11, 30, 10, 0);
const p = (s: string) => parse(s, now);

const GUN = { unit: 'day', every: 1 } as const, ICI = { unit: 'week', every: 1, days: [0, 1, 2, 3, 4] };

test.each([
  ['yarın 14:30 diş hekimi 45 dk', 'Diş hekimi', '2026-12-31', 870, 45, null, 'saglik'],
  ["her gün akşam 8'de koşu", 'Koşu', '2026-12-30', 1200, 30, GUN, 'beden'],
  ['cuma sabah sunum 2 saat', 'Sunum', '2027-01-01', 540, 120, null, 'is'],
  ["3'te toplantı", 'Toplantı', '2026-12-30', 900, 30, null, 'is'],
  ["9'da toplantı", 'Toplantı', '2026-12-31', 540, 30, null, 'is'],
  ['İngilizce çalış yarım saat', 'İngilizce çalış', null, null, 30, null, 'ogren'],
  ['haftaya salı veli toplantısı 18.00', 'Veli toplantısı', '2027-01-05', 1080, 30, null, 'is'],
  ['15 Ocak fatura', 'Fatura', '2027-01-15', null, 30, null, 'para'],
  ['on beş dakika esneme', 'Esneme', null, null, 15, null, 'beden'],
  ['kırk beş dk kitap oku', 'Kitap oku', null, null, 45, null, 'ogren'],
  ['bir buçuk saat kod', 'Kod', null, null, 90, null, 'is'],
  ['1 saat 15 dk rapor', 'Rapor', null, null, 75, null, 'is'],
  ['toplantı 14:00-15:30', 'Toplantı', '2026-12-30', 840, 90, null, 'is'],
  ['her sabah 7 yürüyüş', 'Yürüyüş', '2026-12-30', 420, 30, GUN, 'beden'],
  ['cumaya sunum hazırla', 'Sunum hazırla', '2027-01-01', null, 30, null, 'is'],
  ['cumartesi sinema', 'Sinema', '2027-01-02', null, 30, null, 'keyif'],
  ['her pazartesi 10:00 ekip toplantısı', 'Ekip toplantısı', '2027-01-04', 600, 30, { unit: 'week', every: 1, days: [0] }, 'is'],
  ['hafta içi 08:30 ilaç', 'İlaç', '2026-12-30', 510, 30, ICI, 'saglik'],
  ['bu akşam film', 'Film', '2026-12-30', 1140, 30, null, 'keyif'],
  ['öbür gün kargo', 'Kargo', '2027-01-01', null, 30, null, 'ev'],
  ['3 gün sonra çamaşır', 'Çamaşır', '2027-01-02', null, 30, null, 'ev'],
  ['akşam sekiz buçukta yemek', 'Yemek', '2026-12-30', 1230, 30, null, 'ev'],
  ['saat 14 30 dk rapor', 'Rapor', '2026-12-30', 840, 30, null, 'is'],
] as const)('%s', (text, title, day, start, dur, repeat, kind) => {
  expect(p(text)).toMatchObject({ title, day, start, dur, repeat, kind });
});

test('boş ve yalnız zaman içeren metin başlıksız kalır', () => {
  expect(p('').title).toBe('');
  expect(p('yarın 14:30').title).toBe('');
});
test('büyük İ ve I doğru iner', () => {
  expect(p('IŞIK faturası YARIN').day).toBe('2026-12-31');
  expect(p('IŞIK faturası YARIN').title).toBe('IŞIK faturası');
});
test('tür tahmini', () => {
  expect(guessKind('sınava çalış')).toBe('ogren');
  expect(guessKind('sunum çalış')).toBe('is');
  expect(guessKind('annemi ara')).toBe('aile');
  expect(guessKind('market alışverişi')).toBe('alisveris');
  expect(guessKind('teravih namazı')).toBe('ibadet');
  const own = { id: 'x1', name: 'Bağ evi', dye: 'kul', motif: 'goz' } as const;
  expect(guessKind('bağ evi temizliği', [...BUILTIN, own])).toBe('x1');
  expect(guessKind('koşu', BUILTIN.filter((k) => k.id !== 'beden'))).toBe('is');
  expect(guessKind('bilinmeyen')).toBe('is');
});

describe('tekrar cümleleri', () => {
  test.each<[string, string, Rule, string]>([
    ['iki günde bir çiçekleri sula', 'Çiçekleri sula', { unit: 'day', every: 2 }, '2026-12-30'],
    ['3 günde bir 20:00 tıraş', 'Tıraş', { unit: 'day', every: 3 }, '2026-12-30'],
    ['gün aşırı koşu', 'Koşu', { unit: 'day', every: 2 }, '2026-12-30'],
    ['her salı ve perşembe 19:00 ingilizce kursu', 'İngilizce kursu', { unit: 'week', every: 1, days: [1, 3] }, '2026-12-31'],
    ['her pazartesi, çarşamba ve cuma antrenman', 'Antrenman', { unit: 'week', every: 1, days: [0, 2, 4] }, '2026-12-30'],
    ['salı ve cuma günleri pazar', 'Pazar', { unit: 'week', every: 1, days: [1, 4] }, '2027-01-01'],
    ['cumartesileri temizlik', 'Temizlik', { unit: 'week', every: 1, days: [5] }, '2027-01-02'],
    ['iki haftada bir salı ve perşembe rapor', 'Rapor', { unit: 'week', every: 2, days: [1, 3] }, '2026-12-31'],
    ['her hafta sonu gezi', 'Gezi', { unit: 'week', every: 1, days: [5, 6] }, '2027-01-02'],
    ["her ayın 5'i kira", 'Kira', { unit: 'month', every: 1, date: 5 }, '2027-01-05'],
    ["ayın 15'inde fatura öde", 'Fatura öde', { unit: 'month', every: 1, date: 15 }, '2027-01-15'],
    ['her ayın son günü bütçe', 'Bütçe', { unit: 'month', every: 1, date: 31 }, '2026-12-31'],
    ['her ayın ilk pazartesisi toplantı', 'Toplantı', { unit: 'month', every: 1, nth: { n: 1, d: 0 } }, '2027-01-04'],
    ['her ayın son cuması aile yemeği', 'Aile yemeği', { unit: 'month', every: 1, nth: { n: -1, d: 4 } }, '2027-01-29'],
    ['üç ayda bir diş hekimi', 'Diş hekimi', { unit: 'month', every: 3 }, '2026-12-30'],
    ['her yıl 5 mart doğum günü', 'Doğum günü', { unit: 'year', every: 1 }, '2027-03-05'],
    ['her gün ilaç 10 kez', 'İlaç', { unit: 'day', every: 1, count: 10 }, '2026-12-30'],
    ["her salı kurs 30 mart'a kadar", 'Kurs', { unit: 'week', every: 1, days: [1], until: '2027-03-30' }, '2027-01-05'],
    ['her cuma namazı 13:00', 'Cuma namazı', { unit: 'week', every: 1, days: [4] }, '2027-01-01'],
  ])('%s', (text, title, repeat, day) => {
    const d = p(text);
    expect({ title: d.title, repeat: d.repeat, day: d.day }).toEqual({ title, repeat, day });
  });
  test('tek seferlik cümleler tekrara dönmez', () => {
    for (const x of ['iki gün sonra koşu', 'cuma sabah sunum', '2 saat ders', 'hafta sonu planı yaz', 'ay raporu', 'cuma namazı']) expect(p(x).repeat).toBeNull();
  });
});

import { guessKind, parse } from '../parse';

// çarşamba, 30 Aralık 2026, 10:00
const now = new Date(2026, 11, 30, 10, 0);
const p = (s: string) => parse(s, now);

test.each([
  ['yarın 14:30 diş hekimi 45 dk', 'Diş hekimi', '2026-12-31', 870, 45, 'none', 'beden'],
  ["her gün akşam 8'de koşu", 'Koşu', '2026-12-30', 1200, 30, 'daily', 'beden'],
  ['cuma sabah sunum 2 saat', 'Sunum', '2027-01-01', 540, 120, 'none', 'is'],
  ["3'te toplantı", 'Toplantı', '2026-12-30', 900, 30, 'none', 'is'],
  ["9'da toplantı", 'Toplantı', '2026-12-31', 540, 30, 'none', 'is'],
  ['İngilizce çalış yarım saat', 'İngilizce çalış', null, null, 30, 'none', 'ogren'],
  ['haftaya salı veli toplantısı 18.00', 'Veli toplantısı', '2027-01-05', 1080, 30, 'none', 'is'],
  ['15 Ocak fatura', 'Fatura', '2027-01-15', null, 30, 'none', 'ev'],
  ['on beş dakika esneme', 'Esneme', null, null, 15, 'none', 'beden'],
  ['kırk beş dk kitap oku', 'Kitap oku', null, null, 45, 'none', 'ogren'],
  ['bir buçuk saat kod', 'Kod', null, null, 90, 'none', 'is'],
  ['1 saat 15 dk rapor', 'Rapor', null, null, 75, 'none', 'is'],
  ['toplantı 14:00-15:30', 'Toplantı', '2026-12-30', 840, 90, 'none', 'is'],
  ['her sabah 7 yürüyüş', 'Yürüyüş', '2026-12-30', 420, 30, 'daily', 'beden'],
  ['cumaya sunum hazırla', 'Sunum hazırla', '2027-01-01', null, 30, 'none', 'is'],
  ['cumartesi sinema', 'Sinema', '2027-01-02', null, 30, 'none', 'keyif'],
  ['her pazartesi 10:00 ekip toplantısı', 'Ekip toplantısı', '2027-01-04', 600, 30, 'weekly', 'is'],
  ['hafta içi 08:30 ilaç', 'İlaç', '2026-12-30', 510, 30, 'weekdays', 'beden'],
  ['bu akşam film', 'Film', '2026-12-30', 1140, 30, 'none', 'keyif'],
  ['öbür gün kargo', 'Kargo', '2027-01-01', null, 30, 'none', 'ev'],
  ['3 gün sonra çamaşır', 'Çamaşır', '2027-01-02', null, 30, 'none', 'ev'],
  ['akşam sekiz buçukta yemek', 'Yemek', '2026-12-30', 1230, 30, 'none', 'ev'],
  ['saat 14 30 dk rapor', 'Rapor', '2026-12-30', 840, 30, 'none', 'is'],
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
  expect(guessKind('annemi ara')).toBe('ev');
  expect(guessKind('bilinmeyen')).toBe('is');
});

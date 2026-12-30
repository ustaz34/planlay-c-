import { addDays, today, weekday, toDay, type Day } from './dates';
import type { KindDef } from './kinds';
import { anchor, MAX_COUNT, MAX_EVERY, WORKDAYS, type Rule, type Unit } from './repeat';
import type { Kind, Repeat } from './types';

export type Draft = { title: string; kind: Kind; day: Day | null; start: number | null; dur: number; repeat: Repeat; saidDur: boolean; saidDay: boolean };

/** Türkçe küçük harf: İ ve I doğru iner, uzunluk değişmez */
export const lower = (s: string) => s.replace(/İ/g, 'i').replace(/I/g, 'ı').toLowerCase();
const plain = (s: string) => lower(s).replace(/ı/g, 'i').replace(/ğ/g, 'g').replace(/ü/g, 'u').replace(/ş/g, 's').replace(/ö/g, 'o').replace(/ç/g, 'c').replace(/â/g, 'a').replace(/î/g, 'i');

const WORDS: [Kind, RegExp][] = [
  ['ibadet', /\b(namaz|kuran|dua\b|teravih|zikir|sadaka|zekat|oruc|iftar|sahur|mukabele|hatim|cevsen|yasin)/],
  ['saglik', /\b(doktor|dis hekimi|disci|ilac|muayene|randevu|hastane|tahlil|eczane|asi\b|vitamin|rontgen)/],
  ['alisveris', /\b(market|alisveris|pazara|pazar alisverisi|hediye al|siparis)/],
  ['para', /\b(fatura|banka|aidat|kira\b|vergi|kredi|maas|odeme|borc|sigorta|havale)/],
  ['aile', /\b(anne|annem|babam|baba\b|kardes|dede|babaanne|anneanne|cocuk|aile|esim|veli\b|dogum gunu)/],
  ['beden', /\b(kos|kosu|yuruyus|yuru|spor|yoga|antrenman|gym|fitness|uyku|pilates|yuzme|bisiklet|esneme)/],
  ['ogren', /\b(calis|ders|oku|kitap|sinav|odev|ingilizce|kurs|ogren|tez|makale|vize|final|tekrar et|pratik)/],
  ['ev', /\b(temizl|camasir|bulasik|yemek|tamir|utu|ev\b|kargo|sofra|supur)/],
  ['sosyal', /\b(kahve|bulus|arkadas|parti|davet|dugun|ziyaret|misafir|nisan toreni)/],
  ['keyif', /\b(film|dizi|oyun|konser|resim|gitar|muzik|tatil|mac|sinema|gezi)/],
  ['is', /\b(toplanti|sunum|rapor|mail|e-posta|musteri|proje|is\b|teklif|kod|tasarim|gorusme|plan|butce|fatura kes)/],
];
/** kinds verilirse önce kullanıcının kendi türlerinin adı aranır; tahmin listede yoksa "is" döner */
export const guessKind = (title: string, kinds?: KindDef[]): Kind => {
  const p = plain(title);
  const own = kinds?.find((k) => !WORDS.some(([id]) => id === k.id) && ` ${p} `.includes(` ${plain(k.name)}`));
  if (own) return own.id;
  const g = guess(p);
  return !kinds || kinds.some((k) => k.id === g) ? g : 'is';
};
const guess = (p: string): Kind => {
  // "sınava çalış" ders, "sunum çalış" iş: önce iş sözcüğüne bakılır
  if (WORDS[WORDS.length - 1][1].test(p)) return 'is';
  return WORDS.find(([, r]) => r.test(p))?.[0] ?? 'is';
};

const DAY_WORDS = ['pazartesi', 'sali', 'carsamba', 'persembe', 'cuma', 'cumartesi', 'pazar'];
const MONTH_WORDS = ['ocak', 'subat', 'mart', 'nisan', 'mayis', 'haziran', 'temmuz', 'agustos', 'eylul', 'ekim', 'kasim', 'aralik'];
const D = `(${DAY_WORDS.join('|')})`;
// "salı, perşembe ve cuma"
const DLIST = `(?:${DAY_WORDS.join('|')})(?:(?:,| ve|, ve) (?:${DAY_WORDS.join('|')}))*`;
const NTHS = ['ilk', 'ikinci', 'ucuncu', 'dorduncu', 'son'];
const NTH = `(${NTHS.join('|')})`;
const NUM: Record<string, number> = { bir: 1, iki: 2, uc: 3, dort: 4, bes: 5, alti: 6, yedi: 7, sekiz: 8, dokuz: 9, on: 10, onbir: 11, oniki: 12 };
const TENS: Record<string, number> = { on: 10, yirmi: 20, otuz: 30, kirk: 40, elli: 50 };
const ONES = 'bir|iki|uc|dort|bes|alti|yedi|sekiz|dokuz';
// rakam ya da yazıyla: 45, on beş, kırk
const N = `(\\d{1,3}|onbir|oniki|(?:on|yirmi|otuz|kirk|elli)(?: (?:${ONES}))?|${ONES})`;
const num = (s: string) => /^\d/.test(s) ? Number(s) : NUM[s] ?? s.split(' ').reduce((a, w) => a + (TENS[w] ?? NUM[w] ?? 0), 0);
// kesme işareti ve hâl eki: 8'de, 9'da, 14:30'da
const EK = "(?:['’]?(?:de|da|te|ta|e|a|ye|ya))?";

/**
 * "yarın 14:30 diş hekimi 45 dk", "her gün akşam 8'de koşu", "cuma sabah sunum 2 saat"
 * Tanınan parçalar başlıktan çıkar, kalanı işin adıdır.
 */
export function parse(text: string, now = new Date(), kinds?: KindDef[]): Draft {
  let p = ` ${plain(text)} `;
  let raw = ` ${text} `;
  const t = today(now);
  const out: Draft = { title: '', kind: 'is', day: null, start: null, dur: 30, repeat: null, saidDur: false, saidDay: false };
  const take = (re: RegExp) => {
    const m = re.exec(p);
    if (!m) return null;
    p = p.slice(0, m.index) + ' ' + p.slice(m.index + m[0].length);
    raw = raw.slice(0, m.index) + ' ' + raw.slice(m.index + m[0].length);
    return m;
  };
  let m: RegExpExecArray | null;

  /** Söylenen gün ve ay; geçmişte kaldıysa gelecek yıl */
  const dateOf = (d: number, month: string) => {
    const mk = (y: number) => toDay(new Date(y, MONTH_WORDS.indexOf(month), d, 12));
    return mk(now.getFullYear()) < t ? mk(now.getFullYear() + 1) : mk(now.getFullYear());
  };

  // aralık: 14:00-15:30
  let from: number | null = null, free = false;
  if ((m = take(/\s([01]?\d|2[0-3])[:.]([0-5]\d)\s?[-–]\s?([01]?\d|2[0-3])[:.]([0-5]\d)(?=\s)/))) {
    from = Number(m[1]) * 60 + Number(m[2]);
    out.dur = (Number(m[3]) * 60 + Number(m[4]) - from + 1440) % 1440;
    out.saidDur = true;
  }
  else if (take(/\s(?:suresiz|sure yok|suresi yok)(?=\s)/)) { free = true; out.saidDur = true; }
  // süre
  else if ((m = take(new RegExp(`\\s${N}\\s*(?:saat|sa)\\s+(\\d{1,2})\\s*(?:dakika|dk)(?:lik)?(?=\\s)`)))) { out.dur = num(m[1]) * 60 + Number(m[2]); out.saidDur = true; }
  else if ((m = take(new RegExp(`\\s${N}\\s*bucuk\\s*saat(?:lik)?(?=\\s)`)))) { out.dur = num(m[1]) * 60 + 30; out.saidDur = true; }
  else if ((m = take(/\s(\d)[.,]5\s*saat(?:lik)?(?=\s)/))) { out.dur = Number(m[1]) * 60 + 30; out.saidDur = true; }
  else if ((m = take(/\syarim saat(?:lik)?(?=\s)/))) { out.dur = 30; out.saidDur = true; }
  else if ((m = take(new RegExp(`\\s${N}\\s*(?:dakika|dk)(?:lik)?(?=\\s)`)))) { out.dur = num(m[1]); out.saidDur = true; }
  else if ((m = take(new RegExp(`\\s${N}\\s*(?:saat|sa)(?:lik)?(?=\\s)`)))) { out.dur = num(m[1]) * 60; out.saidDur = true; }
  out.dur = free ? 0 : Math.max(5, Math.min(12 * 60, out.dur || 30));

  // tekrar
  const every = (x: string | undefined) => Math.max(1, Math.min(MAX_EVERY, x ? num(x.trim()) || 1 : 1));
  const dayList = (x: string) => [...new Set([...x.matchAll(new RegExp(`${D}`, 'g'))].map((q) => DAY_WORDS.indexOf(q[1])))].sort((a, b) => a - b);
  const UNIT: Record<string, Unit> = { gun: 'day', hafta: 'week', ay: 'month', yil: 'year' };
  let rule: Rule | null = null;
  if ((m = take(new RegExp(`\\s(?:her )?(?:${N} (gun|hafta|ay|yil)(?:da|de|ta|te) (?:bir|1)|gun asiri)(?=\\s)`)))) rule = { unit: m[2] ? UNIT[m[2]] : 'day', every: m[1] ? every(m[1]) : 2 };
  else if ((m = take(/\s(hafta|ay|yil)(?:da|de|ta|te) (?:bir|1)(?=\s)/))) rule = { unit: UNIT[m[1]], every: 1 };
  else if (take(/\s(?:her gun|hergun)(?=\s)/)) rule = { unit: 'day', every: 1 };
  else if (take(/\s(?:(?:her )?hafta ici(?: her gun)?|is gunleri)(?=\s)/)) rule = { unit: 'week', every: 1, days: WORKDAYS };
  else if (take(/\s(?:her hafta sonu|hafta sonlari)(?=\s)/)) rule = { unit: 'week', every: 1, days: [5, 6] };
  else if ((m = take(new RegExp(`\\s(?:her )?ay(?:in|da) (?:bir )?${NTH} ${D}(?:si|i)?(?=\\s)`)))) rule = { unit: 'month', every: 1, nth: { n: NTHS.indexOf(m[1]) < 4 ? NTHS.indexOf(m[1]) + 1 : -1, d: DAY_WORDS.indexOf(m[2]) } };
  else if (take(/\s(?:her )?ayin son gunu(?:nde)?(?=\s)/)) rule = { unit: 'month', every: 1, date: 31 };
  else if ((m = take(/\s(?:her )?ayin (\d{1,2})(?:['’]?(?:i|si|u|su)(?:nda|nde)?|\.? gunu(?:nde)?)(?=\s)/)) && Number(m[1]) >= 1 && Number(m[1]) <= 31) rule = { unit: 'month', every: 1, date: Number(m[1]) };
  else if (take(/\sher ay(?=\s)/)) rule = { unit: 'month', every: 1 };
  else if (take(/\sher (?:yil|sene)(?=\s)/)) rule = { unit: 'year', every: 1 };
  else if ((m = take(new RegExp(`\\sher (?:hafta )?${DLIST}(?: gunleri| gunu)?(?=\\s)(?! namaz)`)))) rule = { unit: 'week', every: 1, days: dayList(m[0]) };
  else if ((m = take(new RegExp(`\\s${DLIST} gunleri(?=\\s)`)))) rule = { unit: 'week', every: 1, days: dayList(m[0]) };
  else if ((m = take(new RegExp(`\\s${D}l[ae]ri(?=\\s)`)))) rule = { unit: 'week', every: 1, days: [DAY_WORDS.indexOf(m[1])] };
  else if (take(/\sher hafta(?=\s)/)) rule = { unit: 'week', every: 1 };
  // "her cuma namazı": gün adı başlıkta kalır
  else if ((m = take(/\sher(?=\scuma namaz)/))) rule = { unit: 'week', every: 1, days: [4] };
  // "her sabah koşu": günün parçası sonraki adımda okunur
  else if (take(/\sher(?=\s(?:sabah|oglen?|aksam|gece)\s)/)) rule = { unit: 'day', every: 1 };
  // "iki haftada bir salı ve perşembe"
  if (rule?.unit === 'week' && !rule.days && (m = take(new RegExp(`\\s${DLIST}(?: gunleri| gunu)?(?=\\s)`)))) rule.days = dayList(m[0]);
  if (rule) {
    if ((m = take(new RegExp(`\\s(?:toplam )?${N} (?:kez|kere|defa)(?=\\s)`)))) rule.count = Math.max(1, Math.min(MAX_COUNT, num(m[1])));
    else if ((m = take(new RegExp(`\\s(\\d{1,2}) (${MONTH_WORDS.join('|')})(?:['’]?[ae])? kadar(?=\\s)`)))) rule.until = dateOf(Number(m[1]), m[2]);
  }
  out.repeat = rule;

  // günün parçası; saat 12'nin altındaysa öğleden sonraya taşır
  let part = null as 'sabah' | 'oglen' | 'aksam' | 'gece' | null;
  const partOf = () => { if ((m = take(/\s(sabah|ogleden sonra|oglen|ogle|aksam|gece)(?:leyin|a|e|i|lari|leri)?(?=\s)/))) part = m[1] === 'sabah' ? 'sabah' : m[1] === 'aksam' ? 'aksam' : m[1] === 'gece' ? 'gece' : 'oglen'; };

  // gün
  if (!out.day) {
    if (take(/\s(?:oburgun|obur gun|yarindan sonra)(?=\s)/)) out.day = addDays(t, 2);
    else if (take(/\syarina?(?=\s)/)) out.day = addDays(t, 1);
    else if (take(/\sbu aksam(?=\s)/)) { out.day = t; part = 'aksam'; }
    else if (take(/\sbu gece(?=\s)/)) { out.day = t; part = 'gece'; }
    else if (take(/\sbu sabah(?=\s)/)) { out.day = t; part = 'sabah'; }
    else if (take(/\sbugune?(?=\s)/)) out.day = t;
    else if ((m = take(new RegExp(`\\s(\\d{1,2}) (${MONTH_WORDS.join('|')})${EK}(?=\\s)`)))) {
      out.day = dateOf(Number(m[1]), m[2]);
    } else if ((m = take(new RegExp(`\\s(\\d{1,2}) gun sonra(?=\\s)`)))) out.day = addDays(t, Number(m[1]));
    else if (!rule?.days && (m = take(new RegExp(`\\s(haftaya |gelecek hafta )?(${DAY_WORDS.join('|')})(?: gunu)?(?:y[ea])?(?=\\s)(?! namaz)`)))) {
      const i = DAY_WORDS.indexOf(m[2]);
      // "haftaya salı" gelecek haftanın salısıdır; yalın "salı" önümüzdeki ilk salı
      out.day = m[1] ? addDays(t, 7 - weekday(t) + i) : addDays(t, (i - weekday(t) + 7) % 7 || 7);
    } else if (take(/\s(?:haftaya|gelecek hafta)(?=\s)/)) out.day = addDays(t, 7);
  }
  if (!part) partOf();

  // saat
  let hour: number | null = null, minute = 0, bare = false;
  if ((m = take(new RegExp(`\\s(?:saat )?([01]?\\d|2[0-3])[:.]([0-5]\\d)${EK}(?=\\s)`)))) { hour = Number(m[1]); minute = Number(m[2]); bare = m[1].length === 1; }
  else if ((m = take(new RegExp(`\\s(?:saat )?${N} ?bucuk(?:ta|da)?(?=\\s)`)))) { hour = num(m[1]); minute = 30; bare = true; }
  else if ((m = take(new RegExp(`\\ssaat ${N}${EK}(?=\\s)`)))) { hour = num(m[1]); bare = true; }
  else if ((m = take(new RegExp(`\\s${N}['’](?:de|da|te|ta|e|a|ye|ya)(?=\\s)`)))) { hour = num(m[1]); bare = true; }
  else if (part && (m = take(/\s(\d{1,2})(?=\s)/))) { hour = Number(m[1]); bare = true; }
  if (from !== null) out.start = from;
  else if (hour !== null && hour < 24) {
    if (part === 'aksam' && hour < 12) hour += 12;
    else if (part === 'oglen' && hour < 7) hour += 12;
    else if (part === 'gece' && hour >= 8 && hour < 12) hour += 12;
    // "3'te" denince gece üç değil öğleden sonra üç kastedilir
    else if (!part && bare && hour >= 1 && hour < 7) hour += 12;
    out.start = hour * 60 + minute;
  } else if (part) out.start = { sabah: 540, oglen: 780, aksam: 1140, gece: 1320 }[part as 'sabah'];

  out.saidDay = out.day !== null;
  if (out.start !== null && !out.day) out.day = out.start > now.getHours() * 60 + now.getMinutes() || out.repeat ? t : addDays(t, 1);
  // başlangıç, kurala uyan ilk güne kayar
  if (out.repeat) out.day = anchor(out.repeat, out.day ?? t);

  const title = raw.replace(/\s+/g, ' ').trim();
  out.title = title ? title[0].toLocaleUpperCase('tr-TR') + title.slice(1) : '';
  out.kind = guessKind(title, kinds);
  return out;
}

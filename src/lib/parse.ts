import { addDays, today, weekday, toDay, type Day } from './dates';
import type { Kind, Repeat } from './types';

export type Draft = { title: string; kind: Kind; day: Day | null; start: number | null; dur: number; repeat: Repeat; saidDur: boolean; saidDay: boolean };

/** Türkçe küçük harf: İ ve I doğru iner, uzunluk değişmez */
export const lower = (s: string) => s.replace(/İ/g, 'i').replace(/I/g, 'ı').toLowerCase();
const plain = (s: string) => lower(s).replace(/ı/g, 'i').replace(/ğ/g, 'g').replace(/ü/g, 'u').replace(/ş/g, 's').replace(/ö/g, 'o').replace(/ç/g, 'c').replace(/â/g, 'a').replace(/î/g, 'i');

const WORDS: [Kind, RegExp][] = [
  ['beden', /\b(kos|kosu|yuruyus|yuru|spor|yoga|antrenman|gym|fitness|doktor|dis hekimi|disci|ilac|uyku|pilates|yuzme|bisiklet|esneme|muayene|randevu)/],
  ['ogren', /\b(calis|ders|oku|kitap|sinav|odev|ingilizce|kurs|ogren|tez|makale|vize|final|tekrar et|pratik)/],
  ['ev', /\b(temizl|camasir|bulasik|yemek|market|alisveris|fatura|tamir|utu|ev\b|kargo|banka|aidat|sofra|ara\b|supur)/],
  ['keyif', /\b(film|dizi|oyun|kahve|bulus|konser|arkadas|resim|gitar|muzik|tatil|dogum gunu|mac|sinema|gezi|parti)/],
  ['is', /\b(toplanti|sunum|rapor|mail|e-posta|musteri|proje|is\b|teklif|kod|tasarim|gorusme|plan|butce|fatura kes)/],
];
export const guessKind = (title: string): Kind => {
  const p = plain(title);
  // "sınava çalış" ders, "sunum çalış" iş: önce iş sözcüğüne bakılır
  if (WORDS[4][1].test(p)) return 'is';
  return WORDS.find(([, r]) => r.test(p))?.[0] ?? 'is';
};

const DAY_WORDS = ['pazartesi', 'sali', 'carsamba', 'persembe', 'cuma', 'cumartesi', 'pazar'];
const MONTH_WORDS = ['ocak', 'subat', 'mart', 'nisan', 'mayis', 'haziran', 'temmuz', 'agustos', 'eylul', 'ekim', 'kasim', 'aralik'];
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
export function parse(text: string, now = new Date()): Draft {
  let p = ` ${plain(text)} `;
  let raw = ` ${text} `;
  const t = today(now);
  const out: Draft = { title: '', kind: 'is', day: null, start: null, dur: 30, repeat: 'none', saidDur: false, saidDay: false };
  const take = (re: RegExp) => {
    const m = re.exec(p);
    if (!m) return null;
    p = p.slice(0, m.index) + ' ' + p.slice(m.index + m[0].length);
    raw = raw.slice(0, m.index) + ' ' + raw.slice(m.index + m[0].length);
    return m;
  };
  let m: RegExpExecArray | null;

  // aralık: 14:00-15:30
  let from: number | null = null;
  if ((m = take(/\s([01]?\d|2[0-3])[:.]([0-5]\d)\s?[-–]\s?([01]?\d|2[0-3])[:.]([0-5]\d)(?=\s)/))) {
    from = Number(m[1]) * 60 + Number(m[2]);
    out.dur = (Number(m[3]) * 60 + Number(m[4]) - from + 1440) % 1440;
    out.saidDur = true;
  }
  // süre
  else if ((m = take(new RegExp(`\\s${N}\\s*(?:saat|sa)\\s+(\\d{1,2})\\s*(?:dakika|dk)(?:lik)?(?=\\s)`)))) { out.dur = num(m[1]) * 60 + Number(m[2]); out.saidDur = true; }
  else if ((m = take(new RegExp(`\\s${N}\\s*bucuk\\s*saat(?:lik)?(?=\\s)`)))) { out.dur = num(m[1]) * 60 + 30; out.saidDur = true; }
  else if ((m = take(/\s(\d)[.,]5\s*saat(?:lik)?(?=\s)/))) { out.dur = Number(m[1]) * 60 + 30; out.saidDur = true; }
  else if ((m = take(/\syarim saat(?:lik)?(?=\s)/))) { out.dur = 30; out.saidDur = true; }
  else if ((m = take(new RegExp(`\\s${N}\\s*(?:dakika|dk)(?:lik)?(?=\\s)`)))) { out.dur = num(m[1]); out.saidDur = true; }
  else if ((m = take(new RegExp(`\\s${N}\\s*(?:saat|sa)(?:lik)?(?=\\s)`)))) { out.dur = num(m[1]) * 60; out.saidDur = true; }
  out.dur = Math.max(5, Math.min(12 * 60, out.dur || 30));

  // tekrar
  if (take(/\s(?:her gun|hergun)(?=\s)/)) out.repeat = 'daily';
  else if (take(/\s(?:hafta ici(?: her gun)?|is gunleri)(?=\s)/)) out.repeat = 'weekdays';
  else if ((m = take(new RegExp(`\\sher (?:hafta )?(${DAY_WORDS.join('|')})(?=\\s)`)))) {
    out.repeat = 'weekly';
    out.day = addDays(t, (DAY_WORDS.indexOf(m[1]) - weekday(t) + 7) % 7);
  } else if (take(/\sher hafta(?=\s)/)) out.repeat = 'weekly';
  // "her sabah koşu": günün parçası sonraki adımda okunur
  else if (take(/\sher(?=\s(?:sabah|oglen?|aksam|gece)\s)/)) out.repeat = 'daily';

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
      const y = now.getFullYear();
      const mk = (yy: number) => toDay(new Date(yy, MONTH_WORDS.indexOf(m![2]), Number(m![1]), 12));
      out.day = mk(y) < t ? mk(y + 1) : mk(y);
    } else if ((m = take(new RegExp(`\\s(\\d{1,2}) gun sonra(?=\\s)`)))) out.day = addDays(t, Number(m[1]));
    else if ((m = take(new RegExp(`\\s(haftaya |gelecek hafta )?(${DAY_WORDS.join('|')})(?: gunu)?(?:y[ea])?(?=\\s)`)))) {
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
  if (out.start !== null && !out.day) out.day = out.start > now.getHours() * 60 + now.getMinutes() || out.repeat !== 'none' ? t : addDays(t, 1);
  if (out.repeat !== 'none' && !out.day) out.day = t;
  if (out.repeat === 'weekdays' && out.day) while (weekday(out.day) > 4) out.day = addDays(out.day, 1);

  const title = raw.replace(/\s+/g, ' ').trim();
  out.title = title ? title[0].toLocaleUpperCase('tr-TR') + title.slice(1) : '';
  out.kind = guessKind(title);
  return out;
}

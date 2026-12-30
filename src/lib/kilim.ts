// Kilim dili: rakam ızgaraları, dokuma deseni ve motif. Çizim src/ui/Kilim.tsx içinde.

/** # dolu kare; a ◤ b ◥ c ◣ d ◢ yarım üçgen */
export const GLYPHS: Record<string, string[]> = {
  '0': ['d###c', '#...#', '#.#.#', '#.#.#', '#.#.#', '#...#', 'b###a'],
  '1': ['..d#.', '.d##.', '...#.', '...#.', '...#.', '...#.', '..###'],
  '2': ['d###c', '#...#', '....#', '..d#a', 'd#a..', '#....', '#####'],
  '3': ['d###c', '#...#', '....#', '..###', '....#', '#...#', 'b###a'],
  '4': ['..d#.', '.da#.', 'da.#.', '#..#.', '#####', '...#.', '...#.'],
  '5': ['#####', '#....', '####c', '....#', '....#', '#...#', 'b###a'],
  '6': ['d###c', '#....', '#....', '####c', '#...#', '#...#', 'b###a'],
  '7': ['#####', '....#', '...da', '..da.', '..#..', '..#..', '..#..'],
  '8': ['d###c', '#...#', 'b###a', 'd###c', '#...#', '#...#', 'b###a'],
  '9': ['d###c', '#...#', '#...#', 'b####', '....#', '....#', 'b###a'],
  ':': ['.', '.', '#', '.', '#', '.', '.'],
};

const TRI: Record<string, string> = { a: 'h1l-1 1z', b: 'h1v1z', c: 'v1h1z', d: 'm1 0v1h-1z' };
/** Bir satırın birim ızgaradaki yolu */
export const rowPath = (row: string) => [...row].map((c, x) => (c === '.' ? '' : `M${x} 0${c === '#' ? 'h1v1h-1z' : TRI[c]}`)).join('');

export type Tone = 0 | 1 | 2 | 3;
export const COLS = 25;
const MID = (COLS - 1) / 2;
/**
 * Dokumanın bir ilmeği. 0 oturumun rengi, 1 açık iplik, 2 vurgu, 3 koyu iplik.
 * Orta: iç içe basamaklı gözler. Kenar: su yolu.
 */
export function stitch(x: number, y: number): Tone {
  const side = Math.min(x, COLS - 1 - x);
  if (side === 0) return 3;
  if (side === 1) return y % 4 < 2 ? 1 : 3;
  if (side === 2) return 3;
  const period = 12;
  const dy = Math.abs((((y % period) + period) % period) - 5.5) - 0.5;
  const d = Math.abs(x - MID) + dy;
  if (d <= 1) return 2;
  if (d <= 2) return 3;
  if (d <= 4) return 1;
  if (d <= 6) return 0;
  if (d === 7) return 2;
  if (d <= 9) return 0;
  // gözlerin arasındaki küçük ilmekler
  return (x + y) % 4 === 0 && d >= 11 ? 1 : 0;
}

/** Aynı renkteki komşu ilmekler tek dikdörtgene birleşir */
export function weave(from: number, to: number, tone: (x: number, y: number) => number | null): Map<number, string> {
  const out = new Map<number, string>();
  for (let y = from; y < to; y++) {
    let x = 0;
    while (x < COLS) {
      const t = tone(x, y);
      let e = x + 1;
      while (e < COLS && tone(e, y) === t) e++;
      // ince boşluk iplik hissi verir
      if (t !== null) out.set(t, `${out.get(t) ?? ''}M${x} ${y}h${e - x}v.94h${x - e}z`);
      x = e;
    }
  }
  return out;
}

/** 7x7 basamaklı göz; alttan yukarı oran kadar dolar */
const EYE = [1, 3, 5, 7, 5, 3, 1];
export const eyePath = (rows = 7, hole = false) => {
  let p = '';
  for (let k = 0; k < rows; k++) {
    const y = 6 - k;
    const w = EYE[y];
    p += `M${(7 - w) / 2} ${y}h${w}v1.02h${-w}z`;
  }
  return hole ? `${p}M3 3v1h1v-1z` : p;
};
/** Gözün basamaklı dış çizgisi */
export const eyeLine = 'M3 0h1v1h1v1h1v1h1v1h-1v1h-1v1h-1v1h-1v-1h-1v-1h-1v-1h-1v-1h1v-1h1v-1h1z';
export const eyeRows = (ratio: number) => (ratio <= 0 ? 0 : ratio >= 1 ? 7 : Math.max(1, Math.min(6, Math.round(ratio * 7))));

// Dokuma çizimleri: her işlev SVG yolu ya da renk rolü taşıyan katmanlar verir. Çizim src/ui/Kilim.tsx içinde.
type Pt = [number, number];
const f = (n: number) => String(Math.round(n * 100) / 100);
const poly = (pts: Pt[]) => `M${pts.map(([x, y]) => `${f(x)} ${f(y)}`).join('L')}z`;
export const rect = (x: number, y: number, w: number, h: number) => `M${f(x)} ${f(y)}h${f(w)}v${f(h)}h${f(-w)}z`;
/** Düz kenarlı göz */
export const dia = (cx: number, cy: number, rx: number, ry: number) => poly([[cx, cy - ry], [cx + rx, cy], [cx, cy + ry], [cx - rx, cy]]);
/** Basamaklı göz: çeyreğinde n basamak */
export function stepDia(cx: number, cy: number, rx: number, ry: number, n: number) {
  const q: Pt[] = [];
  for (let i = 0; i < n; i++) q.push([((i + 1) / n) * rx, -ry * (1 - i / n)], [((i + 1) / n) * rx, -ry * (1 - (i + 1) / n)]);
  const at = (sx: number, sy: number, list: Pt[]) => list.map(([x, y]): Pt => [cx + sx * x, cy + sy * y]);
  const back = [...q].reverse();
  return poly([...at(1, 1, q), ...at(1, -1, back), ...at(-1, -1, q), ...at(-1, 1, back)]);
}
/** Dikey testere: x çizgisinden yana w kadar, h yüksekliğinde dişler */
function sawV(x: number, y1: number, h: number, w: number) {
  let d = '';
  for (let y = 0; y < y1; y += h) d += poly([[x, y], [x + w, y + h / 2], [x, y + h]]);
  return d;
}

export type Role = 'field' | 'cross' | 'accent' | 'light';
export type Layer = { d: string; role: Role };

/** Bordürün tekrar boyu, birim cinsinden */
export const REPEAT = 6;
/** Dikey bordür: genişliği 8 birim, içinde alt alta küçük gözler */
export function border(h: number, u: number): Layer[] {
  const w = u * 8, c = w / 2;
  let eyes = '', mid = '', core = '';
  for (let y = u * 3; y < h + u * 3; y += u * REPEAT) {
    eyes += stepDia(c, y, u * 2.4, u * 2.4, 4);
    mid += stepDia(c, y, u * 1.5, u * 1.5, 3);
    core += dia(c, y, u * 0.65, u * 0.65) + dia(c - u * 1.7, y + u * 3, u * 0.55, u * 0.55) + dia(c + u * 1.7, y + u * 3, u * 0.55, u * 0.55);
  }
  return [
    { d: rect(0, 0, w, h), role: 'field' },
    { d: rect(u * 0.7, 0, u * 0.35, h) + rect(w - u * 1.05, 0, u * 0.35, h) + eyes, role: 'light' },
    { d: mid, role: 'cross' }, { d: core, role: 'accent' },
  ];
}

/** Yolluk kumaşı: şaşırtmalı küçük gözler, iki kenarda testere */
export function runner(w: number, h: number): Layer[] {
  const n = 5, u = w / (n * 2), b = w * 0.08;
  let eye = '', inner = '', gold = '', core = '';
  for (let j = 0, y = 0; y < h + u * 2; j++, y += u * 1.25) for (let i = -1; i <= n; i++) {
    const x = w / 2 + (i - (n - 1) / 2) * u * 2 + (j % 2 ? u : 0);
    if (x < 0 || x > w) continue;
    eye += stepDia(x, y, u * 0.86, u * 1.05, 4);
    inner += stepDia(x, y, u * 0.58, u * 0.72, 3);
    if ((i + j) % 3 === 0) gold += dia(x, y, u * 0.3, u * 0.36);
    else core += dia(x, y, u * 0.3, u * 0.36);
  }
  return [
    { d: rect(0, 0, w, h), role: 'field' }, { d: eye, role: 'light' }, { d: inner, role: 'field' }, { d: gold, role: 'accent' }, { d: core, role: 'cross' },
    { d: rect(0, 0, b, h) + rect(w - b, 0, b, h), role: 'cross' },
    { d: sawV(b * 0.15, h, b * 0.8, b * 0.7) + sawV(w - b * 0.15, h, b * 0.8, -b * 0.7) + rect(b, 0, b * 0.14, h) + rect(w - b * 1.14, 0, b * 0.14, h), role: 'light' },
  ];
}
/** Eşit aralıklı dik iplikler */
export function threads(w: number, h: number, gap: number) {
  let d = '';
  for (let x = gap / 2; x < w; x += gap) d += `M${f(x)} 0V${f(h)}`;
  return d;
}

/** 8 satırlı basamaklı göz; alttan yukarı oran kadar dolar */
const EYE = [2, 4, 6, 8, 8, 6, 4, 2];
export const EYE_ROWS = EYE.length;
export const eyePath = (rows: number) => {
  let p = '';
  for (let k = 0; k < rows; k++) {
    const y = EYE_ROWS - 1 - k;
    // satırlar arasında kıl payı çizgi kalmasın diye bindirilir
    p += `M${(8 - EYE[y]) / 2} ${y}h${EYE[y]}v${k ? 1.03 : 1}h${-EYE[y]}z`;
  }
  return p;
};
export const eyeLine = stepDia(4, 4, 4, 4, 4);
export const eyeCore = dia(4, 4, 1.45, 1.45);
/** Başlanmış iş hiç boş, bitmemiş iş hiç dolu görünmez */
export const eyeRows = (ratio: number) => (ratio <= 0 ? 0 : ratio >= 1 ? EYE_ROWS : Math.max(1, Math.min(EYE_ROWS - 1, Math.round(ratio * EYE_ROWS))));

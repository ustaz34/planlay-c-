// Widget'ın bordür ve saçak karolarını uygulamadaki desenden üretir: node modules/widget/tiles.js > karolar.json
// Tür işaretlerinin vektörlerini (w_m_*.xml) de doğrudan res/drawable altına yazar.
// Çıktı, SVG'yi PNG'ye çeviren herhangi bir araca verilir; dosyalar res/drawable[-night]-xxxhdpi altında durur.
const fs = require('fs'), path = require('path'), ts = require('typescript');
const load = (f) => { const m = { exports: {} }; new Function('exports', 'module', ts.transpileModule(fs.readFileSync(path.join(__dirname, '../../src/lib', f), 'utf8'), { compilerOptions: { module: 'commonjs', target: 'es2020' } }).outputText)(m.exports, m); return m.exports; };
const { border, threads, REPEAT, SIGN } = load('motif.ts');
const theme = fs.readFileSync(path.join(__dirname, '../../src/theme.ts'), 'utf8');
const yarn = [...theme.matchAll(/yarn: \{([^}]+)\}, *\n/g)].filter((m) => m[1].includes('#')).map((m) => Object.fromEntries([...m[1].matchAll(/(\w+): '(#\w+)'/g)].map((x) => [x[1], x[2]])));
const U = 2, K = 4; // birim 2dp, xxxhdpi 4 kat
const out = yarn.flatMap((y, i) => {
  const c = { field: y.beden, cross: y.is, accent: y.keyif, light: y.light }, dir = i ? 'drawable-night-xxxhdpi' : 'drawable-xxxhdpi';
  const w = U * 8, h = U * REPEAT;
  const svg = (box, body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}" width="1" height="1">${body}</svg>`;
  return [
    { out: `${dir}/w_border.png`, w: w * K, h: h * K, svg: svg(`0 ${h} ${w} ${h}`, border(h * 3, U).map((l) => `<path d="${l.d}" fill="${c[l.role]}"/>`).join('')) },
    { out: `${dir}/w_fringe.png`, w: 4 * K, h: 8 * K, svg: svg('0 0 4 8', `<path d="${threads(4, 8, 4)}" stroke="${y.warp}" stroke-width="1.3"/>`) },
  ];
});

// tür işaretleri: tek renkli çizilir, rengi widget verir; dolu gözün çekirdeği delik kalır
const cells = (rows) => [...rows.matchAll(/M(\d+) (\d+)h(\d+)/g)].flatMap(([, x, y, n]) => Array.from({ length: +n }, (_, i) => `${+x + i},${y}`));
/** Dolu karelerin dış sınırı, kapalı halkalar */
function trace(list) {
  const on = new Set(list), next = new Map();
  const edge = (a, b) => next.set(a, [...(next.get(a) ?? []), b]);
  for (const k of list) {
    const [x, y] = k.split(',').map(Number);
    if (!on.has(`${x},${y - 1}`)) edge(`${x} ${y}`, `${x + 1} ${y}`);
    if (!on.has(`${x + 1},${y}`)) edge(`${x + 1} ${y}`, `${x + 1} ${y + 1}`);
    if (!on.has(`${x},${y + 1}`)) edge(`${x + 1} ${y + 1}`, `${x} ${y + 1}`);
    if (!on.has(`${x - 1},${y}`)) edge(`${x} ${y + 1}`, `${x} ${y}`);
  }
  let d = '';
  for (const a of [...next.keys()]) while (next.get(a)?.length) {
    d += `M${a}`;
    for (let p = next.get(a).pop(); p !== a; p = next.get(p).pop()) d += `L${p}`;
    d += 'z';
  }
  return d;
}
const icon = (body) => `<vector xmlns:android="http://schemas.android.com/apk/res/android" android:width="22dp" android:height="22dp" android:viewportWidth="8.8" android:viewportHeight="8.8">\n  <group android:translateX="0.4" android:translateY="0.4">${body}</group>\n</vector>\n`;
for (const [k, m] of Object.entries(SIGN)) {
  const ring = trace(cells(m.rows[8]));
  const line = `<path android:pathData="${ring}" android:strokeColor="#FFFFFFFF" android:strokeWidth="0.5" android:strokeLineJoin="miter" />`;
  const put = (n, body) => fs.writeFileSync(path.join(__dirname, `android/src/main/res/drawable/w_m_${k}_${n}.xml`), icon(body));
  put('on', `<path android:pathData="${ring}${m.core}" android:fillType="evenOdd" android:fillColor="#FFFFFFFF" />${line}`);
  put('off', line + (m.core ? `<path android:pathData="${m.core}" android:fillColor="#FFFFFFFF" android:fillAlpha="0.4" />` : ''));
}
process.stdout.write(JSON.stringify(out));

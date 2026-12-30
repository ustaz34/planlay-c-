// Widget'ın bordür ve saçak karolarını uygulamadaki desenden üretir: node modules/widget/tiles.js > karolar.json
// Çıktı, SVG'yi PNG'ye çeviren herhangi bir araca verilir; dosyalar res/drawable[-night]-xxxhdpi altında durur.
const fs = require('fs'), path = require('path'), ts = require('typescript');
const load = (f) => { const m = { exports: {} }; new Function('exports', 'module', ts.transpileModule(fs.readFileSync(path.join(__dirname, '../../src/lib', f), 'utf8'), { compilerOptions: { module: 'commonjs', target: 'es2020' } }).outputText)(m.exports, m); return m.exports; };
const { border, threads, REPEAT } = load('motif.ts');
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
process.stdout.write(JSON.stringify(out));

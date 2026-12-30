// Planlay işaretleri. node design/logo.js <klasör> ile SVG üretir; PNG'ler bu SVG'lerden alınır.
// Izgara dili src/lib/motif.ts ile aynı: # dolu kare, a ◤ b ◥ c ◣ d ◢, S vurgu, R kökboya.
const TRI = { a: 'h1l-1 1z', b: 'h1v1z', c: 'v1h1z', d: 'm1 0v1h-1z' };
// renkler src/theme.ts ile aynı iplikler; şekil değişmez
const INK = '#F6ECD8', SAF = '#DDA648', KOK = '#9A2B20', CIV = '#2B3A67', YES = '#5A6636';

const MARKS = {
  // P harfi: karnı basamaklı kilim gözü, sapı mekik ucu
  'p-goz': ['d#######c..', '#########c.', '#####.####c', '####.S.####', '###.SSS.###', '####.S.####', '#####.####a', '#########a.', '########a..', '###........', '###........', '###........', 'b#a........'],
  // göz, içinde mekik
  mekik: ['.....#.....', '....###....', '...#####...', '..#######..', '.dSSSSSSSc.', '#SSS...SSS#', '.bSSSSSSSa.', '..#######..', '...#####...', '....###....', '.....#.....'],
  // yarısı dokunmuş göz
  dokuma: ['.....#.....', '....#.#....', '...#...#...', '..#.....#..', '.#.......#.', 'SSSSSSSSSSS', '.#########.', '..#######..', '...#####...', '....###....', '.....#.....'],
  // onay: bitirilen gün
  onay: ['.........##', '........##a', '.......##a.', '##....##a..', 'b##..##a...', '.b####a....', '..b##a.....', '...S.......', '..SSS......', '...S.......'],
};
/** İşareti boxW x boxH alana ortalar. mono verilirse tek renge iner. */
function mark(name, size, scale, mono) {
  const g = MARKS[name];
  const w = Math.max(...g.map((r) => r.length)), h = g.length;
  const u = (size * scale) / Math.max(w, h);
  const by = {};
  g.forEach((row, y) => {
    let x = 0;
    while (x < row.length) {
      const c = row[x];
      const col = mono ?? (c === 'S' ? SAF : c === 'R' ? KOK : INK);
      // tek renkte vurgu boş kalır, göz küçük boyda da açık görünür
      if (c === '.' || (mono && c === 'S')) { x++; continue; }
      if (TRI[c]) { by[col] = `${by[col] ?? ''}M${x} ${y}${TRI[c]}`; x++; continue; }
      let e = x + 1;
      while (row[e] === c) e++;
      // satırlar arasında kıl payı aralık kalmasın
      by[col] = `${by[col] ?? ''}M${x} ${y}h${e - x}v1.01h${x - e}z`;
      x = e;
    }
  });
  const tx = (size - w * u) / 2, ty = (size - h * u) / 2;
  return `<g transform="translate(${tx.toFixed(2)} ${ty.toFixed(2)}) scale(${u.toFixed(4)})">${Object.entries(by).map(([f, d]) => `<path fill="${f}" d="${d}"/>`).join('')}</g>`;
}
const svg = (size, body) => `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">${body}</svg>`;
const icon = (name, size = 1024, scale = 0.56) => svg(size, `<rect width="${size}" height="${size}" fill="${CIV}"/>${mark(name, size, scale)}`);
const bare = (name, size = 1024, scale = 0.44, mono) => svg(size, mark(name, size, scale, mono));
module.exports = { MARKS, mark, svg, icon, bare, INK, SAF, KOK, CIV, YES };

if (require.main === module) {
  const fs = require('fs'), path = require('path');
  const out = process.argv[2] ?? '.';
  const w = (f, s) => fs.writeFileSync(path.join(out, f), s);
  // bildirim simgesi: aynı işaret, 24 birimlik Android çizimi
  const [, x, y, k, d] = /translate\((\S+) (\S+)\) scale\((\S+)\)"><path[^>]* d="([^"]+)/.exec(mark('p-goz', 24, 20 / 24, '#FFFFFF'));
  w('live_mark.xml', `<vector xmlns:android="http://schemas.android.com/apk/res/android"
  android:width="24dp" android:height="24dp" android:viewportWidth="24" android:viewportHeight="24">
  <!-- design/logo.js üretir -->
  <group android:translateX="${x}" android:translateY="${y}" android:scaleX="${k}" android:scaleY="${k}">
    <path android:fillColor="#FFFFFFFF" android:pathData="${d}" />
  </group>
</vector>
`);
  w('icon.svg', icon('p-goz'));
  // uyarlanır simgede güvenli alan ortadaki 66/108'dir
  w('android-icon-foreground.svg', bare('p-goz', 1024, 0.44));
  w('android-icon-monochrome.svg', bare('p-goz', 1024, 0.44, '#FFFFFF'));
  w('splash-icon.svg', bare('p-goz', 1024, 0.8));
  w('favicon.svg', icon('p-goz', 64, 0.72));
}

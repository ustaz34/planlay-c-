// Sayacın üç bildirim sesi: node design/ses.js. Hazır kayıt yoktur, her örnek burada hesaplanır:
// Karplus-Strong ile çekilmiş tel, altında kısa bir tahta vuruşu (tezgâhın kirkiti).
const fs = require('fs'), path = require('path');
const RATE = 32000;
/** Her çalıştırmada aynı dosya çıksın diye tohumlu gürültü */
const noise = (seed) => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2147483648 - 1; };

function pluck(out, at, hz, gain, life, seed) {
  const n = RATE / hz - 0.18, size = Math.floor(n), frac = n - size, rnd = noise(seed);
  // yumuşak mızrap: gürültü iki kez süzülür
  let buf = Array.from({ length: size + 1 }, rnd);
  for (let k = 0; k < 2; k++) buf = buf.map((v, i) => (v + buf[(i + 1) % buf.length]) / 2);
  const damp = Math.pow(0.001, 1 / (hz * life * 2.4));
  let i = 0, last = 0;
  for (let t = Math.floor(at * RATE); t < out.length; t++) {
    const a = buf[i], b = buf[(i + 1) % buf.length];
    const v = a * (1 - frac) + b * frac;
    out[t] += v * gain;
    buf[i] = damp * (0.82 * v + 0.18 * last);
    last = v;
    i = (i + 1) % buf.length;
  }
}
function knock(out, at, hz, gain) {
  const rnd = noise(77);
  for (let k = 0, t = Math.floor(at * RATE); t < out.length && k < RATE * 0.12; k++, t++) {
    const s = k / RATE;
    out[t] += gain * (Math.sin(2 * Math.PI * hz * s) * Math.exp(-s * 55) + 0.6 * Math.sin(2 * Math.PI * hz * 2.76 * s) * Math.exp(-s * 90) + 0.15 * rnd() * Math.exp(-s * 260));
  }
}
function wav(name, sec, draw) {
  const out = new Float64Array(Math.round(sec * RATE));
  draw(out);
  // başta tık olmasın, sonda kesilmesin
  const fade = RATE * 0.25;
  let top = 0, low = 0, prev = 0;
  for (let i = 0; i < out.length; i++) {
    low = 0.995 * (low + out[i] - prev); prev = out[i]; // doğru akım süzülür
    out[i] = low * Math.min(1, i / 48) * Math.min(1, (out.length - i) / fade);
    top = Math.max(top, Math.abs(out[i]));
  }
  const b = Buffer.alloc(44 + out.length * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + out.length * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(RATE, 24); b.writeUInt32LE(RATE * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(out.length * 2, 40);
  for (let i = 0; i < out.length; i++) b.writeInt16LE(Math.round((out[i] / top) * 0.8 * 32767), 44 + i * 2);
  const f = path.join(__dirname, '../modules/live/android/src/main/res/raw', name);
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, b);
  console.log(name, sec, 'sn', b.length, 'bayt');
}
const RE = 293.66, LA = 440, RE2 = 587.33, MI2 = 659.26, FA2 = 739.99, SOL = 392;
// odak: iki tel yukarı, uyanık
wav('odak.wav', 1.15, (o) => { knock(o, 0, 420, 0.5); pluck(o, 0.02, LA, 0.8, 0.9, 11); pluck(o, 0.17, RE2, 1, 1.3, 12); pluck(o, 0.17, RE, 0.35, 1.2, 13); });
// mola: aşağı iner, uzun söner
wav('mola.wav', 1.4, (o) => { pluck(o, 0, RE2, 0.7, 1.2, 21); pluck(o, 0.2, LA, 0.75, 1.4, 22); pluck(o, 0.4, RE, 0.9, 1.6, 23); });
// bitti: dört telle kapanır, son vuruş kirkit
wav('bitti.wav', 1.5, (o) => { pluck(o, 0, RE2, 0.7, 0.8, 31); pluck(o, 0.13, MI2, 0.7, 0.8, 32); pluck(o, 0.26, FA2, 0.85, 1.2, 33); pluck(o, 0.42, RE2, 0.8, 1.6, 34); pluck(o, 0.42, SOL / 2 * 1.5, 0.4, 1.6, 35); knock(o, 0.42, 330, 0.55); });

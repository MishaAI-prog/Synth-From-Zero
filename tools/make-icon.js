// Малює значок програми (клавіші на бурштиновому тлі) і зберігає program/synth.ico. node tools/make-icon.js
const fs = require('fs'), path = require('path'), zlib = require('zlib');
function png(S) {
  const px = Buffer.alloc(S * S * 4);
  const set = (x, y, c) => { const i = (y * S + x) * 4; px[i] = c[0]; px[i + 1] = c[1]; px[i + 2] = c[2]; px[i + 3] = c[3]; };
  const amb = [240, 181, 79, 255], ink = [20, 20, 19, 255], white = [253, 252, 248, 255];
  const r = S * 0.16, x0 = S * 0.06, y0 = S * 0.18, x1 = S * 0.94, y1 = S * 0.82;
  const inRound = (x, y) => { if (x < x0 || x > x1 || y < y0 || y > y1) return false; const cx = Math.min(Math.max(x, x0 + r), x1 - r), cy = Math.min(Math.max(y, y0 + r), y1 - r); return (x - cx) ** 2 + (y - cy) ** 2 <= r * r; };
  const kx0 = S * 0.14, kx1 = S * 0.86, ky0 = S * 0.36, ky1 = S * 0.74, kw = (kx1 - kx0) / 5;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const X = x + 0.5, Y = y + 0.5;
    if (!inRound(X, Y)) continue;
    let c = amb;
    if (X >= kx0 && X <= kx1 && Y >= ky0 && Y <= ky1) {
      c = white;
      const k = (X - kx0) / kw, frac = k - Math.floor(k);
      if (frac < 0.06 && k > 0.5) c = ink; // щілини між білими
      // чорні клавіші між 1-2, 2-3, 4-5
      for (const b of [1, 2, 4]) if (Math.abs(X - (kx0 + b * kw)) < kw * 0.3 && Y < ky0 + (ky1 - ky0) * 0.6) c = ink;
    }
    set(x, y, c);
  }
  const raw = Buffer.alloc(S * (S * 4 + 1)); for (let y = 0; y < S; y++) { raw[y * (S * 4 + 1)] = 0; px.copy(raw, y * (S * 4 + 1) + 1, y * S * 4, (y + 1) * S * 4); }
  const crcT = []; for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; crcT[n] = c >>> 0; }
  const crc = b => { let c = 0xffffffff; for (const x of b) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const chunk = (t, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); };
  const ih = Buffer.alloc(13); ih.writeUInt32BE(S, 0); ih.writeUInt32BE(S, 4); ih[8] = 8; ih[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ih), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
const sizes = [16, 32, 48, 256], imgs = sizes.map(png);
const head = Buffer.alloc(6 + 16 * sizes.length); head.writeUInt16LE(0, 0); head.writeUInt16LE(1, 2); head.writeUInt16LE(sizes.length, 4);
let off = head.length;
sizes.forEach((s, i) => { const e = 6 + i * 16; head[e] = s === 256 ? 0 : s; head[e + 1] = s === 256 ? 0 : s; head.writeUInt16LE(1, e + 4); head.writeUInt16LE(32, e + 6); head.writeUInt32LE(imgs[i].length, e + 8); head.writeUInt32LE(off, e + 12); off += imgs[i].length; });
fs.writeFileSync(path.join(__dirname, '..', 'program', 'synth.ico'), Buffer.concat([head, ...imgs]));
fs.writeFileSync(path.join(__dirname, '..', 'icon.png'), imgs[3]);
console.log('program/synth.ico, icon.png');

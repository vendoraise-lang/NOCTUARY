// Pure-Node white-background remover for NOCTUARY product shots.
// Decodes PNG (8-bit, colorType 2/6, non-interlaced), keys out the white
// studio background to transparency with a feathered edge, lightly crops the
// nav-arrow margins, and re-encodes as RGBA. No external deps.
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

// ---- shared chunk/crc helpers ----
const crcTable = (() => {
  const t = [];
  for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; }
  return t;
})();
const crc32 = b => { let c = 0xffffffff; for (let i = 0; i < b.length; i++) c = crcTable[(c ^ b[i]) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length, 0);
  const t = Buffer.from(type, 'ascii');
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(Buffer.concat([t, data])), 0);
  return Buffer.concat([len, t, data, crc]);
}

function decode(buf) {
  let p = 8, w, h, bitDepth, colorType, interlace; const idat = [];
  while (p < buf.length) {
    const len = buf.readUInt32BE(p), type = buf.toString('ascii', p + 4, p + 8), data = buf.slice(p + 8, p + 8 + len);
    if (type === 'IHDR') { w = data.readUInt32BE(0); h = data.readUInt32BE(4); bitDepth = data[8]; colorType = data[9]; interlace = data[12]; }
    else if (type === 'IDAT') idat.push(data);
    else if (type === 'IEND') break;
    p += 12 + len;
  }
  if (bitDepth !== 8) throw new Error('bitDepth ' + bitDepth);
  if (interlace !== 0) throw new Error('interlaced not supported');
  if (colorType !== 2 && colorType !== 6) throw new Error('colorType ' + colorType);
  const ch = colorType === 6 ? 4 : 3;
  const raw = zlib.inflateSync(Buffer.concat(idat));
  const stride = w * ch, out = Buffer.alloc(w * h * ch);
  const paeth = (a, b, c) => { const q = a + b - c, pa = Math.abs(q - a), pb = Math.abs(q - b), pc = Math.abs(q - c); return pa <= pb && pa <= pc ? a : pb <= pc ? b : c; };
  let pos = 0;
  for (let y = 0; y < h; y++) {
    const ft = raw[pos++];
    for (let x = 0; x < stride; x++) {
      const rb = raw[pos++], i = y * stride + x;
      const a = x >= ch ? out[i - ch] : 0, b = y > 0 ? out[i - stride] : 0, c = x >= ch && y > 0 ? out[i - stride - ch] : 0;
      let v;
      switch (ft) { case 0: v = rb; break; case 1: v = rb + a; break; case 2: v = rb + b; break; case 3: v = rb + ((a + b) >> 1); break; case 4: v = rb + paeth(a, b, c); break; default: throw new Error('filter ' + ft); }
      out[i] = v & 0xff;
    }
  }
  return { w, h, ch, data: out };
}

function cutout(img, [cl, cr, ct, cb]) {
  const { w, h, ch, data } = img;
  const x0 = Math.floor(w * cl), x1 = Math.ceil(w * (1 - cr)), y0 = Math.floor(h * ct), y1 = Math.ceil(h * (1 - cb));
  const nw = x1 - x0, nh = y1 - y0, rgba = Buffer.alloc(nw * nh * 4);
  const HI = 247, LO = 220; // feather band on the per-pixel min channel
  for (let y = 0; y < nh; y++) for (let x = 0; x < nw; x++) {
    const si = ((y0 + y) * w + (x0 + x)) * ch;
    const r = data[si], g = data[si + 1], b = data[si + 2], a0 = ch === 4 ? data[si + 3] : 255;
    const m = Math.min(r, g, b);
    let alpha = m >= HI ? 0 : m <= LO ? 255 : Math.round(255 * (HI - m) / (HI - LO));
    if (alpha > a0) alpha = a0;
    const di = (y * nw + x) * 4;
    rgba[di] = r; rgba[di + 1] = g; rgba[di + 2] = b; rgba[di + 3] = alpha;
  }
  return { w: nw, h: nh, data: rgba };
}

function encode({ w, h, data }) {
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 6;
  const stride = w * 4, raw = Buffer.alloc((stride + 1) * h);
  for (let y = 0; y < h; y++) { raw[y * (stride + 1)] = 0; data.copy(raw, y * (stride + 1) + 1, y * stride, y * stride + stride); }
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  return Buffer.concat([sig, chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

const A = 'C:/Users/sslea/OneDrive/Desktop/NOCTUARY-website-assets';
const out = path.join(__dirname, 'assets');
fs.mkdirSync(out, { recursive: true });
// crop = [left, right, top, bottom]; wider L/R for shots that show nav arrows
const jobs = [
  { src: `${A}/guardian/Screenshot 2026-06-23 010643.png`, outs: ['guardian-back.png', 'guardian-front.png'], crop: [0.05, 0.05, 0.02, 0.03] }, // guardian front (no back shot exists)
  { src: `${A}/wanderer/Screenshot 2026-06-23 010732.png`, outs: ['wanderer-back.png'], crop: [0.085, 0.085, 0.02, 0.03] }, // wanderer back
  { src: `${A}/wanderer/Screenshot 2026-06-23 010725.png`, outs: ['wanderer-front.png'], crop: [0.085, 0.085, 0.02, 0.03] }, // wanderer front
  { src: `${A}/guardian/Screenshot 2026-06-23 010655.png`, outs: ['oracle-back.png', 'oracle-front.png'], crop: [0.05, 0.05, 0.02, 0.03] }, // oracle back
];
for (const j of jobs) {
  const img = cutout(decode(fs.readFileSync(j.src)), j.crop);
  const png = encode(img);
  for (const o of j.outs) fs.writeFileSync(path.join(out, o), png);
  console.log(j.outs.join(', '), '->', img.w + 'x' + img.h, Math.round(png.length / 1024) + 'KB');
}
console.log('done');

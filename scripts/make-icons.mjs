// Generates PWA icons (PNG) with no dependencies: a lime rounded tile with a
// dark "radar" mark. Run: node scripts/make-icons.mjs
import { writeFileSync } from "node:fs";
import { deflateSync } from "node:zlib";

function crc32(buf) {
  let c, crc = 0xffffffff;
  for (let n = 0; n < buf.length; n++) {
    c = (crc ^ buf[n]) & 0xff;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    crc = (crc >>> 8) ^ c;
  }
  return (crc ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
function png(size, pixel) {
  const raw = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0;
    for (let x = 0; x < size; x++) {
      const [r, g, b, a] = pixel(x + 0.5, y + 0.5, size);
      const o = y * (size * 4 + 1) + 1 + x * 4;
      raw[o] = r; raw[o + 1] = g; raw[o + 2] = b; raw[o + 3] = a;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ihdr), chunk("IDAT", deflateSync(raw)), chunk("IEND", Buffer.alloc(0))]);
}

const LIME = [198, 243, 107];
const INK = [13, 13, 13];
function mark(x, y, s, maskable) {
  const pad = maskable ? 0 : s * 0.06;
  const r = s * 0.22;
  // rounded square
  const inside = (() => {
    const lo = pad, hi = s - pad;
    if (x < lo || x > hi || y < lo || y > hi) return false;
    const cx = Math.min(Math.max(x, lo + r), hi - r), cy = Math.min(Math.max(y, lo + r), hi - r);
    return maskable || (x - cx) ** 2 + (y - cy) ** 2 <= r * r;
  })();
  if (!inside) return [0, 0, 0, 0];
  const c = s / 2, d = Math.hypot(x - c, y - c), u = s * (maskable ? 0.27 : 0.33);
  const ring = (rad, w) => Math.abs(d - rad) < w;
  const w = s * 0.028;
  const ang = Math.atan2(y - c, x - c);
  const sweep = d < u && ang > -Math.PI / 2 && ang < -Math.PI / 2 + 1.1;
  const dot = Math.hypot(x - (c + u * 0.45), y - (c - u * 0.35)) < s * 0.045;
  if (ring(u, w) || ring(u * 0.62, w * 0.85) || dot || d < s * 0.035) return [...INK, 255];
  if (sweep) return [...INK.map((v, i) => Math.round(v * 0.35 + LIME[i] * 0.65)), 255];
  return [...LIME, 255];
}
for (const [name, size, maskable] of [["icon-192.png", 192, false], ["icon-512.png", 512, false], ["icon-maskable-512.png", 512, true], ["apple-icon.png", 180, true]]) {
  writeFileSync(name === "apple-icon.png" ? "src/app/apple-icon.png" : `public/${name}`, png(size, (x, y, s) => mark(x, y, s, maskable)));
}
writeFileSync("src/app/icon.png", png(64, (x, y, s) => mark(x, y, s, false)));
console.log("icons written");

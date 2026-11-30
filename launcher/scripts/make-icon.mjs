import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const outPath = path.join(root, "build", "icon.png");
fs.mkdirSync(path.dirname(outPath), { recursive: true });

const W = 256;
const H = 256;
const raw = Buffer.alloc((W * 4 + 1) * H, 0);

function setPx(x, y, r, g, b, a) {
  if (x < 0 || x >= W || y < 0 || y >= H) return;
  const rowStart = y * (W * 4 + 1) + 1;
  const idx = rowStart + x * 4;
  raw[idx] = r;
  raw[idx + 1] = g;
  raw[idx + 2] = b;
  raw[idx + 3] = a;
}

function insideRoundedRect(x, y, pad, radius) {
  const min = pad;
  const max = W - 1 - pad;
  if (x < min || x > max || y < min || y > max) return false;
  const cx = x < min + radius ? min + radius : x > max - radius ? max - radius : x;
  const cy = y < min + radius ? min + radius : y > max - radius ? max - radius : y;
  const dx = x - cx;
  const dy = y - cy;
  return dx * dx + dy * dy <= radius * radius;
}

// Draw sleek obsidian square with metallic slate border and crisp white "VI" emblem
for (let y = 0; y < H; y++) {
  raw[y * (W * 4 + 1)] = 0; // filter byte
  for (let x = 0; x < W; x++) {
    if (!insideRoundedRect(x, y, 8, 44)) continue;
    const isBorder = !insideRoundedRect(x, y, 13, 40);
    if (isBorder) {
      const grad = Math.round(70 + ((W - y) / H) * 45);
      setPx(x, y, grad, grad + 4, grad + 10, 255);
    } else {
      const shade = Math.round(14 + ((H - y) / H) * 14);
      setPx(x, y, shade, shade + 2, shade + 5, 255);
    }
  }
}

// Draw bold geometric "V" (left) and "I" (right) in crisp silver-white
function fillPoly(x, y) {
  // V: left diagonal leg (54..84 -> 108..134) and right diagonal leg (134..108 -> 162..132)
  const topY = 74;
  const botY = 184;
  if (y >= topY && y <= botY) {
    const t = (y - topY) / (botY - topY);
    const leftEdge = 54 + t * 44;
    const leftInner = 82 + t * 28;
    const rightInner = 138 - t * 28;
    const rightEdge = 166 - t * 44;
    if ((x >= leftEdge && x <= leftInner) || (x >= rightInner && x <= rightEdge)) {
      return true;
    }
    if (y > 160 && x >= leftEdge && x <= rightEdge) return true;
    // I bar on right
    if (x >= 178 && x <= 204) return true;
  }
  return false;
}

for (let y = 70; y <= 188; y++) {
  for (let x = 50; x <= 210; x++) {
    if (fillPoly(x, y)) {
      const shade = Math.round(235 + ((188 - y) / 118) * 18);
      setPx(x, y, shade, shade, Math.min(255, shade + 3), 255);
    }
  }
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const t = Buffer.from(type, "ascii");
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([t, data])), 0);
  return Buffer.concat([len, t, data, crc]);
}

const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(W, 0);
ihdr.writeUInt32BE(H, 4);
ihdr[8] = 8; // bit depth
ihdr[9] = 6; // RGBA
ihdr[10] = 0;
ihdr[11] = 0;
ihdr[12] = 0;

const idat = zlib.deflateSync(raw, { level: 9 });
const png = Buffer.concat([
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
  chunk("IHDR", ihdr),
  chunk("IDAT", idat),
  chunk("IEND", Buffer.alloc(0)),
]);

fs.writeFileSync(outPath, png);
console.log("Generated", outPath, png.length, "bytes");

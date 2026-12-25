import { deflateSync } from 'node:zlib';
import { createHash } from 'node:crypto';

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

function crc32(buffer) {
  let c = 0xffffffff;
  for (const byte of buffer) c = CRC_TABLE[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([length, body, crc]);
}

// Stable color for a name, so each app keeps the same icon color.
export function colorFor(name) {
  const [r, g, b] = createHash('sha256').update(name).digest();
  const mix = (v) => 40 + Math.floor((v / 255) * 150);
  return [mix(r), mix(g), mix(b)];
}

// Draws a solid square with a lighter disc in the middle. The disc stays
// inside the 80 percent safe zone, so the icon also works as a maskable icon.
export function createIcon(size, name) {
  const [r, g, b] = colorFor(name);
  const radius = size * 0.3;
  const center = (size - 1) / 2;
  const row = size * 3 + 1;
  const raw = Buffer.alloc(row * size);
  for (let y = 0; y < size; y += 1) {
    raw[y * row] = 0;
    for (let x = 0; x < size; x += 1) {
      const inside = Math.hypot(x - center, y - center) <= radius;
      const offset = y * row + 1 + x * 3;
      raw[offset] = inside ? 255 : r;
      raw[offset + 1] = inside ? 255 : g;
      raw[offset + 2] = inside ? 255 : b;
    }
  }
  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0);
  header.writeUInt32BE(size, 4);
  header[8] = 8; // bit depth
  header[9] = 2; // color type: RGB
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

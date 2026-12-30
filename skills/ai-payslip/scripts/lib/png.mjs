// 验收并裁剪截图。浏览器偶尔会把画面顶部又画到最底下，所以截图时在卡片下面多留一截，
// 紧挨着卡片放一条品红色定位线：线在该在的地方，才说明这张图没错位，然后裁掉多余的部分
import zlib from 'node:zlib';

const SIGN = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
const TABLE = Uint32Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = (buf) => { let c = 0xFFFFFFFF; for (const b of buf) c = TABLE[(c ^ b) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };

function chunk(type, data) {
  const body = Buffer.concat([Buffer.from(type, 'latin1'), data]); const out = Buffer.alloc(body.length + 8);
  out.writeUInt32BE(data.length, 0); body.copy(out, 4); out.writeUInt32BE(crc(body), body.length + 4); return out;
}

export const encode = (width, height, bpp, rows) => {
  const head = Buffer.alloc(13); head.writeUInt32BE(width, 0); head.writeUInt32BE(height, 4); head.set([8, bpp === 4 ? 6 : 2, 0, 0, 0], 8);
  return Buffer.concat([SIGN, chunk('IHDR', head), chunk('IDAT', zlib.deflateSync(rows)), chunk('IEND', Buffer.alloc(0))]);
};

function decode(buf) {
  if (!buf.subarray(0, 8).equals(SIGN)) return null;
  let head = null; const data = [];
  for (let at = 8; at + 12 <= buf.length;) {
    const size = buf.readUInt32BE(at); const type = buf.toString('latin1', at + 4, at + 8); const body = buf.subarray(at + 8, at + 8 + size);
    if (type === 'IHDR') head = { width: body.readUInt32BE(0), height: body.readUInt32BE(4), depth: body[8], color: body[9], woven: body[12] };
    if (type === 'IDAT') data.push(body);
    at += size + 12;
  }
  if (!head || head.depth !== 8 || head.woven || ![2, 6].includes(head.color)) return null;
  const bpp = head.color === 6 ? 4 : 3;
  return { ...head, bpp, stride: head.width * bpp + 1, rows: zlib.inflateSync(Buffer.concat(data)) };
}

/** PNG 每一行都是相对上一行存的，要看第 n 行的颜色，得从头还原到第 n 行 */
function rowAt({ rows, stride, bpp }, n) {
  let up = new Uint8Array(stride - 1);
  for (let y = 0; y <= n; y++) {
    const kind = rows[y * stride]; const now = new Uint8Array(rows.subarray(y * stride + 1, (y + 1) * stride));
    for (let i = 0; kind && i < now.length; i++) {
      const a = i >= bpp ? now[i - bpp] : 0; const b = up[i]; const c = i >= bpp ? up[i - bpp] : 0;
      if (kind === 1) now[i] += a; else if (kind === 2) now[i] += b; else if (kind === 3) now[i] += (a + b) >> 1;
      else { const p = a + b - c; const pa = Math.abs(p - a); const pb = Math.abs(p - b); const pc = Math.abs(p - c); now[i] += pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
    }
    up = now;
  }
  return up;
}

const pink = (row, x, bpp) => row[x * bpp] > 180 && row[x * bpp + 1] < 110 && row[x * bpp + 2] > 180;

/** 图没问题就返回裁好的 PNG，错位、尺寸不对、读不懂都返回 null */
export function accept(buf, width, height) {
  let png; try { png = decode(buf); } catch { return null; }
  if (!png || png.width !== width || png.height < height + 20 || png.rows.length < (height + 20) * png.stride) return null;
  const spots = [4, width >> 1, width - 5]; const { bpp, stride, rows } = png;
  const above = rowAt(png, height - 2); const line = rowAt(png, height + 10);
  if (!spots.every((x) => pink(line, x, bpp)) || spots.some((x) => pink(above, x, bpp))) return null;
  return encode(width, height, bpp, rows.subarray(0, height * stride));
}

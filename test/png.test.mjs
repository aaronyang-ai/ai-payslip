import test from 'node:test';
import assert from 'node:assert/strict';
import { accept, encode } from '../skills/ai-payslip/scripts/lib/png.mjs';

const W = 40; const H = 60; const NAVY = [20, 40, 70]; const PINK = [255, 0, 255]; const TOP = [200, 30, 30];
const picture = (total, color, bpp = 3) => encode(W, total, bpp, Buffer.concat(Array.from({ length: total }, (_, y) => Buffer.from([0, ...Array.from({ length: W }, () => [...color(y), 255].slice(0, bpp)).flat()]))));
const normal = (y) => (y < 10 ? TOP : y < H ? NAVY : y < H + 20 ? PINK : NAVY);

test('定位线在该在的地方，图就裁好放行', () => {
  for (const bpp of [3, 4]) { const out = accept(picture(H + 50, normal, bpp), W, H); assert.equal(out.readUInt32BE(16), W); assert.equal(out.readUInt32BE(20), H); }
  assert.ok(accept(picture(H + 50, (y) => (y > H + 30 ? TOP : normal(y))), W, H), '最底下又画了一遍图顶，在多留的那截里，不影响');
});

test('错位、缺一截、不是图，都不放行', () => {
  assert.equal(accept(picture(H + 50, (y) => normal(y + 12)), W, H), null, '整体往上跑');
  assert.equal(accept(picture(H + 50, (y) => normal(y - 12)), W, H), null, '整体往下挤');
  assert.equal(accept(picture(H + 50, (y) => (y > H - 6 ? TOP : normal(y))), W, H), null, '页脚被图顶盖住');
  assert.equal(accept(picture(H, normal), W, H), null, '高度不够'); assert.equal(accept(Buffer.from('不是图'), W, H), null);
});

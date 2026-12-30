// 选好版面，拼出四张图的 HTML。底图和字体都直接塞进页面里，不引用本机的任何文件
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CSS } from './kit.mjs';
import { view } from './view.mjs';
import * as paper from './paper.mjs';
import * as poster from './poster.mjs';

const ASSETS = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'assets');
const base64 = (...p) => fs.readFileSync(path.join(ASSETS, ...p)).toString('base64');
const photo = (name) => `data:image/webp;base64,${base64('look', `${name}.webp`)}`;
const FONTS = { 'Payslip Song': 'PayslipSong', 'Payslip Song Text': 'PayslipSongText', 'Payslip Num': 'PayslipNum' };
const TALL = new Set(['night', 'lonely']); // 这两位头发高，标题让到右边

// 每张纸上能写字的范围：左、右、上、下
const AREA = {
  printer: [{ L: 62, R: 1018, y: 410, B: 1396 }, { L: 70, R: 1010, y: 486, B: 1396 }, { L: 76, R: 1004, y: 480, B: 1398, big: 160 }],
  felt: [{ L: 62, R: 1018, y: 410, B: 1376 }, { L: 66, R: 1014, y: 424, B: 1384 }, { L: 64, R: 1016, y: 366, B: 1372, big: 190 }],
};

export function pages(data) {
  const v = view(data); const c = data.copy; const { style, mood } = c;
  if (style === 'poster') return [poster.slip(v, c), poster.roster(v, c), poster.attend(v, c), poster.boss(v, c)];
  const first = photo(mood === 'broke' ? `${style}-1` : `${style}-1-${mood}`); const [a, b, e] = AREA[style];
  return [style === 'printer' ? paper.slipPrinter(first, v, c) : paper.slipFelt(first, v, c, { tall: TALL.has(mood) }), paper.roster(photo(`${style}-2`), v, c, a), paper.attend(photo(`${style}-3`), v, c, b), paper.boss(photo(`${style}-4`), v, c, e)];
}

export function buildHtml(data) {
  const faces = Object.entries(FONTS).map(([name, file]) => `@font-face{font-family:"${name}";font-weight:100 900;src:url(data:font/woff2;base64,${base64('fonts', `${file}.woff2`)}) format("woff2")}`).join('\n');
  const settle = fs.readFileSync(new URL('./settle.js', import.meta.url), 'utf8');
  return `<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; font-src data:; style-src 'unsafe-inline'; script-src 'unsafe-inline'"><title>${data.year} AI 打工人年终工资条</title><style>${faces}\n${CSS}</style><body>\n${pages(data).map((html) => `<section class="card">${html}</section>`).join('\n')}\n<script>${settle}</script></body></html>`;
}

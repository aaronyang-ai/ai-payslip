// 打印机和毛毡两套：底图里有一张空白的纸，字印在纸上
import { at, cells, comma, esc, fit, INK, line, loud, num, RED, rt, stamp } from './kit.mjs';
import { asking, calendar, keep, splitBoss } from './view.mjs';

const sheet = (img, inner, outer = '') => `<img src="${img}" alt="" decoding="sync">${outer}<div class="print">${inner}</div>`;
const head = (L, R, y, name, year) => at(L, y, 47, name) + rt(R, y - 7, 55, num(year)) + line(L, R, y + 72);
const foot = (v, c, x, y, w, size) => fit({ x, y, w, size, css: 'display:flex;justify-content:space-between;align-items:baseline;gap:1em' }, `<span class="t">年度最佳员工 <b style="font:900 1.24em 'Payslip Song',serif">${v.best}</b>，${esc(c.starTag)}</span><span class="t" style="font-size:.8em;opacity:.7">${esc(v.repo)}</span>`);

/** 第一联，打印机：应发工资印得最大 */
export function slipPrinter(img, v, c) {
  const [L, R, y] = [94, 986, 636]; const w = R - L;
  return sheet(img, head(L, R, y, 'AI 打工人年终工资条', v.year)
    + at(L, y + 84, 25, '<span class="t">应发工资</span>') + rt(R, y + 84, 25, `<span class="t">${v.basis}${v.part}，美元</span>`)
    + fit({ x: L - 8, y: y + 112, w: w + 12, h: 350, size: 372, css: `color:${RED};display:flex;align-items:center` }, `<span class="n big">${loud(v.payText)}</span>`)
    + line(L, R, y + 474, 'd')
    + fit({ x: L, y: y + 480, w, h: 114, size: 104, min: 40, css: 'display:flex;align-items:center;line-height:1' }, `<span class="t" style="font-size:.24em;margin-right:.9em">实发工资</span>${v.paid === null ? `<span style="font-size:.5em">${v.paidText}</span>` : num(v.paidText)}<span class="s" style="position:static;font-size:.42em;margin-left:.7em">${v.stamp}</span><span style="font-size:.29em;margin-left:auto">${v.shareText}</span>`)
    + line(L, R, y + 598) + cells(L, y + 610, w, 36, [['干活总量', v.work], ['出勤', v.days], v.pet]) + foot(v, c, L, y + 724, w, 21));
}

/** 第一联，毛毡：左边应发，右边实发。角色头发高的，标题让到右边 */
export function slipFelt(img, v, c, { tall = false } = {}) {
  const [L, R] = [64, 1016]; const w = R - L; const white = 'color:#FBEFDD';
  const title = (tall ? rt(1034, 36, 50, 'AI 打工人年终工资条', white) + at(46, 28, 58, num(v.year), white) + rt(1034, 104, 24, `<span class="t">${v.basis}</span>`, white)
    : at(46, 36, 50, 'AI 打工人年终工资条', white) + rt(1034, 28, 58, num(v.year), white) + at(48, 104, 24, `<span class="t">${v.basis}</span>`, white));
  return sheet(img, at(L, 880, 25, `<span class="t">应发工资，美元${v.part}</span>`)
    + fit({ x: L - 8, y: 912, w: 664, h: 250, size: 266, css: 'display:flex;align-items:center' }, `<span class="n big">${loud(v.payText)}</span>`)
    + `<div class="a" style="left:732px;top:888px;width:1.6px;height:270px;background:${INK};opacity:.7"></div>` + at(756, 880, 25, '<span class="t">实发工资</span>')
    + fit({ x: 752, y: 930, w: 266, h: 134, size: v.paid === null ? 58 : 96, css: `color:${RED};display:flex;align-items:center` }, v.paid === null ? v.paidText : num(v.paidText)) + fit({ x: 756, y: 1084, w: 262, size: 30, css: `color:${RED}` }, v.shareText || '工资条先开着')
    + line(L, R, 1188) + cells(L, 1198, w, 36, [['干活总量', v.work], ['出勤', v.days], [v.pet[0], `${v.pet[1]}${v.pet[2]}`]])
    + line(L, R, 1312) + foot(v, c, L, 1324, w, 22), title);
}

/** 第二联：工资明细。人少就把省下的地方让给那句吐槽 */
export function roster(img, v, c, { L, R, y, B }) {
  const w = R - L; const free = B - 96 - (y + 196); const rh = Math.min(132, free / v.rows.length); const y0 = B - 96 - rh * v.rows.length; const k = Math.min(1.3, rh / 87); const most = Math.max(...v.rows.map((s) => s.pay), 1);
  const few = y0 - y > 260; // 员工不多，吐槽占两行
  const rows = v.rows.map((s, i) => {
    const Y = y0 + i * rh; const color = i ? INK : RED;
    return line(L, R, Y) + fit({ x: L, y: Y + rh * 0.1, w: 500, size: 33 * k, css: `color:${color}` }, esc(s.name)) + rt(L + 700, Y + rh * 0.2, 22 * k, `<span class="t">${tokens(s.tokens)}</span>`, 'opacity:.75')
      + rt(R, Y + rh * 0.02, 44 * k, s.label === '没有标价' ? `<span style="font-size:.6em">${s.label}</span>` : num(s.label), `color:${color}`) + `<div class="a" style="left:${L}px;top:${Y + rh * 0.85}px;width:${Math.max(5, (s.pay / most) * w)}px;height:8px;background:${color}"></div>`;
  }).join('');
  return sheet(img, head(L, R, y, '工资明细表', v.year)
    + fit({ x: L, y: y + 86, w, h: y0 - y - 100, size: few ? 104 : 60, min: 30, wrap: few, css: 'line-height:1.35;display:flex;align-items:center' }, `<div>${num(v.count, 'font-size:1.3em')} 名员工，${few ? '<br>' : ''}${keep(c.crew)}</div>`)
    + rows + line(L, R, B - 92) + at(L, B - 84, 34, '合计应发，美元') + fit({ x: L, y: B - 36, w: 560, size: 22 }, `<span class="t">${esc(c.bill)}</span>`) + rt(R, B - 97, 74, num(v.payText), 'line-height:1.25'));
}
const tokens = (t) => (t >= 1e8 ? `${(t / 1e8).toFixed(1)} 亿 token` : `${comma(t / 1e4)} 万 token`);

/** 第三联：一天一个点，干得越多点越大 */
export function attend(img, v, c, { L, R, y, B }) {
  const y0 = y + 286; const rh = (B - 300 - y0) / 12; const x0 = L + 46; const cw = (R - x0) / 31; const [ask, no] = c.leave.split('/');
  const months = Array.from({ length: 12 }, (_, m) => at(L, y0 + m * rh + rh / 2 - 13, 18, `<span class="t">${m + 1} 月</span>`, 'opacity:.75')).join('');
  const dots = calendar(v).map(([m, k, h]) => { const s = h ? 9 + Math.sqrt(h) * (Math.min(cw, rh) - 10) : 4; return `<circle cx="${x0 + cw * (k + 0.5)}" cy="${y0 + (m + 0.5) * rh}" r="${s / 2}" fill="${h > 0.5 ? RED : INK}" opacity="${h ? 1 : 0.28}"/>`; }).join('');
  return sheet(img, head(L, R, y, '年度考勤表', v.year)
    + `<div class="a" style="left:${L - 6}px;top:${y + 76}px;display:flex;align-items:center;gap:26px"><span class="n big" style="font-size:206px;letter-spacing:-.04em;color:${RED}">${v.streak}</span><div style="font-size:50px;line-height:1.3">${esc(c.badge).replace('，', '，<br>')}。<div class="t" style="font-size:23px;margin-top:4px">最长连续上班天数</div></div></div>`
    + months + `<svg width="1080" height="1440">${dots}</svg>` + line(L, R, B - 290) + cells(L, B - 280, R - L, 36, v.attendance) + line(L, R, B - 160)
    + fit({ x: L, y: B - 126, w: R - L, size: 46, css: 'display:flex;align-items:center;gap:.9em;height:90px;overflow:visible' }, `<span>${asking(ask)}</span><span class="s" style="position:static;font-size:1.2em">${esc(no)}</span>`));
}

/** 第四联：老板鉴定书 */
export function boss(img, v, c, { L, R, y, B, big }) {
  const said = v.pets ? 47 : 0; // 有口头禅时，评语上面多一行
  const [a, b] = splitBoss(c.bossType); const size = Math.min(big, (R - L) / [...a].length); const y1 = y + 128; const y2 = y1 + big * 2.32; const shift = (big - size) * 1.14;
  return sheet(img, head(L, R, y, '老板鉴定书', v.year) + fit({ x: L, y: y + 86, w: R - L, size: 26 }, `<span class="t">经「${esc(c.firm)}」${v.count} 名员工一致认定，你是</span>`)
    + `<div class="a" style="left:${L - size * 0.04}px;top:${y1 - size * 0.08 + shift}px;font-size:${size}px;line-height:1.14;letter-spacing:-.005em;color:${RED}">${esc(a)}<br><span style="color:${INK}">${esc(b)}</span></div>`
    + line(L, R, y2) + cells(L, y2 + 10, R - L, 36, v.tally.map(([k, n, unit], i) => [k, `${num(comma(n), `font-size:1.6em${i ? '' : `;color:${RED}`}`)} ${unit}`]), 'padding-right:20px') + line(L, R, y2 + 136)
    + (said ? fit({ x: L, y: y2 + 148, w: R - L, size: 25 }, `<span class="t">口头禅${v.pets}</span>`) : '')
    + fit({ x: L, y: y2 + 148 + said, w: R - L, h: B - 114 - (y2 + 148 + said), size: 33, min: 22, wrap: true, css: 'line-height:1.5' }, esc(c.review)) + stamp(60, `已阅，${esc(c.verdict)}`, `right:${1080 - R + 6}px;top:${B - 108}px`));
}

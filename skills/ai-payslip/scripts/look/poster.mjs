// 海报这一套：没有底图，全用色块、大字和小人画出来
import { at, cells, comma, CREAM, esc, fit, GOLD, INK, line, loud, num, rt, stamp } from './kit.mjs';
import { man, widthOf } from './man.mjs';
import { asking, calendar, keep, splitBoss } from './view.mjs';

const RED = '#C2301C'; const BLUE = '#1F2F8F'; const GREEN = '#17453A'; const BLACK = '#171412';
const [L, R] = [64, 1016]; const WIDE = R - L;
const THIN = 112; const THICK = 210; // 白色那条最窄要放得下字，最宽不能顶到上面的字
const thin = (html) => `<span class="t">${html}</span>`; // 跟着外面的字号走，外面缩它也缩
const small = (s, html, css = '') => `<span class="t" style="font-size:${s}px;${css}">${html}</span>`;
const rule = (y) => line(L, R, y);

const page = (bg, no, name, v, body, svg) => `<div style="position:absolute;inset:0;background:${bg};color:${CREAM}">${at(L, 50, 48, name)}${rt(R, 42, 57, num(v.year))}${rule(130)}${body}<svg width="1080" height="1440">${svg}</svg>${no === 1 ? '' : at(L, 1394, 18, small(18, esc(v.repo)), 'opacity:.7') + rt(R, 1394, 18, small(18, `一式四联，第 ${no} 联`), 'opacity:.7')}</div>`;

/** 第一联：整张红纸是老板欠的，底下那条白的是老板发的 */
export function slip(v, c) {
  const real = v.share === null ? 0 : v.share * 1440; const strip = Math.min(THICK, Math.max(THIN, real)); const base = 1440 - strip;
  const say = v.paid === null ? '老板还没说发了多少，先把家伙什摆好。' : v.share === null ? '模型没有公开标价，算不出老板欠多少。' : v.share >= 1 ? '老板发多了，这顿是 AI 欠老板的。' : v.share === 0 ? '红的是老板欠的，白的是给老板留的。' : `红的是老板欠的，白的是老板发的。${real < THIN - 6 ? '白的画大了，不然看不见。' : real > THICK ? '白的没画全，画不下了。' : ''}`;
  const tall = Math.min(210, base - 1040); let x = 88; let crowd = ''; // 白条厚的时候人矮一点，别顶到上面的字
  for (const [i, s] of v.staff.slice(0, 26).entries()) {
    const h = 34 + Math.sqrt(v.staff[0].pay ? s.pay / v.staff[0].pay : 1) * (tall - 34); const w = widthOf(h); if (x + w > R + 20) break; // 站不下的就不画了
    crowd += man(x + w / 2, base + 1, h, { eye: CREAM, w, look: [i ? -0.9 : 0.5, i ? 0.1 : -1], arms: i ? 'none' : 'bowl', mouth: i ? 'flat' : 'sad', lid: i % 5 === 3 ? 0.5 : 0, tie: i ? null : RED }); x += w + (i ? 11 : 84);
  }
  const pay = `${small(25, '实发工资', 'margin-right:24px')}${v.paid === null ? `<span style="font-size:.62em">${v.paidText}</span>` : num(v.paidText)}<span style="margin-left:auto;text-align:right;font-size:26px;line-height:1.35">${v.shareText}<br>${small(17, esc(v.repo), 'opacity:.7')}</span>`;
  return page(RED, 1, 'AI 打工人年终工资条', v, at(L, 152, 27, small(27, '应发工资')) + rt(R, 152, 27, small(27, `${v.basis}${v.part}，美元`))
    + fit({ x: L - 14, y: 186, w: WIDE + 24, h: 440, size: 450, css: 'display:flex;align-items:center' }, `<span class="n big">${loud(v.payText)}</span>`) + rule(640)
    + cells(L, 654, WIDE, 40, [['干活总量', v.work], ['出勤', v.days]]) + rule(796) + cells(L, 810, WIDE, 40, [[`年度最佳员工，${c.starTag}`, v.best], [v.pet[0], `${v.pet[1]}${v.pet[2]}`]]) + rule(952)
    + fit({ x: L, y: 974, w: WIDE, size: 34 }, say) + `<div style="position:absolute;left:0;top:${base}px;width:1080px;height:${strip}px;background:${CREAM}"></div>`
    + fit({ x: L, y: base, w: WIDE, h: strip, size: 92, min: 40, css: `display:flex;align-items:center;color:${INK}` }, pay), crowd);
}

/** 第二联：谁挣得多谁个头高 */
export function roster(v, c) {
  const floor = 1186; const by = v.pay ? 'pay' : 'tokens'; const top = v.rows[0][by] || 1; const slot = Math.min(190, WIDE / v.rows.length); const tall = v.rows.map((s) => Math.min(1, s[by] / top)); const next = Math.max(0, ...tall.slice(1)); // 都没标价时，个头改按 token 画。临时工是一群人，加起来再多也不高过第一名
  const most = Math.min(690, next ? 500 / next : 690); const beside = most > 600; const X = beside ? L + slot * (v.rows.length > 1 ? 1.5 : 1) + 90 : L; // 第一名鹤立鸡群时，标题站它旁边
  const gap = v.count > 2 && v.staff[0].pay > v.pay - v.staff[0].pay ? `<br>${v.best} 一个，<br>比另外 ${v.count - 1} 个加起来还高。` : '';
  const bars = v.rows.map((s, i) => man(L + slot * (i + 0.5), floor, 58 + tall[i] * most, { fill: i ? CREAM : GOLD, eye: i ? BLUE : INK, w: 82, look: i ? [-1, -0.6] : [0.6, 0.4], arms: i ? 'none' : 'down', mouth: ['smile', 'flat', 'sad', 'wave', 'flat', 'sad', 'wave', 'flat'][i], lid: i === 3 || i === 7 ? 0.45 : 0, tie: i ? null : RED })).join('');
  const tags = v.rows.map((s, i) => { const x = L + slot * (i + 0.5); const wide = i || !beside ? slot - 6 : slot + 50;
    return fit({ x: x - wide / 2, y: floor - 58 - tall[i] * most - (i ? 54 : 66), w: wide, size: s.label === '没有标价' ? 24 : i ? 33 : 43, css: `text-align:center;${i ? '' : `color:${GOLD}`}` }, s.label === '没有标价' ? s.label : num(s.label))
    + fit({ x: x - slot / 2 + 2, y: floor + 12, w: slot - 4, h: 80, size: 20, min: 13, wrap: true, css: 'line-height:1.28;text-align:center' }, esc(s.name.replace(/^Claude /, ''))); }).join('');
  return page(BLUE, 2, '工资明细表', v, fit({ x: X, y: 158, w: R - X, h: 250, size: 84, min: 40, wrap: true, css: 'line-height:1.3' }, `${num(v.count, 'font-size:1.33em')} 名员工，<br>${keep(c.crew)}`)
    + at(X + 4, 424, 27, small(27, `${v.pay ? `个头按工资画，单位美元。${v.rows.some((s) => s[by] > top) ? '临时工人多，没画全。' : ''}` : '没有公开标价，个头按 token 画。'}${beside && v.pay ? gap : ''}`), 'line-height:1.6;opacity:.92') + tags + rule(floor) + rule(1284)
    + at(L, 1294, 34, '合计应发，美元') + fit({ x: L, y: 1342, w: 600, size: 22 }, thin(esc(c.bill))) + rt(R, 1284, 66, num(v.payText), 'line-height:1.3'), bars);
}

/** 第三联：一天一根，干得越多越长 */
export function attend(v, c) {
  const cw = WIDE / 31; const [ask, no] = c.leave.split('/');
  const days = calendar(v).map(([m, k, h]) => { const x = L + cw * (k + 0.5); const y = 560 + m * 44; const t = 9 + Math.sqrt(h) * 28; return h ? `<rect x="${x - 6}" y="${y - t / 2}" width="12" height="${t}" rx="2.5" fill="${h > 0.5 ? GOLD : CREAM}"/>` : `<circle cx="${x}" cy="${y}" r="2" fill="${CREAM}" opacity=".5"/>`; }).join('');
  return page(GREEN, 3, '年度考勤表', v, `<div class="a" style="left:52px;top:182px;display:flex;align-items:center;gap:40px"><span class="n big" style="font-size:276px;letter-spacing:-.04em">${v.streak}</span><div style="font-size:56px;line-height:1.32">${esc(c.badge).replace('，', '，<br>')}。<br>${small(26, '最长连续上班天数', 'opacity:.9')}</div></div>`
    + rule(518) + rule(1082) + cells(L, 1094, WIDE, 40, v.attendance) + rule(1234) + fit({ x: L, y: 1256, w: 660, h: 84, size: 42, css: 'display:flex;align-items:center;overflow:visible' }, asking(ask)) + stamp(44, esc(no), `left:760px;top:1262px;color:${GOLD}`),
  days + man(610, 1376, 188, { fill: GOLD, eye: GREEN, lid: 0.6, look: [0, 0.6], turn: -88, w: 62 }));
}

/** 第四联：老板是什么类型 */
export function boss(v, c) {
  const [a, b] = splitBoss(c.bossType.replace(/[「」]/g, '')); const kind = [...a, ...(b.length > 2 ? [b[0]] : [])]; const cut = kind.length > 4 ? Math.floor(kind.length / 2) : kind.length > 2 ? 2 : kind.length; const size = Math.min(250, 740 / Math.max(cut, kind.length - cut)); const tail = [...b].slice(-2);
  return page(BLACK, 4, '老板鉴定书', v, fit({ x: L, y: 156, w: WIDE, size: 28 }, thin(`经「${esc(c.firm)}」${v.count} 名员工一致认定，你是`), 'opacity:.9')
    + at(L - 8, 196 + (250 - size) * 1.1, size, `${esc(kind.slice(0, cut).join(''))}<br>${esc(kind.slice(cut).join(''))}`, `line-height:1.16;color:${GOLD}`) + at(836, 226, 118, `${esc(tail[0])}<br>${esc(tail[1] ?? '')}`, 'line-height:1.1') + rule(790)
    + cells(L, 804, WIDE, 40, v.tally.map(([k, n, unit], i) => [k, `${num(comma(n), `font-size:1.6em${i ? '' : `;color:${GOLD}`}`)} ${unit}`])) + rule(954)
    + (v.pets ? fit({ x: L, y: 966, w: WIDE, size: 27 }, thin(`口头禅${v.pets}`), 'opacity:.9') : '')
    + fit({ x: L, y: v.pets ? 1013 : 974, w: WIDE, h: v.pets ? 108 : 146, size: 35, min: 23, wrap: true, css: 'line-height:1.52' }, esc(c.review)) + stamp(60, `已阅，${esc(c.verdict)}`, 'right:250px;top:1240px;color:#E2492F'),
  man(958, 1380, 262, { fill: CREAM, eye: BLACK, look: [-1, 0.5], lid: 0.4, mouth: 'wave', tie: RED, w: 86 }));
}

// 把汇总数字变成图上要用的说法：多大的数怎么写、没有的数换成什么
import { comma, esc, num } from './kit.mjs';

const TOP = 7;

/** 1525 亿、3.2 亿、860 万 */
export function amount(tokens) {
  if (tokens >= 1e10) return [comma(tokens / 1e8), '亿'];
  if (tokens >= 1e8) return [(tokens / 1e8).toFixed(1), '亿'];
  return tokens >= 1e4 ? [comma(tokens / 1e4), '万'] : [comma(tokens), '个'];
}
export const money = (n) => (n >= 10 || n === 0 ? comma(n) : n >= 1 ? n.toFixed(1) : '不到 1');

function shareText(paid, pay) {
  if (paid === null) return '';
  if (!pay) return '标价还没公布';
  if (paid === 0) return '一分没发';
  if (paid >= pay) return '老板发多了';
  const p = (paid / pay) * 100;
  return p < 0.1 ? '只发了一点点' : `只发了 ${num(`${p < 10 ? p.toFixed(1) : Math.min(99, Math.round(p))}%`, 'font-size:1.42em')}`;
}

/** 明细表最多八行：前七名单列，后面的合成一行「临时工」 */
function rows(staff, pay) {
  if (staff.length <= TOP + 1) return staff.map((s) => ({ ...s, label: s.unpriced && !s.pay ? '没有标价' : money(s.pay) }));
  const top = staff.slice(0, TOP).map((s) => ({ ...s, label: s.unpriced && !s.pay ? '没有标价' : money(s.pay) })); const rest = staff.slice(TOP);
  const real = rest.reduce((n, s) => n + s.pay, 0); const left = real >= 10 ? Math.max(0, Math.round(pay) - top.reduce((n, s) => n + Math.round(s.pay), 0)) : real; // 大数按四舍五入后的补齐，加起来正好等于合计
  return [...top, { name: `临时工 ${rest.length} 名`, pay: left, label: !real && rest.every((s) => s.unpriced) ? '没有标价' : money(left), tokens: rest.reduce((n, s) => n + s.tokens, 0) }];
}

function tally(d) {
  const w = d.work;
  if (!w.messages) return [['员工', d.bill.staff.length, '名'], ['出勤', w.activeDays, '天'], ['周末派活', w.weekendDays, '天'], ['连续上班', w.streak.days, '天']];
  const said = [d.clean ? ['夸了', w.praise, '次'] : ['骂了', w.swears, '次'], ['谢了', w.thanks, '次']];
  return d.talk.files ? [...said, ['打断', d.talk.interrupts, '次'], ['AI 认错', d.talk.sorries, '次']] : [...said, ['派活', w.messages, '次'], ['深夜派活', w.night, '次']];
}

function attendance(d) {
  const w = d.work; const list = [['出勤', `${num(w.activeDays)} 天`], [w.weekendDays ? '周末也没歇着' : '周末派活', `${num(w.weekendDays)} 天`]];
  if (w.messages) list.push(['深夜派活', `${num(comma(w.night))} 次`]);
  if (w.latest) list.push(['最晚下班', num(w.latest.time.replace(/^0/, ''))]);
  else if (w.busiest) list.push(['最忙一天', `${num(comma(w.busiest.times))} 次`]);
  return list;
}

/** 每天的深浅，0 到 1。拿第 97 百分位当满格，免得某一天特别多，别的日子都看不见。只查得到 token、没有派活记录的日子也亮一小点，和出勤天数对得上 */
function heat(d) {
  const days = Object.keys(d.work.byDay).length > 5 ? d.work.byDay : d.bill.byDay; const sorted = Object.values(days).sort((a, b) => a - b);
  const full = sorted[Math.floor((sorted.length - 1) * 0.97)] || 1;
  return { ...Object.fromEntries(Object.keys(d.bill.byDay).map((k) => [k, 0.12])), ...Object.fromEntries(Object.entries(days).map(([k, v]) => [k, Math.min(1, v / full)])) };
}

export function view(d) {
  const { staff, pay, tokens } = d.bill; const w = d.work; const paid = d.paid ?? null; const [size, unit] = amount(tokens); const phrase = w.phrases[0];
  const part = d.coverage.tokenDays < d.coverage.activeDays * 0.9 ? `，只含有记录的 ${d.coverage.tokenDays} 天` : ''; // 旧账被清过的要说清楚
  return {
    year: d.year, madeAt: d.madeAt, repo: d.repo, staff, rows: rows(staff, pay), best: esc(staff[0].name), count: staff.length,
    pay, payText: money(pay), paid, share: paid === null || !pay ? null : paid / pay, paidText: paid === null ? '老板没说' : money(paid), shareText: shareText(paid, pay),
    stamp: paid === null ? '待发' : paid ? '已发' : '白嫖',
    basis: `${d.demo ? '虚构示例，' : ''}按 API 标准价折算`, part,
    work: `${num(size)} ${unit} token`, days: `${num(w.activeDays)} 天${w.streak.days > 1 ? `，连续 ${num(w.streak.days)} 天` : ''}`,
    pet: phrase ? ['口头禅', `<span class="q">「${esc(phrase.text)}」</span>`, `${num(comma(phrase.times))} 次`] : w.messages ? ['派活', `${num(comma(w.messages))} 次`, ''] : ['员工', `${num(staff.length)} 名`, ''],
    pets: w.phrases.slice(0, 3).map((p) => `「${esc(p.text)}」${comma(p.times)} 次`).join('、'),
    streak: w.streak.days, tally: tally(d), attendance: attendance(d), heat: heat(d),
  };
}

/** 一年里已经过去的每一天：[第几个月, 几号, 深浅] */
export function calendar({ year, madeAt, heat: h }) {
  const out = []; const two = (n) => String(n).padStart(2, '0');
  for (let m = 1; m <= 12; m++) for (let k = 1; k <= new Date(year, m, 0).getDate(); k++) { const day = `${year}-${two(m)}-${two(k)}`; if (day <= madeAt) out.push([m - 1, k - 1, h[day] ?? 0]); }
  return out;
}

/** 「骂完说继续型老板」拆成「骂完说继续」和「型老板」 */
export function splitBoss(text) {
  const m = text.match(/^(.+?)([型派]?老板)$/u); const all = [...text];
  return m ? [m[1], m[2]] : [all.slice(0, Math.ceil(all.length / 2)).join(''), all.slice(Math.ceil(all.length / 2)).join('')];
}
/** 员工申请那半句：问句带问号，别的带句号 */
/** 吐槽那半句不许断行，免得最后一个字单独掉下去 */
export const keep = (text) => `<span style="white-space:nowrap">${esc(text)}。</span>`;
export const asking = (text) => `${esc(text)}${/[？?！!。]$/u.test(text) ? '' : /[吗呢吧]$/u.test(text) ? '？' : '。'}`;

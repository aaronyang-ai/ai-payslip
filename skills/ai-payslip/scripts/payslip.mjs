#!/usr/bin/env node
// 用法：node payslip.mjs [collect|render] [--year 2026] [--paid 2400] [--style 毛毡] [--copy 文案.json] [--out 目录]
// 不写子命令就是先算账再出图；render 直接用上一次 collect 的结果
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { collect } from './collect.mjs';
import { render } from './render.mjs';
import { checkCopy, trendFor } from './lib/copy.mjs';
import { tell } from './lib/traits.mjs';
import { MASKED } from './lib/habits.mjs';
import { readStyle, STYLES } from './look/pick.mjs';

const REPO = 'github.com/aaronyang-ai/ai-payslip';
const now = new Date();
const { values: opt, positionals } = parseArgs({
  allowPositionals: true,
  options: { year: { type: 'string' }, paid: { type: 'string' }, copy: { type: 'string' }, out: { type: 'string' }, style: { type: 'string' }, 'grok-csv': { type: 'string', multiple: true }, demo: { type: 'boolean' }, clean: { type: 'boolean' }, 'no-phrases': { type: 'boolean' } },
});
const year = Number(opt.year ?? (now.getMonth() === 0 ? now.getFullYear() - 1 : now.getFullYear()));
const out = path.resolve((opt.out ?? path.join(os.homedir(), 'AI工资条', opt.demo ? '示例' : String(year))).replace(/^~(?=$|[\\/])/, os.homedir()));
const store = path.join(out, '汇总数字.json');

/** 给 AI 看的只有汇总数字：没有对话、项目名、路径，也没有具体哪天几点 */
function brief(d) {
  const { byDay: _a, hours: _b, latest: _c, streak, busiest, swears, ...rest } = d.work;
  const work = d.clean ? rest : { ...rest, swears };
  return { 年份: d.year, 最突出的几点: tell(d), 分到的流行梗: trendFor(d), 应发工资美元: Math.round(d.bill.pay), token总量: d.bill.tokens, 员工: d.bill.staff.slice(0, 8).map(({ name, tokens, pay }) => ({ name, tokens, pay: Math.round(pay) })), 员工总数: d.bill.staff.length, 考勤和口头禅: { ...work, 最长连续天数: streak.days, 最忙一天派活次数: busiest?.times ?? 0 }, 打断AI次数: d.talk.interrupts, AI认错次数: d.talk.sorries, token账本: `出勤 ${d.coverage.activeDays} 天，其中 ${d.coverage.tokenDays} 天还查得到 token` };
}

const PRIVATE = { mode: 0o600 }; // 汇总文件只有本人能读
const tidy = (s) => s.replaceAll(os.homedir(), '~'); // 打印出来的路径不带用户名
/** 用户选了不露的内容，从算账那一步就拿掉：不存、不打印、不交给 AI、不写进梗里 */
const hide = (d) => ({ ...d, clean: !!(opt.clean || d.clean), bill: { ...d.bill, staff: d.bill.staff.map(({ id: _id, ...s }) => s) }, // 模型的原始编号可能带公司内部部署名，不留
  work: { ...d.work, ...(opt['no-phrases'] ? { phrases: [] } : {}), ...(opt.clean || d.clean ? { swears: 0, phrases: opt['no-phrases'] ? [] : d.work.phrases.filter((p) => !p.text.includes(MASKED)) } : {}) } });

async function runCollect() {
  if (opt.demo) throw new Error('--demo 只能和 render 一起用');
  const data = hide(await collect({ year, grok: opt['grok-csv'], log: (s) => console.error(s) }));
  fs.mkdirSync(out, { recursive: true });
  fs.writeFileSync(store, JSON.stringify(data), PRIVATE);
  fs.chmodSync(store, PRIVATE.mode); // 覆盖旧文件时权限不会自己变
  console.log(JSON.stringify(brief(data), null, 2));
}

function readCopy(file) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { throw new Error(`文案文件读不了，检查一下路径和 JSON 格式：${file}`); }
}

/** 选了不露的内容，已经写好的文案里也不能有。两个字的口头禅太常见，只拦带引号的 */
function guard(words, before, data) {
  const leak = opt['no-phrases'] && before.work.phrases.map((p) => p.text).find((t) => ([...t].length > 2 ? words.includes(t) : words.includes(`「${t}」`)));
  if (leak) throw new Error(`文案里还有口头禅「${leak}」，既然不想露出来，改掉再出图。`);
  if (data.clean && /骂|爆粗|脏话/.test(words)) throw new Error('选了 --clean，文案里就别再提骂人、爆粗，改掉再出图。');
}

async function runRender() {
  const file = opt.demo ? new URL('../assets/demo.json', import.meta.url) : store;
  const read = () => { const text = fs.readFileSync(file, 'utf8'); if (text.includes('<')) throw new Error('汇总数字.json 像是被改过，删掉它，重新跑一遍 collect。'); return JSON.parse(text); };
  if (!opt.demo && (opt['grok-csv'] || !fs.existsSync(file) || read().year !== year)) await runCollect(); // 目录里是别的年份、或者这次才说要算 Grok，就重新算
  const before = read(); const data = hide(before);
  const amount = opt.paid?.replace(/[$,\s]/g, ''); const paid = amount === undefined ? null : Number(amount || NaN);
  if (paid !== null && !(paid >= 0)) throw new Error('--paid 要填今年一共交了多少美元，只写数字，比如 --paid 2400');
  const style = opt.style === undefined ? null : readStyle(opt.style);
  if (opt.style !== undefined && !style) throw new Error('--style 只有三套：打印机、毛毡、海报，也可以写 random 随机来一套');
  const raw = opt.copy ? readCopy(opt.copy) : null; if (raw) guard(JSON.stringify(raw), before, data);
  const copy = checkCopy(raw, { ...data, paid }, style);
  if (!opt.demo && (opt.clean || opt['no-phrases'])) fs.writeFileSync(store, JSON.stringify(data), PRIVATE); // 中途才说不想露的，文案也查干净了，再把存下来的那份一起拿掉
  const r = await render({ ...data, paid, copy, repo: REPO }, out);
  if (!r.images.length) throw new Error(`图片没导出来（${r.reason}）。可以用浏览器打开这一页自己截图：${r.html} 。这一页里有你的全部数字，别发给别人，截完记得删。`);
  console.log(tidy([`工资条做好了，用的是「${STYLES[copy.style]}」这一套：`, ...r.images].join('\n')));
  const said = data.work.phrases.map((p) => `「${p.text}」`).join('');
  if (said) console.log(`图上会出现你的口头禅${said}，不想露出来就加 --no-phrases 重出一遍。`);
}

try {
  if (!Number.isInteger(year) || year < 2023 || year > 2100) throw new Error('--year 要填四位年份，比如 --year 2026');
  if (positionals.length > 1) throw new Error(`多出来的参数不认得：${positionals.slice(1).join(' ')}。Grok 账单有好几份的话，放进一个文件夹，把文件夹路径给 --grok-csv。`);
  const runAll = async () => { if (!opt.demo) await runCollect(); await runRender(); };
  await ({ all: runAll, collect: runCollect, render: runRender }[positionals[0] ?? 'all'] ?? (() => { throw new Error('只认得 collect 和 render 两个命令'); }))();
} catch (e) {
  console.error(tidy(`出错了：${e.message}`));
  process.exitCode = 1;
}

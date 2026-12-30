import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { mergeGrok, parseGrok, priceOf, readGrok, splitRow } from '../skills/ai-payslip/scripts/lib/grok.mjs';
import { summarize } from '../skills/ai-payslip/scripts/lib/bill.mjs';

const HEAD = 'Billing Item ID,Event Time,Product,Charge Category,Usage Type,Principal Type,Principal ID,Usage,Pricing Currency,Pricing Contracted,Model,User Email';
const row = (id, time, product, usage, model) => `${id},${time},${product},usage,included,user,user_x,"${JSON.stringify(usage).replace(/"/g, '""')}",USD,0,${model},a@b.com`;
const use = (input, output, cached, write = 0) => ({ 'cache-write-text-tokens': `${write}`, 'cached-prompt-text-tokens': `${cached}`, 'completion-text-tokens': `${output}`, 'prompt-text-tokens': `${input}` });
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} 不等于 ${b}`);

test('拆 CSV：引号里的逗号和双引号', () => assert.deepEqual(splitRow('a,"{""x"":""1"",""y"":2}",,b'), ['a', '{"x":"1","y":2}', '', 'b']));

test('Grok Build、Grok Bot 分开算，同一天同一个型号合起来', () => {
  const text = [HEAD, row('1', '2026-12-20T12:00:00.000Z', 'cursor', use(1000, 100, 10000), 'grok-4.7-xhigh'), row('2', '2026-12-20T12:05:00.000Z', 'cursor', use(1000, 100, 10000), 'grok-4.7-high'), row('3', '2026-12-20T12:06:00.000Z', 'grok-bot', use(4, 30, 239478, 398), 'grok-bot-default'), row('4', '2026-12-20T12:07:00.000Z', 'grok-bot', use(977, 117, 21504), 'grok-bot-cua'), ''].join('\n');
  const rows = parseGrok(text, 2026); assert.deepEqual(rows.map((r) => r.model), ['grok-4.7', 'grok-bot']);
  near(rows[0].cost, 2 * (1000 * 2 + 100 * 6 + 10000 * 0.5) / 1e6); assert.equal(rows[1].usage.cacheRead, 239478 + 21504);
  assert.deepEqual(summarize(rows).staff.map((s) => [s.name, s.vendor]), [['Grok Bot', 'grok'], ['Grok 4.7', 'grok']]);
});

test('单价：长上下文翻倍，Grok Bot 不翻倍，不认得的不编价', () => {
  const long = { input: 0, output: 0, cacheRead: 300000, cacheWrite: 0 };
  near(priceOf('grok-4.7', long), 0.3); near(priceOf('grok-bot-default', long), 0.15); near(priceOf('grok-bot-cua', { input: 977, output: 117, cacheRead: 21504, cacheWrite: 0 }), 0.00076588);
  near(priceOf('gemini-3.1-pro', long), 0.12); for (const m of ['新模型', '', 'grok-4.70', 'grok-code-unknown']) assert.equal(priceOf(m, long), null, m);
});

test('坏行、别的年份、重复的编号都不算；网页聊天的字段名不一样也认得', () => {
  const chat = row('9', '2026-12-20T12:00:00.000Z', 'grok-chat', { 'Cached prompt text tokens': '100', 'Completion text tokens': '20', 'Prompt text tokens': '3' }, 'grok-4.7');
  const text = `\uFEFF${[HEAD, chat, chat, row('8', '2025-06-01T12:00:00.000Z', 'cursor', use(1, 1, 1), 'grok-4.7'), '半行,2026-12', row('7', '不是时间', 'cursor', use(1, 1, 1), 'grok-4.7')].join('\r\n')}`;
  const rows = parseGrok(text, 2026); assert.equal(rows.length, 1); assert.deepEqual(rows[0].usage, { input: 3, output: 20, cacheRead: 100, cacheWrite: 0 });
  const blank = parseGrok([HEAD, row('', '2026-12-20T12:00:00.000Z', 'cursor', use(200, 0, 0), 'grok-4.7'), row('', '2026-12-20T13:00:00.000Z', 'cursor', use(500, 0, 0), 'grok-4.7')].join('\n'), 2026); assert.equal(blank[0].usage.input, 700); // 没有编号的不当重复
  const count = { used: 0, bad: 0 }; parseGrok(text, 2026, new Set(), count); assert.deepEqual(count, { used: 1, bad: 2 });
  assert.throws(() => parseGrok('a,b,c\n1,2,3', 2026), /Export CSV/);
});

test('能读一个文件夹，重叠的账单不重复算，结果里没有邮箱', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'grok 账单-')); const line = (id, d) => row(id, `2026-12-${d}T12:00:00.000Z`, 'cursor', use(10, 1, 0), 'grok-4.7');
  fs.writeFileSync(path.join(dir, 'a.csv'), [HEAD, line('1', '10'), line('2', '11')].join('\n')); fs.writeFileSync(path.join(dir, 'b.CSV'), [HEAD, line('2', '11'), line('3', '12')].join('\n')); fs.writeFileSync(path.join(dir, '别的.txt'), 'x');
  const rows = readGrok([dir], 2026); fs.rmSync(dir, { recursive: true }); assert.equal(rows.length, 3); assert.doesNotMatch(JSON.stringify(rows), /@|user_/);
  assert.throws(() => readGrok(['/没有/这个.csv'], 2026), /打不开/);
});

test('官网账单里有写代码用量的那几天，本机的 Grok 记录让位；只有 Grok Bot 的日子照算', () => {
  const local = [{ date: '2026-12-10', agent: 'grok', model: 'grok-4.7' }, { date: '2026-11-01', agent: 'grok', model: 'grok-4.7' }, { date: '2026-12-10', agent: 'claude', model: 'x' }]; const day = '2026-12-10';
  assert.deepEqual(mergeGrok(local, [{ date: day, agent: 'grok-web', coding: true }]).map((r) => `${r.agent} ${r.date}`), ['grok 2026-11-01', 'claude 2026-12-10', 'grok-web 2026-12-10']);
  assert.equal(mergeGrok(local, [{ date: day, agent: 'grok-web', coding: false }]).length, 4);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { prettyModel, vendorOf } from '../skills/ai-payslip/scripts/lib/names.mjs';
import { flatten, summarize, runCcusage } from '../skills/ai-payslip/scripts/lib/bill.mjs';
import { topPhrases, maskSwear, longestStreak, habits, readHistory } from '../skills/ai-payslip/scripts/lib/habits.mjs';
import { listJsonl } from '../skills/ai-payslip/scripts/lib/transcripts.mjs';

const m = (modelName, i, o, r, w, cost, extra = {}) => ({ modelName, inputTokens: i, outputTokens: o, cacheReadTokens: r, cacheCreationTokens: w, cost, ...extra });
const day = (period, agent, ...modelBreakdowns) => ({ period, agents: [{ agent, modelBreakdowns }] });

test('模型名好读，也认得出东家', () => {
  assert.equal(prettyModel('claude-opus-5-5'), 'Claude Opus 5.5');
  assert.equal(prettyModel('claude-haiku-4-5-20251001'), 'Claude Haiku 4.5');
  assert.equal(prettyModel('gpt-6.3-astra'), 'GPT-6.3 Astra');
  assert.equal(prettyModel('claude-opus-4-6[1m]'), 'Claude Opus 4.6');
  assert.equal(prettyModel('gemini-4-neon'), 'Gemini 4 Neon');
  assert.equal(prettyModel('openrouter/moonshotai/kimi-k3.5'), 'Kimi K3.5');
  assert.equal(vendorOf('gpt-6.3-astra'), 'chatgpt');
  assert.equal(vendorOf('glm-6'), 'other');
});

test('公司自己起的部署名不会露出来', () => {
  assert.equal(prettyModel('tenant-a/client-x-qa'), '自定义模型');
  assert.equal(prettyModel('acme-prod-gpt-5.5-finance'), 'GPT-5.5');
  for (const id of ['gpt.clientname', 'gpt.内部项目', 'gpt.project/branch', 'gpt-ab123']) assert.equal(prettyModel(id), 'GPT', id);
  assert.equal(prettyModel('gpt-5.5-ab123'), 'GPT-5.5');
  assert.equal(prettyModel('qwen4-coder-480b'), 'Qwen4 Coder 480b');
});

test('汇总按工资排序，没有标价的单独标出来', () => {
  const rows = flatten([day('2026-05-01', 'claude', m('claude-opus-5-5', 1, 2, 3, 4, 5)), day('2026-05-02', 'codex', m('gpt-6.3-astra', 10, 0, 0, 0, 9)), day('2026-05-02', 'x', m('mystery', 7, 0, 0, 0, 0, { missingPricing: true }))]);
  const s = summarize(rows);
  assert.equal(s.tokens, 27);
  assert.equal(s.pay, 14);
  assert.deepEqual(s.staff.map((x) => x.id), ['gpt-6.3-astra', 'claude-opus-5-5', 'mystery']);
  assert.equal(s.staff[2].unpriced, true);
  assert.equal(s.byDay['2026-05-02'], 17);
});

const say = (text, ...days) => days.map((day) => ({ text, day }));

test('口头禅合并标点不同的写法，次数和天数都够才算', () => {
  const p = topPhrases([...say('继续', 1, 2, 3, 4), ...say('继续。', 5, 6), ...say('改好了，再看看', 1, 2, 3), ...say('改好了。再看看', 3, 4), ...say('某某的工资', 1, 1, 1, 1, 1, 1), ...say('好的', 1, 2, 3)]);
  assert.deepEqual(p, [{ text: '继续', times: 6 }, { text: '改好了，再看看', times: 5 }]);
});

test('像密码、编号、代号的内容和命令一律不收', () => {
  const risky = ['Qx7#pa9', 'sk-abcdefghijk', '123456', '项目X9', '/clear', '[Image #1]', 'user@example.com', 'ExampleKey', 'Demo.Word', 'swordfish', 'exit', '!ls'];
  assert.deepEqual(topPhrases(risky.flatMap((t) => say(t, 1, 2, 3, 4, 5, 6))), []);
});

test('脏话打码', () => {
  assert.equal(maskSwear('他妈的'), '他＊＊');
  assert.equal(maskSwear('继续'), '继续');
});

test('连续天数跨月也对，断开就重新数', () => {
  assert.deepEqual(longestStreak(['2026-01-30', '2026-01-31', '2026-02-01', '2026-02-05']), { days: 3, from: '2026-01-30', to: '2026-02-01' });
  assert.equal(longestStreak([]).days, 0);
});

test('考勤只数今年，最晚下班取凌晨五点前最晚的一次', () => {
  const at = (s, text = '继续') => ({ at: new Date(s), text, session: 'a' });
  const h = habits([at('2025-12-31T10:00:00'), at('2026-03-01T03:20:00', '谢谢'), at('2026-03-01T23:50:00'), at('2026-03-02T01:00:00', '他妈的')], 2026, ['2026-03-05']);
  assert.equal(h.messages, 3);
  assert.equal(h.activeDays, 3);
  assert.deepEqual(h.latest, { date: '2026-03-01', time: '03:20' });
  assert.equal(h.night, 3);
  assert.equal(h.thanks, 1);
  assert.equal(h.swears, 1);
});

test('坏记录不拖垮整次运行，项目目录里的假 ccusage 不会被执行', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'payslip-test-'));
  try {
    const history = path.join(dir, 'history.jsonl');
    fs.writeFileSync(history, 'null\n3\n{"timestamp":1767200000000,"display":"继续"}\n半行');
    assert.equal(readHistory([history]).length, 1);
    fs.symlinkSync(path.join(dir, '不存在'), path.join(dir, 'a.jsonl'));
    assert.deepEqual(listJsonl(dir).map((f) => path.basename(f.path)), ['history.jsonl']);
    const code = path.join(dir, 'probe.mjs'); const win = process.platform === 'win32'; const probe = win ? path.join(dir, 'probe.cmd') : code;
    fs.writeFileSync(code, '#!/usr/bin/env node\nconsole.log(JSON.stringify({ daily: [], cwd: process.cwd() }))');
    if (win) fs.writeFileSync(probe, '@node "%~dp0probe.mjs"\r\n'); else fs.chmodSync(probe, 0o755);
    process.env.CCUSAGE_BIN = probe;
    assert.match(runCcusage(2026).cwd, /payslip-npx-/);
  } finally { delete process.env.CCUSAGE_BIN; fs.rmSync(dir, { recursive: true, force: true }); }
});

test('说妈妈不算爆粗，真爆粗照数', () => {
  const at = new Date(2026, 5, 1); const swears = (text) => habits([{ at, text }], 2026).swears;
  for (const t of ['我妈的手机坏了', '她妈妈生日送什么', '他妈妈是老师', 'smooth stupidity']) assert.equal(swears(t), 0, t);
  for (const t of ['你他妈在干嘛', '妈的又错了', 'this is stupid']) assert.equal(swears(t), 1, t);
});

test('同一个模型的几种编号只算一名员工，自定义模型各算各的', () => {
  const { staff, pay } = summarize(flatten([day('2026-05-01', 'claude', m('claude-opus-4-6', 10, 1, 0, 0, 5), m('claude-opus-4-6[1m]', 10, 1, 0, 0, 3), m('acme-x', 1, 1, 0, 0, 1), m('foo-y', 1, 1, 0, 0, 1))]));
  assert.deepEqual(staff.map((s) => [s.name, s.pay]), [['Claude Opus 4.6', 8], ['自定义模型', 1], ['自定义模型', 1]]); assert.equal(pay, 10);
});

test('脏话口头禅打码，但不算进骂人次数', () => {
  assert.equal(maskSwear('卧槽'), '卧＊'); assert.equal(habits([{ at: new Date(2026, 5, 1), text: '卧槽' }], 2026).swears, 0);
});

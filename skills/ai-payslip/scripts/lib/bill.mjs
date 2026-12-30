// 账单：token 和 API 标准价交给 ccusage 算，这里只汇总。
// 不用 Claude Code 的 stats-cache.json 补旧账：它把同一次回复的多行重复相加，实测虚高约 1.8 倍
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { prettyModel, vendorOf } from './names.mjs';

const CCUSAGE = 'ccusage@20.1.7'; // 锁定版本，升级前先核对结果
// 统一按标准速度的 API 标价算，不加 Fast、优先档的钱；同时不受用户自己的 ccusage 配置影响
const CONFIG = fileURLToPath(new URL('../../assets/ccusage.json', import.meta.url));
const WIN = process.platform === 'win32';
const TYPES = ['input', 'output', 'cacheRead', 'cacheWrite'];
const total = (t) => TYPES.reduce((n, k) => n + t[k], 0);
const zero = () => ({ input: 0, output: 0, cacheRead: 0, cacheWrite: 0 });
const addTo = (a, b) => Object.fromEntries(TYPES.map((k) => [k, a[k] + b[k]]));

/** 在新建的空目录里跑：当前目录可能是别人给的项目，里面的假 ccusage、.npmrc 会被 npx 优先采用 */
function inCleanDir(run) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'payslip-npx-'));
  try { fs.writeFileSync(path.join(dir, 'package.json'), '{}'); return run(dir); } finally { try { fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch { /* 空目录，留着也没关系 */ } }
}

/** 写成 ~/ 或相对路径的都补全 */
export const fullPath = (p) => path.resolve(p.replace(/^~(?=$|[\\/])/, os.homedir()));

function parseReport(stdout) {
  try { return JSON.parse(stdout); } catch { throw new Error('ccusage 给的结果读不懂，隔一会儿再试一次。'); } // 原文可能带项目名，不打印
}

export function runCcusage(year) {
  const args = ['--sections', 'daily', '--by-agent', '--since', `${year}-01-01`, '--until', `${year}-12-31`, '--json', '--config', WIN ? `"${CONFIG}"` : CONFIG];
  const env = { ...process.env, CCUSAGE_TELEMETRY_DISABLED: '1', DO_NOT_TRACK: '1' };
  for (const k of ['CLAUDE_CONFIG_DIR', 'CODEX_HOME']) if (env[k]) env[k] = env[k].split(',').map((p) => p.trim()).filter(Boolean).map(fullPath).join(','); // 换了工作目录，相对路径要先补全
  const tries = process.env.CCUSAGE_BIN
    ? [[process.env.CCUSAGE_BIN, args]]
    : [['npx', ['-y', CCUSAGE, ...args]], ['bunx', [CCUSAGE, ...args]]];
  const errors = [];
  for (const [cmd, argv] of tries) {
    const r = inCleanDir((cwd) => spawnSync(cmd, argv, { cwd, env, encoding: 'utf8', maxBuffer: 1 << 30, shell: WIN }));
    if (r.status === 0) return parseReport(r.stdout);
    errors.push(`${cmd}: ${(r.error?.message || r.stderr || '').trim().split('\n').slice(-2).join(' ')}`);
  }
  throw new Error(`ccusage 没跑起来。\n${errors.join('\n').replaceAll(os.homedir(), '~')}`); // 报错里不带用户名
}

const readUsage = (m) => ({
  input: m.inputTokens || 0, output: m.outputTokens || 0,
  cacheRead: m.cacheReadTokens || 0, cacheWrite: m.cacheCreationTokens || 0,
});

/** ccusage 的按天明细摊平成一行一个「日期 + 工具 + 模型」 */
export function flatten(daily = []) {
  return daily.flatMap((day) => (day.agents || []).flatMap((a) => (a.modelBreakdowns || []).map((m) => ({
    date: day.period, agent: a.agent, model: m.modelName, usage: readUsage(m),
    cost: m.cost || 0, unpriced: !!m.missingPricing,
  }))));
}

export function summarize(rows) {
  const models = new Map();
  for (const r of rows) {
    if (!r.model || r.model === '<synthetic>') continue;
    const prev = models.get(r.model) || { usage: zero(), cost: 0, unpriced: false };
    models.set(r.model, { usage: addTo(prev.usage, r.usage), cost: prev.cost + r.cost, unpriced: prev.unpriced || r.unpriced });
  }
  // 同一个模型的几种编号（比如带 [1m] 的长上下文版）算同一名员工；认不出来的自定义模型各算各的
  const people = new Map();
  for (const [id, m] of models) {
    const name = prettyModel(id); const key = name === '自定义模型' ? id : name; const prev = people.get(key);
    people.set(key, prev ? { ...prev, usage: addTo(prev.usage, m.usage), cost: prev.cost + m.cost, unpriced: prev.unpriced || m.unpriced } : { ...m, id });
  }
  const staff = [...people.values()].map(({ id, ...m }) => ({
    id, name: prettyModel(id), vendor: vendorOf(id), tokens: total(m.usage), output: m.usage.output,
    pay: Math.round(m.cost * 100) / 100, unpriced: m.unpriced,
  })).sort((a, b) => b.pay - a.pay || b.tokens - a.tokens);
  const usage = [...models.values()].reduce((s, m) => addTo(s, m.usage), zero());
  const byDay = {};
  for (const r of rows) byDay[r.date] = (byDay[r.date] || 0) + total(r.usage);
  return {
    tokens: total(usage), usage, pay: staff.reduce((n, s) => n + s.pay, 0), staff, byDay,
    cacheShare: total(usage) ? usage.cacheRead / total(usage) : 0,
  };
}

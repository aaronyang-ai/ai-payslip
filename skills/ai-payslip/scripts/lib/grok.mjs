// 可选：把 grok.com 导出的账单也算进来。Grok Build、Grok Bot 的用量记在官网，本机没有，ccusage 读不到
import fs from 'node:fs';
import path from 'node:path';
import { dayKey } from './habits.mjs';

const LONG = 200000;
// 美元每百万 token：[输入, 输出, 缓存读取]，写缓存按输入价。第二组是单次输入超过 20 万 token 时的价。型号要对得上才算，不认得的标成没有标价
// Grok Bot 没有公开标价，前两行是照官网 2026 年 12 月的扣费记录推出来的；其余是公开的 API 标准价
const PRICES = [
  [/^grok-bot-cua$/, [0.2, 1.2, 0.02]],
  [/^grok-bot(-.+)?$/, [2, 6, 0.5]],
  [/^grok-4\.[67]$/, [2, 6, 0.5], [4, 12, 1]],
  [/^(grok-4\.5|grok-build-latest)$/, [2, 6, 0.3], [4, 12, 0.6]],
  [/^(grok-4\.3|grok-4\.20(-(reasoning|non-reasoning|multi-agent))?)$/, [1.25, 2.5, 0.2], [2.5, 5, 0.4]],
  [/^(grok-build-0\.1|grok-code-fast-1)$/, [1, 2, 0.2], [2, 4, 0.4]],
  [/^gemini-3\.1-pro(-preview)?$/, [2, 12, 0.2], [4, 18, 0.4]],
  [/^gemini-2\.5-flash$/, [0.3, 2.5, 0.03]],
];
const NEED = { id: 'Billing Item ID', time: 'Event Time', product: 'Product', usage: 'Usage', model: 'Model' };

/** 拆一行 CSV，引号里的逗号不算分隔，两个引号算一个 */
export function splitRow(line) {
  const out = []; let cell = ''; let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (quoted) { if (c !== '"') cell += c; else if (line[i + 1] === '"') { cell += c; i++; } else quoted = false; } else if (c === '"') quoted = true; else if (c === ',') { out.push(cell); cell = ''; } else cell += c;
  }
  return [...out, cell];
}

/** 各个产品写的字段名不一样：cached-prompt-text-tokens、Cached prompt text tokens */
function readUsage(text) {
  const raw = Object.fromEntries(Object.entries(JSON.parse(text || '{}')).map(([k, v]) => [k.toLowerCase().replace(/\s+/g, '-'), Number(v) || 0]));
  return { input: raw['prompt-text-tokens'] || 0, output: raw['completion-text-tokens'] || 0, cacheRead: raw['cached-prompt-text-tokens'] || 0, cacheWrite: raw['cache-write-text-tokens'] || 0 };
}

export function priceOf(model, u) {
  const hit = PRICES.find(([re]) => re.test(model)); if (!hit) return null;
  const [, short, long = short] = hit; const [input, output, cached] = u.input + u.cacheRead + u.cacheWrite > LONG ? long : short;
  return ((u.input + u.cacheWrite) * input + u.output * output + u.cacheRead * cached) / 1e6;
}

/** 产品和型号合成一个名字：Grok Bot 里各种内部型号都算 Grok Bot，别的去掉推理档位 */
function nameOf(product, model) {
  const raw = (model || '').toLowerCase().replace(/^cursor-/, '').replace(/-(low|medium|high|xhigh)(-fast)?$/, '');
  if (product === 'grok-bot' && /^(grok-bot.*|other|)$/.test(raw)) return ['grok-bot', raw.startsWith('grok-bot') ? raw : 'grok-bot'];
  return [raw || 'grok', raw];
}

/** 只用编号（去重）、时间、产品、用量、型号这五列，账号和邮箱那几列不留。count 记下用了几条、跳过几条 */
export function parseGrok(text, year, seen = new Set(), count = { used: 0, bad: 0 }) {
  const [first, ...lines] = text.replace(/^\uFEFF/, '').split(/\r?\n/); const header = splitRow(first); const at = Object.fromEntries(Object.entries(NEED).map(([k, name]) => [k, header.indexOf(name)]));
  if (Object.values(at).includes(-1)) throw new Error('这不像 grok.com 导出的账单，请在 grok.com/dashboard/usage 点 Export CSV 重新导出。');
  const sum = new Map();
  for (const line of lines) {
    if (!line) continue;
    const cells = splitRow(line); const when = new Date(cells[at.time]); const id = cells[at.id];
    if (cells.length < header.length || Number.isNaN(when.getTime())) { count.bad++; continue; } // 半行、坏行
    if (when.getFullYear() !== year || (id && seen.has(id))) continue;
    let usage; try { usage = readUsage(cells[at.usage]); } catch { count.bad++; continue; }
    if (id) seen.add(id);
    count.used++;
    const product = cells[at.product]; const [model, priced] = nameOf(product, cells[at.model]); const cost = priceOf(priced, usage); const date = dayKey(when); const key = `${date}|${model}`;
    const old = sum.get(key) ?? { date, agent: 'grok-web', model, usage: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 }, cost: 0, unpriced: false, coding: false };
    sum.set(key, { ...old, usage: Object.fromEntries(Object.entries(old.usage).map(([k, v]) => [k, v + usage[k]])), cost: old.cost + (cost ?? 0), unpriced: old.unpriced || cost === null, coding: old.coding || !['grok-bot', 'grok-chat'].includes(product) });
  }
  return [...sum.values()];
}

const listCsv = (p) => (fs.statSync(p).isDirectory() ? fs.readdirSync(p).filter((f) => /\.csv$/i.test(f)).map((f) => path.join(p, f)) : [p]);

/** files 可以是几个文件，也可以是放着几个 CSV 的文件夹。几份账单日期有重叠也不会重复算 */
export function readGrok(files, year, log = () => {}) {
  const seen = new Set(); const count = { used: 0, bad: 0 }; let all;
  try { all = files.flatMap(listCsv); } catch { throw new Error(`Grok 账单打不开，检查一下路径：${files.join('、')}`); }
  if (!all.length) throw new Error('那个文件夹里没有 CSV 文件。');
  const rows = all.flatMap((f) => { try { return parseGrok(fs.readFileSync(f, 'utf8'), year, seen, count); } catch (e) { throw new Error(`${path.basename(f)}：${e.message}`); } });
  log(`Grok 账单读了 ${all.length} 份，${year} 年的有 ${count.used} 条${count.bad ? `，读不懂跳过了 ${count.bad} 条` : ''}。`);
  return rows;
}

/** Grok Build 命令行版在本机也留记录。官网账单里有写代码用量的那几天，只认官网的，免得算两遍；只有 Grok Bot 或聊天的日子，本机的照算 */
export function mergeGrok(rows, grok) {
  const days = new Set(grok.filter((r) => r.coding).map((r) => r.date));
  return [...rows.filter((r) => !(/^grok/i.test(r.agent ?? '') && days.has(r.date))), ...grok];
}

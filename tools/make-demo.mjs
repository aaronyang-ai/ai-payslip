// 示例数据就是这个脚本用固定随机数造出来的：一个晚睡晚起的虚构用户，和任何真人无关。
// 重造：node tools/make-demo.mjs，每次结果都一样
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { longestStreak } from '../skills/ai-payslip/scripts/lib/habits.mjs';

let s = 20260707; const R = () => { s = (s * 48271) % 2147483647; return s / 2147483647; };
const byDay = {}; const tokens = {}; const month = [0.35, 0.2, 0.5, 0.62, 0.7, 0.4, 0.86, 0.9, 0.55, 0.66, 0.5, 0.72];
for (let t = Date.UTC(2026, 0, 1); t <= Date.UTC(2026, 11, 28); t += 864e5) { const d = new Date(t); const iso = d.toISOString().slice(0, 10); const wd = d.getUTCDay(); const p = month[d.getUTCMonth()] + (wd === 0 || wd === 6 ? 0.16 : wd === 2 ? -0.22 : 0); if (R() < p) { byDay[iso] = 2 + Math.round(R() ** 2.2 * 58); tokens[iso] = R() * byDay[iso]; } }
const messages = Object.values(byDay).reduce((a, b) => a + b, 0);
const shape = [84, 61, 33, 12, 0, 0, 0, 0, 0, 0, 3, 17, 26, 48, 39, 22, 18, 31, 14, 37, 58, 79, 97, 113]; const sum = shape.reduce((a, b) => a + b, 0);
const hours = shape.map((x) => Math.floor(x / sum * messages)); hours[23] += messages - hours.reduce((a, b) => a + b, 0);
const staff = [['gpt-6.3-astra', 'GPT-6.3 Astra', 'chatgpt', 52e8, 2102.3], ['kimi-k3.5', 'Kimi K3.5', 'kimi', 39e8, 761.8], ['deepseek-v4-pro', 'DeepSeek V4 Pro', 'deepseek', 64e8, 684.1], ['claude-sonnet-5-6', 'Claude Sonnet 5.6', 'claude', 11e8, 168.2], ['gemini-4-neon', 'Gemini 4 Neon', 'gemini', 3e8, 100.6], ['glm-6', 'GLM-6', 'other', 2e8, 31.7]].map(([, name, vendor, t, pay]) => ({ name, vendor, tokens: t, output: 0, pay, unpriced: false }));
const total = staff.reduce((a, x) => a + x.tokens, 0); const w = Object.values(tokens).reduce((a, b) => a + b, 0);
const days = Object.keys(byDay); const busiest = Object.entries(byDay).sort((a, b) => b[1] - a[1])[0];
const split = days.map((d) => Math.round(tokens[d] / w * total)); split[0] += total - split.reduce((a, b) => a + b, 0); // 四舍五入的零头算在第一天
export const demo = { year: 2026, madeAt: '2026-12-28', demo: true,
  bill: { tokens: total, usage: {}, pay: Math.round(staff.reduce((a, x) => a + x.pay, 0) * 10) / 10, cacheShare: 0.88, staff, byDay: Object.fromEntries(days.map((d, i) => [d, split[i]])) },
  work: { messages, chars: messages * 37 + 611, sessions: 291, activeDays: days.length, streak: longestStreak(days), weekendDays: days.filter((d) => [0, 6].includes(new Date(`${d}T12:00:00`).getDay())).length, busiest: { date: busiest[0], times: busiest[1] }, hours, peakHour: hours.indexOf(Math.max(...hours)), night: hours[22] + hours[23] + hours.slice(0, 5).reduce((a, b) => a + b, 0), latest: { date: days.find((d) => d > '2026-07-10'), time: '03:36' }, thanks: 21, praise: 34, swears: 9, phrases: [{ text: '再来一版', times: 118 }, { text: '不对', times: 64 }, { text: '你再想想', times: 41 }], byDay },
  talk: { interrupts: 57, sorries: 136, files: 220 }, coverage: { from: days[0], tokenDays: days.length, activeDays: days.length } };
if (process.argv[1] === fileURLToPath(import.meta.url)) fs.writeFileSync(new URL('../skills/ai-payslip/assets/demo.json', import.meta.url), JSON.stringify(demo));

// 把账单、考勤、口头禅合成一份只有汇总数字的 JSON
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { runCcusage, flatten, summarize, fullPath } from './lib/bill.mjs';
import { dayKey, readHistory, habits } from './lib/habits.mjs';
import { scanTranscripts } from './lib/transcripts.mjs';
import { mergeGrok, readGrok } from './lib/grok.mjs';

const home = (...p) => path.join(os.homedir(), ...p);

export function claudeDirs() {
  const env = process.env.CLAUDE_CONFIG_DIR?.split(',').map((s) => s.trim()).filter(Boolean);
  return env?.length ? env.map(fullPath) : [home('.claude'), home('.config', 'claude')];
}

export async function collect({ year, grok = [], log = () => {} }) {
  const dirs = claudeDirs();
  const codex = process.env.CODEX_HOME ? fullPath(process.env.CODEX_HOME) : home('.codex');
  const web = grok.length ? readGrok(grok.map(fullPath), year, log) : []; // 先读它，路径写错了马上就能知道
  log('正在算账，记录多的话要等半分钟左右……');
  const [usage, talk] = await Promise.all([
    Promise.resolve().then(() => runCcusage(year)),
    scanTranscripts(dirs.map((d) => path.join(d, 'projects')), year),
  ]);
  const rows = mergeGrok(flatten(usage.daily), web);
  const bill = summarize(rows);
  const history = readHistory([...dirs.map((d) => path.join(d, 'history.jsonl')), path.join(codex, 'history.jsonl')]);
  const work = habits(history, year, Object.keys(bill.byDay));
  if (!bill.tokens) throw new Error(`没找到 ${year} 年的 token 记录，这张工资条开不出来。支持 Claude Code、Codex、反重力、Gemini CLI 等在电脑上留记录的工具，网页版和手机版的聊天统计不到。`);
  return {
    year, madeAt: dayKey(new Date()), bill, work, talk,
    coverage: { from: Object.keys(bill.byDay).sort()[0], tokenDays: Object.keys(bill.byDay).length, activeDays: work.activeDays },
  };
}

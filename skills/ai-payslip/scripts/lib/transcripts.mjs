// 扫 Claude Code 会话记录，只数两件事：你打断了它几次、它认了几次错。只记次数，不留正文
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { fileURLToPath } from 'node:url';

const CHUNK = 16 << 20;
const LONGEST = 128 << 10; // 对话正文一行很少超过这个数，更长的基本是工具输出，跳过能快好几倍
const STOP = Buffer.from('"text":"[Request interrupted by user');
const SORRY = [/你说得对|你说的对|是我的错|我的失误|抱歉|对不起/, /you're (absolutely )?right|my mistake|i apologi[sz]e|sorry/i];
const MARKS = ['你说得对', '你说的对', '是我的错', '我的失误', '抱歉', '对不起', "ou're right", "ou're absolutely right", 'y mistake', 'apologi', 'orry'].map((s) => Buffer.from(s));

export function listJsonl(dir) {
  const out = [];
  const walk = (d) => {
    let items;
    try { items = fs.readdirSync(d, { withFileTypes: true }); } catch { return; } // 目录不存在或没权限
    for (const e of items) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) walk(p);
      else if (e.name.endsWith('.jsonl')) { try { out.push({ path: p, real: fs.realpathSync(p), size: fs.statSync(p).size }); } catch { /* 断掉的链接或刚被清掉的文件，跳过 */ } }
    }
  };
  walk(dir);
  return out.sort((a, b) => b.size - a.size);
}

function readLine(line, year, hit) {
  if (line.length > LONGEST) return;
  const stop = line.includes(STOP);
  if (!stop && !MARKS.some((m) => line.includes(m))) return;
  let o;
  try { o = JSON.parse(line.toString('utf8')); } catch { return; }
  if (!o || typeof o !== 'object') return;
  if (new Date(o.timestamp).getFullYear() !== year || o.isSidechain) return; // 按本地时间算年份，和账单、考勤一致
  const text = Array.isArray(o.message?.content) ? o.message.content.filter((c) => c.type === 'text').map((c) => c.text).join('\n') : '';
  if (o.type === 'user' && text.startsWith('[Request interrupted by user')) hit('stop', o.uuid);
  if (o.type === 'assistant' && SORRY.some((re) => re.test(text))) hit('sorry', o.message.id || o.uuid);
}

export function scanFile(file, year, hit) {
  const fd = fs.openSync(file, 'r');
  try {
    let rest = Buffer.alloc(0);
    const buf = Buffer.allocUnsafe(CHUNK);
    for (let n = fs.readSync(fd, buf, 0, CHUNK, null); n > 0; n = fs.readSync(fd, buf, 0, CHUNK, null)) {
      const data = rest.length ? Buffer.concat([rest, buf.subarray(0, n)]) : buf.subarray(0, n);
      let from = 0;
      for (let end = data.indexOf(10, from); end >= 0; end = data.indexOf(10, from)) {
        readLine(data.subarray(from, end), year, hit);
        from = end + 1;
      }
      rest = Buffer.from(data.subarray(from));
    }
    if (rest.length) readLine(rest, year, hit);
  } finally { fs.closeSync(fd); }
}

export async function scanTranscripts(dirs, year) {
  const seen = new Set();
  const files = dirs.flatMap(listJsonl).filter(({ real }) => !seen.has(real) && seen.add(real));
  const found = { stop: new Set(), sorry: new Set() };
  if (!files.length) return { interrupts: 0, sorries: 0, files: 0 };
  const lanes = Array.from({ length: Math.min(6, Math.max(1, os.cpus().length - 2), files.length) }, () => []);
  files.forEach((f, i) => lanes[i % lanes.length].push(f.path));
  await Promise.all(lanes.map((lane) => new Promise((resolve, reject) => {
    const w = new Worker(fileURLToPath(import.meta.url), { workerData: { lane, year } });
    w.on('message', ({ kind, ids }) => ids.forEach((id) => found[kind].add(id)));
    w.on('error', reject);
    w.on('exit', resolve);
  })));
  return { interrupts: found.stop.size, sorries: found.sorry.size, files: files.length };
}

if (!isMainThread && workerData?.lane) {
  const ids = { stop: [], sorry: [] };
  for (const f of workerData.lane) {
    try { scanFile(f, workerData.year, (kind, id) => ids[kind].push(id)); } catch { /* 文件刚被清掉，跳过 */ }
  }
  for (const kind of Object.keys(ids)) parentPort.postMessage({ kind, ids: ids[kind] });
}

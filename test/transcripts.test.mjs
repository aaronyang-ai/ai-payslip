import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { scanTranscripts } from '../skills/ai-payslip/scripts/lib/transcripts.mjs';

test('数打断和认错：分叉出来的重复行只算一次，去年的、子智能体的、工具输出里的不算', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'payslip-'));
  const line = (type, uuid, text, more = {}) => JSON.stringify({ type, uuid, timestamp: '2026-05-01T12:00:00Z', message: { id: type === 'assistant' ? uuid : undefined, content: [{ type: 'text', text }] }, ...more });
  const a = [line('user', 'u1', '[Request interrupted by user]'), line('assistant', 'a1', '你说得对，我改。'), line('assistant', 'a2', '好的'), line('assistant', 'a3', '抱歉', { timestamp: '2025-01-01T00:00:00Z' }), line('assistant', 'a4', '抱歉', { isSidechain: true }), JSON.stringify({ type: 'user', uuid: 'u2', timestamp: '2026-05-01T12:00:00Z', message: { content: [{ type: 'tool_result', content: '抱歉' }] } })];
  fs.writeFileSync(path.join(dir, 'a.jsonl'), a.join('\n'));
  fs.writeFileSync(path.join(dir, 'b.jsonl'), `${a[0]}\n${a[1]}\n{"broken`);
  assert.deepEqual(await scanTranscripts([dir, path.join(dir, '没有这个目录')], 2026), { interrupts: 1, sorries: 1, files: 2 });
  fs.rmSync(dir, { recursive: true, force: true });
});

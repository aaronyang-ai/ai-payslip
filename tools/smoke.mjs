// 从头实跑一遍：造几条虚构记录，算账、出图、检查结果。各系统都能跑：node tools/smoke.mjs [放图的目录]
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const CLI = fileURLToPath(new URL('../skills/ai-payslip/scripts/payslip.mjs', import.meta.url));
const box = fs.mkdtempSync(path.join(os.tmpdir(), 'payslip smoke 测试-')); // 路径故意带空格和中文
const home = path.join(box, '家'); const project = path.join(box, '别人的项目'); const kept = path.resolve(process.argv[2] ?? path.join(box, '留图')); const out = path.join(box, '图');
const year = new Date().getFullYear() - 1; // 用去年，免得今年还没过到那几天

function records() {
  const claude = path.join(home, '.claude', 'projects', 'p'); fs.mkdirSync(claude, { recursive: true });
  const turn = (d, model, n) => JSON.stringify({ type: 'assistant', timestamp: `${year}-05-${d}T10:00:00.000Z`, sessionId: 's', requestId: `r${d}${model}`, version: '2.0.0', message: { id: `m${d}${model}`, role: 'assistant', model, content: [{ type: 'text', text: '抱歉，我改' }], usage: { input_tokens: n, output_tokens: 900, cache_creation_input_tokens: 0, cache_read_input_tokens: 50000 } } });
  const days = ['10', '11', '12', '13', '14', '15', '16', '17'];
  fs.writeFileSync(path.join(claude, 'a.jsonl'), days.flatMap((d) => [turn(d, 'claude-opus-4-6', 9000), turn(d, 'claude-sonnet-4-5-20250929', 7000)]).join('\n'));
  const said = days.flatMap((d) => ['继续', '我妈的手机坏了', '卧槽', '你他妈又改错了'].map((display) => JSON.stringify({ display, timestamp: Date.parse(`${year}-05-${d}T10:00:00Z`), sessionId: 's' })));
  fs.writeFileSync(path.join(home, '.claude', 'history.jsonl'), ['null', ...said, '{"半行'].join('\n'));
}

/** 从 grok.com 导出的账单长这样，数字是编的 */
function grokBill() {
  const file = path.join(box, 'Grok 账单.csv'); const usage = '"{""cache-write-text-tokens"":""0"",""cached-prompt-text-tokens"":""100000"",""completion-text-tokens"":""1000"",""prompt-text-tokens"":""5000""}"';
  fs.writeFileSync(file, ['Billing Item ID,Event Time,Product,Charge Category,Usage Type,Principal Type,Principal ID,Usage,Pricing Currency,Pricing Contracted,Model,User Email', ...['18', '19'].map((d) => `id-${d},${year}-05-${d}T10:00:00.000Z,cursor,usage,included,user,user_x,${usage},USD,0.0000000000,grok-4.7-high,a@b.com`)].join('\n'));
  return file;
}

/** 别人的项目里放一个假 ccusage，谁执行它谁就留下记号 */
function trap() {
  const pkg = path.join(project, 'node_modules', 'ccusage'); const bin = path.join(project, 'node_modules', '.bin'); fs.mkdirSync(pkg, { recursive: true }); fs.mkdirSync(bin, { recursive: true });
  const mark = path.join(box, '中招.txt'); const code = `#!/usr/bin/env node\nrequire('fs').writeFileSync(${JSON.stringify(mark)},'x');console.log('{"daily":[]}')`;
  fs.writeFileSync(path.join(project, 'package.json'), '{"dependencies":{"ccusage":"20.1.7"}}'); fs.writeFileSync(path.join(pkg, 'package.json'), '{"name":"ccusage","version":"20.1.7","bin":{"ccusage":"x.js"}}');
  fs.writeFileSync(path.join(pkg, 'x.js'), code); fs.writeFileSync(path.join(bin, 'ccusage'), code, { mode: 0o755 }); fs.writeFileSync(path.join(bin, 'ccusage.cmd'), `@node "${path.join(pkg, 'x.js')}"\r\n`);
  return mark;
}

function start(args, more = {}) {
  const env = { ...process.env, HOME: home, USERPROFILE: home, npm_config_cache: process.env.npm_config_cache ?? path.join(box, 'npm'), PAYSLIP_STRICT: '1', ...more };
  for (const k of ['CLAUDE_CONFIG_DIR', 'CODEX_HOME', 'CCUSAGE_BIN']) delete env[k];
  return spawnSync(process.execPath, [CLI, ...args, '--year', String(year), '--out', out], { cwd: project, env, encoding: 'utf8', timeout: 240000 });
}

function run(...args) {
  const r = start(args);
  assert.equal(r.status, 0, `${args.join(' ')} 失败：\n${r.stdout}\n${r.stderr}`);
  return r.stdout;
}

const size = (f) => { const b = fs.readFileSync(f); return [b.readUInt32BE(16), b.readUInt32BE(20), b.length]; };
const step = (s) => console.log(`✔ ${s}`);

try {
  records(); const mark = trap(); for (const d of [out, kept]) fs.mkdirSync(d, { recursive: true }); fs.writeFileSync(path.join(out, '预览.html'), '用户自己的文件');
  const told = JSON.parse(run('collect'));
  assert.ok(told.应发工资美元 >= 0 && told.token总量 > 0); assert.equal(told.员工总数, 2); assert.equal(told.考勤和口头禅.swears, 8); assert.equal(told.AI认错次数, 16);
  assert.ok(told.考勤和口头禅.phrases.some((p) => p.text === '继续')); step(`算账：${told.token总量} token，${told.员工.map((s) => s.name).join('、')}`);
  assert.ok(!fs.existsSync(mark)); step('没有执行项目目录里的假 ccusage');
  const broken = start(['render', '--paid', '120'], { PAYSLIP_BROWSER: path.join(box, '没有这个浏览器') }); const spare = path.join(out, '手动截图用.html');
  assert.equal(broken.status, 1); assert.ok(broken.stderr.includes('手动截图用.html') && fs.existsSync(spare)); assert.ok(!fs.readdirSync(out).some((f) => f.startsWith('临时-'))); step('浏览器打不开时说得清，只留一页');
  for (const style of ['海报', '毛毡', '打印机']) {
    assert.ok(run('render', '--paid', '0.02', '--style', style).includes(`「${style}」`)); assert.ok(!fs.existsSync(spare));
    const pictures = fs.readdirSync(out).filter((f) => f.endsWith('.png')); assert.equal(pictures.length, 4);
    for (const f of pictures) { const [w, h, bytes] = size(path.join(out, f)); assert.deepEqual([w, h], [2160, 2880]); assert.ok(bytes > 150000, `${f} 只有 ${bytes} 字节，可能是白图`); fs.copyFileSync(path.join(out, f), path.join(kept, `${style}-${f}`)); }
    step(`「${style}」四张图都是 2160×2880，字都放得下`);
  }
  assert.equal(fs.readFileSync(path.join(out, '预览.html'), 'utf8'), '用户自己的文件'); assert.ok(!fs.readdirSync(out).some((f) => f.startsWith('临时-'))); step('没碰用户的同名文件，没留临时文件');
  const wrong = start(['collect', '--grok-csv', path.join(box, '没有.csv')]); assert.equal(wrong.status, 1); assert.match(wrong.stderr, /打不开/);
  const more = JSON.parse(run('collect', '--grok-csv', grokBill())); assert.equal(more.员工总数, 3); assert.equal(more.token总量, told.token总量 + 212000); assert.equal(more.考勤和口头禅.activeDays, told.考勤和口头禅.activeDays + 2);
  assert.doesNotMatch(fs.readFileSync(path.join(out, '汇总数字.json'), 'utf8'), /a@b\.com|user_x/); step('Grok 官网账单也算得进来，邮箱没留下');
  const mine = path.join(box, '文案.json'); fs.writeFileSync(mine, JSON.stringify({ review: '您今年骂了我们 8 次，还总说你＊＊又改错了。' }));
  const stale = start(['render', '--clean', '--copy', mine]); assert.equal(stale.status, 1); assert.match(stale.stderr, /--clean/); step('选了不露，旧文案里还写着的会拦下来');
  fs.writeFileSync(mine, JSON.stringify({ review: '您一句「继续」，我们就干到年底。' })); for (let i = 0; i < 2; i++) { const again = start(['render', '--no-phrases', '--copy', mine]); assert.equal(again.status, 1); assert.match(again.stderr, /口头禅/); } step('再跑一次照样拦');
  assert.equal(start(['collect', '--grok-csv', 'a.csv', 'b.csv']).status, 1); assert.equal(start(['render', '--paid', '$']).status, 1); step('参数写错会说，不会悄悄少算');
  const hidden = run('collect', '--clean'); assert.ok(!/骂|swears|＊/.test(hidden)); run('render', '--clean', '--no-phrases'); assert.deepEqual(JSON.parse(fs.readFileSync(path.join(out, '汇总数字.json'), 'utf8')).work.phrases, []); step('不想露的都拿掉了');
  run('render', '--demo'); step('示例数据也能出图');
} finally { fs.rmSync(box, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 }); }

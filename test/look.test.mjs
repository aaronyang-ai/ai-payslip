import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildHtml, pages } from '../skills/ai-payslip/scripts/look/index.mjs';
import { amount, money, splitBoss, view } from '../skills/ai-payslip/scripts/look/view.mjs';
import { MOODS, posterFits, readStyle, STYLES } from '../skills/ai-payslip/scripts/look/pick.mjs';
import { checkCopy, defaultCopy } from '../skills/ai-payslip/scripts/lib/copy.mjs';
import { longest, people } from '../tools/people.mjs';
import { demo } from '../tools/make-demo.mjs';

const repo = 'github.com/aaronyang-ai/ai-payslip';
const draw = (d, raw, style) => pages({ ...d, repo, copy: checkCopy(raw, d, style) }).join('\n').replace(/base64,[^"]+/g, '');

test('各种老板、三套版面都排得出来，没有漏填的数', () => {
  for (const [name, { data, paid }] of Object.entries(people)) for (const style of Object.keys(STYLES)) {
    assert.doesNotMatch(draw({ ...data, paid }, name === '百万大户' ? longest : null, style), /undefined|NaN|Infinity|\bnull\b/, `${name} ${style}`);
  }
});

test('底图齐全：两套各四张，第一张还有四种表情', () => {
  for (const s of ['printer', 'felt']) for (const n of ['1', '2', '3', '4', ...Object.keys(MOODS).filter((m) => m !== 'broke').map((m) => `1-${m}`)]) assert.ok(fs.existsSync(new URL(`../skills/ai-payslip/assets/look/${s}-${n}.webp`, import.meta.url)), `${s}-${n}`);
});

test('页面不引用本机文件，也不联网', () => {
  const html = buildHtml({ ...demo, paid: 240, repo, copy: checkCopy(null, { ...demo, paid: 240 }, 'felt') }).replace(/base64,[^)"]+/g, '');
  assert.doesNotMatch(html, /file:|https?:|src="(?!data:)/);
});

test('文案里的尖括号当文字印出来，不会变成标签', () => {
  assert.doesNotMatch(draw({ ...demo, paid: 240 }, { crew: '<img src=x>', review: '<script>1</script>' }, 'poster'), /<img src=x|<script>/);
});

test('版面怎么定：命令行最大，其次 AI，再其次按特点抽', () => {
  const d = { ...demo, paid: 240 };
  assert.equal(checkCopy({ style: 'poster' }, d, 'felt').style, 'felt'); assert.equal(checkCopy({ style: '海报' }, d).style, 'poster');
  assert.equal(checkCopy({ style: 'poster' }, { ...demo, paid: null }).style === 'poster', false); assert.ok(STYLES[checkCopy({ style: '没有这套', mood: '也没有' }, d).style]);
  assert.equal(readStyle('毛毡'), 'felt'); assert.equal(readStyle('乱写'), null); assert.ok(STYLES[readStyle('random')]);
  assert.equal(posterFits({ ...demo, paid: demo.bill.pay * 0.1 }), true); assert.equal(posterFits({ ...demo, paid: demo.bill.pay }), false);
});

test('不同的人抽到不同的版面，三套都有人用', () => {
  const got = Array.from({ length: 240 }, (_, i) => defaultCopy({ ...demo, paid: 240, bill: { ...demo.bill, tokens: demo.bill.tokens + i * 7919 }, work: { ...demo.work, swears: i % 3 ? 900 : 0, night: i % 2 ? 2900 : 0, thanks: i % 5 ? 0 : 990 } }).style);
  for (const s of Object.keys(STYLES)) assert.ok(got.filter((x) => x === s).length > 20, `${s} 只有 ${got.filter((x) => x === s).length} 个`);
});

test('旧账被清过的，三套都会写明只算了几天', () => {
  const { data, paid } = people.旧账被清; for (const style of Object.keys(STYLES)) assert.match(draw({ ...data, paid }, null, style), /只含有记录的 31 天/);
});

test('没标价的临时工不会凭空有工资；考勤图上的点和出勤天数对得上', () => {
  const staff = Array.from({ length: 9 }, (_, i) => ({ name: `M${i}`, tokens: 1e8, pay: i < 7 ? 10.49 : 0, unpriced: i >= 7 })); const v = view({ ...demo, paid: 5, bill: { ...demo.bill, staff, pay: 73.43 } });
  assert.equal(v.rows.at(-1).label, '没有标价');
  const byDay = Object.fromEntries(Array.from({ length: 6 }, (_, i) => [`2026-03-0${i + 1}`, 5])); const lit = view({ ...demo, paid: 5, bill: { ...demo.bill, byDay: { '2026-03-07': 9 } }, work: { ...demo.work, byDay } }).heat; assert.equal(Object.keys(lit).length, 7);
});

test('不要口头禅时，第一张图也不会露出几点干活', () => {
  for (const style of Object.keys(STYLES)) assert.doesNotMatch(pages({ ...demo, paid: 240, repo, work: { ...demo.work, phrases: [] }, copy: checkCopy(null, { ...demo, paid: 240, work: { ...demo.work, phrases: [] } }, style) })[0].replace(/base64,[^"]+/g, ''), /几点/);
});

test('数字写法', () => {
  assert.deepEqual([amount(152.5e9), amount(3.2e8), amount(8.6e6)], [['1,525', '亿'], ['3.2', '亿'], ['860', '万']]);
  assert.deepEqual([money(67565.4), money(3.27), money(0.2), money(0)], ['67,565', '3.3', '不到 1', '0']);
  assert.deepEqual([splitBoss('骂完说继续型老板'), splitBoss('「继续」派老板')], [['骂完说继续', '型老板'], ['「继续」', '派老板']]);
});

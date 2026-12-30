import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { defaultCopy, checkCopy, trendFor, LIMIT } from '../skills/ai-payslip/scripts/lib/copy.mjs';
import { traits, tell } from '../skills/ai-payslip/scripts/lib/traits.mjs';
import { demo as made } from '../tools/make-demo.mjs';
import { PACKS, HEARTBURN, VERDICT } from '../skills/ai-payslip/scripts/lib/lines.mjs';

const demo = JSON.parse(fs.readFileSync(new URL('../skills/ai-payslip/assets/demo.json', import.meta.url)));
const len = (s) => [...s].length;
/** 从示例数据出发，只改几处，造出不同的人 */
const make = ({ work = {}, bill = {}, talk = {}, ...more } = {}) => ({ ...demo, ...more, work: { ...demo.work, swears: 0, thanks: 0, night: 0, weekendDays: 0, streak: { days: 5 }, phrases: [], ...work }, bill: { ...demo.bill, staff: demo.bill.staff.slice(0, 3), pay: 500, ...bill }, talk: { files: 1, interrupts: 0, sorries: 0, ...talk } });

test('找得出每个人最突出的一点', () => {
  const { messages } = demo.work;
  assert.equal(traits(make())[0].key, 'steady');
  assert.equal(traits(make({ work: { swears: messages * 0.1, thanks: 3 } }))[0].key, 'swears');
  assert.equal(traits(make({ work: { night: messages * 0.6 } }))[0].key, 'night');
  assert.equal(traits(make({ talk: { interrupts: messages * 0.1 } }))[0].key, 'stops');
  assert.equal(traits(make({ work: { activeDays: 12 } }))[0].key, 'light');
  assert.equal(traits(make({ paid: 10 }))[0].key, 'bargain');
  assert.match(tell(make({ work: { swears: messages * 0.1, thanks: 3 } }))[0], /^爱骂人/);
});

test('主梗跟着特点走，数字用本人的', () => {
  const c = defaultCopy(make({ talk: { interrupts: 777 } }));
  assert.ok(PACKS.stops.firm.includes(c.firm) && PACKS.stops.leave.includes(c.leave));
  assert.match(c.review, /777/);
});

test('不知道几点派活时，不编一个时间出来', () => {
  const d = make({ work: { messages: 0, peakHour: null } });
  assert.doesNotMatch(defaultCopy(d).review + tell(d).join(''), /\d+ 点|null/);
});

test('同一个人每次一样，不同的人大多不一样', () => {
  assert.deepEqual(defaultCopy(demo), defaultCopy(demo));
  const seen = new Set(Array.from({ length: 300 }, (_, i) => { const c = defaultCopy(make({ bill: { tokens: 1e9 + i * 7919, pay: 400 + i }, work: { swears: i % 3 ? 900 : 0, night: i % 2 ? 9000 : 0, chars: i * 31 } })); return Object.values(c).filter((v) => typeof v === 'string').join('|'); }));
  assert.ok(seen.size > 290, `只有 ${seen.size} 种`);
});

test('流行梗按人分开，不会都挤在同一个上', () => {
  const got = Array.from({ length: 200 }, (_, i) => trendFor(make({ bill: { tokens: 1e9 + i * 7919 } })));
  assert.equal(new Set(got).size, 10);
  assert.ok(Math.max(...[...new Set(got)].map((t) => got.filter((x) => x === t).length)) < 45);
});

test('备用梗的每一句都不超字数，也没有空的', () => {
  const people = [{ ...demo, paid: 600 }, make({ paid: 7, bill: { pay: 98765 }, work: { swears: 12345, thanks: 12345, night: 12345, weekendDays: 104, streak: { days: 365 }, activeDays: 365, phrases: [{ text: '再来一版', times: 1234 }] }, talk: { interrupts: 12345, sorries: 12345 } })];
  const check = (slot, list, d) => list.map((x) => (typeof x === 'function' ? x(d) : x)).filter(Boolean).forEach((t) => assert.ok(len(t) <= LIMIT[slot], `${slot} 太长：${t}`));
  for (const d of people) {
    for (const p of Object.values(PACKS)) {
      for (const slot of Object.keys(LIMIT)) if (p[slot]) check(slot, p[slot], d);
      for (const a of p.fact) for (const b of p.ask) assert.ok(len(a(d) + b) <= LIMIT.review, a(d) + b);
      assert.ok(p.leave.every((t) => t.split('/').length === 2) && p.badge.every((t) => t.split('，').length === 2));
    }
    check('bill', HEARTBURN, d); check('verdict', VERDICT, d);
  }
});

test('AI 写的照用，缺的补上，写错格式或超长就报错', () => {
  const c = checkCopy({ firm: '话没说完公司', bossType: 42 }, demo);
  assert.equal(c.firm, '话没说完公司');
  assert.equal(c.bossType, defaultCopy(demo).bossType);
  assert.equal(checkCopy({ bill: '“在吗”也算钱' }, demo).bill, '「在吗」也算钱');
  assert.equal(checkCopy({ crew: '，道歉都得排队。' }, demo).crew, '道歉都得排队');
  assert.throws(() => checkCopy({ bossType: '一二三四五六七八九十十一' }, demo), /最多 10 个字/);
  for (const raw of [{ bossType: '一块当卅八花型老板' }, { firm: '廿四小时公司' }, { review: '您花一块，我们干卌块的活。' }]) assert.throws(() => checkCopy(raw, demo), /生僻/);
  assert.equal(checkCopy({ bossType: '一块当38块花型老板' }, demo).bossType, '一块当38块花型老板');
  assert.equal(checkCopy({ badge: '随叫随到,就是没叫' }, demo).badge, '随叫随到，就是没叫'); assert.throws(() => checkCopy({ badge: '随叫随到随时能开工' }, demo), /两小句/);
  assert.equal(checkCopy({ review: '您喊了86次「继续」，我们37个都在。' }, demo).review, '您喊了 86 次「继续」，我们 37 个都在。');
  for (const leave of ['想休息', '想休息/', '/不行', '放假/这个批复实在太长']) assert.throws(() => checkCopy({ leave }, demo), /隔开/);
  assert.equal(checkCopy({ verdict: '。。。' }, demo).verdict, defaultCopy(demo).verdict);
  assert.throws(() => checkCopy({ bossType: '催命鬼' }, demo), /「老板」结尾/);
});

test('示例数据就是脚本造的，自己对得上账', () => {
  assert.deepEqual(made, demo);
  const sum = (o) => Object.values(o).reduce((a, b) => a + b, 0);
  assert.equal(sum(demo.bill.byDay), demo.bill.tokens);
  assert.equal(sum(demo.work.hours), demo.work.messages);
});

test('示例数据标明是虚构的，也没有邮箱和本机路径', () => {
  assert.equal(demo.demo, true);
  assert.doesNotMatch(JSON.stringify(demo), /\/Users\/|\/home\/|[A-Z]:\\|\S+@\S+\.\S+/);
});

test('选了不露爆粗次数，交给 AI 的特点里也不提', () => {
  const polite = { ...demo, clean: true, work: { ...demo.work, thanks: 400, swears: 0 } };
  assert.ok(tell(polite).some((t) => t.startsWith('特别客气'))); assert.ok(tell(polite).every((t) => !t.includes('骂')));
});

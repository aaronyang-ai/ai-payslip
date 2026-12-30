// 图上所有带梗的句子。AI 写了就校验长度后采用，没写的按这个人的特点从梗库里挑
import { traits } from './traits.mjs';
import { PACKS, HEARTBURN, TRENDS, VERDICT } from './lines.mjs';
import { MOODS, posterFits, readStyle, suggest } from '../look/pick.mjs';

// 每句最多几个字。badge 会在「，」那里断成两行，leave 用「/」隔开申请和批复。bill 比 SKILL.md 里写的多留几个字，给长数字和引号用
export const LIMIT = { firm: 8, bossType: 10, starTag: 6, crew: 12, bill: 22, badge: 10, leave: 12, review: 90, verdict: 6 };

function hash(s) { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.codePointAt(0), 16777619); h ^= h >>> 15; return Math.imul(h, 2246822507) >>> 0; }

/** 同一份数据每次挑出来都一样，换个人就不一样 */
function picker(d) {
  const seed = [d.bill.tokens, d.bill.pay, d.work.messages, d.work.activeDays, d.work.chars].join('|');
  return (slot, list) => {
    const ok = list.map((x) => (typeof x === 'function' ? x(d) : x)).filter(Boolean);
    return ok[hash(`${slot}|${seed}`) % ok.length];
  };
}

/** 按数据给每个人分一个流行梗，交给 AI 写的时候用 */
export const trendFor = (d) => picker(d)('trend', TRENDS);

/** 主梗：最突出的那一点；差不多突出的几点里按数据挑，另一点拿来写配角句 */
export function defaultCopy(d) {
  const pick = picker(d);
  const list = traits(d);
  const close = list.filter((t) => t.score >= list[0].score * 0.75).map((t) => t.key);
  const lead = pick('lead', close);
  const others = list.map((t) => t.key).filter((k) => k !== lead);
  const main = PACKS[lead];
  const side = PACKS[others.length ? pick('side', others.slice(0, 3)) : lead];
  const pet = d.work.phrases[0]?.text;
  return {
    firm: pick('firm', main.firm), bossType: pick('bossType', main.bossType), starTag: pick('starTag', main.starTag), crew: pick('crew', side.crew), bill: pick('bill', [...side.bill, ...HEARTBURN]),
    badge: pick('badge', main.badge), leave: pick('leave', main.leave), review: pick('fact', main.fact) + pick('ask', main.ask), verdict: pet && [...pet].length <= LIMIT.verdict ? pet : pick('verdict', VERDICT), ...suggest(lead, d, pick),
  };
}

/** 版面：命令行指定的最大，其次是 AI 挑的，都没有就用按特点抽到的。海报不合适时，AI 挑了也换掉 */
function checkLook(raw, base, d, forced) {
  const mine = readStyle(raw?.style); const style = forced ?? (mine && (mine !== 'poster' || posterFits(d)) ? mine : base.style);
  return { style, mood: Object.hasOwn(MOODS, raw?.mood ?? '') ? raw.mood : base.mood };
}

/** 「喊了86次」补成「喊了 86 次」，和图上别的数字写法一致。只管整句，头衔、招牌这类短词不动 */
const airy = (s) => s.replace(/(\p{Script=Han})([\d$])/gu, '$1 $2').replace(/([\d%])(\p{Script=Han})/gu, '$1 $2');

export function checkCopy(raw, d, forced = null) {
  const base = defaultCopy(d);
  const wrong = [];
  const out = Object.fromEntries(Object.entries(LIMIT).map(([key, max]) => {
    const text = typeof raw?.[key] === 'string' ? raw[key].replace(/\s+/g, ' ').replace(/“/g, '「').replace(/”/g, '」').trim() : '';
    const line = key === 'review' ? text : (key === 'badge' ? text.replace(/,\s*/g, '，') : text).replace(/^[，。、；：,.;:\s]+|[。．.\s]+$/gu, ''); // 短句开头不带标点，末尾不带句号
    if (!line) return [key, base[key]];
    if ([...line].length > max) wrong.push(`${key} 有 ${[...line].length} 个字，最多 ${max} 个字`);
    if (/[廿卅卌]/u.test(line)) wrong.push(`${key} 里的「${line.match(/[廿卅卌]/u)[0]}」太生僻，大家会当成错字，数字写成 38 或三十八`);
    if (key === 'bossType' && !/^.{2,}老板$/u.test(line)) wrong.push('bossType 要以「老板」结尾，比如「骂完说继续型老板」');
    if (key === 'badge' && !/^[^，]{1,8}，[^，]{1,8}$/u.test(line)) wrong.push('badge 要写成两小句，中间用一个中文逗号「，」隔开');
    if (key === 'leave' && !/^[^/]*[^/\s][^/]*\/\s*[^/\s][^/]{0,4}$/u.test(line)) wrong.push('leave 要写成「员工申请/老板批复」，中间用一个 / 隔开，批复最多 5 个字');
    return [key, ['review', 'bill', 'crew'].includes(key) ? airy(line) : line];
  }));
  if (wrong.length) throw new Error(`文案要改几处再重试：${wrong.join('；')}。`);
  return { ...out, ...checkLook(raw, base, d, forced) };
}

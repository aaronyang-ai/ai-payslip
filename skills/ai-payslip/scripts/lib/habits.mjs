// 考勤和口头禅：只读你亲手敲过的输入历史，结果里不留原文，只留次数和很短的高频句
import fs from 'node:fs';

const SWEAR = /草泥马|操你|艹|他妈(?!妈)|(?<![我她咱爸妈])妈的|尼玛|傻[逼比Xx]|煞笔|脑残|滚蛋|狗屁|放屁|\bfuck\w*|\bshit\b|\bwtf\b|\bstupid\b|\bidiot\b/i;
const THANKS = /谢谢|感谢|辛苦|多谢|\bthanks?\b|\bthx\b/i;
const PRAISE = /不错|很好|太棒|厉害|牛[逼啊]|完美|漂亮|\bgreat\b|\bperfect\b|\bnice\b/i;
const NOT_PHRASE = new Set(['exit', 'quit', 'clear', 'y', 'n', 'yes', 'no', 'ok']);
// 只收纯中文或纯英文单词的短句：带数字、符号、中英混排的可能是密码、编号或代号
const PLAIN = /^(?:[\p{Script=Han}，。！？、；：,.!?~～\s]+|[A-Za-z][A-Za-z'\s,.!?]*)$/u;
// 单个英文词可能是密码或代号，只认这些常用的
const ENGLISH = new Set(['continue', 'next', 'go', 'stop', 'why', 'again', 'retry', 'wrong', 'thanks', 'perfect', 'good', 'great', 'nice', 'proceed', 'commit', 'push', 'done', 'sure', 'please', 'fix', 'test', 'run', 'review', 'explain', 'help', 'hello', 'hi']);
const unsafeWord = (t) => { const w = t.replace(/[\s,.!?']+$/u, ''); return /^[A-Za-z]/.test(w) && (/[a-z][A-Z]|\.\S/.test(w) || (!/\s/.test(w) && !ENGLISH.has(w.toLowerCase()))); };
const MIN_TIMES = 5; // 至少说过 5 次
const MIN_DAYS = 3; // 而且分布在 3 天以上，避开某个项目里短期反复出现的名字
const pad = (n) => String(n).padStart(2, '0');
export const dayKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export function readHistory(files) {
  const seen = new Set();
  const out = [];
  for (const f of files) {
    let real;
    try { real = fs.realpathSync(f); } catch { continue; } // 没装这个工具，跳过
    if (seen.has(real)) continue;
    seen.add(real);
    for (const line of fs.readFileSync(real, 'utf8').split('\n')) {
      if (!line) continue;
      let o;
      try { o = JSON.parse(line); } catch { continue; } // 正在写入的半行
      if (!o || typeof o !== 'object') continue;
      const ms = o.timestamp ?? (o.ts ? o.ts * 1000 : null);
      if (ms) out.push({ at: new Date(ms), text: String(o.display ?? o.text ?? '').trim(), session: o.sessionId ?? o.session_id });
    }
  }
  return out;
}

// 只用来给口头禅打码，不计入骂人次数
const RUDE = /卧槽|我操|我靠|智障|弱智|废物|\bsb\b|\bdamn\b|\bcrap\b/i;
export const MASKED = '＊';

export function maskSwear(s) {
  return SWEAR.test(s) || RUDE.test(s) ? `${[...s][0]}${MASKED.repeat(Math.max(1, [...s].length - 1))}` : s;
}

const squash = (s) => s.toLowerCase().replace(/[\p{P}\p{S}\s]+/gu, '');

export function topPhrases(items, n = 3) {
  const groups = new Map();
  for (const { text: t, day } of items) {
    if (!PLAIN.test(t) || unsafeWord(t)) continue;
    const key = squash(t);
    const len = [...key].length;
    if (len < 2 || len > 10 || NOT_PHRASE.has(key) || /^\d+$/.test(key)) continue;
    const g = groups.get(key) || { forms: new Map(), days: new Set() };
    g.forms.set(t, (g.forms.get(t) || 0) + 1);
    g.days.add(day);
    groups.set(key, g);
  }
  return [...groups.values()].filter((g) => g.days.size >= MIN_DAYS).map(({ forms }) => {
    const [text] = [...forms].sort((a, b) => b[1] - a[1])[0];
    return { text: maskSwear(text.replace(/[\s。.！!？?，,]+$/u, '')), times: [...forms.values()].reduce((a, b) => a + b, 0) };
  }).filter((p) => p.times >= MIN_TIMES).sort((a, b) => b.times - a.times).slice(0, n);
}

export function longestStreak(days) {
  const sorted = [...days].sort();
  let best = { days: 0, from: null, to: null };
  let start = 0;
  sorted.forEach((d, i) => {
    if (i && Math.round((Date.parse(d) - Date.parse(sorted[i - 1])) / 864e5) !== 1) start = i;
    if (i - start + 1 > best.days) best = { days: i - start + 1, from: sorted[start], to: d };
  });
  return best;
}

export function habits(entries, year, tokenDays = []) {
  const list = entries.filter((e) => e.at.getFullYear() === year && e.text);
  const byDay = {};
  const hours = Array(24).fill(0);
  let latest = null;
  for (const { at } of list) {
    const k = dayKey(at);
    byDay[k] = (byDay[k] || 0) + 1;
    hours[at.getHours()] += 1;
    const minutes = at.getHours() * 60 + at.getMinutes();
    if (minutes < 300 && (!latest || minutes > latest.minutes)) latest = { minutes, date: k, time: `${pad(at.getHours())}:${pad(at.getMinutes())}` };
  }
  const texts = list.map((e) => e.text);
  const count = (re) => texts.filter((t) => re.test(t)).length;
  const active = new Set([...Object.keys(byDay), ...tokenDays]);
  const busiest = Object.entries(byDay).sort((a, b) => b[1] - a[1])[0];
  const isWeekend = (d) => [0, 6].includes(new Date(`${d}T12:00:00`).getDay());
  return {
    messages: list.length, chars: texts.reduce((n, t) => n + [...t].length, 0),
    sessions: new Set(list.map((e) => e.session).filter(Boolean)).size,
    activeDays: active.size, streak: longestStreak(active), weekendDays: [...active].filter(isWeekend).length,
    busiest: busiest ? { date: busiest[0], times: busiest[1] } : null,
    hours, peakHour: list.length ? hours.indexOf(Math.max(...hours)) : null,
    night: hours[22] + hours[23] + hours.slice(0, 5).reduce((a, b) => a + b, 0),
    latest: latest && { date: latest.date, time: latest.time },
    thanks: count(THANKS), praise: count(PRAISE), swears: count(SWEAR), phrases: topPhrases(list.map((e) => ({ text: e.text, day: dayKey(e.at) }))), byDay,
  };
}

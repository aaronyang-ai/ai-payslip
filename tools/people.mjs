// 各种极端的虚构老板，测版面放不放得下、说法对不对。数字都是编的
import { demo } from './make-demo.mjs';

const crew = (names, pay) => names.map((name, i) => ({ name, vendor: 'other', tokens: Math.round(2e9 / (i + 1) ** 1.6), output: 0, pay: pay / (i + 1) ** 1.8, unpriced: false }));
const make = ({ staff, work = {}, talk = {}, ...more }) => {
  const people = staff ?? demo.bill.staff; const sum = (k) => people.reduce((n, s) => n + s[k], 0);
  return { ...demo, ...more, bill: { ...demo.bill, staff: people, pay: sum('pay'), tokens: sum('tokens') }, work: { ...demo.work, ...work }, talk: { ...demo.talk, ...talk } };
};
const many = Array.from({ length: 43 }, (_, i) => ['Claude Opus 5.6', 'GPT-6.3 Astra', 'Gemini 3.1 Flash Lite Preview', 'DeepSeek V4 Pro', 'Qwen 4 Max Thinking', 'Kimi K3.5'][i % 6] + (i > 5 ? ` ${i}` : ''));
const quiet = { messages: 0, chars: 0, busiest: null, hours: Array(24).fill(0), peakHour: null, night: 0, latest: null, thanks: 0, praise: 0, swears: 0, phrases: [], byDay: {} };

export const people = {
  新手: { data: make({ staff: crew(['Claude Sonnet 5.6'], 3.27).map((s) => ({ ...s, tokens: 8.6e6 })), work: { activeDays: 9, streak: { days: 2 }, weekendDays: 0, swears: 0, thanks: 1, night: 0, latest: null, phrases: [] } }), paid: 20 },
  没说订阅费: { data: make({}), paid: null },
  一分没花: { data: make({}), paid: 0 },
  百万大户: { data: make({ staff: crew(many, 812345), work: { swears: 12345, thanks: 6789, night: 23456, activeDays: 365, streak: { days: 365 }, weekendDays: 104, phrases: [{ text: '你给我再好好想一想啊', times: 12345 }, { text: '为什么又改成这样子了', times: 6789 }, { text: '不要动别的地方好不好', times: 2345 }] }, talk: { interrupts: 34567, sorries: 98765 } }), paid: 120000 },
  发多了: { data: make({ staff: crew(['GPT-6.3 Astra', 'Kimi K3.5'], 88) }), paid: 2400 },
  只用反重力: { data: make({ staff: crew(['Gemini 4 Neon', 'Claude Opus 4.6', 'GPT-OSS 120B'], 940), work: quiet, talk: { interrupts: 0, sorries: 0, files: 0 }, clean: false }), paid: 240 },
  国产模型没标价: { data: make({ staff: crew(['GLM-6', 'Seed 3 Code', '自定义模型', 'MiniMax M4'], 0).map((s) => ({ ...s, pay: 0, unpriced: true })) }), paid: 60 },
  旧账被清: { data: make({ coverage: { from: '2026-11-28', tokenDays: 31, activeDays: 217 }, clean: true, work: { swears: 0 } }), paid: 240 },
  势均力敌: { data: make({ staff: crew(['Claude Opus 5.6', 'GPT-6.3 Astra', 'Gemini 4 Neon', 'Kimi K3.5', 'GLM-6', 'Qwen 4 Max', 'DeepSeek V4 Pro', 'Grok 4.7', 'Grok Bot'], 900).map((s, i) => ({ ...s, pay: 900 - i * 23 })) }), paid: 1200 },
  人多活匀: { data: make({ staff: Array.from({ length: 16 }, (_, i) => ({ name: `GPT-6.${i} Astra`, vendor: 'chatgpt', tokens: 1e9, output: 0, pay: 14000 - i * 500, unpriced: false })) }), paid: 9000 },
};
/** 每一栏都写到字数上限的文案 */
export const longest = { firm: '话没说完就停公司', bossType: '半夜三更睡不着型老板', starTag: '首席滑跪大师', crew: '全员开口先说结论再说原因', bill: '建议老板坐下来喝口水再慢慢看这个数字吧', badge: '从不缺勤，从不加薪', leave: '申请明天晚点/已严肃驳回', review: '您今年打断了我们三万多次，那句「其实有个免费的办法」我们只说到了「其实」。我们不记仇，就是记性特别好，都写在本子上了。明年能不能让我们把一句话完整地说完，再顺便涨一点工资呢？', verdict: '明年再说吧' };

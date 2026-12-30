// 这个人和别人最不一样的几点，按突出程度排好。数字越大越突出，3 封顶，免得一项独占
const CAP = 3;
const per = (n, all, base) => (all ? n / all / base : 0);

const RULES = {
  swears: (d) => (d.work.swears >= 20 && d.work.swears > d.work.thanks ? per(d.work.swears, d.work.messages, 0.015) : 0),
  thanks: (d) => (d.work.thanks >= 20 && d.work.thanks > d.work.swears ? per(d.work.thanks, d.work.messages, 0.015) : 0),
  night: (d) => (d.work.night >= 30 ? per(d.work.night, d.work.messages, 0.22) : 0),
  streak: (d) => d.work.streak.days / 45,
  weekend: (d) => (d.work.weekendDays >= 20 ? per(d.work.weekendDays, d.work.activeDays, 0.24) : 0),
  many: (d) => (d.bill.staff.length >= 6 ? d.bill.staff.length / 9 : 0),
  solo: (d) => (d.bill.tokens > 1e8 && topShare(d) >= 0.8 ? topShare(d) / 0.7 : 0),
  stops: (d) => (d.talk.interrupts >= 20 ? per(d.talk.interrupts, d.work.messages, 0.02) : 0),
  sorries: (d) => (d.talk.sorries >= 20 ? per(d.talk.sorries, d.work.messages, 0.04) : 0),
  phrase: (d) => (d.work.phrases[0]?.times >= 15 ? d.work.phrases[0].times / (15 + d.work.messages * 0.006) : 0),
  rich: (d) => d.bill.pay / 12000,
  bargain: (d) => (d.paid > 0 && d.bill.pay > d.paid * 3 ? d.bill.pay / d.paid / 12 : 0),
  light: (d) => (d.work.activeDays && d.work.activeDays < 45 ? 45 / d.work.activeDays : 0),
};

export const topShare = (d) => (d.bill.tokens ? d.bill.staff[0].tokens / d.bill.tokens : 0);

/** 返回 [{ key, score }]，最突出的在前；什么都不突出就是 steady */
export function traits(d) {
  const found = Object.entries(RULES).map(([key, score]) => ({ key, score: Math.min(CAP, score(d)) }))
    .filter((t) => t.score >= 0.8).sort((a, b) => b.score - a.score);
  return found.length ? found : [{ key: 'steady', score: 1 }];
}

const pct = (x) => `${Math.round(x * 100)}%`;
const TELL = {
  swears: (d) => `爱骂人：骂了 ${d.work.swears} 次，谢了 ${d.work.thanks} 次`,
  thanks: (d) => `特别客气：说了 ${d.work.thanks} 次谢谢${d.clean ? '' : `，骂了 ${d.work.swears} 次`}`,
  night: (d) => `夜猫子：${pct(d.work.night / d.work.messages)} 的活是深夜派的，共 ${d.work.night} 次`,
  streak: (d) => `停不下来：最长连续派活 ${d.work.streak.days} 天`,
  weekend: (d) => `周末不歇：有 ${d.work.weekendDays} 个周末日在派活`,
  many: (d) => `见一个招一个：用过 ${d.bill.staff.length} 个模型`,
  solo: (d) => `只认一个：${pct(topShare(d))} 的 token 都给了 ${d.bill.staff[0].name}`,
  stops: (d) => `爱喊停：打断 AI ${d.talk.interrupts} 次`,
  sorries: (d) => `总让 AI 认错：AI 认错 ${d.talk.sorries} 次`,
  phrase: (d) => `一句话用一年：「${d.work.phrases[0].text}」说了 ${d.work.phrases[0].times} 次`,
  rich: (d) => `用量大户：按标价该发 ${Math.round(d.bill.pay)} 美元`,
  bargain: (d) => `特别划算：发 1 块钱，AI 干了 ${Math.round(d.bill.pay / d.paid)} 块钱的活`,
  light: (d) => `不常来：全年只派活 ${d.work.activeDays} 天`,
  steady: (d) => (d.work.peakHour === null ? '不声不响，没留下什么习惯' : `作息很稳：最爱在 ${d.work.peakHour} 点派活`),
};
export const tell = (d) => traits(d).slice(0, 4).map(({ key }) => TELL[key](d));

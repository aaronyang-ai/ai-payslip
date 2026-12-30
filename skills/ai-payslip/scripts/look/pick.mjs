// 三套版面用哪一套、第一张里的员工摆什么表情。AI 会按主梗自己挑；没有 AI 时照下面的表，从合适的里面抽一套
export const STYLES = { printer: '打印机', felt: '毛毡', poster: '海报' };
export const MOODS = { broke: '钱没到手，想哭', night: '熬得睁不开眼', polite: '感动，但笑得有点僵', dizzy: '整个懵住', lonely: '等老板等到结网' };

const SUITS = {
  swears: ['broke', 'printer', 'felt'], thanks: ['polite', 'felt', 'printer'], night: ['night', 'felt', 'printer'], streak: ['night', 'printer', 'felt'], weekend: ['night', 'felt', 'printer'],
  many: ['dizzy', 'felt', 'poster'], solo: ['broke', 'poster', 'felt'], stops: ['dizzy', 'printer', 'felt'], sorries: ['broke', 'printer', 'felt'], phrase: ['dizzy', 'printer', 'poster'],
  rich: ['broke', 'poster', 'printer'], bargain: ['broke', 'poster', 'felt'], light: ['lonely', 'felt', 'printer'], steady: ['broke', 'printer', 'felt', 'poster'],
};

/** 海报讲的是「欠了一大片，只发了一小条」，不知道发了多少，或者发得不算少，就不合适 */
export const posterFits = (d) => typeof d.paid === 'number' && d.bill.pay > 0 && d.paid / d.bill.pay < 0.146;

export function suggest(lead, d, pick) {
  const [mood, ...styles] = SUITS[lead];
  return { style: pick('style', styles.filter((s) => s !== 'poster' || posterFits(d))), mood };
}

/** 认英文名，也认「打印机」「毛毡」「海报」；random 每次随便来一套 */
export function readStyle(text) {
  const want = String(text ?? '').trim().toLowerCase(); const keys = Object.keys(STYLES);
  if (want === 'random' || want === '随机') return keys[Math.floor(Math.random() * keys.length)];
  return keys.find((k) => k === want || STYLES[k] === want) ?? null;
}

// 海报里的小人：一个竖长方块加两只眼睛，像输入框里的光标长出了手脚。x 是中线，y 是脚底，h 是身高
const MOUTH = {
  flat: (x, y, w) => `M${x - w} ${y}h${w * 2}`,
  sad: (x, y, w) => `M${x - w} ${y + w * 0.6}q${w} ${-w * 1.2} ${w * 2} 0`,
  smile: (x, y, w) => `M${x - w} ${y}q${w} ${w * 1.1} ${w * 2} 0`,
  wave: (x, y, w) => `M${x - w} ${y}q${w * 0.5} ${-w * 0.7} ${w} 0t${w} 0`,
};
const ARMS = {
  none: () => '',
  down: (x, y, w, b) => `M${x - w / 2} ${y}l${-w * 0.2} ${b * 0.16}M${x + w / 2} ${y}l${w * 0.2} ${b * 0.16}`,
  bowl: (x, y, w, b) => `M${x + w / 2} ${y}q${w * 0.22} ${b * 0.1} ${w * 0.46} ${-b * 0.03}M${x + w * 0.3} ${y + b * 0.05}q${w * 0.4} ${b * 0.12} ${w * 0.66} ${-b * 0.06}`,
};

export const widthOf = (h) => Math.max(11, h * 0.36);

export function man(x, y, h, { fill = '#191512', eye = '#fff', w = widthOf(h), look = [0, 0], lid = 0, arms = 'none', tie = null, mouth = 'flat', turn = 0 } = {}) {
  const leg = h * 0.17; const b = h - leg; const top = y - h; const e = w * 0.17; const ey = top + b * 0.24; const sw = Math.max(1.6, w * 0.075); const my = ey + e * 2.1; const ay = top + b * 0.56;
  const pen = `stroke="${fill}" stroke-width="${sw}" fill="none" stroke-linecap="round" stroke-linejoin="round"`;
  const eyes = [-1, 1].map((s) => { const cx = x + s * w * 0.2; return `<circle cx="${cx}" cy="${ey}" r="${e}" fill="${eye}"/><circle cx="${cx + look[0] * e * 0.45}" cy="${ey + look[1] * e * 0.45}" r="${e * 0.5}" fill="${fill}"/>${lid ? `<rect x="${cx - e * 1.15}" y="${ey - e * 1.15}" width="${e * 2.3}" height="${e * 2.3 * lid}" fill="${fill}"/>` : ''}`; }).join('');
  const legs = `<path d="M${x - w * 0.2} ${y - leg}v${leg - sw / 2}h${-w * 0.13}M${x + w * 0.2} ${y - leg}v${leg - sw / 2}h${w * 0.13}" ${pen}/>`;
  const bowl = arms === 'bowl' ? `<path d="M${x + w * 0.78} ${ay - b * 0.07}h${w * 0.74}a${w * 0.37} ${w * 0.37} 0 0 1 ${-w * 0.74} 0z" fill="${eye}" stroke="${fill}" stroke-width="${sw}"/>` : '';
  const knot = tie ? `<path d="M${x} ${my + e * 1.5}l${w * 0.1} ${b * 0.05}l${-w * 0.04} ${b * 0.17}l${-w * 0.06} ${b * 0.05}l${-w * 0.06} ${-b * 0.05}l${-w * 0.04} ${-b * 0.17}z" fill="${tie}"/>` : '';
  return `<g${turn ? ` transform="rotate(${turn} ${x} ${y})"` : ''}>${legs}<path d="${ARMS[arms](x, ay, w, b)}" ${pen}/>${bowl}<rect x="${x - w / 2}" y="${top}" width="${w}" height="${b}" rx="${Math.min(w * 0.16, 14)}" fill="${fill}"/>${eyes}<path d="${MOUTH[mouth](x, my, w * 0.17)}" stroke="${eye}" stroke-width="${sw * 0.9}" fill="none" stroke-linecap="round"/>${knot}</g>`;
}

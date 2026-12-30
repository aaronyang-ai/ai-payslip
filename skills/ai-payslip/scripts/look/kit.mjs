// 排版用的小零件：绝对定位的字、自动缩字的框、横线、印章、几格数字
export const W = 1080;
export const H = 1440;
export const INK = '#1B1613';
export const RED = '#B9281A';
export const CREAM = '#F5EAD6';
export const GOLD = '#E8B13A';

export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const px = (o) => Object.entries(o).filter(([, v]) => v !== undefined).map(([k, v]) => `${k}:${v}px`).join(';');

/** 左上角定位的一行字；rt 是右对齐，x 写右边缘 */
export const at = (x, y, size, html, css = '') => `<div class="a" style="${px({ left: x, top: y, 'font-size': size })};${css}">${html}</div>`;
export const rt = (x, y, size, html, css = '') => `<div class="a" style="${px({ right: W - x, top: y, 'font-size': size })};${css}">${html}</div>`;
/** 放不下就自己缩小字号的框。wrap 为真时可以换行 */
export const fit = ({ x, y, w, h, size, min = 14, wrap = false, css = '' }, html) => `<div class="fit${wrap ? ' wrap' : ''}" data-min="${min}" style="${px({ left: x, top: y, width: w, height: h, 'font-size': size })};${css}">${html}</div>`;
export const line = (l, r, y, kind = 'h') => `<div class="${kind}" style="${px({ left: l, width: r - l, top: y })}"></div>`;
export const num = (v, css = '') => `<span class="n" style="${css}">${v}</span>`;
export const stamp = (size, html, css = '') => `<div class="s" style="font-size:${size}px;${css}">${html}</div>`;
/** 几格「小标题 + 数字」，左右撑满，字数多了一起缩 */
export const cells = (x, y, w, size, list, css = '') => fit({ x, y, w, size, min: 20, css: `display:flex;justify-content:space-between;gap:.5em;${css}` },
  list.map(([k, v]) => `<div><div class="k">${esc(k)}</div><div class="v">${v}</div></div>`).join(''));

export const comma = (n) => Math.round(n).toLocaleString('en-US');
/** 特大号数字：逗号两边留一点空，不然会和数字粘在一起 */
export const loud = (text) => text.replace(/,/g, '<i>,</i>');

export const CSS = `*{box-sizing:border-box;margin:0}html,body{margin:0;background:#fff}
.card{position:relative;width:${W}px;height:${H}px;overflow:hidden;font-family:"Payslip Song","Songti SC","Noto Serif CJK SC",SimSun,serif;font-weight:900;color:${INK}}
.card img{position:absolute;left:0;top:0;width:${W}px;height:${H}px}.card svg{position:absolute;left:0;top:0}.print{position:absolute;inset:0;mix-blend-mode:multiply}
.a,.fit,.s,.h,.d{position:absolute}.a,.fit,.s{white-space:nowrap}.wrap{white-space:normal}.t,.k{font-family:"Payslip Song Text","Payslip Song","Songti SC","Noto Serif CJK SC",SimSun,serif;font-weight:400}
.n{font-family:"Payslip Num","Payslip Song",serif;font-weight:700;font-variation-settings:"opsz" 11;letter-spacing:-.012em}.big{font-variation-settings:"opsz" 30;letter-spacing:-.032em;line-height:.94}.big i{font-style:normal;margin:0 .055em 0 -.01em}
.h{height:1.6px;background:currentColor;opacity:.7}.d{border-top:2px dashed currentColor;opacity:.4}.k{font-size:.64em;letter-spacing:.04em;line-height:1.35}.v{line-height:1.3;margin-top:.05em}.v .n{font-size:1.25em}.q{margin-left:-.42em}
.s{color:${RED};border:.075em solid currentColor;border-radius:.14em;transform:rotate(-6deg);padding:.07em .4em .14em;line-height:1.2}.mark{height:20px;background:#f0f}`;

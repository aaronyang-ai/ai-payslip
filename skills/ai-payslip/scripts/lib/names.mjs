// 模型编号 → 好读的名字和东家
const VENDORS = [
  [/claude|fable|opus|sonnet|haiku/, 'claude'],
  [/gpt|codex|^o\d/, 'chatgpt'],
  [/gemini/, 'gemini'],
  [/deepseek/, 'deepseek'],
  [/grok/, 'grok'],
  [/kimi|moonshot/, 'kimi'],
  [/qwen/, 'qwen'],
  [/doubao|seed/, 'doubao'],
];
const UPPER = new Set(['gpt', 'glm']);

export const vendorOf = (id = '') => VENDORS.find(([re]) => re.test(id.toLowerCase()))?.[1] ?? 'other';

// 公开模型的名字从这些词开头；公司自己部署的名字常带前后缀，不认得的词一律不显示
const FAMILY = /(?:^|[-_.:/ ])((?:claude|chatgpt|gpt|codex|o\d|gemini|gemma|deepseek|grok|kimi|moonshot|qwen|qwq|doubao|seed|glm|minimax|mimo|step|hunyuan|hy|ernie|llama|muse|mistral|codestral|devstral|magistral|longcat|ling|ring|inkling|composer)\d{0,3}(?:[-_.:].*)?)$/i;
const KNOWN = new Set('opus sonnet haiku fable astra sol luna terra neon helium hydrogen carbon titanium pro max mini nano flash lite plus turbo ultra preview instant thinking chat reasoner coder codex code air fast high low medium xhigh latest exp experimental vision omni large small instruct image audio realtime next build spark wonder seed highspeed free oss bot'.split(' '));
const VERSION = /^[vkmro]?\d{1,3}(?:\.\d{1,3}){0,2}[bkmo]?$/i;

export function prettyModel(id = '') {
  const clean = id.replace(/\[.*?\]$/, '').replace(/[-@]20\d{2}-?\d{2}-?\d{2}.*$/, '').match(FAMILY)?.[1];
  if (!clean) return '自定义模型';
  const [first, ...rest] = clean.replace(/(\d)-(\d{1,2})(?=-|$)/g, '$1.$2').split(/[-_:/\s]|(?<!\d)\.|\.(?!\d)/); // 小数点只留在数字中间
  const words = [first, ...rest.filter((w) => w && (KNOWN.has(w.toLowerCase()) || VERSION.test(w)))]
    .map((w) => (UPPER.has(w.toLowerCase()) ? w.toUpperCase() : w[0].toUpperCase() + w.slice(1)));
  return words.join(' ').replace(/^(GPT|GLM) (?=\d)/, '$1-').replace(/^Deepseek/, 'DeepSeek');
}

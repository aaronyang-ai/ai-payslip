// 汇总数字 → 一页 HTML → 四张 2160×2880 的 PNG
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { accept } from './lib/png.mjs';
import { buildHtml } from './look/index.mjs';

export const NAMES = ['工资条', '工资明细', '考勤表', '老板鉴定书'];

export function findBrowser() {
  if (process.env.PAYSLIP_BROWSER) return process.env.PAYSLIP_BROWSER;
  const win = [process.env.PROGRAMFILES, process.env['PROGRAMFILES(X86)'], process.env.LOCALAPPDATA].filter(Boolean);
  const list = {
    darwin: ['Google Chrome', 'Microsoft Edge', 'Chromium', 'Brave Browser'].flatMap((n) => ['/Applications', path.join(os.homedir(), 'Applications')].map((d) => `${d}/${n}.app/Contents/MacOS/${n}`)),
    win32: win.flatMap((d) => [path.join(d, 'Google/Chrome/Application/chrome.exe'), path.join(d, 'Microsoft/Edge/Application/msedge.exe')]),
  }[process.platform] ?? (process.env.PATH || '').split(':').flatMap((d) => ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser', 'microsoft-edge', 'brave-browser'].map((n) => path.join(d, n)));
  return list.find((f) => fs.existsSync(f)) ?? null;
}

const FLAGS = ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--no-first-run', '--no-default-browser-check', '--disable-extensions', '--virtual-time-budget=8000',
  '--disable-background-networking', '--disable-component-update', '--use-mock-keychain', '--password-store=basic', '--host-resolver-rules=MAP * ~NOTFOUND']; // 出图不需要联网，连浏览器自己检查更新也拦下；也不碰系统钥匙串，免得弹窗

function chrome(browser, args) {
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'payslip-'));
  const root = process.getuid?.() === 0 ? ['--no-sandbox'] : []; // Linux 容器里用 root 跑时必须加
  return new Promise((resolve, reject) => {
    const p = spawn(browser, [...FLAGS, ...root, `--user-data-dir=${profile}`, ...args], { stdio: ['ignore', 'pipe', 'pipe'] });
    let out = ''; let err = '';
    p.stdout.on('data', (d) => { out += d; });
    p.stderr.on('data', (d) => { err = (err + d).slice(-600); });
    const timer = setTimeout(() => p.kill(), 60000);
    p.on('error', reject);
    p.on('close', () => {
      clearTimeout(timer);
      try { fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch { /* Windows 上偶尔还被占着，留给系统清 */ }
      resolve({ out, err });
    });
  });
}

const drop = (dir) => { try { fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch { /* Windows 上偶尔还被占着，不影响出图 */ } };

async function check(browser, url) {
  let why = '';
  for (let round = 0; round < 3; round++) { // 电脑忙的时候，浏览器偶尔没等页面排好就交卷，再试两次
    const { out, err } = await chrome(browser, ['--dump-dom', url]);
    const tight = out.match(/data-tight="([^"]*)"/)?.[1];
    if (process.env.PAYSLIP_STRICT && tight) throw new Error(`这几处放不下：${tight}`); // 平时放不下也照样出图，只有测试时才报错
    if (out.includes('data-ready="yes"')) return;
    why = out.match(/data-error="([^"]*)"/)?.[1] || err.trim().split('\n').pop() || '浏览器没有响应';
  }
  throw new Error(why);
}

async function shoot(browser, url, i, file) {
  let why = '';
  for (let round = 0; round < 3; round++) { // 窗口比卡片高 200，截完验收，错位就重拍
    fs.rmSync(file, { force: true });
    const { err } = await chrome(browser, ['--force-device-scale-factor=2', '--window-size=1080,1640', `--screenshot=${file}`, `${url}#${i + 1}`]);
    if (!fs.existsSync(file)) { why = err.trim().split('\n').pop() || '浏览器没有给图'; continue; }
    const good = accept(fs.readFileSync(file), 2160, 2880);
    if (good) { fs.writeFileSync(file, good); return file; }
    why = '画面错位';
  }
  throw new Error(`第 ${i + 1} 张没截出来：${why}`);
}

export async function render(data, outDir) {
  fs.mkdirSync(outDir, { recursive: true });
  const temp = fs.mkdtempSync(path.join(outDir, '临时-')); // 单独一个小目录，免得盖掉用户的同名文件；不放系统临时目录，Ubuntu 的 Snap 版浏览器读不到那里
  const html = path.join(temp, '预览.html');
  fs.writeFileSync(html, buildHtml(data), { mode: 0o600 });
  const spare = path.join(outDir, '手动截图用.html'); // 导不出图时只留这一页，下次成功就删
  const fail = (reason) => { fs.copyFileSync(html, spare); fs.chmodSync(spare, 0o600); drop(temp); return { html: spare, images: [], reason }; };
  const browser = findBrowser();
  if (!browser) return fail('没找到 Chrome 或 Edge');
  const url = pathToFileURL(html).href;
  try {
    const [, ...images] = await Promise.all([check(browser, url), ...NAMES.map((n, i) => shoot(browser, url, i, path.join(temp, `${i + 1}-${n}.png`)))]);
    const saved = images.map((f) => { const to = path.join(outDir, path.basename(f)); fs.copyFileSync(f, to); return to; }); // 四张都成了才换掉旧图
    fs.rmSync(spare, { force: true });
    drop(temp); // 预览页里有全部数字，图出来了就不留
    return { html: null, images: saved };
  } catch (e) {
    return fail(/ERR_FILE_NOT_FOUND/.test(e.message) ? '浏览器读不到输出目录。Ubuntu 上 Snap 装的浏览器读不到 /tmp 和点开头的文件夹，用 --out 换成主目录下的普通文件夹再试' : e.message);
  }
}

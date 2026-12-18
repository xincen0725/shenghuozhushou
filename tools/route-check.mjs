import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const CHROME = process.env.CHROME_PATH || (
  process.platform === 'win32'
    ? 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'
    : process.platform === 'darwin'
      ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
      : 'google-chrome'
);

const ROUTES = [
  'uuid', 'hash', 'password', 'name-en', 'name-zh', 'text', 'color', 'convert',
  'ip', 'phone', 'world', 'timezone',
  'yellow', 'codec', 'crypt', 'timestamp', 'cron', 'mock', 'netcalc', 'lookup', 'data'
];

const dist = path.resolve('dist', 'index.html');
if (!fs.existsSync(dist)) {
  console.error('缺少 dist/index.html，先运行 node build.mjs');
  process.exit(1);
}
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'route-'));
const url = 'file:///' + dist.split(path.sep).join('/');

/* 只取 <main> 区域：内联数据块在 </main> 之后的 script 里，避免把 Base64 算进可见文本。 */
const visibleText = (dom) => {
  const m = /<main\b[^>]*>([\s\S]*?)<\/main>/i.exec(dom);
  const scope = m ? m[1] : dom;
  return scope.replace(/<script\b[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style\b[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
};

let bad = 0;
for (const route of ROUTES) {
  const profile = path.join(tmp, route);
  let dom = '';
  try {
    dom = execFileSync(CHROME, [
      '--headless=new', '--disable-gpu', '--no-sandbox',
      '--user-data-dir=' + profile,
      '--virtual-time-budget=6000', '--dump-dom', url + '#/' + route
    ], { encoding: 'utf8', timeout: 90000, maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'] });
  } catch (e) {
    dom = (e.stdout && String(e.stdout)) || '';
  }
  const h1 = (dom.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i) || [, ''])[1].replace(/<[^>]+>/g, '').trim();
  const text = visibleText(dom);
  const problems = [];
  if (!h1) problems.push('无标题');
  if (text.length < 200) problems.push('内容过少');
  for (const p of ['模块未加载', '应用启动失败', 'Uncaught']) if (text.includes(p)) problems.push(p);
  if (problems.length) bad += 1;
  console.log((problems.length ? 'FAIL ' : 'PASS ') + route.padEnd(10) + (h1 || '-').padEnd(14) + ' text=' + String(text.length).padStart(6) + (problems.length ? '  << ' + problems.join(',') : ''));
}
try {
  fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 3, retryDelay: 200 });
} catch (e) {
  /* Chrome 释放临时 profile 需要时间，残留目录由系统临时目录自行回收 */
}
console.log('\n' + (bad ? bad + ' 个页面未通过' : '全部 ' + ROUTES.length + ' 个页面通过'));
process.exitCode = bad ? 1 : 0;

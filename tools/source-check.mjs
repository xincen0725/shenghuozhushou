import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

/*
  直接打开源码版 index.html（走 <script src> 路径，不是 dist 拼接产物），
  逐页检查是否出现「页面模块未加载」。
*/
const CHROME = process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const SRC = 'file:///' + path.resolve('index.html').split(path.sep).join('/');
const PORT = Number(process.env.CDP_PORT || 9391);
const profile = mkdtempSync(path.join(tmpdir(), 'srcchk-'));
const chrome = spawn(CHROME, ['--headless=new', '--disable-gpu', '--no-sandbox', '--remote-debugging-port=' + PORT, '--user-data-dir=' + profile, '--window-size=1440,1400', '--allow-file-access-from-files', 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let ws;
for (let i = 0; i < 60; i++) {
  try {
    const l = await (await fetch('http://127.0.0.1:' + PORT + '/json/list')).json();
    const p = l.find((t) => t.type === 'page');
    if (p && p.webSocketDebuggerUrl) { ws = new WebSocket(p.webSocketDebuggerUrl); break; }
  } catch (e) { /* wait */ }
  await sleep(250);
}
await new Promise((res, rej) => { ws.addEventListener('open', res); ws.addEventListener('error', rej); });
let id = 0; const pend = new Map();
const errors = [];
const failedRequests = [];
ws.addEventListener('message', (e) => {
  const m = JSON.parse(e.data);
  if (m.id && pend.has(m.id)) { const p = pend.get(m.id); pend.delete(m.id); m.error ? p.rej(new Error(JSON.stringify(m.error))) : p.res(m.result); return; }
  if (m.method === 'Runtime.exceptionThrown') errors.push((m.params.exceptionDetails.exception && m.params.exceptionDetails.exception.description) || m.params.exceptionDetails.text);
  if (m.method === 'Network.loadingFailed') failedRequests.push(m.params.errorText + ' ' + (m.params.type || ''));
});
const send = (m, p) => new Promise((res, rej) => { const i = ++id; pend.set(i, { res, rej }); ws.send(JSON.stringify({ id: i, method: m, params: p || {} })); });
const ev = async (expr) => {
  const r = await send('Runtime.evaluate', { expression: '(function(){try{return (' + expr + ')}catch(e){return {__e:e.message}}})()', returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) return { __e: r.exceptionDetails.text };
  return r.result && r.result.value;
};
await send('Page.enable');
await send('Runtime.enable');
await send('Network.enable');

const ROUTES = ['uuid', 'hash', 'password', 'name-en', 'name-zh', 'text', 'color', 'convert',
  'ip', 'phone', 'world', 'timezone', 'yellow', 'codec', 'crypt', 'timestamp', 'cron',
  'mock', 'netcalc', 'lookup', 'data'];

let bad = 0;
console.log('源码版 index.html：' + SRC + '\n');
for (const route of ROUTES) {
  await send('Page.navigate', { url: SRC + '#/' + route });
  await sleep(900);
  const info = await ev(`(function(){
    var p = document.querySelector('.page');
    var t = p ? p.textContent : '';
    return {
      hasPage: !!p,
      notLoaded: t.indexOf('页面模块未加载') >= 0,
      len: t.length,
      buttons: p ? p.querySelectorAll('button').length : 0
    };
  })()`);
  const pass = info && info.hasPage && !info.notLoaded && info.len > 40;
  if (!pass) bad += 1;
  console.log((pass ? 'PASS ' : 'FAIL ') + route.padEnd(10) + ' len=' + String(info && info.len).padStart(5) + ' buttons=' + (info && info.buttons) + (info && info.notLoaded ? '   ← 页面模块未加载' : ''));
}

if (failedRequests.length) {
  console.log('\n资源加载失败 ' + failedRequests.length + ' 条：');
  [...new Set(failedRequests)].slice(0, 12).forEach((r) => console.log('  ' + r));
}
if (errors.length) {
  console.log('\n脚本异常 ' + errors.length + ' 条：');
  errors.slice(0, 6).forEach((e) => console.log('  ' + String(e).slice(0, 160)));
}
console.log('\n' + (bad ? bad + ' 个页面未通过' : '源码版全部 ' + ROUTES.length + ' 个页面通过'));

ws.close(); chrome.kill(); await sleep(500);
try { rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 }); } catch (e) { /* ignore */ }
process.exitCode = bad ? 1 : 0;

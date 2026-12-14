import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const CHROME = process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const DIST = path.resolve('dist', 'index.html');
const PORT = 9333;

const profile = mkdtempSync(path.join(tmpdir(), 'cdp-'));
const chrome = spawn(CHROME, [
  '--headless=new', '--disable-gpu', '--no-sandbox',
  '--remote-debugging-port=' + PORT,
  '--user-data-dir=' + profile,
  '--window-size=1440,1200',
  'about:blank'
], { stdio: 'ignore' });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function findTarget() {
  for (let i = 0; i < 40; i++) {
    try {
      const res = await fetch('http://127.0.0.1:' + PORT + '/json/list');
      const list = await res.json();
      const page = list.find((t) => t.type === 'page');
      if (page && page.webSocketDebuggerUrl) return page.webSocketDebuggerUrl;
    } catch (e) { /* 还没起来 */ }
    await sleep(250);
  }
  throw new Error('CDP 未就绪');
}

class CDP {
  constructor(ws) {
    this.ws = ws;
    this.id = 0;
    this.pending = new Map();
    ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(JSON.stringify(msg.error)));
        else resolve(msg.result);
      }
    });
  }
  send(method, params) {
    const id = ++this.id;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params: params || {} }));
      setTimeout(() => {
        if (this.pending.has(id)) { this.pending.delete(id); reject(new Error('timeout ' + method)); }
      }, 30000);
    });
  }
  async eval(expr) {
    const r = await this.send('Runtime.evaluate', {
      expression: expr, returnByValue: true, awaitPromise: true, timeout: 15000
    });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.text + ' :: ' + (r.exceptionDetails.exception && r.exceptionDetails.exception.description || ''));
    return r.result && r.result.value;
  }
}

const wsUrl = await findTarget();
const ws = new WebSocket(wsUrl);
await new Promise((res, rej) => { ws.addEventListener('open', res); ws.addEventListener('error', rej); });
const cdp = new CDP(ws);
await cdp.send('Page.enable');
await cdp.send('Runtime.enable');

const ROUTES = ['uuid', 'hash', 'password', 'name-en', 'name-zh', 'ip', 'phone', 'yellow', 'codec', 'crypt', 'mock', 'netcalc', 'lookup', 'data'];
const report = {};

for (const route of ROUTES) {
  await cdp.send('Page.navigate', { url: 'file:///' + DIST.split(path.sep).join('/') + '#/' + route });
  await sleep(1200);
  const info = await cdp.eval(`(() => {
    const vis = (e) => { const s = getComputedStyle(e); return s.display !== 'none' && s.visibility !== 'hidden' && (e.offsetWidth || e.offsetHeight || e.getClientRects().length); };
    const buttons = Array.from(document.querySelectorAll('button')).filter(vis)
      .map((b, i) => ({ i, text: (b.textContent || '').trim().slice(0, 24), cls: b.className }));
    const inputs = Array.from(document.querySelectorAll('input, select, textarea')).filter(vis).map((e) => ({
      tag: e.tagName.toLowerCase(), type: e.type, id: e.id, ph: e.placeholder || '', val: e.value, opts: e.tagName === 'SELECT' ? e.options.length : 0
    }));
    const tabs = Array.from(document.querySelectorAll('[role=tab], .tab, .tabs button')).filter(vis).map((b) => (b.textContent || '').trim().slice(0, 16));
    return { h1: (document.querySelector('h1') || {}).textContent || '', buttons, inputCount: inputs.length, inputs: inputs.slice(0, 12), tabs };
  })()`);
  report[route] = info;
}

console.log(JSON.stringify(report, null, 1));

ws.close();
chrome.kill();
await sleep(500);
try { rmSync(profile, { recursive: true, force: true, maxRetries: 3, retryDelay: 200 }); } catch (e) { /* 忽略 */ }

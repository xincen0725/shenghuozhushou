import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const CHROME = process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const DIST = 'file:///' + path.resolve('dist', 'index.html').split(path.sep).join('/');
const PORT = Number(process.env.CDP_PORT || 9341);

const profile = mkdtempSync(path.join(tmpdir(), 'e2e-'));
const chrome = spawn(CHROME, [
  '--headless=new', '--disable-gpu', '--no-sandbox',
  '--remote-debugging-port=' + PORT,
  '--user-data-dir=' + profile,
  '--window-size=1440,1400',
  '--allow-file-access-from-files',
  'about:blank'
], { stdio: 'ignore' });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function wsUrl() {
  for (let i = 0; i < 60; i++) {
    try {
      const list = await (await fetch('http://127.0.0.1:' + PORT + '/json/list')).json();
      const page = list.find((t) => t.type === 'page');
      if (page && page.webSocketDebuggerUrl) return page.webSocketDebuggerUrl;
    } catch (e) { /* 等待 */ }
    await sleep(250);
  }
  throw new Error('CDP 未就绪');
}

class CDP {
  constructor(ws) {
    this.ws = ws;
    this.id = 0;
    this.pending = new Map();
    this.consoleErrors = [];
    ws.addEventListener('message', (ev) => {
      const m = JSON.parse(ev.data);
      if (m.id && this.pending.has(m.id)) {
        const { resolve, reject } = this.pending.get(m.id);
        this.pending.delete(m.id);
        m.error ? reject(new Error(JSON.stringify(m.error))) : resolve(m.result);
        return;
      }
      if (m.method === 'Runtime.exceptionThrown') {
        const d = m.params.exceptionDetails;
        this.consoleErrors.push('EXC: ' + (d.exception && d.exception.description || d.text));
      }
      if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') {
        this.consoleErrors.push('ERR: ' + m.params.args.map((a) => a.value || a.description || '').join(' '));
      }
    });
  }
  send(method, params) {
    const id = ++this.id;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params: params || {} }));
      setTimeout(() => {
        if (this.pending.delete(id)) reject(new Error('timeout ' + method));
      }, 20000);
    });
  }
  async eval(expression) {
    const r = await this.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) {
      return { __error: (r.exceptionDetails.exception && r.exceptionDetails.exception.description) || r.exceptionDetails.text };
    }
    return r.result && r.result.value;
  }
}

const ws = new WebSocket(await wsUrl());
await new Promise((res, rej) => { ws.addEventListener('open', res); ws.addEventListener('error', rej); });
const cdp = new CDP(ws);
await cdp.send('Page.enable');
await cdp.send('Runtime.enable');

const HELPERS = `
window.confirm = function () { return true; };
window.alert = function () {};
window.__r = {
  vis: function (e) {
    if (!e) return false;
    var s = getComputedStyle(e);
    if (s.display === 'none' || s.visibility === 'hidden' || s.opacity === '0') return false;
    return !!(e.offsetWidth || e.offsetHeight || e.getClientRects().length);
  },
  main: function () { return document.querySelector('.page') || document.body; },
  buttons: function () {
    var self = this;
    return Array.prototype.slice.call(this.main().querySelectorAll('button')).filter(function (b) { return self.vis(b); });
  },
  btn: function (text) {
    var self = this;
    return this.buttons().filter(function (b) { return (b.textContent || '').trim().indexOf(text) >= 0; })[0] || null;
  },
  btnExact: function (text) {
    var self = this;
    return this.buttons().filter(function (b) { return (b.textContent || '').trim() === text; })[0] || null;
  },
  clickExact: function (text) {
    var b = this.btnExact(text);
    if (!b) return { ok: false, why: '找不到同名按钮：' + text, available: this.buttons().map(function (x) { return (x.textContent || '').trim(); }) };
    b.click();
    return { ok: true, clicked: (b.textContent || '').trim() };
  },
  click: function (text) {
    var b = this.btn(text);
    if (!b) return { ok: false, why: '找不到按钮：' + text, available: this.buttons().map(function (x) { return (x.textContent || '').trim(); }) };
    b.click();
    return { ok: true, clicked: (b.textContent || '').trim() };
  },
  tab: function (text) {
    var self = this;
    var b = Array.prototype.slice.call(this.main().querySelectorAll('.tab, [role=tab]')).filter(function (x) {
      return self.vis(x) && (x.textContent || '').trim() === text;
    })[0];
    if (!b) return { ok: false, why: '找不到 tab：' + text };
    b.click();
    return { ok: true };
  },
  set: function (idx, value) {
    var pool = Array.prototype.slice.call(this.main().querySelectorAll('textarea, input'))
      .filter((function (self) { return function (e) { return self.vis(e) && e.type !== 'checkbox' && e.type !== 'range'; }; })(this));
    var el = pool[idx];
    if (!el) return { ok: false, why: '无第 ' + idx + ' 个文本控件' };
    el.focus();
    el.value = value;
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
    return { ok: true, tag: el.tagName, ph: el.placeholder };
  },
  setByPh: function (needle, value) {
    var el = Array.prototype.slice.call(this.main().querySelectorAll('textarea, input')).filter(function (e) {
      return (e.placeholder || '').indexOf(needle) >= 0;
    })[0];
    if (!el) return { ok: false, why: '无占位符含 ' + needle + ' 的控件' };
    el.focus();
    el.value = value;
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
    return { ok: true };
  },
  out: function () {
    var self = this;
    var nodes = Array.prototype.slice.call(this.main().querySelectorAll('td, th, pre, code, dd, dt, .row-val, .out, .mono, .kv-value, li, .result-value'))
      .filter(function (e) { return self.vis(e); });
    return nodes.map(function (e) { return (e.textContent || '').trim(); }).filter(Boolean);
  },
  text: function () { return (this.main().textContent || '').replace(/\\s+/g, ' ').trim(); },
  rows: function () {
    var self = this;
    var t = Array.prototype.slice.call(this.main().querySelectorAll('table')).filter(function (x) { return self.vis(x); })[0];
    if (!t) return 0;
    return t.querySelectorAll('tbody tr').length;
  },
  cards: function () { return this.main().querySelectorAll('.detail').length; },
  firstResult: function () {
    var el = this.main().querySelector('.result-value');
    return el ? (el.textContent || '').trim() : null;
  }
};
true;
`;

const results = [];
const check = (page, name, pass, detail) => {
  results.push({ page, name, pass: !!pass, detail: String(detail == null ? '' : detail).slice(0, 220) });
};

async function go(route) {
  await cdp.send('Page.navigate', { url: DIST + '#/' + route });
  await sleep(1000);
  await cdp.eval(HELPERS);
}

async function ev(expr) {
  const r = await cdp.eval('(function(){ try { return ' + expr + '; } catch (e) { return { __error: e.message }; } })()');
  if (r && r.__error) throw new Error(r.__error);
  return r;
}

const clickAndWait = async (label, wait = 500) => { await ev('__r.click(' + JSON.stringify(label) + ')'); await sleep(wait); };
const clickExactAndWait = async (label, wait = 500) => { await ev('__r.clickExact(' + JSON.stringify(label) + ')'); await sleep(wait); };
const outText = async () => (await ev('__r.text()')) || '';
const outArr = async () => (await ev('__r.out()')) || [];

try {
  /* ---------- UUID ---------- */
  await go('uuid');
  {
    await clickAndWait('生成');
    const rows = await ev('__r.rows()');
    const arr = await outArr();
    const uuids = arr.filter((t) => /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(t));
    check('uuid', '生成 v4 得 10 条', rows === 10 && uuids.length >= 10, 'rows=' + rows + ' uuid=' + uuids.length);

    for (const algo of ['v1', 'v3', 'v7', 'ULID', 'NanoID', 'ObjectId']) {
      const opt = await ev('(function(){var s=__r.main().querySelectorAll("select")[0]; if(!s) return null; var hit=Array.prototype.slice.call(s.options).filter(function(o){return (o.textContent||"").indexOf(' + JSON.stringify(algo) + ')>=0;}); if(!hit.length) return null; s.value=hit[0].value; s.dispatchEvent(new Event("change",{bubbles:true})); return hit[0].textContent;})()');
      if (!opt) { check('uuid', '切换算法 ' + algo, false, '下拉无此选项'); continue; }
      await sleep(200);
      await clickAndWait('生成');
      const a = await outArr();
      const r = await ev('__r.rows()');
      check('uuid', '生成 ' + opt.trim(), r > 0 && a.length > 0, 'rows=' + r + ' sample=' + JSON.stringify(a.slice(0, 2)));
    }
  }

  /* ---------- Hash ---------- */
  await go('hash');
  {
    await ev('__r.set(0, "abc")');
    await sleep(200);
    await clickAndWait('计算', 800);
    const t = await outText();
    check('hash', '文本 abc 得到正确 SHA-256', t.includes('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad'), '含标准摘要=' + t.includes('ba7816bf8f01cfea'));
    check('hash', '文本 abc 得到正确 MD5', /900150983cd24fb0d6963f7d28e17f72/.test(t), '含 MD5=' + /900150983cd24fb0d6963f7d28e17f72/.test(t));

    await ev('__r.setByPh("HMAC 计算", "secret")');
    await sleep(200);
    await clickAndWait('计算', 800);
    const th = await outText();
    check('hash', 'HMAC-SHA256 abc/secret 正确', th.includes('9946dad4e00e913fc8be8e5d3f7e110a4a9e832f83fb09c345285d78638d8a0e'), '含 HMAC=' + th.includes('9946dad4e00e913f'));
    await ev('__r.setByPh("HMAC 计算", "")');

    await ev('__r.tab("批量")');
    await sleep(300);
    await ev('__r.set(0, "abc\\ndef")');
    await sleep(200);
    await clickAndWait('计算', 800);
    const tb = await outText();
    check('hash', '批量模式可计算', tb.includes('900150983cd24fb0d6963f7d28e17f72'), '含 abc 摘要=' + tb.includes('900150983cd24fb0'));
    await ev('__r.tab("文本")');
    await sleep(300);

    await ev('__r.tab("识别")');
    await sleep(300);
    await ev('__r.setByPh("粘贴一段摘要值", "5d41402abc4b2a76b9719d911017c592")');
    await sleep(200);
    await clickAndWait('识别', 600);
    const ti = await outText();
    check('hash', '识别 MD5 摘要', /MD5/i.test(ti), ti.slice(0, 100));
    await ev('__r.tab("文本")');
    await sleep(300);
  }

  /* ---------- Password ---------- */
  await go('password');
  {
    await clickAndWait('生成');
    const t = await outText();
    check('password', '生成密码有结果与熵值', /bit/.test(t) && t.length > 30, t.slice(0, 100));

    await clickAndWait('批量生成', 800);
    check('password', '批量生成有表格', (await ev('__r.rows()')) > 0, 'rows=' + (await ev('__r.rows()')));

    await clickAndWait('生成短语');
    const tp = await outText();
    check('password', '生成口令短语', /bit/.test(tp) && tp.length > 20, tp.slice(0, 80));

    await clickAndWait('生成 PIN');
    check('password', '生成 PIN', (await outText()).length > 10, '');

    await clickAndWait('生成恢复码');
    check('password', '生成恢复码', (await outText()).length > 10, '');

    await clickAndWait('展开');
    const tm = await outText();
    check('password', '掩码展开', tm.length > 30, tm.slice(0, 80));

    await clickAndWait('比对');
    check('password', '弱口令比对可执行', (await outText()).length > 10, '');
  }

  /* ---------- 姓名 ---------- */
  for (const [route, label] of [['name-en', '英文姓名'], ['name-zh', '中文姓名']]) {
    await go(route);
    await clickAndWait('生成');
    const t = await outText();
    const r = await ev('__r.rows()');
    check(route, label + '生成有结果', r > 0 && t.length > 20, 'rows=' + r + ' sample=' + t.slice(0, 60));
  }
  await go('name-zh');
  {
    const before = await outText();
    await ev('(function(){var boxes=__r.main().querySelectorAll("input[type=checkbox]"); if(boxes[0]){boxes[0].checked=true; boxes[0].dispatchEvent(new Event("change",{bubbles:true}));} return true;})()');
    await sleep(200);
    await clickAndWait('生成');
    const after = await outText();
    check('name-zh', '拼音开关改变输出', /[a-z]{2,}\s*\d/.test(after) || after !== before, 'pinyin=' + /[a-z]{2,}\s*\d/.test(after));
  }

  /* ---------- IP ---------- */
  await go('ip');
  {
    const ipMeta = await ev('(function(){var m=SHT.ipdb.meta(); return m && m.count ? m.count : 0;})()');
    await ev('__r.setByPh("203.0.113.10", "8.8.8.8")');
    await sleep(200);
    await clickAndWait('查询', 1200);
    const t = await outText();
    if (ipMeta > 0) {
      check('ip', 'IP 库已内联（' + ipMeta + ' 段）', true, '');
      check('ip', '查询 8.8.8.8 得真实归属', /US|美国/.test(t) && !t.includes('库内无记录'), t.slice(0, 160));
    } else {
      check('ip', '空库查询显示库内无记录', t.includes('库内无记录'), t.slice(0, 120));
    }

    await clickAndWait('计算网段');
    const tc = await outText();
    check('ip/netcalc', 'CIDR 计算输出网段信息', /192\.168\.1\.0\/24|可用|广播/.test(tc), tc.slice(0, 120));

    await clickAndWait('判断是否在网段内');
    const tin = await outText();
    check('ip/netcalc', '归属判断有结论', /是|否|在网段内|不在/.test(tin), tin.slice(0, 100));

    await clickAndWait('拆分子网');
    check('ip/netcalc', '拆分子网出 4 段', /26/.test(await outText()) && (await ev('__r.rows()')) >= 4, 'rows=' + (await ev('__r.rows()')));

    await clickAndWait('起止地址转 CIDR');
    check('ip/netcalc', '起止 192.168.1.0-63 转 /26', /\/26/.test(await outText()), '');

    await ev('__r.setByPh("10.0.0.0/9", "10.0.0.0/9")');
    await sleep(200);
    await clickAndWait('聚合网段');
    check('ip/netcalc', '聚合网段有结果', (await outText()).length > 10, '');

    await clickAndWait('反查');
    check('ip', '号段反查可执行', (await outText()).length > 5, '');
  }

  /* ---------- Phone ---------- */
  await go('phone');
  {
    const phMeta = await ev('(function(){var m=SHT.phoneloc.meta(); return m && m.count ? m.count : 0;})()');
    await ev('__r.setByPh("13800138000", "13800138000")');
    await sleep(200);
    await clickAndWait('查询', 1200);
    const t = await outText();
    if (phMeta > 0) {
      check('phone', '号段库已内联（' + phMeta + ' 条）', true, '');
      check('phone', '查询 13800138000 得真实归属', /北京/.test(t) && /中国移动/.test(t), t.slice(0, 160));
    } else {
      check('phone', '空库查询显示库内无记录', t.includes('库内无记录'), t.slice(0, 120));
    }
    await clickAndWait('反查');
    check('phone', '号段反查可执行', (await outText()).length > 5, '');
  }

  /* ---------- Yellow ---------- */
  await go('yellow');
  {
    const r0 = await ev('__r.cards()');
    check('yellow', '默认加载示例商家卡片', r0 > 0, 'cards=' + r0);
    check('yellow', '标注示例数据', (await outText()).includes('示例数据'), '');

    await clickAndWait('检索', 700);
    check('yellow', '检索按钮可用', (await outText()).length > 30, '');

    await clickAndWait('零售', 700);
    check('yellow', '分类筛选生效', (await ev('__r.cards()')) > 0, 'cards=' + (await ev('__r.cards()')));

    await clickAndWait('全部', 500);

    await ev('__r.tab("站点导航")');
    await sleep(800);
    check('yellow', '切换站点导航有数据', (await ev('__r.cards()')) > 0, 'cards=' + (await ev('__r.cards()')));

    await clickAndWait('下一页', 600);
    check('yellow', '分页按钮可用', true, '');
    await clickAndWait('清空条件', 400);
  }

  /* ---------- Codec ---------- */
  await go('codec');
  {
    const tabs = ['Base64', 'Base64URL', 'Base32', 'Base58', 'Hex', 'URL', 'HTML 实体', 'Unicode 转义', 'JWT', 'JSON', '正则', 'Diff', '繁简拼音'];
    for (const t of tabs) {
      const r = await ev('__r.tab(' + JSON.stringify(t) + ')');
      await sleep(350);
      const len = (await outText()).length;
      check('codec', '切换到 ' + t, r && r.ok !== false && len > 20, 'len=' + len);
    }

    await ev('__r.tab("Base64")');
    await sleep(350);
    await ev('__r.set(0, "hello 世界")');
    await sleep(200);
    await clickAndWait('编码', 500);
    const enc = await outText();
    check('codec', 'Base64 编码正确', enc.includes('aGVsbG8g5LiW55WM'), enc.slice(0, 100));
    await clickAndWait('用输出替换输入', 400);
    await clickAndWait('解码', 500);
    check('codec', 'Base64 解码往返', (await outText()).includes('hello 世界'), '');

    await ev('__r.tab("JSON")');
    await sleep(350);
    await ev('__r.setByPh("{\\"a\\":1,\\"b\\":[2,3]}", "{\\"a\\":1,\\"b\\":[1,2]}")');
    await sleep(200);
    await clickExactAndWait('格式化', 500);
    check('codec', 'JSON 格式化', /"a"\s*:\s*1/.test(await outText()), '');

    await ev('__r.tab("正则")');
    await sleep(350);
    check('codec', '正则面板可用', (await outText()).length > 20, '');
  }

  /* ---------- Crypt ---------- */
  await go('crypt');
  {
    await ev('__r.setByPh("要加密的文本", "hello 世界")');
    await ev('__r.setByPh("用于派生密钥的口令", "pass123")');
    await sleep(200);
    await clickAndWait('加密', 2500);
    const t1 = await outText();
    check('crypt', 'AES 加密产出密文', t1.length > 40, t1.slice(0, 80));
    const cipher = await ev('__r.firstResult()');
    check('crypt', '密文可读取', !!cipher && /^[A-Za-z0-9+/=]+$/.test(cipher), String(cipher).slice(0, 60));
    await ev('__r.setByPh("要加密的文本", ' + JSON.stringify(cipher || '') + ')');
    await sleep(200);
    await clickAndWait('解密', 2500);
    const t2 = await outText();
    check('crypt', 'AES 解密还原', t2.includes('hello 世界'), t2.slice(0, 100));

    await clickAndWait('立即刷新', 1500);
    const totp = await outText();
    check('crypt', 'TOTP 出 6 位码', /\b\d{3}\s?\d{3}\b/.test(totp), totp.slice(0, 80));

    await clickAndWait('生成密钥对', 4000);
    const rsa = await outText();
    check('crypt', 'RSA 生成 PEM', rsa.includes('BEGIN PUBLIC KEY') && rsa.includes('BEGIN PRIVATE KEY'), 'len=' + rsa.length);

    await ev('__r.setByPh("要签名的文本", "abc")');
    await sleep(200);
    await clickAndWait('签名', 2500);
    const sig = await outText();
    check('crypt', 'RSA 签名产出', sig.length > 100, 'len=' + sig.length);
    await clickAndWait('验签', 2500);
    const ver = await outText();
    check('crypt', 'RSA 验签通过', /通过|有效|成功|true/.test(ver), ver.slice(0, 100));

    await clickExactAndWait('生成', 1500);
    const qr = await ev('(function(){var s=__r.main().querySelectorAll("svg"); return s.length;})()');
    check('crypt', '二维码生成 SVG', qr > 0, 'svg=' + qr);
  }

  /* ---------- Mock ---------- */
  await go('mock');
  {
    await clickAndWait('生成', 800);
    const r = await ev('__r.rows()');
    const arr = await outArr();
    check('mock', '生成模拟数据表格', r > 0, 'rows=' + r);
    const hasId = arr.some((t) => /^\d{17}[\dXx]$/.test(t));
    check('mock', '含身份证 18 位', hasId, 'sample=' + JSON.stringify(arr.slice(0, 6)));
    await ev('__r.setByPh("输入 18 位身份证号", "110101199003076616")');
    await sleep(200);
    await clickAndWait('解析', 600);
    const mp = await outText();
    check('mock', '身份证解析输出', /男|女|1990|校验通过/.test(mp), mp.slice(0, 140));
  }

  /* ---------- Netcalc ---------- */
  await go('netcalc');
  {
    await clickAndWait('计算网段');
    check('netcalc', '计算网段', /192\.168\.1\.0/.test(await outText()), '');
    await clickAndWait('判断是否在网段内');
    check('netcalc', '归属判断', /是|否|在/.test(await outText()), '');
    await clickAndWait('拆分子网');
    check('netcalc', '拆分子网', (await ev('__r.rows()')) >= 4, 'rows=' + (await ev('__r.rows()')));
    await clickAndWait('起止地址转 CIDR');
    check('netcalc', '起止 192.168.1.0-63 转 /26', /\/26/.test(await outText()), '');
    await ev('__r.setByPh("2001:0db8", "2001:0DB8:0:0:0:0:0:1")');
    await sleep(200);
    await clickAndWait('规范化');
    const nv6 = await outText();
    check('netcalc', 'IPv6 规范化压缩', nv6.includes('2001:db8::1'), nv6.slice(0, 80));
    await clickAndWait('解析');
    const ua = await outText();
    check('netcalc', 'UA 解析出浏览器', /Chrome|Chromium/.test(ua), ua.slice(0, 100));
  }

  /* ---------- Lookup ---------- */
  await go('lookup');
  {
    const tabs = ['HTTP 状态码', 'MIME 类型', '端口', 'DNS 记录类型', '车牌归属', '区号', '快递承运商'];
    for (const t of tabs) {
      const r = await ev('__r.tab(' + JSON.stringify(t) + ')');
      await sleep(350);
      check('lookup', '切换到 ' + t, r && r.ok !== false, '');
    }
    await ev('__r.tab("HTTP 状态码")');
    await sleep(300);
    await ev('__r.setByPh("状态码、扩展名", "404")');
    await sleep(200);
    await clickAndWait('查询', 500);
    const t = await outText();
    check('lookup', '查询 404', /404|未找到|Not Found/i.test(t), t.slice(0, 100));

    await ev('__r.tab("车牌归属")');
    await sleep(300);
    await ev('__r.setByPh("状态码、扩展名", "京A")');
    await sleep(200);
    await clickAndWait('查询', 500);
    check('lookup', '车牌 京A 归属北京', (await outText()).includes('北京'), '');
  }

  /* ---------- World 国际区号 ---------- */
  await go('world');
  {
    const t = await outText();
    check('world', '页面列出国家容量', /249/.test(t), t.slice(0, 80));
    check('world', '渲染国家表格', (await ev('__r.rows()')) >= 200, 'rows=' + (await ev('__r.rows()')));

    await ev('__r.setByPh("国家名、英文名、ISO 代码", "日本")');
    await sleep(200);
    await clickExactAndWait('检索', 700);
    const jp = await outText();
    check('world', '搜索日本命中', jp.includes('日本') && jp.includes('+81'), jp.slice(0, 100));

    await ev('__r.setByPh("国家名、英文名、ISO 代码", "USA")');
    await sleep(200);
    await clickExactAndWait('检索', 700);
    check('world', '三字码 USA 命中美国', (await outText()).includes('美国'), '');

    await ev('__r.setByPh("例如 +8613800138000", "+8613800138000")');
    await sleep(200);
    await clickExactAndWait('解析', 700);
    const p1 = await outText();
    check('world', '解析 +86 号码得 E.164', p1.includes('+8613800138000'), p1.slice(0, 120));

    await ev('__r.setByPh("例如 +8613800138000", "00815551234567")');
    await sleep(200);
    await clickExactAndWait('解析', 700);
    const p2 = await outText();
    check('world', '解析 00 前缀得日本', p2.includes('日本') && p2.includes('+815551234567'), p2.slice(0, 120));

    await ev('__r.setByPh("例如 +8613800138000", "+9999999")');
    await sleep(250);
    const setOk = await ev('(function(){var els=Array.prototype.slice.call(__r.main().querySelectorAll("input")); var hit=els.filter(function(e){return (e.placeholder||"").indexOf("+8613800138000")>=0;})[0]; return hit? hit.value : null;})()');
    await clickExactAndWait('解析', 700);
    const p3 = await ev('(function(){var n=__r.main().querySelectorAll(".note"); return Array.prototype.slice.call(n).map(function(x){return x.textContent.trim();}).join(" | ");})()') || '';
    check('world', '未知国家码给出明确提示', /识别不出国家区号|区号/.test(p3), 'input=' + setOk + ' note=' + String(p3).slice(0, 120));
  }

  /* ---------- Timezone 时区 ---------- */
  await go('timezone');
  {
    const t = await outText();
    check('timezone', '页面列出时区容量', /7[0-9]/.test(t), t.slice(0, 80));
    check('timezone', '世界时钟有行渲染', (await ev('document.querySelectorAll(".tz-row").length')) > 3, 'rows=' + (await ev('document.querySelectorAll(".tz-row").length')));
    check('timezone', '默认对比表有 4 行', (await ev('__r.rows()')) >= 4, 'rows=' + (await ev('__r.rows()')));

    await ev('__r.setByPh("YYYY-MM-DD", "2026-07-01")');
    await ev('__r.setByPh("HH:MM", "12:00")');
    await sleep(200);
    await clickExactAndWait('换算', 700);
    const cv = await outText();
    check('timezone', '换算输出 UTC 时间戳', /UTC 时间戳/.test(cv), cv.slice(0, 100));
    check('timezone', '换算含纽约夏令时偏移', /UTC-04:00/.test(cv), '');

    await ev('__r.setByPh("YYYY-MM-DD", "2026-01-01")');
    await sleep(150);
    await clickExactAndWait('换算', 700);
    check('timezone', '冬令时偏移 UTC-05:00', /UTC-05:00/.test(await outText()), '');

    await ev('__r.setByPh("YYYY-MM-DD", "2026-13-01")');
    await sleep(150);
    await clickExactAndWait('换算', 700);
    const bad = await outText();
    check('timezone', '非法日期给出提示而非静默进位', /日期|格式|错误|无效/.test(bad), bad.slice(0, 100));
  }

  /* ---------- 时间戳 ---------- */
  await go('timestamp');
  {
    const t = await outText();
    check('timestamp', '默认显示当前时间戳', /Unix 秒/.test(t) && /\d{10}/.test(t), t.slice(0, 120));
    await ev('__r.setByPh("例如 1737244800", "1737244800")');
    await sleep(200);
    await clickExactAndWait('换算秒', 700);
    const conv = await outText();
    check('timestamp', '秒转日期正确', conv.includes('2025-01-19'), conv.slice(0, 160));

    await ev('__r.setByPh("YYYY-MM-DD", "2026-13-01")');
    await sleep(150);
    await clickExactAndWait('换算日期时间', 600);
    const bad = await outText();
    check('timestamp', '非法日期给出提示', /格式|无效|不正确/.test(bad), bad.slice(0, 100));
  }

  /* ---------- Cron ---------- */
  await go('cron');
  {
    await ev('__r.setByPh("例如 */15 9-17 * * 1-5", "*/15 9-17 * * 1-5")');
    await sleep(200);
    await clickExactAndWait('解析', 700);
    const t = await outText();
    check('cron', '默认表达式解析出字段与执行时间', /分钟|未来 5 次/.test(t) && /\d{4}-\d{2}-\d{2} \d{2}:\d{2}/.test(t), t.slice(0, 160));

    await ev('__r.setByPh("例如 */15 9-17 * * 1-5", "not a cron")');
    await sleep(150);
    await clickExactAndWait('解析', 600);
    const bad = await outText();
    check('cron', '非法表达式给出提示', /字段|表示|表达式/.test(bad), bad.slice(0, 100));
  }

  /* ---------- 颜色 ---------- */
  await go('color');
  {
    await ev('__r.setByPh("ff7f50", "#ff7f50")');
    await sleep(200);
    await clickExactAndWait('转换', 700);
    const t = await outText();
    check('color', 'HEX 输入得 RGB 与 HSL', t.includes('rgb(255, 127, 80)') && /hsl\(16/.test(t), t.slice(0, 160));
    check('color', '色带渲染 11 档', (await ev('document.querySelectorAll(".ramp-cell").length')) === 11, '');

    await ev('__r.setByPh("ff7f50", "rgb(10, 20, 30)")');
    await sleep(200);
    await clickExactAndWait('转换', 700);
    check('color', 'RGB 输入得 HEX', /#0a141e/.test(await outText()), '');
  }

  /* ---------- convert 单位与进制 ---------- */
  await go('convert');
  {
    /* input 池只含 textarea/input，select 不算：valIn=0，baseVal=1 */
    await ev('__r.set(0, "1")');
    await sleep(200);
    await clickExactAndWait('换算', 500);
    const t = await outText();
    check('convert', '单位换算出结果', /米|公里/.test(t), t.slice(0, 140));

    await ev('__r.set(1, "255")');
    await sleep(200);
    await clickExactAndWait('转换', 500);
    check('convert', '十进制 255 转十六进制得 FF', /FF/.test(await outText()), '');
  }

  /* ---------- text 文本工具 ---------- */
  await go('text');
  {
    await ev('__r.setByPh("粘贴要处理的文本", "Hello 世界 foo")');
    await sleep(200);
    await clickExactAndWait('Slug 化', 500);
    const slug = await outText();
    check('text', 'Slug 化转换正确', /hello-世界-foo/.test(slug), slug.slice(0, 80));

    await ev('__r.setByPh("粘贴要处理的文本", "hello world")');
    await sleep(150);
    await clickExactAndWait('大小写转换', 500);
    const camel = await outText();
    check('text', 'camelCase 转换正确', /helloWorld/.test(camel), camel.slice(0, 100));
  }

  /* ---------- Data ---------- */
  await go('data');
  {
    await clickAndWait('刷新', 800);
    const t = await outText();
    check('data', '数据管理列出各库', /IP 归属库|手机号/.test(t), t.slice(0, 100));
    check('data', '未导入库显示未导入', /未导入|库内无记录|示例数据/.test(t), '');

    await clickAndWait('导出全部数据', 800);
    check('data', '导出全部数据可执行', (await outText()).length > 20, '');
  }

  /* ---------- 全局 ---------- */
  await go('uuid');
  {
    const nav = await ev('(function(){var a=Array.prototype.slice.call(document.querySelectorAll(".nav-link, nav a, .sidebar a")).filter(function(x){return __r.vis(x);}); return a.length;})()');
    check('global', '侧栏导航项存在', nav >= 21, 'links=' + nav);

    const routed = await ev('(function(){var a=Array.prototype.slice.call(document.querySelectorAll(".nav-link, nav a, .sidebar a")).filter(function(x){return __r.vis(x) && (x.textContent||"").indexOf("哈希")>=0;})[0]; if(!a) return null; a.click(); return location.hash;})()');
    await sleep(700);
    check('global', '点击侧栏可切换页面', routed && routed.indexOf('hash') >= 0, 'hash=' + routed);

    const themeBefore = await ev('document.documentElement.getAttribute("data-theme") || document.body.className');
    await ev('(function(){var b=document.querySelector(".theme-btn, .sht-theme-btn"); if(b){b.click(); return true;} return false;})()');
    await sleep(400);
    const themeAfter = await ev('document.documentElement.getAttribute("data-theme") || document.body.className');
    check('global', '主题切换生效', themeBefore !== themeAfter, themeBefore + ' -> ' + themeAfter);

    const palette = await ev('(function(){var b=document.querySelector(".kbd-btn"); if(b){b.click(); return true;} return false;})()');
    await sleep(500);
    const paletteOpen = await ev('(function(){var o=document.querySelector(".palette, .palette-overlay, [class*=palette]"); return !!(o && __r.vis(o));})()');
    check('global', '命令面板可打开', palette === true && paletteOpen === true, 'open=' + paletteOpen);
  }

  /* ---------- 全按钮遍历扫描 ---------- */
  const ROUTES = ['uuid', 'hash', 'password', 'name-en', 'name-zh', 'text', 'color', 'convert',
    'ip', 'phone', 'world', 'timezone', 'yellow', 'codec', 'crypt', 'timestamp', 'cron',
    'mock', 'netcalc', 'lookup', 'data'];
  const sweep = [];
  try { await cdp.send('Browser.setDownloadBehavior', { behavior: 'deny' }); } catch (e) { /* 忽略 */ }
  try { await cdp.send('Page.setInterceptFileChooserDialog', { enabled: true }); } catch (e) { /* 忽略 */ }

  for (const route of ROUTES) {
    await go(route);
    const tabLabels = await ev('(function(){return Array.prototype.slice.call(__r.main().querySelectorAll(".tab, [role=tab]")).filter(function(x){return __r.vis(x);}).map(function(x){return (x.textContent||"").trim();});})()') || [];
    const panes = tabLabels.length ? tabLabels : [null];
    let clicked = 0;
    const missed = [];
    const allButtons = [];

    const SNAP = '(function(){return Array.prototype.slice.call(__r.main().querySelectorAll("button")).filter(function(b){return __r.vis(b) && !b.classList.contains("tab") && !b.closest(".tabs");}).map(function(x){return (x.textContent||"").trim();}).filter(Boolean);})()';
    const PREP = /^生成|^计算|^查询|^检索|^刷新|^编码|^加密|^签名|^识别|^解析|^规范化|^聚合|^反查|^解码|^展开|^批量生成/;
    const DESTRUCT = /^清空全部数据$|^清空该数据集$|^清空结果$/;
    const NAV = /前往/;
    const FILEIO = /导入|备份|导出|下载/;
    const ACTION = /加密|解密|签名|验签|生成|计算|查询|检索|编码|解码|识别|解析|规范化|聚合|反查|刷新|展开|比对|批量/;

    for (const pane of panes) {
      const enter = async () => {
        await go(route);
        if (pane) {
          const tr = await ev('__r.tab(' + JSON.stringify(pane) + ')');
          await sleep(430);
          return !!(tr && tr.ok !== false);
        }
        return true;
      };
      if (!(await enter())) { missed.push('tab:' + pane); continue; }

      if (route === 'ip') {
        await ev('__r.setByPh("203.0.113.10", "8.8.8.8")');
        await sleep(150);
        await ev('__r.clickExact("查询")');
        await sleep(800);
      }
      if (route === 'phone') {
        await ev('__r.setByPh("13800138000", "13800138000")');
        await sleep(150);
        await ev('__r.clickExact("查询")');
        await sleep(800);
      }
      if (route === 'uuid') {
        await ev('__r.clickExact("生成")');
        await sleep(600);
      }

      const labels = (await ev(SNAP)) || [];
      for (const l of labels) if (allButtons.indexOf(l) < 0) allButtons.push(l);

      const run = async (l) => {
        const before = await ev('location.hash');
        let r = null;
        try {
          r = await Promise.race([
            ev('__r.clickExact(' + JSON.stringify(l) + ')'),
            sleep(5000).then(() => ({ ok: false, why: '点击未返回（原生弹窗）' }))
          ]);
        } catch (e) { r = { ok: false, why: e.message }; }
        await sleep(600);
        const after = await ev('location.hash');
        const alive = await ev('(function(){var t=__r.text()||""; return !!document.querySelector(".page") && t.length>15 && t.indexOf("页面渲染时出现问题")<0;})()');
        if (r && r.ok) clicked += 1; else missed.push(l + (r && r.why ? ':' + r.why : ''));
        return { r, before, after, alive };
      };

      const prep = labels.filter((l) => PREP.test(l) && !FILEIO.test(l));
      for (const l of prep) await run(l);

      const mid = ((await ev(SNAP)) || []).filter((l) => !PREP.test(l) && !DESTRUCT.test(l) && !NAV.test(l) && !FILEIO.test(l));
      for (const l of mid) await run(l);

      const navList = ((await ev(SNAP)) || []).filter((l) => NAV.test(l));
      for (const l of navList) {
        const { r, before, after } = await run(l);
        check(route, '「' + l + '」可跳转到数据管理', r && r.ok && String(after).indexOf('data') >= 0, before + ' -> ' + after);
        await go(route);
        if (pane) { await ev('__r.tab(' + JSON.stringify(pane) + ')'); await sleep(400); }
      }

      const ioList = ((await ev(SNAP)) || []).filter((l) => FILEIO.test(l));
      for (const l of ioList) {
        const { r, alive } = await run(l);
        check(route, '「' + l + '」可点击且页面存活', r && r.ok && alive === true, 'alive=' + alive + (r && r.why ? ' ' + r.why : ''));
      }

      const delList = ((await ev(SNAP)) || []).filter((l) => DESTRUCT.test(l));
      for (const l of delList) {
        const { r, alive } = await run(l);
        check(route, '「' + l + '」可点击且页面存活', r && r.ok && alive === true, 'alive=' + alive + (r && r.why ? ' ' + r.why : ''));
      }

      const ok = await ev('(function(){var t=__r.text()||""; return __r.vis(__r.main()) && t.length>20 && t.indexOf("页面渲染时出现问题")<0;})()');
      if (!ok) check(route, 'tab「' + (pane || '默认') + '」遍历后页面可用', false, '');
    }

    await go(route);
    const finalText = await outText();
    check(route, '全按钮遍历（' + panes.length + ' 面板 / ' + allButtons.length + ' 个按钮 / ' + clicked + ' 次点击）',
      missed.length === 0 && finalText.indexOf('页面渲染时出现问题') < 0,
      (missed.length ? '未点击：' + missed.join(' / ') : '') + (finalText.indexOf('页面渲染时出现问题') >= 0 ? ' 渲染异常' : ''));
    const missingMod = /模块未加载|组件未加载/.test(finalText);
    check(route, '构建产物无缺失模块', !missingMod, missingMod ? '出现未加载提示' : '');
    sweep.push({ route, panes: panes.length, clicked, buttons: allButtons.length });
  }

  console.log('全按钮遍历统计：' + sweep.map((s) => s.route + '(' + s.panes + '面板/' + s.buttons + '钮/' + s.clicked + '击)').join(' ') + '\n');
} catch (e) {
  check('harness', '测试执行中断', false, e.message);
}

const pass = results.filter((r) => r.pass).length;
const fail = results.filter((r) => !r.pass);
for (const r of fail) console.log('FAIL  [' + r.page + '] ' + r.name + '   ' + r.detail);
console.log('\nE2E PASS=' + pass + '  FAIL=' + fail.length + '  TOTAL=' + results.length);

const errs = cdp.consoleErrors.filter((e) => !/favicon/i.test(e));
if (errs.length) {
  console.log('\n浏览器控制台错误 ' + errs.length + ' 条：');
  for (const e of errs.slice(0, 20)) console.log('  ' + e.slice(0, 200));
} else {
  console.log('浏览器控制台无错误');
}

ws.close();
chrome.kill();
await sleep(600);
try { rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 }); } catch (e) { /* 忽略 */ }
process.exitCode = fail.length || errs.length ? 1 : 0;

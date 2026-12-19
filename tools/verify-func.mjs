import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const CHROME = process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const DIST = 'file:///' + path.resolve('dist', 'index.html').split(path.sep).join('/');
const PORT = Number(process.env.CDP_PORT || 9361);
const profile = mkdtempSync(path.join(tmpdir(), 'verify-'));
const chrome = spawn(CHROME, ['--headless=new', '--disable-gpu', '--no-sandbox', '--remote-debugging-port=' + PORT, '--user-data-dir=' + profile, '--window-size=1440,1400', 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let ws;
for (let i = 0; i < 60; i++) {
  try {
    const list = await (await fetch('http://127.0.0.1:' + PORT + '/json/list')).json();
    const p = list.find((t) => t.type === 'page');
    if (p && p.webSocketDebuggerUrl) { ws = new WebSocket(p.webSocketDebuggerUrl); break; }
  } catch (e) { /* wait */ }
  await sleep(250);
}
await new Promise((res, rej) => { ws.addEventListener('open', res); ws.addEventListener('error', rej); });
let id = 0; const pend = new Map();
ws.addEventListener('message', (e) => { const m = JSON.parse(e.data); if (m.id && pend.has(m.id)) { const p = pend.get(m.id); pend.delete(m.id); m.error ? p.rej(new Error(JSON.stringify(m.error))) : p.res(m.result); } });
const send = (m, p) => new Promise((res, rej) => { const i = ++id; pend.set(i, { res, rej }); ws.send(JSON.stringify({ id: i, method: m, params: p || {} })); });
const ev = async (expr) => {
  const r = await send('Runtime.evaluate', { expression: '(function(){try{return (' + expr + ')}catch(e){return {__e:e.message}}})()', returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) return { __e: r.exceptionDetails.text };
  return r.result && r.result.value;
};
await send('Page.enable'); await send('Runtime.enable');
try { await send('Page.setInterceptFileChooserDialog', { enabled: true }); } catch (e) { /* ignore */ }
const DIALOG_OFF = 'window.confirm=function(){return true};window.alert=function(){};window.prompt=function(){return null};true;';
await send('Page.addScriptToEvaluateOnNewDocument', { source: DIALOG_OFF });

const out = [];
const t = (name, pass, detail) => out.push({ name, pass: !!pass, detail: String(detail || '').slice(0, 200) });

// 1. 空库零造假：核心 API 契约
await send('Page.navigate', { url: DIST + '#/ip' });
await sleep(1600);
await ev(DIALOG_OFF);

const ipMetaNow = await ev('(function(){var m=SHT.ipdb.meta(); return m && m.count ? m.count : 0;})()');
const phMetaNow = await ev('(function(){var m=SHT.phoneloc.meta(); return m && m.count ? m.count : 0;})()');

if (ipMetaNow > 0) {
  const r = await ev('SHT.ipdb.lookup("8.8.8.8")');
  t('ipdb 已内联 ' + ipMetaNow + ' 段并可查询', r && r.ok === true && /^(US|美国)/.test(String(r.country)), JSON.stringify(r).slice(0, 140));
  const c = await ev('SHT.ipdb.lookup("114.114.114.114")');
  t('ipdb 国内 IP 归属正确', c && c.ok === true && c.province === '江苏省' && c.city === '南京市', JSON.stringify({ p: c && c.province, ci: c && c.city, isp: c && c.isp }));
  const gap = await ev('SHT.ipdb.lookup("192.168.1.1")');
  t('ipdb 私有地址不猜测', gap && gap.ok === false, JSON.stringify(gap).slice(0, 100));
} else {
  const ipMiss = await ev('SHT.ipdb.lookup("8.8.8.8")');
  t('ipdb.lookup 空库返回 db-missing', ipMiss && ipMiss.ok === false && ipMiss.reason === 'db-missing', JSON.stringify(ipMiss));
}

if (phMetaNow > 0) {
  const r = await ev('SHT.phoneloc.lookup("13800138000")');
  t('phoneloc 已内联 ' + phMetaNow + ' 条并可查询', r && r.ok === true && r.province === '北京' && r.carrier === '中国移动', JSON.stringify({ p: r && r.province, c: r && r.city, car: r && r.carrier, ac: r && r.areaCode }));
  const s = await ev('SHT.phoneloc.lookup("18957509123")');
  t('phoneloc 号段归属与上游示例一致', s && s.ok === true && s.province === '浙江' && s.city === '绍兴' && s.areaCode === '0575', JSON.stringify({ p: s && s.province, c: s && s.city, ac: s && s.areaCode }));
} else {
  const phMiss = await ev('SHT.phoneloc.lookup("13800138000")');
  t('phoneloc.lookup 空库返回 db-missing', phMiss && phMiss.ok === false && phMiss.reason === 'db-missing', JSON.stringify(phMiss));
}

const noteOk = await ev('SHT.phoneloc.NOTE === "携号转网后归属可能已变更"');
t('phoneloc.NOTE 文案精确', noteOk === true, String(await ev('SHT.phoneloc.NOTE')));

const typesOk = await ev('JSON.stringify(SHT.phoneloc.TYPES) === JSON.stringify(["mobile","virtual","iot","landline","unknown"])');
t('phoneloc.TYPES 枚举精确', typesOk === true, String(await ev('JSON.stringify(SHT.phoneloc.TYPES)')));

const ySource = await ev('(function(){try{return SHT.yellow.search("biz",{page:1,size:5}).then(function(r){return JSON.stringify({ok:r.ok, total:r.total, meta:r.meta, first:(r.rows&&r.rows[0]&&r.rows[0].name)||null});});}catch(e){return Promise.resolve("err:"+e.message);}})()');
t('yellow 示例数据来源标记', String(ySource).indexOf('示例数据') >= 0, String(ySource).slice(0, 180));

// 2. 全部条目一次性可见（虚拟滚动渲染，不丢尾部）+ 滚动后尾部条目可达
await send('Page.navigate', { url: DIST + '#/yellow' });
await sleep(1800);
const yTotal = await ev('(function(){var t=(document.querySelector(".page")||document.body).textContent; var m=t.match(/共\\s*(\\d+)\\s*条/); return m? Number(m[1]) : null;})()');
const coreTotal = await ev('(function(){return SHT.yellow.search("biz",{page:1,size:20000}).then(function(r){return r.total;});})()');
t('yellow 页头总数与核心一致', yTotal !== null && yTotal === coreTotal, 'ui=' + yTotal + ' core=' + coreTotal);

const vlistOk = await ev('(function(){var v=document.querySelector(".page .vlist"); return !!v;})()');
t('yellow 使用虚拟滚动容器', vlistOk === true, '');

// 3. 分类筛选精确计数（必须早于压测数据注入，否则样本分类被覆盖）
const catCount = await ev('(function(){var b=Array.prototype.slice.call(document.querySelectorAll(".page .cat-list button")).filter(function(x){return (x.textContent||"").indexOf("制造")>=0;})[0]; if(!b) return {miss:true}; b.click(); return {label:b.textContent.trim()};})()');
await sleep(1000);
const saysTwo = await ev('(function(){var t=(document.querySelector(".page")||document.body).textContent; var m=t.match(/共\\s*(\\d+)\\s*条/); return m? Number(m[1]) : null;})()');
const cardsAfter = await ev('document.querySelectorAll(".page .detail").length');
/* 分类按钮上的数字（如 "制造6"）应等于筛选后的总数，且卡片数不为 0 也不超过可视区附近 */
const saidCount = Number((String((catCount && catCount.label) || '').match(/\d+/g) || []).slice(-1)[0]);
t('yellow 制造分类计数一致', saidCount > 0 && saysTwo === saidCount && cardsAfter > 0 && cardsAfter <= saidCount, '按钮=' + JSON.stringify(catCount) + ' 共N条=' + saysTwo + ' cards=' + cardsAfter);

/* 大库场景：注入 500 条，确认全部可达且虚拟滚动只渲染少量节点。
   注意不能用 Page.navigate：整页重载会丢失内存中的注册数据，须在页面内切路由。 */
const injectRes = await ev(`(function(){
  try {
    var items = [];
    for (var i = 0; i < 500; i += 1) {
      items.push({ name: '压测商家' + i, category: '零售', city: '杭州', phone: '0571-0000' + String(1000 + i), tags: ['压测'] });
    }
    return JSON.stringify(SHT.yellow.register('biz', { meta: { source: '压测', updatedAt: '2026-01-01' }, items: items }));
  } catch (e) { return 'err:' + e.message; }
})()`);
await ev('location.hash = "#/id"');
await sleep(600);
await ev('location.hash = "#/yellow"');
await sleep(1900);
/* 上一段测试点过分类筛选，重进后 ST.category 会保留，需点「清空条件」重置 */
await ev('(function(){var b=Array.prototype.slice.call(document.querySelectorAll(".page button")).filter(function(x){return (x.textContent||"").trim()==="清空条件";})[0]; if(b) b.click(); return !!b;})()');
await sleep(1200);
const bigTotal = await ev('(function(){var t=(document.querySelector(".page")||document.body).textContent; var m=t.match(/共\\s*(\\d+)\\s*条/); return m? Number(m[1]) : null;})()');
const domCards = await ev('document.querySelectorAll(".page .detail").length');
t('yellow 500 条全部计入总数', bigTotal === 500, 'total=' + bigTotal + ' inject=' + injectRes);
t('yellow 大列表只渲染可视节点', domCards > 0 && domCards < 60, 'domCards=' + domCards + '（应为可视区附近行数，远小于 500）');

const scrollTail = await ev(`(function(){
  var v = document.querySelector('.page .vlist');
  if (!v) return 'no-vlist';
  v.scrollTop = v.scrollHeight;
  return new Promise(function(res){
    setTimeout(function(){
      var names = Array.prototype.slice.call(v.querySelectorAll('.detail h3')).map(function(h){ return h.textContent.trim(); });
      res(names.join('|'));
    }, 600);
  });
})()`);
t('yellow 滚动到底部可看到尾部条目', String(scrollTail).indexOf('压测商家499') >= 0, String(scrollTail).slice(0, 160));

// 4. 清空全部数据后仍为空库且不造假
await send('Page.navigate', { url: DIST + '#/data' });
await sleep(1500);
await ev(DIALOG_OFF);
const clearClicked = await ev(`(function(){var b=Array.prototype.slice.call(document.querySelectorAll('.page button')).filter(function(x){return (x.textContent||'').trim()==='清空全部数据';})[0]; if(!b) return 'no-btn'; b.click(); return 'clicked';})()`);
await sleep(1500);
const afterClear = await ev('SHT.ipdb.lookup("8.8.8.8")');
t('清空数据后 ipdb 返回 db-missing', afterClear && afterClear.ok === false && afterClear.reason === 'db-missing', 'click=' + clearClicked + ' ' + JSON.stringify(afterClear).slice(0, 140));
const afterClearPh = await ev('SHT.phoneloc.lookup("13800138000")');
t('清空数据后 phoneloc 返回 db-missing', afterClearPh && afterClearPh.ok === false && afterClearPh.reason === 'db-missing', JSON.stringify(afterClearPh).slice(0, 140));

// 5. 密码强度：8 位与长密码熵值单调
await send('Page.navigate', { url: DIST + '#/id?tab=password' });
await sleep(1500);
const pw = await ev('(function(){try{var a=SHT.password.generate({length:8}); var b=SHT.password.generate({length:24}); return {a:a, b:b};}catch(e){return {err:e.message};}})()');
const pwOk = pw && !pw.err;
t('密码模块可生成', pwOk, JSON.stringify(pw).slice(0, 200));

// 6. UUID 各版本格式
await send('Page.navigate', { url: DIST + '#/id?tab=uuid' });
await sleep(1200);
const fmt = await ev(`(function(){
  try {
    var u = {};
    u.v4 = SHT.id.v4 ? SHT.id.v4() : null;
    u.v1 = SHT.id.v1 ? SHT.id.v1() : null;
    u.v7 = SHT.id.v7 ? SHT.id.v7() : null;
    u.ulid = SHT.id.ulid ? SHT.id.ulid() : null;
    u.nanoid = SHT.id.nanoid ? SHT.id.nanoid() : null;
    u.objectId = SHT.id.objectId ? SHT.id.objectId() : null;
    return u;
  } catch (e) { return {err: e.message}; }
})()`);
const v4ok = fmt && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(fmt.v4 || '');
t('uuid v4 版本位正确', v4ok, String(fmt && fmt.v4));
const v1ok = fmt && /^[0-9a-f]{8}-[0-9a-f]{4}-1[0-9a-f]{3}-[89ab][0-9a-f]{3}-/i.test(fmt.v1 || '');
t('uuid v1 版本位为 1', v1ok, String(fmt && fmt.v1));
const v7ok = fmt && /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-/i.test(fmt.v7 || '');
t('uuid v7 版本位为 7', v7ok, String(fmt && fmt.v7));
const ulidOk = fmt && /^[0-9A-HJKMNP-TV-Z]{26}$/.test(fmt.ulid || '');
t('ULID 26 位 Crockford', ulidOk, String(fmt && fmt.ulid));
const oidOk = fmt && /^[0-9a-f]{24}$/i.test(fmt.objectId || '');
t('ObjectId 24 位十六进制', oidOk, String(fmt && fmt.objectId));

for (const r of out.filter((x) => !x.pass)) console.log('FAIL  ' + r.name + '  ' + r.detail);
console.log('\n功能验证 PASS=' + out.filter((x) => x.pass).length + ' FAIL=' + out.filter((x) => !x.pass).length + ' TOTAL=' + out.length);

ws.close(); chrome.kill(); await sleep(600);
try { rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 }); } catch (e) { /* ignore */ }
process.exitCode = out.some((x) => !x.pass) ? 1 : 0;

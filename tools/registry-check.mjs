import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

/* 页面注册一致性门禁：页面模块、构建顺序、侧栏分组、速查数据四者必须对齐。
   借鉴同类项目在 CI 里比对 tools.json 与首页目录的做法，避免新增页面时漏注册。 */

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const pagesDir = join(ROOT, 'src', 'ui', 'pages');
const buildSrc = readFileSync(join(ROOT, 'build.mjs'), 'utf8');
const shellSrc = readFileSync(join(ROOT, 'src', 'ui', 'shell.js'), 'utf8');

const problems = [];
const ok = (name, cond, detail) => {
  console.log((cond ? 'PASS ' : 'FAIL ') + name + (detail ? '   ' + detail : ''));
  if (!cond) problems.push(name + (detail ? '   ' + detail : ''));
};

/* 1. src/ui/pages 下的每个文件都应有 ui.pages.<id> 注册，且 id 与文件名一致 */
const files = readdirSync(pagesDir).filter((f) => f.endsWith('.js')).sort();
const ids = files.map((f) => f.replace(/\.js$/, ''));
for (const f of files) {
  const text = readFileSync(join(pagesDir, f), 'utf8');
  const id = f.replace(/\.js$/, '');
  /* 带连字符的 id 必须用方括号写法，两种写法都接受 */
  const dotted = new RegExp('ui\\.pages\\.' + id.replace(/[-]/g, '\\-') + '\\s*=');
  const bracketed = new RegExp("ui\\.pages\\['" + id + "'\\]\\s*=");
  const hit = dotted.test(text) || bracketed.test(text);
  ok('页面文件注册 ui.pages.' + id, hit, hit ? '' : '文件内未找到 ui.pages.' + id + ' =');
}

/* 2. 每个页面 id 都在 build.mjs 的 BODY_ORDER 里 */
const orderBlock = /BODY_ORDER\s*=\s*\[([\s\S]*?)\];/.exec(buildSrc);
const orderList = orderBlock ? Array.from(orderBlock[1].matchAll(/'([^']+)'/g)).map((m) => m[1]) : [];
for (const id of ids) {
  const p = 'src/ui/pages/' + id + '.js';
  ok('构建顺序含 ' + p, orderList.includes(p));
}

/* 2b. 源码版 index.html 的 script 顺序必须与构建顺序一致（含尾部模块）。
       直接双击源码 index.html 时走的是这条路径，漏标签会显示「页面模块未加载」。 */
const tailBlock = /TAIL_ORDER\s*=\s*\[([\s\S]*?)\];/.exec(buildSrc);
const tailList = tailBlock ? Array.from(tailBlock[1].matchAll(/'([^']+)'/g)).map((m) => m[1]) : [];
const fullOrder = orderList.concat(tailList);
const indexSrc = readFileSync(join(ROOT, 'index.html'), 'utf8');
const htmlScripts = Array.from(indexSrc.matchAll(/<script\s+src="([^"]+)"><\/script>/g)).map((m) => m[1]);
ok('index.html 引用的脚本数量与构建顺序一致', htmlScripts.length === fullOrder.length, htmlScripts.length + ' vs ' + fullOrder.length);
const missingInHtml = fullOrder.filter((p) => !htmlScripts.includes(p));
const extraInHtml = htmlScripts.filter((p) => !fullOrder.includes(p));
ok('index.html 无遗漏脚本', missingInHtml.length === 0, missingInHtml.join(', '));
ok('index.html 无多余脚本', extraInHtml.length === 0, extraInHtml.join(', '));
const sameOrder = htmlScripts.length === fullOrder.length && htmlScripts.every((p, i) => p === fullOrder[i]);
ok('index.html 脚本顺序与构建顺序完全相同', sameOrder,
  sameOrder ? '' : '首个差异：' + htmlScripts.find((p, i) => p !== fullOrder[i]) + ' vs ' + fullOrder.find((p, i) => p !== htmlScripts[i]));

/* 3. 每个页面 id 都在 shell.js 的 GROUPS 里出现一次 */
const groupBlock = /GROUPS\s*=\s*\[([\s\S]*?)\];/.exec(shellSrc);
const groupText = groupBlock ? groupBlock[1] : '';
const grouped = Array.from(groupText.matchAll(/ids:\s*\[([^\]]*)\]/g)).flatMap((m) => Array.from(m[1].matchAll(/'([^']+)'/g)).map((x) => x[1]));
for (const id of ids) {
  const n = grouped.filter((x) => x === id).length;
  ok('侧栏分组含 ' + id + '（一次）', n === 1, n === 0 ? '未出现在 GROUPS' : n > 1 ? '出现 ' + n + ' 次' : '');
}

/* 4. GROUPS 里不应有指向不存在页面的 id */
for (const id of grouped) {
  ok('分组 id 有对应页面 ' + id, ids.includes(id));
}

/* 5. 每个页面都在 FALLBACK 里有标题与描述 */
const fallbackBlock = /FALLBACK\s*=\s*\{([\s\S]*?)\};/.exec(shellSrc);
const fallbackText = fallbackBlock ? fallbackBlock[1] : '';
for (const id of ids) {
  const key = id.indexOf('-') >= 0 ? "'" + id + "'" : id;
  ok('FALLBACK 含 ' + id, fallbackText.indexOf(key + ':') >= 0);
}

/* 6. 核心模块顺序：页面用到的 SHT.* 命名空间都在 shell.js 之前定义 */
const worldOk = orderList.indexOf('src/core/world.js') >= 0 && orderList.indexOf('src/core/tz.js') >= 0;
ok('国际模块在构建顺序中且位于页面之前', worldOk,
  'world=' + orderList.indexOf('src/core/world.js') + ' tz=' + orderList.indexOf('src/core/tz.js'));
if (worldOk) {
  const firstPage = Math.min(...orderList.map((p, i) => (p.indexOf('src/ui/pages/') === 0 ? i : 9999)));
  ok('world.js 在第一个页面之前', orderList.indexOf('src/core/world.js') < firstPage);
  ok('tz.js 在第一个页面之前', orderList.indexOf('src/core/tz.js') < firstPage);
}

/* 7. dist 存在时校验产物含全部页面与关键文案 */
const distFile = join(ROOT, 'dist', 'index.html');
if (existsSync(distFile)) {
  const html = readFileSync(distFile, 'utf8');
  const missing = ids.filter((id) => html.indexOf("pages." + id) < 0 && html.indexOf("'" + id + "'") < 0);
  ok('产物含全部 ' + ids.length + ' 个页面', missing.length === 0, missing.join(', '));
  ok('产物含国际区号解析文案', html.indexOf('识别不出国家区号') >= 0);
  ok('产物含时区换算文案', html.indexOf('时区换算') >= 0);
} else {
  console.log('SKIP 产物检查（dist/index.html 不存在，先运行 node build.mjs）');
}

console.log('\n' + (problems.length ? problems.length + ' 项未通过' : '页面注册一致性检查全部通过（' + ids.length + ' 个页面）'));
if (problems.length) process.exitCode = 1;

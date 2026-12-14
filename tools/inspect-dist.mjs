import fs from 'node:fs';
import path from 'node:path';

const dist = path.resolve('dist', 'index.html');
if (!fs.existsSync(dist)) {
  console.error('缺少 dist/index.html，先运行 node build.mjs');
  process.exit(1);
}

const html = fs.readFileSync(dist, 'utf8');
const bytes = Buffer.byteLength(html, 'utf8');
const checks = [];
const add = (name, pass, detail) => checks.push({ name, pass, detail: detail == null ? '' : String(detail) });

add('单文件产物存在', true, (bytes / 1024).toFixed(1) + ' KB');
add('无外部 script/link 地址', !/(?:src|href)\s*=\s*["']https?:/i.test(html));
add('无 type="module"', !/type\s*=\s*["']module/i.test(html));
add('无 ESM import 语句', !/^\s*import\s/m.test(html));
add('无 ESM export 语句', !/^\s*export\s/m.test(html));
add('无 eval 调用', !/\beval\s*\(/.test(html));
add('无 new Function', !/new\s+Function\s*\(/.test(html));
add('样式已内联', /<style>/.test(html));
add('脚本已内联', (html.match(/<script\b/gi) || []).length === 1, (html.match(/<script\b/gi) || []).length + ' 个 script 标签');
add('内联了压缩的黄页数据块', /inlinePacked[\s\S]{0,80}yellow-biz/.test(html), '压缩后数据以 Base64 内联');
add('产物含内置 inflate 解压器', /inflateRaw/.test(html) && /decodeBase64/.test(html));
add('压缩数据块不是空值', (function () {
  const m = /packed\["yellow-biz"\]\s*=\s*"([A-Za-z0-9+/=]{50,})"/.exec(html) || /packed\['yellow-biz'\]\s*=\s*"([A-Za-z0-9+/=]{50,})"/.exec(html);
  return !!m;
})());
add('含 16 个页面模块', ['uuid', 'hash', 'password', 'name-en', 'name-zh', 'ip', 'phone', 'world', 'timezone', 'yellow', 'codec', 'crypt', 'mock', 'netcalc', 'lookup', 'data'].every((p) => html.includes("pages." + p) || html.includes("'" + p + "'")));

let bad = 0;
for (const c of checks) {
  if (!c.pass) bad += 1;
  console.log((c.pass ? 'PASS ' : 'FAIL ') + c.name + (c.detail ? '   ' + c.detail : ''));
}
console.log('\n' + (bad ? bad + ' 项未通过' : '全部 ' + checks.length + ' 项通过'));
process.exitCode = bad ? 1 : 0;

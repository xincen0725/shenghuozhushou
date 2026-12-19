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
const PACK_NAMES = ['yellow-biz', 'yellow-site', 'ipv4', 'phone', 'postcodes'];
const packedFound = PACK_NAMES.filter((n) => {
  const marker = 'packed["' + n + '"]';
  const alt = "packed['" + n + "']";
  const i = html.indexOf(marker) >= 0 ? html.indexOf(marker) : html.indexOf(alt);
  if (i < 0) return false;
  const rest = html.slice(i, i + marker.length + 400);
  return /=\s*"[A-Za-z0-9+/=]{50,}/.test(rest);
});
add('内联了压缩的数据块', /inlinePacked/.test(html) && packedFound.length > 0, '已压缩内联：' + packedFound.join(', '));
add('产物含内置 inflate 解压器', /inflateRaw/.test(html) && /decodeBase64/.test(html));
add('压缩数据块均非空', packedFound.length === PACK_NAMES.length, packedFound.length + '/' + PACK_NAMES.length);
add('含 14 个页面模块', ['id', 'name', 'addr', 'codec', 'color', 'convert', 'data', 'ip', 'lookup', 'mock', 'text', 'time', 'world', 'yellow'].every((p) => html.includes("pages." + p) || html.includes("'" + p + "'")));
add('不再含已合并的旧页面模块', ['uuid', 'hash', 'password', 'name-en', 'name-zh', 'netcalc', 'phone', 'crypt', 'timezone', 'timestamp', 'cron'].every((p) => !html.includes('pages.' + p + ' =') && !html.includes("pages['" + p + "'] =")));

let bad = 0;
for (const c of checks) {
  if (!c.pass) bad += 1;
  console.log((c.pass ? 'PASS ' : 'FAIL ') + c.name + (c.detail ? '   ' + c.detail : ''));
}
console.log('\n' + (bad ? bad + ' 项未通过' : '全部 ' + checks.length + ' 项通过'));
process.exitCode = bad ? 1 : 0;

#!/usr/bin/env node
/*
  新增页面的脚手架：生成页面骨架、更新构建顺序、侧栏分组、回退标题与 index.html，
  然后提示运行 registry-check 门禁验证。

  用法：
    node tools/create-tool.mjs <页面id> <页面标题> <分组名> <一句话描述>
  分组必须是 shell.js GROUPS 里已有的：生成 / 查询 / 编解码 / 数据。
*/
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const [id, title, group, desc] = args;

if (!id || !title || !group || !desc) {
  console.log('用法: node tools/create-tool.mjs <页面id> <标题> <分组> <描述>');
  console.log('分组: 生成 | 查询 | 编解码 | 数据');
  process.exit(1);
}

if (!/^[a-z][a-z0-9-]*$/.test(id)) {
  console.error('页面 id 必须是 kebab-case 小写（字母开头，只能含小写字母数字与连字符）');
  process.exit(1);
}

const GROUPS = ['生成', '查询', '编解码', '数据'];
if (!GROUPS.includes(group)) {
  console.error('分组必须是：' + GROUPS.join(' | '));
  process.exit(1);
}

const pagesDir = path.join(ROOT, 'src', 'ui', 'pages');
const pageFile = path.join(pagesDir, id + '.js');
const shellFile = path.join(ROOT, 'src', 'ui', 'shell.js');
const buildFile = path.join(ROOT, 'build.mjs');
const indexFile = path.join(ROOT, 'index.html');

function fail(msg) { console.error('[error] ' + msg); process.exit(1); }
function exists(p) { return fs.existsSync(p); }
function read(p) { return fs.readFileSync(p, 'utf8'); }
function write(p, s) { fs.writeFileSync(p, s, 'utf8'); }

/* 1. 页面骨架 */
if (exists(pageFile)) fail('页面已存在：' + pageFile);
const quotedId = id.indexOf('-') >= 0 ? "['" + id + "']" : '.' + id;
const skeleton = `(function (root) {
  'use strict';

  var SHT = root.SHT = root.SHT || {};
  var ui = SHT.ui = SHT.ui || {};
  ui.pages = ui.pages || {};

  function el(tag, props, kids) { return ui.h.el(tag, props, kids); }

  ui.pages${quotedId} = {
    id: '${id}',
    title: '${title}',
    group: '${group}',
    desc: '${desc}',
    render: function (host) {
      var stack = ui.h.openPage(host, this);
      stack.appendChild(ui.h.section({
        title: '${title}',
        desc: '${desc}',
        body: el('p', { class: 'field-hint', text: '新页面骨架。在这里实现功能。' })
      }));
      return stack;
    }
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
`;
write(pageFile, skeleton);
console.log('[ok] 页面骨架 ' + path.relative(ROOT, pageFile));

/* 2. build.mjs BODY_ORDER：插到最后一个页面之前 */
let build = read(buildFile);
if (!build.includes("'src/ui/pages/" + id + ".js'")) {
  const marker = "  'src/ui/pages/data.js'";
  if (!build.includes(marker)) fail('build.mjs 中找不到页面顺序锚点（data.js）');
  build = build.replace(marker, "  'src/ui/pages/" + id + ".js',\n" + marker);
  write(buildFile, build);
  console.log('[ok] 构建顺序已加入 ' + id + '.js');
} else {
  console.log('[skip] 构建顺序已含该页面');
}

/* 3. shell.js GROUPS：插入对应分组 ids 列表末尾 */
let shell = read(shellFile);
const groupRe = new RegExp("(\\{ name: '" + group + "', ids: \\[)((?:'[^']+'(?:, )?)*)(\\] \\})");
const gm = groupRe.exec(shell);
if (!gm) fail('shell.js 中找不到分组 ' + group);
if (!gm[2].includes("'" + id + "'")) {
  const ids = gm[2].split(/,\s*/).filter((s) => /'[^']+'/.test(s));
  ids.push("'" + id + "'");
  shell = shell.replace(gm[0], gm[1] + ids.join(', ') + gm[3]);
  /* FALLBACK 追加 */
  if (!shell.includes("'" + id + "': [")) {
    shell = shell.replace(/FALLBACK = \{/, "FALLBACK = {\n    '" + id + "': ['" + title + "', '" + desc + "'],");
  }
  write(shellFile, shell);
  console.log('[ok] 侧栏分组与回退标题已加入');
} else {
  console.log('[skip] 侧栏与回退标题已存在');
}

/* 4. index.html：插入页面 script（在 data.js 之前） */
let html = read(indexFile);
if (!html.includes("<script src=\"src/ui/pages/" + id + ".js\"></script>")) {
  const marker2 = '<script src="src/ui/pages/data.js"></script>';
  if (!html.includes(marker2)) fail('index.html 中找不到脚本锚点（data.js）');
  html = html.replace(marker2, '<script src="src/ui/pages/' + id + '.js"></script>\n' + marker2);
  write(indexFile, html);
  console.log('[ok] index.html 已加入页面脚本');
} else {
  console.log('[skip] index.html 已含该脚本');
}

console.log('\n下一步：');
console.log('  1. 实现 ' + path.relative(ROOT, pageFile) + ' 的功能');
console.log('  2. node build.mjs');
console.log('  3. node tools/registry-check.mjs   ← 门禁：注册一致性');
console.log('  4. node tools/selfcheck-all.mjs 与 node tools/e2e.mjs');
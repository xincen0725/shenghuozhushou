import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { createHash } from 'node:crypto';
import { deflateRawSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';

const ROOT = dirname(fileURLToPath(import.meta.url));
const SRC_HTML = join(ROOT, 'index.html');
const CSS_FILE = join(ROOT, 'assets', 'app.css');
const OUT_DIR = join(ROOT, 'dist');
const OUT_HTML = join(OUT_DIR, 'index.html');
const OUT_MANIFEST = join(OUT_DIR, 'manifest.json');
const DATA_DIR = join(ROOT, 'data');
const DATA_LIMIT = 200 * 1024 * 1024;

const ARGV = process.argv.slice(2);
const MINIFY = ARGV.includes('--minify');
const NO_DATA = ARGV.includes('--no-data');

const BODY_ORDER = [
  'src/core/hash-core.js',
  'src/core/keccak.js',
  'src/core/blake2s.js',
  'src/core/id.js',
  'src/core/hash.js',
  'src/core/crypt.js',
  'src/core/wordlist.js',
  'src/core/codec.js',
  'src/core/password.js',
  'src/core/names-data.js',
  'src/core/hanconv-data.js',
  'src/core/names.js',
  'src/core/random-data.js',
  'src/core/random.js',
  'src/core/netcalc.js',
  'src/core/lookup-data.js',
  'src/core/lookup.js',
  'src/core/ipdb.js',
  'src/core/phoneloc.js',
  'src/core/world.js',
  'src/core/tz.js',
  'src/core/conv.js',
  'src/core/magic.js',
  'src/core/inflate.js',
  'src/core/binpack.js',
  'src/core/yellow.js',
  'src/core/dataio.js',
  'src/ui/components/dom.js',
  'src/ui/components/vlist.js',
  'src/ui/components/magic-block.js',
  'src/ui/components/field.js',
  'src/ui/components/table.js',
  'src/ui/components/qr.js',
  'src/ui/components/textio.js',
  'src/ui/components/pwtools.js',
  'src/ui/components/cidr.js',
  'src/ui/components/codec-extras.js',
  'src/ui/pages/uuid.js',
  'src/ui/pages/hash.js',
  'src/ui/pages/password.js',
  'src/ui/pages/name-en.js',
  'src/ui/pages/name-zh.js',
  'src/ui/pages/text.js',
  'src/ui/pages/color.js',
  'src/ui/pages/convert.js',
  'src/ui/pages/ip.js',
  'src/ui/pages/phone.js',
  'src/ui/pages/world.js',
  'src/ui/pages/timezone.js',
  'src/ui/pages/timestamp.js',
  'src/ui/pages/cron.js',
  'src/ui/pages/yellow.js',
  'src/ui/pages/codec.js',
  'src/ui/pages/crypt.js',
  'src/ui/pages/mock.js',
  'src/ui/pages/netcalc.js',
  'src/ui/pages/lookup.js',
  'src/ui/pages/data.js'
];

const TAIL_ORDER = ['src/ui/shell.js', 'src/boot.js'];

const warnings = [];
const rel = (p) => relative(ROOT, p).split('\\').join('/');

function warn(msg) {
  warnings.push(msg);
  console.log('[warn] ' + msg);
}

function fail(msg) {
  console.error('[error] ' + msg);
  process.exit(1);
}

function scan(dir) {
  const out = [];
  if (!existsSync(dir)) return out;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...scan(full));
    else if (entry.isFile() && entry.name.endsWith('.js')) out.push(full);
  }
  return out;
}

/* 兜底发现：BODY_ORDER 之外的新文件按路径排序追加，避免别处新增模块被漏掉。 */
function discoverOrder() {
  const known = new Set(BODY_ORDER.concat(TAIL_ORDER));
  const extra = [];
  for (const dir of ['src/core', 'src/ui']) {
    for (const full of scan(join(ROOT, dir))) {
      const p = rel(full);
      if (known.has(p)) continue;
      known.add(p);
      extra.push(p);
    }
  }
  extra.sort();
  for (const p of extra) warn('not in MODULE_ORDER: ' + p + ' (已追加到 shell.js 之前)');
  return BODY_ORDER.concat(extra, TAIL_ORDER);
}

const ESM_LINE = /^[ \t]*(?:import|export)[ \t]+/;

function assertNoEsm(text, path) {
  const lines = text.split(/\r?\n/);
  for (let i = 0; i < lines.length; i += 1) {
    if (ESM_LINE.test(lines[i])) {
      fail('源码含 ESM 语句，' + path + ':' + (i + 1) + ' -> ' + lines[i].trim().slice(0, 80));
    }
  }
}

function safeForInline(text) {
  return text.replace(/<\/(script|style)/gi, '<\\/$1');
}

/* 保守压缩：仅去行首尾空白、整行 // 注释、空行。
   含反引号或行尾反斜杠的文件保持原样，避免动到多行字符串或续行。 */
function squeeze(text, path) {
  if (!MINIFY) return text;
  if (text.includes('`') || /[\\]\r?\n/.test(text)) {
    warn('minify skipped (multiline string risk): ' + path);
    return text;
  }
  const keep = [];
  for (const line of text.split(/\r?\n/)) {
    const t = line.trim();
    if (!t || t.startsWith('//')) continue;
    keep.push(t);
  }
  return keep.join('\n');
}

function squeezeCss(text) {
  if (!MINIFY) return text;
  const keep = [];
  for (const line of text.split(/\r?\n/)) {
    const t = line.replace(/\s+$/, '');
    if (!t.trim()) continue;
    keep.push(t);
  }
  return keep.join('\n');
}

function sha256(buf) {
  return createHash('sha256').update(buf).digest('hex');
}

/* 内联数据先 deflate 再 Base64，运行时由内置 inflate 解出。
   明文内联会让大库直接撑大单文件，压缩后体积约为原文的 2 成。 */
function packData(raw) {
  const deflated = deflateRawSync(Buffer.from(raw, 'utf8'), { level: 9 });
  return deflated.toString('base64');
}

/* 归属库改存紧凑二进制：固定 16 字节/条 + \0 分隔字符串池。
   契约 JSON 解压后还要 JSON.parse 七十多兆文本，首次查询要两三秒；
   二进制约 290ms，快三倍多。 */
function packCompact(doc) {
  const isIp = Array.isArray(doc.ranges);
  const list = isIp ? doc.ranges : (Array.isArray(doc.segs) ? doc.segs : null);
  if (!list || !list.length) return null;

  const pool = [];
  const seen = new Map();
  /* 池索引是 uint16，0xffff 留作空串标记，最多 65535 个不同串 */
  const POOL_LIMIT = 0xfffe;
  const TYPES = ['mobile', 'virtual', 'iot', 'landline', 'unknown'];
  const sid = (x) => {
    const v = x === null || x === undefined ? '' : String(x);
    if (!v) return 0xffff;
    if (seen.has(v)) return seen.get(v);
    const i = pool.length;
    if (i > POOL_LIMIT) return 0xffff;
    pool.push(v);
    seen.set(v, i);
    return i;
  };

  const head = Buffer.alloc(4);
  head.writeUInt32LE(list.length >>> 0, 0);
  const rec = Buffer.alloc(list.length * 16);
  list.forEach((item, i) => {
    const o = i * 16;
    if (isIp) {
      rec.writeUInt32LE((Number(item.s) >>> 0), o);
      rec.writeUInt32LE((Number(item.e) >>> 0), o + 4);
      rec.writeUInt16LE(sid(item.cc), o + 8);
      rec.writeUInt16LE(sid(item.prov), o + 10);
      rec.writeUInt16LE(sid(item.city), o + 12);
      rec.writeUInt16LE(sid(item.isp), o + 14);
    } else {
      rec.writeUInt32LE(Number(item.seg) >>> 0, o);
      rec.writeUInt16LE(sid(item.prov), o + 8);
      rec.writeUInt16LE(sid(item.city), o + 10);
      rec.writeUInt16LE(sid(item.carrier), o + 12);
      /* 区号池索引占低 13 位，号码类型索引占高 3 位，省一个字段 */
      const area = sid(item.areaCode);
      const typeIdx = TYPES.indexOf(String(item.type || 'unknown'));
      const packed = ((typeIdx < 0 ? 4 : typeIdx) << 13) | (area === 0xffff ? 0x1fff : area);
      rec.writeUInt16LE(packed & 0xffff, o + 14);
    }
  });
  const poolBuf = Buffer.from(pool.join('\u0000'), 'utf8');
  const raw = Buffer.concat([head, rec, poolBuf]);
  const deflated = deflateRawSync(raw, { level: 9 });
  return { blob: deflated.toString('base64'), count: list.length, rawBytes: raw.length, kind: isIp ? 'ranges' : 'segs' };
}

function inlineDataChunks() {
  if (NO_DATA || !existsSync(DATA_DIR)) return { code: '', files: [] };
  const picked = [];
  let total = 0;
  for (const name of readdirSync(DATA_DIR).sort()) {
    if (!name.endsWith('.json')) continue;
    const full = join(DATA_DIR, name);
    if (!statSync(full).isFile()) continue;
    const raw = readFileSync(full, 'utf8').replace(/^\uFEFF/, '');
    const bytes = Buffer.byteLength(raw, 'utf8');
    if (total + bytes > DATA_LIMIT) {
      warn('数据文件超过内联上限，已跳过: ' + name);
      continue;
    }
    total += bytes;
    const key = name.replace(/\.json$/, '');
    let doc = null;
    try { doc = JSON.parse(raw); } catch (e) {
      warn('数据文件不是合法 JSON，跳过: ' + name);
      continue;
    }
    /* 归属库走紧凑二进制；黄页这类小体量沿用压缩 JSON */
    let compact = null;
    if (key === 'ipv4' || key === 'phone') {
      compact = packCompact(doc);
      if (!compact) {
        warn('归属库无有效记录，跳过: ' + name);
        continue;
      }
    }
    picked.push({
      key,
      meta: doc.meta || {},
      packed: compact ? compact.blob : packData(raw),
      mode: compact ? 'bin' : 'json',
      count: compact ? compact.count : (Array.isArray(doc.items) ? doc.items.length : 0),
      path: rel(full),
      bytes,
      rawBytes: compact ? compact.rawBytes : 0
    });
  }
  if (!picked.length) return { code: '', files: [] };
  const parts = ["(function (root) {", "  'use strict';", '  var SHT = root.SHT = root.SHT || {};',
    '  var box = SHT.inlineData = SHT.inlineData || {};',
    '  var packed = SHT.inlinePacked = SHT.inlinePacked || {};',
    '  var meta = SHT.inlineMeta = SHT.inlineMeta || {};',
    '  var mode = SHT.inlineMode = SHT.inlineMode || {};'];
  for (const item of picked) {
    parts.push('  packed[' + JSON.stringify(item.key) + '] = ' + JSON.stringify(item.packed) + ';');
    parts.push('  meta[' + JSON.stringify(item.key) + '] = ' + JSON.stringify(item.meta) + ';');
    parts.push('  mode[' + JSON.stringify(item.key) + '] = ' + JSON.stringify(item.mode) + ';');
  }
  parts.push('})(typeof globalThis !== \'undefined\' ? globalThis : this);');
  console.log('[data] inline ' + picked.map((f) => f.key + ' ' + f.mode + ' ' + f.bytes + 'B→' + f.packed.length + 'B' + (f.mode === 'bin' ? ' (' + f.count + ' 条)' : '')).join(', '));
  return { code: parts.join('\n'), files: picked };
}

function stripScriptTags(html) {
  const tagRe = /[ \t]*<script\b[^>]*\bsrc\s*=[^>]*>\s*<\/script>\s*/gi;
  const hits = (html.match(tagRe) || []).length;
  return { html: html.replace(tagRe, ''), hits };
}

function injectStyle(html, css) {
  const tag = '<style>\n' + css + '\n</style>';
  const linkRe = /<link\b[^>]*\brel\s*=\s*["']stylesheet["'][^>]*>/i;
  /* 替换串里的 $& $' $` $1 会被 replace 当作特殊模式展开，源码含 $ 符号时必须用函数式替换 */
  if (linkRe.test(html)) return { html: html.replace(linkRe, () => tag), how: 'link->style' };
  if (/<\/head>/i.test(html)) {
    warn('未找到样式表 link，已插入到 </head> 前');
    return { html: html.replace(/<\/head>/i, () => tag + '\n</head>'), how: 'injected' };
  }
  warn('未找到样式表 link 与 </head>，样式追加到文档开头');
  return { html: tag + '\n' + html, how: 'prepended' };
}

function injectScript(html, code) {
  const tag = '<script>\n' + code + '\n</script>';
  if (/<\/body>/i.test(html)) return html.replace(/<\/body>/i, () => tag + '\n</body>');
  warn('未找到 </body>，脚本追加到文档末尾');
  return html + '\n' + tag;
}

function main() {
  const started = Date.now();
  if (!existsSync(SRC_HTML)) fail('缺少 index.html: ' + SRC_HTML);

  const order = discoverOrder();
  const used = [];
  const chunks = [];
  let skipped = 0;
  let jsCount = 0;

  const data = inlineDataChunks();
  if (data.code) {
    chunks.push(data.code);
    jsCount += 1;
    for (const f of data.files) {
      used.push({
        path: f.path,
        bytes: f.bytes,
        inlineBytes: f.packed.length,
        mode: f.mode,
        count: f.count,
        sha256: sha256(Buffer.from(f.packed, 'utf8'))
      });
    }
  }

  for (const path of order) {
    const full = join(ROOT, path);
    if (!existsSync(full)) {
      console.log('[skip] missing ' + path);
      skipped += 1;
      continue;
    }
    let text = readFileSync(full, 'utf8').replace(/^\uFEFF/, '');
    assertNoEsm(text, path);
    if (/<\/style/i.test(text)) warn('源码含 </style，已转义: ' + path);
    text = safeForInline(squeeze(text, path));
    if (!text.trim()) {
      console.log('[skip] empty ' + path);
      skipped += 1;
      continue;
    }
    chunks.push('/* ' + path + ' */\n' + text);
    jsCount += 1;
    used.push({ path, bytes: Buffer.byteLength(text, 'utf8'), sha256: sha256(Buffer.from(text, 'utf8')) });
  }

  if (!existsSync(CSS_FILE)) fail('缺少 assets/app.css');
  const cssRaw = readFileSync(CSS_FILE, 'utf8').replace(/^\uFEFF/, '');
  if (/<\/style/i.test(cssRaw)) warn('CSS 含 </style 字面量，已转义');
  const css = squeezeCss(cssRaw);
  used.push({ path: rel(CSS_FILE), bytes: Buffer.byteLength(css, 'utf8'), sha256: sha256(Buffer.from(css, 'utf8')) });

  let html = readFileSync(SRC_HTML, 'utf8').replace(/^\uFEFF/, '');
  if (/type\s*=\s*["']module["']/i.test(html)) fail('index.html 含 type="module"，file:// 下不可用');
  const stripped = stripScriptTags(html);
  html = stripped.html;
  if (!stripped.hits) warn('index.html 中没有 <script src> 标签可移除（可能已内联）');
  const styled = injectStyle(html, css);
  html = styled.html;
  if (/<link\b[^>]*\bhref\s*=\s*["'](?!https?:)[^"']+["']/i.test(html)) {
    const left = html.match(/<link\b[^>]*\bhref\s*=\s*["'][^"']+["'][^>]*>/i)[0];
    warn('仍有未内联的 link 标签: ' + left.slice(0, 90));
  }

  const code = chunks.join('\n;\n');
  if (/\btype\s*=\s*["']module["']/i.test(code)) fail('待内联代码含 type="module"');
  html = injectScript(html, code);

  /* 内联完整性：逐块回查，确保拼接/替换没有改写任何源码片段（$ 模式事故的兜底） */
  for (const chunk of chunks) {
    if (!html.includes(chunk)) fail('内联内容与源文件不一致，首个差异块: ' + chunk.slice(0, 60).replace(/\n/g, ' '));
  }

  if (/(?:src|href)\s*=\s*["']https?:/i.test(html)) {
    const hit = html.match(/(?:src|href)\s*=\s*["'][^"']*https?:[^"']*["']/i)[0];
    fail('产物含外部资源引用: ' + hit.slice(0, 120));
  }
  if (/<script\b[^>]*\bsrc\s*=/i.test(html)) fail('产物仍含外链 script 标签');
  if (/\btype\s*=\s*["']module["']/i.test(html)) fail('产物含 type="module"');
  if (!/<style>/.test(html)) fail('产物未内联样式');
  if (!/id=["']app["']/.test(html)) warn('产物缺少 #app 容器');

  mkdirSync(OUT_DIR, { recursive: true });
  const outBuf = Buffer.from(html, 'utf8');
  writeFileSync(OUT_HTML, outBuf);
  used.push({ path: 'dist/index.html', bytes: outBuf.length, sha256: sha256(outBuf) });

  const manifest = {
    builtAt: new Date().toISOString(),
    files: used,
    totalBytes: used.reduce((n, f) => n + f.bytes, 0)
  };
  writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + '\n', 'utf8');

  console.log('[build] ' + rel(OUT_HTML) + (MINIFY ? ' (minify)' : ''));
  console.log('[build] 产物字节数: ' + outBuf.length);
  console.log('[build] 内联脚本文件数: ' + jsCount);
  console.log('[build] CSS 字节数: ' + Buffer.byteLength(css, 'utf8'));
  console.log('[build] 构建耗时: ' + (Date.now() - started) + ' ms');
  if (skipped) console.log('[build] 跳过文件数: ' + skipped);
  if (warnings.length) console.log('[build] 警告条数: ' + warnings.length);
  console.log('[build] 清单: ' + rel(OUT_MANIFEST) + ' (' + used.length + ' 项)');
}

main();

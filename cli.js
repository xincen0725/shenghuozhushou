#!/usr/bin/env node
'use strict';

/*
 * 生活助手工具箱 —— 命令行入口
 * 用法: node cli.js <group> <action> [--flags]
 * 直接复用 src/core/*.js，不依赖 dist 产物。
 */

const fs = require('node:fs');
const path = require('node:path');

const ROOT = __dirname;

/* ---------- 模块装载 ---------- */

const MODULE_FILES = {
  id: 'src/core/id.js',
  hash: 'src/core/hash.js',
  hashCore: 'src/core/hash-core.js',
  password: 'src/core/password.js',
  names: 'src/core/names.js',
  random: 'src/core/random.js',
  netcalc: 'src/core/netcalc.js',
  lookup: 'src/core/lookup.js',
  ipdb: 'src/core/ipdb.js',
  phoneloc: 'src/core/phoneloc.js',
  codec: 'src/core/codec.js',
  crypt: 'src/core/crypt.js'
};

const loaded = {};

function loadModule(name) {
  if (name in loaded) return loaded[name];
  const rel = MODULE_FILES[name];
  if (!rel) {
    loaded[name] = null;
    return null;
  }
  const full = path.join(ROOT, rel);
  if (!fs.existsSync(full)) {
    loaded[name] = null;
    return null;
  }
  try {
    loaded[name] = require(full);
  } catch (e) {
    loaded[name] = null;
    loaded[name + 'Error'] = e.message;
  }
  return loaded[name];
}

/* 全局命名空间兜底：core 模块同时挂在 globalThis.SHT 上 */
function fromNamespace(name) {
  const SHT = globalThis.SHT;
  if (!SHT) return null;
  return SHT[name] || null;
}

function need(name, hint) {
  const mod = loadModule(name) || fromNamespace(name);
  if (!mod) {
    fail('模块未实现：' + MODULE_FILES[name] + (hint ? '（' + hint + '）' : ''), 2);
  }
  return mod;
}

function fail(msg, code) {
  process.stderr.write(msg + '\n');
  process.exit(code == null ? 1 : code);
}

/* ---------- 参数解析 ---------- */

function parseFlags(argv) {
  const flags = {};
  const rest = [];
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (token === '--') {
      rest.push(...argv.slice(i + 1));
      break;
    }
    if (token.startsWith('--')) {
      const body = token.slice(2);
      const eq = body.indexOf('=');
      if (eq >= 0) {
        flags[body.slice(0, eq)] = body.slice(eq + 1);
        continue;
      }
      const next = argv[i + 1];
      if (next !== undefined && !next.startsWith('--')) {
        flags[body] = next;
        i += 1;
      } else {
        flags[body] = true;
      }
      continue;
    }
    rest.push(token);
  }
  return { flags, rest };
}

function str(flags, key, def) {
  const v = flags[key];
  if (v === undefined || v === true || v === null || v === '') return def;
  return String(v);
}

function num(flags, key, def) {
  const raw = str(flags, key, null);
  if (raw === null) return def;
  const n = Number(raw);
  return Number.isFinite(n) ? n : def;
}

function bool(flags, key, def) {
  const v = flags[key];
  if (v === undefined) return def;
  if (v === true) return true;
  if (v === false) return false;
  const s = String(v).toLowerCase();
  if (['1', 'true', 'yes', 'on'].includes(s)) return true;
  if (['0', 'false', 'no', 'off'].includes(s)) return false;
  return def;
}

/* ---------- 文本表格 ---------- */

function charWidth(ch) {
  const code = ch.codePointAt(0);
  if (code < 32 || (code >= 0x7f && code < 0xa0)) return 0;
  if (
    (code >= 0x1100 && code <= 0x115f) ||
    (code >= 0x2e80 && code <= 0xa4cf) ||
    (code >= 0xac00 && code <= 0xd7a3) ||
    (code >= 0xf900 && code <= 0xfaff) ||
    (code >= 0xfe30 && code <= 0xfe6f) ||
    (code >= 0xff00 && code <= 0xff60) ||
    (code >= 0xffe0 && code <= 0xffe6) ||
    (code >= 0x1f300 && code <= 0x1f64f) ||
    (code >= 0x1f900 && code <= 0x1f9ff) ||
    (code >= 0x20000 && code <= 0x3fffd)
  ) return 2;
  return 1;
}

function width(text) {
  let w = 0;
  for (const ch of String(text)) w += charWidth(ch);
  return w;
}

function pad(text, target) {
  const s = String(text);
  return s + ' '.repeat(Math.max(0, target - width(s)));
}

function table(columns, rows) {
  const head = columns.map((c) => String(c));
  const body = rows.map((r) => r.map((v) => (v === null || v === undefined ? '' : String(v))));
  const widths = head.map((h, i) => Math.max(width(h), ...body.map((r) => width(r[i] || ''))));
  const line = (cells) => '  ' + cells.map((c, i) => (i === cells.length - 1 ? String(c) : pad(c, widths[i]))).join('  ').replace(/\s+$/, '');
  const out = [line(head), '  ' + widths.map((w) => '─'.repeat(w)).join('  ')];
  for (const r of body) out.push(line(r));
  return out.join('\n');
}

function kv(pairs) {
  const w = Math.max(...pairs.map((p) => width(p[0])));
  return pairs.map((p) => '  ' + pad(p[0], w) + '  ' + (p[1] === undefined || p[1] === null ? '' : p[1])).join('\n');
}

function reasonText(code) {
  const map = {
    'db-missing': '库内无记录，请先导入数据文件',
    'not-found': '库内无记录',
    'invalid-ip': 'IP 格式不合法',
    'invalid-phone': '手机号格式不合法',
    'invalid-kind': '未知数据类型',
    'invalid-json': '数据文件不是合法 JSON',
    'no-source': '未提供数据源',
    'too-short': '长度不足',
    'no-charset': '未启用任何字符集',
    'subtle-unavailable': '当前环境无 WebCrypto，该功能不可用',
    'invalid-ns': '命名空间不合法',
    'invalid-uuid': 'UUID 格式不合法',
    'invalid-name': '名称不能为空'
  };
  return map[code] || ('操作失败：' + code);
}

/* ---------- 工具 ---------- */

function hexOf(bytes) {
  return Array.from(bytes).map((b) => (b < 16 ? '0' : '') + b.toString(16)).join('');
}

function base64Of(bytes) {
  return Buffer.from(bytes).toString('base64');
}

function utf8Bytes(text) {
  return new Uint8Array(Buffer.from(String(text), 'utf8'));
}

const BLOCK_SIZE = { md5: 64, sha1: 64, sha224: 64, sha256: 64, sha384: 128, sha512: 128, ripemd160: 64 };

function shortAlgo(a) {
  return String(a || '').toLowerCase().replace(/[-_]/g, '');
}

/* hash.js 未就位时用 hash-core 的裸摘要函数凑出统一返回形状 */
function digestVia(algo, text) {
  const key = shortAlgo(algo);
  if (key === 'crc32') {
    const core = need('hashCore');
    const bytes = core.crc32(String(text));
    return { ok: true, hex: hexOf(bytes), base64: base64Of(bytes) };
  }
  const core = need('hashCore', '缺少 ' + algo + ' 实现');
  const fn = core[key];
  if (typeof fn !== 'function') return { ok: false, reason: 'unsupported-algo' };
  const bytes = fn(String(text));
  return { ok: true, hex: hexOf(bytes), base64: base64Of(bytes) };
}

function hmacVia(algo, text, key) {
  const core = need('hashCore', '缺少 HMAC 依赖的摘要实现');
  const fn = core[shortAlgo(algo)];
  const block = BLOCK_SIZE[shortAlgo(algo)];
  if (typeof fn !== 'function' || !block) return { ok: false, reason: 'unsupported-algo' };
  let k = utf8Bytes(key);
  if (k.length > block) k = new Uint8Array(fn(k));
  const pad0 = new Uint8Array(block);
  const pad1 = new Uint8Array(block);
  for (let i = 0; i < block; i += 1) {
    const b = i < k.length ? k[i] : 0;
    pad0[i] = b ^ 0x36;
    pad1[i] = b ^ 0x5c;
  }
  const inner = new Uint8Array(fn(concat(pad0, utf8Bytes(text))));
  const out = new Uint8Array(fn(concat(pad1, inner)));
  return { ok: true, hex: hexOf(out), base64: base64Of(out) };
}

function concat(a, b) {
  const out = new Uint8Array(a.length + b.length);
  out.set(a, 0);
  out.set(b, a.length);
  return out;
}

/* ---------- 命令：uuid / id ---------- */

function cmdUuid(action, flags) {
  const count = Math.max(1, Math.min(1000, num(flags, 'count', 1)));
  const idMod = loadModule('id') || fromNamespace('id');

  if (!idMod) {
    fail('模块未实现：src/core/id.js（UUID / 短 ID 生成）', 2);
  }

  if (action === 'v5' || action === 'v3') {
    const ns = str(flags, 'ns', 'dns');
    const name = str(flags, 'name', '');
    if (!name) fail('缺少 --name 参数');
    const out = action === 'v5' ? idMod.v5(ns, name) : idMod.v3(ns, name);
    if (out && out.ok === false) fail(reasonText(out.reason));
    console.log(out);
    return;
  }

  if (action === 'parse') {
    const input = str(flags, 'value', null) || str(flags, 'uuid', null);
    if (!input) fail('缺少 --value 参数');
    const r = idMod.uuidParse(input);
    if (!r || r.ok === false) fail(reasonText(r && r.reason ? r.reason : 'invalid-uuid'));
    const pairs = [['version', r.version], ['variant', r.variant], ['hex', r.hex]];
    if (r.timestampMs !== undefined) pairs.push(['timestamp', new Date(r.timestampMs).toISOString()]);
    console.log(kv(pairs));
    return;
  }

  const make = idMod[action];
  if (typeof make !== 'function') {
    fail('未知 uuid 动作：' + action + '（可用：v1 v3 v4 v5 v7 ulid nanoid objectid parse）');
  }
  const rows = [];
  for (let i = 0; i < count; i += 1) {
    const v = make();
    rows.push([i + 1, v]);
  }
  console.log(table(['#', '值'], rows));
}

/* ---------- 命令：hash ---------- */

async function cmdHash(action, flags) {
  const hashMod = loadModule('hash') || fromNamespace('hash');

  if (action === 'hmac') {
    const text = str(flags, 'text', null);
    const key = str(flags, 'key', null);
    if (text === null) fail('缺少 --text 参数');
    if (key === null) fail('缺少 --key 参数');
    const algo = str(flags, 'algo', str(flags, 'hmac-algo', 'sha256'));
    const r = hashMod && typeof hashMod.hmac === 'function'
      ? hashMod.hmac(text, key, algo)
      : hmacVia(algo, text, key);
    if (!r || r.ok === false) fail(reasonText(r && r.reason ? r.reason : 'unsupported-algo'));
    console.log(kv([['算法', algo.toUpperCase() + '-HMAC'], ['hex', r.hex], ['base64', r.base64]]));
    return;
  }

  /* `hash md5 --file x` 与 `hash file --file x` 都走文件摘要 */
  const file = str(flags, 'file', null);
  if (action === 'file' || (file !== null && action !== 'identify')) {
    if (!file) fail('缺少 --file 参数');
    const full = path.resolve(process.cwd(), file);
    if (!fs.existsSync(full)) fail('文件不存在：' + full);
    const algo = action === 'file' ? str(flags, 'algo', 'sha256') : action;
    const buf = fs.readFileSync(full);
    const bytes = new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength);
    let r;
    if (hashMod && typeof hashMod.fileHash === 'function') {
      r = await hashMod.fileHash(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), algo);
    } else {
      const core = need('hashCore');
      const fn = core[shortAlgo(algo)];
      if (typeof fn !== 'function') fail('不支持的算法：' + algo);
      r = { ok: true, hex: hexOf(fn(bytes)), bytes: buf.length };
    }
    if (!r || r.ok === false) fail(reasonText(r && r.reason ? r.reason : 'unsupported-algo'));
    console.log(kv([['文件', full], ['大小', (r.bytes !== undefined ? r.bytes : buf.length) + ' 字节'], ['算法', algo.toUpperCase()], ['hex', r.hex]]));
    return;
  }

  if (action === 'identify') {
    const s = str(flags, 'text', null);
    if (s === null) fail('缺少 --text 参数');
    if (!hashMod || typeof hashMod.identify !== 'function') fail('模块未实现：src/core/hash.js（哈希识别）', 2);
    const r = hashMod.identify(s);
    console.log(kv([['长度', r.length], ['字符集', r.charset]]));
    console.log('');
    console.log(table(['候选算法', '置信度', '依据'], (r.candidates || []).map((c) => [c.algo, c.confidence, c.reason])));
    return;
  }

  const text = str(flags, 'text', null);
  if (text === null) fail('缺少 --text 参数');
  let r;
  if (hashMod && typeof hashMod.digest === 'function') {
    r = hashMod.digest(text, action);
  } else {
    r = digestVia(action, text);
  }
  if (!r || r.ok === false) fail(reasonText(r && r.reason ? r.reason : 'unsupported-algo'));
  console.log(kv([['算法', action.toUpperCase()], ['hex', r.hex], ['base64', r.base64]]));
}

/* ---------- 命令：password / passphrase ---------- */

function cmdPassword(flags) {
  const mod = need('password', '密码与口令生成');
  const length = num(flags, 'length', 16);
  const count = Math.max(1, Math.min(500, num(flags, 'count', 1)));
  const opts = {
    length,
    upper: bool(flags, 'upper', true),
    lower: bool(flags, 'lower', true),
    digits: bool(flags, 'digits', true),
    symbols: bool(flags, 'symbols', true),
    excludeAmbiguous: bool(flags, 'no-ambiguous', false)
  };
  const rows = [];
  let sample = null;
  for (let i = 0; i < count; i += 1) {
    const r = mod.generate(opts);
    if (!r || r.ok === false) fail(reasonText(r && r.reason ? r.reason : 'no-charset'));
    sample = sample || r;
    rows.push([i + 1, r.value, typeof r.entropy === 'number' ? r.entropy.toFixed(1) + ' bit' : '']);
  }
  console.log(table(['#', '密码', '熵'], rows));
  if (sample && typeof sample.charsetSize === 'number') {
    console.log('\n  字符集大小 ' + sample.charsetSize + '，长度 ' + length);
  }
}

function cmdPassphrase(flags) {
  const mod = need('password', '口令短语生成');
  const opts = {
    words: num(flags, 'words', 5),
    separator: str(flags, 'separator', '-'),
    capitalize: bool(flags, 'capitalize', false),
    addDigit: bool(flags, 'add-digit', false)
  };
  const r = mod.passphrase(opts);
  if (!r || r.ok === false) fail(reasonText(r && r.reason ? r.reason : 'no-charset'));
  console.log(kv([['口令短语', r.value], ['词数', opts.words], ['熵', typeof r.entropy === 'number' ? r.entropy.toFixed(1) + ' bit' : '']]));
}

/* ---------- 命令：name ---------- */

/* core 的性别口径是 male/female/any，命令层接受 f/m/女/男 简写 */
function genderOf(flags) {
  const raw = String(str(flags, 'gender', 'any')).toLowerCase();
  if (['f', 'female', 'woman', '女'].includes(raw)) return 'female';
  if (['m', 'male', 'man', '男'].includes(raw)) return 'male';
  return 'any';
}

function cmdName(action, flags) {
  const mod = need('names', '姓名生成');
  const count = Math.max(1, Math.min(200, num(flags, 'count', 5)));
  const gender = genderOf(flags);

  if (action === 'en') {
    const r = mod.nameEn({
      count,
      gender,
      middle: bool(flags, 'middle', false),
      style: str(flags, 'style', 'person')
    });
    if (!r || r.ok === false) fail(reasonText(r && r.reason ? r.reason : 'invalid-name'));
    console.log(table(['#', '英文名'], r.list.map((v, i) => [i + 1, v])));
    return;
  }

  if (action === 'zh') {
    const r = mod.nameZh({
      count,
      gender,
      style: str(flags, 'style', 'auto'),
      doubleSurname: bool(flags, 'double-surname', false),
      withPinyin: bool(flags, 'pinyin', true)
    });
    if (!r || r.ok === false) fail(reasonText(r && r.reason ? r.reason : 'invalid-name'));
    console.log(table(['#', '姓名', '姓', '名', '性别', '拼音'], r.list.map((it, i) => [
      i + 1, it.name, it.surname, it.given,
      it.gender === 'male' ? '男' : it.gender === 'female' ? '女' : '不限',
      it.pinyin || ''
    ])));
    return;
  }

  if (action === 'pinyin') {
    const s = str(flags, 'text', null);
    if (s === null) fail('缺少 --text 参数');
    console.log(mod.pinyinOf(s));
    return;
  }

  if (action === 'simplify' || action === 'traditional') {
    const s = str(flags, 'text', null);
    if (s === null) fail('缺少 --text 参数');
    const out = action === 'simplify' ? mod.toSimplified(s) : mod.toTraditional(s);
    console.log(kv([['输入', s], ['输出', out]]));
    return;
  }

  fail('未知 name 动作：' + action + '（可用：en zh pinyin simplify traditional）');
}

/* ---------- 命令：ip / phone ---------- */

async function cmdLookupDb(kind, target, flags) {
  const modName = kind === 'ip' ? 'ipdb' : 'phoneloc';
  const mod = need(modName, kind === 'ip' ? 'IP 归属库' : '手机号段库');
  const input = target || str(flags, kind === 'ip' ? 'ip' : 'phone', null);
  if (!input) fail('缺少查询目标');
  const r = await mod.lookup(input);
  if (!r || r.ok === false) {
    const reason = r && r.reason ? r.reason : 'db-missing';
    if (reason === 'db-missing') console.log('库内无记录，请先导入数据文件');
    else console.log(reasonText(reason));
    process.exit(0);
  }
  if (kind === 'ip') {
    console.log(kv([
      ['IP', r.ip || input], ['国家/地区', r.country], ['省份', r.province], ['城市', r.city],
      ['运营商', r.isp], ['网段', r.cidr], ['数据来源', r.meta ? r.meta.source : ''], ['数据日期', r.meta ? r.meta.updatedAt : '']
    ]));
  } else {
    console.log(kv([
      ['号码', r.msisdn || input], ['号段', r.seg], ['省份', r.province], ['城市', r.city],
      ['运营商', r.carrier], ['区号', r.areaCode], ['类型', r.type], ['备注', r.note]
    ]));
  }
}

/* ---------- help ---------- */

const HELP_ROWS = [
  ['uuid v4', '--count 5', '生成 UUID v4'],
  ['uuid v7', '--count 3', '生成 UUID v7（时间有序）'],
  ['uuid v5', '--ns dns --name example.org', '生成 UUID v5（SHA-1）'],
  ['uuid v1', '--count 2', '生成 UUID v1'],
  ['uuid ulid', '--count 2', '生成 ULID'],
  ['uuid nanoid', '--count 2', '生成短随机 ID'],
  ['uuid parse', '--value <uuid>', '解析 UUID 各字段'],
  ['hash sha256', '--text abc', '文本摘要'],
  ['hash md5', '--file path.txt', '文件摘要'],
  ['hash hmac', '--text abc --key secret', 'HMAC 摘要'],
  ['hash identify', '--text <hash>', '猜测摘要算法'],
  ['password', '--length 20 --count 3', '随机密码'],
  ['passphrase', '--words 5', '口令短语'],
  ['name en', '--count 5', '英文姓名'],
  ['name zh', '--count 5 --gender f', '中文姓名'],
  ['ip', '8.8.8.8', 'IP 归属查询（需导入库）'],
  ['phone', '13800138000', '手机号归属查询（需导入库）'],
  ['help', '', '显示本帮助']
];

function help() {
  console.log('生活助手工具箱 · 命令行');
  console.log('');
  console.log('用法: node cli.js <group> <action> [--flags]');
  console.log('');
  console.log(table(['命令', '常用参数', '说明'], HELP_ROWS));
  console.log('');
  console.log('参数写法: --key value 或 --flag（布尔）或 --key=value');
  console.log('通用参数: --algo <算法名> --count <数量>');
}

/* ---------- 主分发 ---------- */

/* `ip 8.8.8.8` 时 action 位置就是查询目标，不是子命令 */
function pickTarget(action, target) {
  if (!action) return target;
  return action;
}

async function main() {
  const argv = process.argv.slice(2);
  const { flags, rest } = parseFlags(argv);
  const group = rest[0];
  const action = rest[1] || '';
  const target = rest[2];

  if (!group || group === 'help' || group === '--help' || group === '-h') {
    help();
    if (!group) process.exit(1);
    return;
  }

  switch (group) {
    case 'uuid':
    case 'id':
      cmdUuid(action || 'v4', flags);
      return;
    case 'hash': {
      const algo = action || 'sha256';
      await cmdHash(algo, flags);
      return;
    }
    case 'password':
      cmdPassword(flags);
      return;
    case 'passphrase':
      cmdPassphrase(flags);
      return;
    case 'name':
      cmdName(action || 'en', flags);
      return;
    case 'ip':
      await cmdLookupDb('ip', pickTarget(action, target), flags);
      return;
    case 'phone':
      await cmdLookupDb('phone', pickTarget(action, target), flags);
      return;
    default:
      console.error('未知命令：' + group + '\n');
      help();
      process.exit(1);
  }
}

main().catch((e) => {
  console.error('命令执行失败：' + (e && e.message ? e.message : e));
  process.exit(1);
});

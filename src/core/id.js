(function (root) {
  'use strict';

  /* UUID（RFC 9562）、ULID、NanoID、ObjectId 生成与解析 */

  var NS_HEX = {
    dns: '6ba7b8109dad11d180b400c04fd430c8',
    url: '6ba7b8119dad11d180b400c04fd430c8',
    oid: '6ba7b8129dad11d180b400c04fd430c8',
    x500: '6ba7b8149dad11d180b400c04fd430c8'
  };

  var GREG_OFFSET = 122192928000000000n;

  var lastMs = 0;
  var lastSeq = 0;
  var lastUlidMs = -1;
  var lastUlidRand = 0n;
  var oidCounter = -1;
  var oidRandom = null;

  /* RFC 9562 §6.10：v1 的 clock_seq 与 node 在同一节点/进程生命周期内应保持不变，
     只在检测到时钟回拨时改 clock_seq。旧实现每次调用都递增 seq 并重新随机 node，
     同一毫秒内生成的 UUID 在 node 段上互不一致，也失去了 v1 的可追溯性。 */
  var v1Node = null;
  var v1LastUsedMs = 0;
  var v1Sub = 0;

  function v1NodeId() {
    if (v1Node) return v1Node;
    var n = randomBytes(6);
    /* 多播位置 1 表示 node 来自随机生成而非 IEEE 802 地址 */
    n[0] = (n[0] & 0xfe) | 0x01;
    v1Node = n;
    return v1Node;
  }

  function nodeCrypto() {
    if (typeof require !== 'function') return null;
    try { return require('node:crypto'); } catch (e) { return null; }
  }

  function randomBytes(n) {
    var out = new Uint8Array(n), i;
    var c = root.crypto || (typeof globalThis !== 'undefined' ? globalThis.crypto : null);
    if (c && typeof c.getRandomValues === 'function') { c.getRandomValues(out); return out; }
    var nc = nodeCrypto();
    if (nc && typeof nc.randomBytes === 'function') { out.set(nc.randomBytes(n)); return out; }
    for (i = 0; i < n; i++) out[i] = Math.floor(Math.random() * 256);
    return out;
  }

  function coreLib() {
    var c = root.SHT && root.SHT.hashCore;
    if (c) return c;
    if (typeof require !== 'function') return null;
    try { return require('./hash-core.js'); } catch (e) { return null; }
  }

  function hex2bytes(hex) {
    var s = String(hex || '').replace(/[^0-9a-fA-F]/g, ''), out = new Uint8Array(s.length / 2), i;
    for (i = 0; i < out.length; i++) out[i] = parseInt(s.substr(i * 2, 2), 16);
    return out;
  }

  function bytes2hex(b) {
    var s = '', i;
    for (i = 0; i < b.length; i++) s += (b[i] < 16 ? '0' : '') + b[i].toString(16);
    return s;
  }

  function bytesToUuid(b) {
    var h = bytes2hex(b);
    return h.slice(0, 8) + '-' + h.slice(8, 12) + '-' + h.slice(12, 16) + '-' +
      h.slice(16, 20) + '-' + h.slice(20, 32);
  }

  function uuidToBytes(s) {
    var h = String(s || '').replace(/[{}\-\s]/g, '').toLowerCase();
    if (!/^[0-9a-f]{32}$/.test(h)) return null;
    return hex2bytes(h);
  }

  function stampVariant(b, ver) {
    b[6] = (b[6] & 0x0f) | (ver << 4);
    b[8] = (b[8] & 0x3f) | 0x80;
    return b;
  }

  function seqTick(ms) {
    if (ms <= lastMs) { lastSeq = (lastSeq + 1) & 0x3fff; return { ms: lastMs, seq: lastSeq }; }
    lastMs = ms;
    lastSeq = (lastSeq + 1) & 0x3fff;
    return { ms: ms, seq: lastSeq };
  }

  function v4() {
    var c = root.crypto || (typeof globalThis !== 'undefined' ? globalThis.crypto : null);
    if (c && typeof c.randomUUID === 'function') {
      try { return String(c.randomUUID()).toLowerCase(); } catch (e) { /* 落到手工拼接 */ }
    }
    return bytesToUuid(stampVariant(randomBytes(16), 4));
  }

  function v7() {
    var b = new Uint8Array(16);
    var t = seqTick(Date.now());
    var ts = BigInt(t.ms);
    var i;
    for (i = 0; i < 6; i++) b[i] = Number((ts >> BigInt(8 * (5 - i))) & 0xffn);
    var seq = t.seq & 0x0fff;
    b[6] = 0x70 | ((seq >> 8) & 0x0f);
    b[7] = seq & 0xff;
    var r = randomBytes(8);
    for (i = 0; i < 8; i++) b[8 + i] = r[i];
    b[8] = (b[8] & 0x3f) | 0x80;
    return bytesToUuid(b);
  }

  function v1() {
    var b = new Uint8Array(16);
    var now = Date.now();
    /* clock_seq 只在时钟回拨或首次调用时改变（RFC 9562 §6.10），
       并保持 node 段在进程生命周期内固定，便于从 UUID 追溯同一节点 */
    if (v1LastUsedMs === 0 || now < v1LastUsedMs) lastSeq = (lastSeq + 1) & 0x3fff;
    if (now === v1LastUsedMs) v1Sub += 1;
    else v1Sub = 0;
    v1LastUsedMs = now;
    /* 100ns 精度的时间戳低位用子毫秒计数填充，保证同一毫秒多次调用仍唯一 */
    var ticks = BigInt(now) * 10000n + GREG_OFFSET + BigInt(v1Sub % 10000);
    var lo = Number(ticks & 0xffffffffn);
    var mid = Number((ticks >> 32n) & 0xffffn);
    var hi = Number((ticks >> 48n) & 0x0fffn);
    b[0] = (lo >>> 24) & 0xff; b[1] = (lo >>> 16) & 0xff;
    b[2] = (lo >>> 8) & 0xff; b[3] = lo & 0xff;
    b[4] = (mid >>> 8) & 0xff; b[5] = mid & 0xff;
    b[6] = ((hi >>> 8) & 0x0f) | 0x10;
    b[7] = hi & 0xff;
    b[8] = 0x80 | ((lastSeq >>> 8) & 0x3f);
    b[9] = lastSeq & 0xff;
    var node = v1NodeId();
    for (var i = 0; i < 6; i++) b[10 + i] = node[i];
    return bytesToUuid(b);
  }

  function resolveNs(ns) {
    var key = String(ns == null ? 'dns' : ns).toLowerCase();
    if (NS_HEX[key]) return hex2bytes(NS_HEX[key]);
    return uuidToBytes(ns);
  }

  function named(ns, name, algo, ver) {
    var c = coreLib();
    if (!c) return '';
    var base = resolveNs(ns);
    if (!base) return '';
    var data = c.concatBytes([base, c.utf8Encode(String(name == null ? '' : name))]);
    var h = algo === 'sha1' ? c.sha1(data) : c.md5(data);
    return bytesToUuid(stampVariant(h.subarray(0, 16).slice(), ver));
  }

  function v3(ns, name, algo) {
    return named(ns, name, algo === 'sha1' ? 'sha1' : 'md5', 3);
  }

  function v5(ns, name) {
    return named(ns, name, 'sha1', 5);
  }

  function uuidParse(s) {
    var b = uuidToBytes(s);
    if (!b) return { ok: false, error: 'format' };
    var version = (b[6] >> 4) & 0x0f;
    var variantBits = b[8];
    var variant = (variantBits & 0xc0) === 0x80 ? 'RFC9562'
      : (variantBits & 0xe0) === 0xc0 ? 'Microsoft'
        : (variantBits & 0xe0) === 0xe0 ? 'Future' : 'NCS';
    var res = { ok: true, version: version, variant: variant, hex: bytes2hex(b) };
    if (version === 1) {
      var ticks = (BigInt(b[6] & 0x0f) << 48n) | (BigInt(b[7]) << 40n) |
        (BigInt(b[4]) << 32n) | (BigInt(b[5]) << 24n) |
        (BigInt(b[0]) << 16n) | (BigInt(b[1]) << 8n) | BigInt(b[2]);
      ticks = (ticks << 8n) | BigInt(b[3]);
      res.timestampMs = Number((ticks - GREG_OFFSET) / 10000n);
      res.clockSeq = ((b[8] & 0x3f) << 8) | b[9];
      res.node = bytes2hex(b.subarray(10, 16));
    } else if (version === 7) {
      var ms = 0n, i;
      for (i = 0; i < 6; i++) ms = (ms << 8n) | BigInt(b[i]);
      res.timestampMs = Number(ms);
    }
    return res;
  }

  function format(uuid, opts) {
    var o = opts || {};
    var b = uuidToBytes(uuid);
    if (!b) return '';
    var h = bytes2hex(b);
    var s = h;
    if (o.hyphen !== false) {
      s = h.slice(0, 8) + '-' + h.slice(8, 12) + '-' + h.slice(12, 16) + '-' +
        h.slice(16, 20) + '-' + h.slice(20, 32);
    }
    if (o.upper) s = s.toUpperCase();
    if (o.braces) s = '{' + s + '}';
    return s;
  }

  var CROCKFORD = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

  function encodeUlid(ms, rand) {
    var out = '', i;
    for (i = 0; i < 10; i++) out = CROCKFORD.charAt(Number(ms & 31n)) + out, ms >>= 5n;
    var r = '';
    for (i = 0; i < 16; i++) r = CROCKFORD.charAt(Number(rand & 31n)) + r, rand >>= 5n;
    return out + r;
  }

  function ulid() {
    var ms = Date.now();
    var rand;
    if (ms === lastUlidMs) {
      rand = lastUlidRand + 1n;
      if (rand > (1n << 80n) - 1n) { ms = lastUlidMs + 1; rand = 0n; }
    } else {
      var rb = randomBytes(10), i;
      rand = 0n;
      for (i = 0; i < 10; i++) rand = (rand << 8n) | BigInt(rb[i]);
    }
    lastUlidMs = ms;
    lastUlidRand = rand;
    return encodeUlid(BigInt(ms), rand);
  }

  /* 64 个 URL 安全字符（A-Za-z0-9_-），用 6 位掩码取字节，无模偏差 */
  var NANO_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789_-';

  function nanoid(size, alphabet) {
    var n = size == null ? 21 : Math.max(1, Math.min(64, Math.floor(Number(size) || 21)));
    var alpha = alphabet && String(alphabet).length >= 2 ? String(alphabet) : NANO_ALPHABET;
    if (alpha.length === 64) {
      /* 2 的幂字母表用低 6 位，无拒绝采样 */
      var masked = randomBytes(n), out64 = '';
      for (var i = 0; i < n; i++) out64 += alpha.charAt(masked[i] & 63);
      return out64;
    }
    /* 非 2 的幂：拒绝采样，消除模偏差 */
    var bits = Math.ceil(Math.log2(alpha.length));
    var mask = (1 << bits) - 1;
    var step = Math.ceil((1.6 * bits * n) / 8);
    var out = '';
    while (out.length < n) {
      var bytes = randomBytes(step);
      for (var j = 0; j < bytes.length && out.length < n; j++) {
        var v = bytes[j] & mask;
        if (v < alpha.length) out += alpha.charAt(v);
      }
    }
    return out;
  }

  function objectId() {
    var ts = Math.floor(Date.now() / 1000);
    if (!oidRandom) oidRandom = randomBytes(5);
    if (oidCounter < 0) oidCounter = randomBytes(3)[0] * 65536 + randomBytes(3)[1] * 256 + randomBytes(3)[2];
    oidCounter = (oidCounter + 1) % 0x1000000;
    var out = new Uint8Array(12), i;
    out[0] = (ts >>> 24) & 0xff; out[1] = (ts >>> 16) & 0xff;
    out[2] = (ts >>> 8) & 0xff; out[3] = ts & 0xff;
    for (i = 0; i < 5; i++) out[4 + i] = oidRandom[i];
    out[9] = (oidCounter >>> 16) & 0xff;
    out[10] = (oidCounter >>> 8) & 0xff;
    out[11] = oidCounter & 0xff;
    return bytes2hex(out);
  }

  var api = {
    v1: v1,
    v3: v3,
    v4: v4,
    v5: v5,
    v7: v7,
    uuidParse: uuidParse,
    format: format,
    ulid: ulid,
    nanoid: nanoid,
    objectId: objectId,
    NAMESPACES: NS_HEX
  };

  root.SHT = root.SHT || {};
  root.SHT.id = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);

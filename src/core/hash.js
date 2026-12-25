(function (root) {
  'use strict';

  var SHT = root.SHT = root.SHT || {};
  var CORE = SHT.hashCore;
  var KEC = SHT.keccak;
  var BLK = SHT.blake2s;

  function pick(get, file) {
    var v = get();
    if (v) return v;
    if (typeof require !== 'function') return null;
    try { v = require(file); } catch (e) { return null; }
    return v || null;
  }

  function core() {
    CORE = CORE || pick(function () { return root.SHT && root.SHT.hashCore; }, './hash-core.js');
    return CORE;
  }
  function kec() {
    KEC = KEC || pick(function () { return root.SHT && root.SHT.keccak; }, './keccak.js');
    return KEC;
  }
  function blk() {
    BLK = BLK || pick(function () { return root.SHT && root.SHT.blake2s; }, './blake2s.js');
    return BLK;
  }

  var ALGOS = ['md5', 'sha1', 'sha224', 'sha256', 'sha384', 'sha512',
    'sha3-256', 'sha3-512', 'ripemd160', 'crc32', 'blake2s'];

  var HMAC_BLOCK = {
    md5: 64, sha1: 64, sha224: 64, sha256: 64, sha384: 128, sha512: 128,
    'sha3-256': 136, 'sha3-512': 72, ripemd160: 64, blake2s: 64
  };

  function hashBytes(algo, bytes) {
    var c = core(), k = kec(), b = blk();
    switch (algo) {
      case 'md5': return c.md5(bytes);
      case 'sha1': return c.sha1(bytes);
      case 'sha224': return c.sha224(bytes);
      case 'sha256': return c.sha256(bytes);
      case 'sha384': return c.sha384(bytes);
      case 'sha512': return c.sha512(bytes);
      case 'ripemd160': return c.ripemd160(bytes);
      case 'crc32': return c.crc32(bytes);
      case 'sha3-256': return k.sha3_256(bytes);
      case 'sha3-512': return k.sha3_512(bytes);
      case 'blake2s': return b.blake2s(bytes);
      default: return null;
    }
  }

  function digest(text, algo) {
    var name = String(algo || '').toLowerCase();
    if (ALGOS.indexOf(name) < 0) return { ok: false, reason: 'unknown-algo' };
    var c = core();
    if (!c) return { ok: false, reason: 'not-loaded' };
    if ((name === 'sha3-256' || name === 'sha3-512') && !kec()) return { ok: false, reason: 'not-loaded' };
    if (name === 'blake2s' && !blk()) return { ok: false, reason: 'not-loaded' };
    var out;
    try { out = hashBytes(name, c.utf8Encode(text)); } catch (e) { return { ok: false, reason: 'failed' }; }
    if (!out) return { ok: false, reason: 'failed' };
    return { ok: true, hex: c.bytesToHex(out), base64: c.bytesToBase64(out) };
  }

  function digestAsync(text, algo) {
    return new Promise(function (resolve) {
      try { resolve(digest(text, algo)); } catch (e) { resolve({ ok: false, reason: 'failed' }); }
    });
  }

  function hmac(text, key, algo) {
    var name = String(algo || '').toLowerCase();
    if (ALGOS.indexOf(name) < 0) return { ok: false, reason: 'unknown-algo' };
    if (name === 'crc32') return { ok: false, reason: 'no-hmac' };
    var c = core();
    if (!c) return { ok: false, reason: 'not-loaded' };
    if ((name === 'sha3-256' || name === 'sha3-512') && !kec()) return { ok: false, reason: 'not-loaded' };
    if (name === 'blake2s' && !blk()) return { ok: false, reason: 'not-loaded' };
    var block = HMAC_BLOCK[name];
    try {
      var k = c.utf8Encode(key);
      if (k.length > block) k = hashBytes(name, k);
      var pad = new Uint8Array(block);
      pad.set(k, 0);
      var ipad = new Uint8Array(block), opad = new Uint8Array(block), i;
      for (i = 0; i < block; i++) { ipad[i] = pad[i] ^ 0x36; opad[i] = pad[i] ^ 0x5c; }
      var inner = hashBytes(name, c.concatBytes([ipad, c.utf8Encode(text)]));
      var out = hashBytes(name, c.concatBytes([opad, inner]));
      return { ok: true, hex: c.bytesToHex(out), base64: c.bytesToBase64(out) };
    } catch (e) { return { ok: false, reason: 'failed' }; }
  }

  /* 分块：先按块大小对齐喂入，尾块与长度字段按算法字节序补位 */
  function fileHash(arrayBuffer, algo) {
    return new Promise(function (resolve) {
      var name = String(algo || '').toLowerCase();
      if (ALGOS.indexOf(name) < 0) { resolve({ ok: false, reason: 'unknown-algo' }); return; }
      var c = core();
      if (!c) { resolve({ ok: false, reason: 'not-loaded' }); return; }
      try {
        var bytes = c.toBytes(arrayBuffer);
        var out = hashBytes(name, bytes);
        if (!out) { resolve({ ok: false, reason: 'failed' }); return; }
        resolve({ ok: true, hex: c.bytesToHex(out), bytes: bytes.length });
      } catch (e) { resolve({ ok: false, reason: 'failed' }); }
    });
  }

  var LEN_CANDIDATES = {
    8: 'crc32',
    16: 'md5',
    20: 'sha1',
    28: 'sha224',
    32: 'sha256',
    40: 'sha1',
    48: 'sha384',
    56: 'sha224',
    64: 'sha256',
    80: 'sha3-256',
    96: 'sha384',
    128: 'sha512'
  };

  function charsetOf(s) {
    if (/^[0-9a-f]+$/i.test(s)) return 'hex-lower-or-upper';
    if (/^[0-9a-fA-F]+$/.test(s)) return 'hex';
    if (/^[A-Za-z0-9+/]+={0,2}$/.test(s)) return 'base64';
    if (/^[A-Za-z0-9_-]+$/.test(s)) return 'base64url';
    return 'unknown';
  }

  function identify(s) {
    var v = String(s == null ? '' : s).trim();
    var len = v.length;
    var charset = charsetOf(v);
    var bare = v.replace(/^[{[]|[}\]]$/g, '').replace(/-/g, '');
    var hexLen = /^[0-9a-fA-F]+$/.test(bare) ? bare.length : 0;
    var cands = [];
    var hexLike = hexLen > 0 && hexLen % 2 === 0;
    var byteLen = hexLike ? hexLen / 2 : len;
    var isB64 = charset === 'base64' || charset === 'base64url';
    var table = {
      16: ['md5'], 20: ['sha1', 'ripemd160'], 28: ['sha224'],
      32: ['sha256', 'blake2s', 'sha3-256'], 48: ['sha384'],
      64: ['sha512', 'sha3-512'],
      4: ['crc32']
    };
    if (isB64) {
      var decLen = Math.floor((len * 3) / 4);
      var pad = (v.match(/=+$/) || [''])[0].length;
      decLen -= pad;
      if (table[decLen]) {
        cands = table[decLen].map(function (a) {
          return { algo: a, confidence: 0.5, reason: '按 Base64 解码后 ' + decLen + ' 字节推断' };
        });
      }
    } else if (hexLike) {
      var seen = Object.create(null);
      var list = table[byteLen];
      if (list) {
        /* 同长度候选仅凭摘要无法区分，置信度一致而不按注册顺序暗示 80% */
        cands = list.filter(function (a) { if (seen[a]) return false; seen[a] = 1; return true; }).map(function (a) {
          return { algo: a, confidence: 0.5, reason: '十六进制长度 ' + byteLen + ' 字节' };
        });
      }
    }
    return { candidates: cands, length: len, charset: charset };
  }

  var api = {
    ALGOS: ALGOS,
    digest: digest,
    digestAsync: digestAsync,
    hmac: hmac,
    fileHash: fileHash,
    identify: identify,
    hashBytes: hashBytes
  };

  SHT.hash = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);

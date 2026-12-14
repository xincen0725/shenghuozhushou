(function (root) {
  'use strict';

  /* BLAKE2s-256（RFC 7693）：32 位字、10 轮、512 位块、256 位摘要 */

  var IV = [
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
    0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19
  ];

  var SIGMA = [
    [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15],
    [14, 10, 4, 8, 9, 15, 13, 6, 1, 12, 0, 2, 11, 7, 5, 3],
    [11, 8, 12, 0, 5, 2, 15, 13, 10, 14, 3, 6, 7, 1, 9, 4],
    [7, 9, 3, 1, 13, 12, 11, 14, 2, 6, 5, 10, 4, 0, 15, 8],
    [9, 0, 5, 7, 2, 4, 10, 15, 14, 1, 11, 12, 6, 8, 3, 13],
    [2, 12, 6, 10, 0, 11, 8, 3, 4, 13, 7, 5, 15, 14, 1, 9],
    [12, 5, 1, 15, 14, 13, 4, 10, 0, 7, 6, 3, 9, 2, 8, 11],
    [13, 11, 7, 14, 12, 1, 3, 9, 5, 0, 15, 4, 8, 6, 2, 10],
    [6, 15, 14, 9, 11, 3, 0, 8, 12, 2, 13, 7, 1, 4, 10, 5],
    [10, 2, 8, 4, 7, 6, 1, 5, 15, 11, 9, 14, 3, 12, 13, 0]
  ];

  function rot32(x, n) { return ((x >>> n) | (x << (32 - n))) >>> 0; }

  function g(v, a, b, c, d, x, y) {
    v[a] = (v[a] + v[b] + x) >>> 0;
    v[d] = rot32(v[d] ^ v[a], 16);
    v[c] = (v[c] + v[d]) >>> 0;
    v[b] = rot32(v[b] ^ v[c], 12);
    v[a] = (v[a] + v[b] + y) >>> 0;
    v[d] = rot32(v[d] ^ v[a], 8);
    v[c] = (v[c] + v[d]) >>> 0;
    v[b] = rot32(v[b] ^ v[c], 7);
  }

  function compress(h, block, counter, last) {
    var v = new Array(16), m = new Array(16), i, r;
    for (i = 0; i < 8; i++) v[i] = h[i];
    for (i = 0; i < 8; i++) v[i + 8] = IV[i];
    v[12] = (v[12] ^ (counter % 4294967296)) >>> 0;
    v[13] = (v[13] ^ Math.floor(counter / 4294967296)) >>> 0;
    if (last) v[14] = (v[14] ^ 0xffffffff) >>> 0;
    for (i = 0; i < 16; i++) {
      m[i] = (block[i * 4] | (block[i * 4 + 1] << 8) | (block[i * 4 + 2] << 16) | (block[i * 4 + 3] << 24)) >>> 0;
    }
    for (r = 0; r < 10; r++) {
      var s = SIGMA[r];
      g(v, 0, 4, 8, 12, m[s[0]], m[s[1]]);
      g(v, 1, 5, 9, 13, m[s[2]], m[s[3]]);
      g(v, 2, 6, 10, 14, m[s[4]], m[s[5]]);
      g(v, 3, 7, 11, 15, m[s[6]], m[s[7]]);
      g(v, 0, 5, 10, 15, m[s[8]], m[s[9]]);
      g(v, 1, 6, 11, 12, m[s[10]], m[s[11]]);
      g(v, 2, 7, 8, 13, m[s[12]], m[s[13]]);
      g(v, 3, 4, 9, 14, m[s[14]], m[s[15]]);
    }
    for (i = 0; i < 8; i++) h[i] = (h[i] ^ v[i] ^ v[i + 8]) >>> 0;
  }

  function toBytes(v) {
    if (v instanceof Uint8Array) return v;
    if (v instanceof ArrayBuffer) return new Uint8Array(v);
    if (v && v.buffer instanceof ArrayBuffer) {
      return new Uint8Array(v.buffer, v.byteOffset || 0, v.length != null ? v.length : v.byteLength);
    }
    if (typeof v === 'string') return new TextEncoder().encode(v);
    if (Array.isArray(v)) return new Uint8Array(v);
    return new Uint8Array(0);
  }

  /* 单次公开接口：无密钥，256 位输出。空输入也走一次压缩，计数器为 0 */
  function blake2s(input) {
    var data = toBytes(input);
    var h = IV.slice();
    h[0] = (h[0] ^ 0x01010000 ^ 32) >>> 0;
    var off = 0, block = new Uint8Array(64);
    while (data.length - off > 64) {
      compress(h, data.subarray(off, off + 64), off + 64, false);
      off += 64;
    }
    block = new Uint8Array(64);
    var rest = data.subarray(off);
    block.set(rest, 0);
    compress(h, block, data.length, true);
    var out = new Uint8Array(32), i;
    for (i = 0; i < 8; i++) {
      out[i * 4] = h[i] & 0xff;
      out[i * 4 + 1] = (h[i] >>> 8) & 0xff;
      out[i * 4 + 2] = (h[i] >>> 16) & 0xff;
      out[i * 4 + 3] = (h[i] >>> 24) & 0xff;
    }
    return out;
  }

  var api = {
    blake2s: blake2s,
    compress: compress,
    IV: IV
  };

  root.SHT = root.SHT || {};
  root.SHT.blake2s = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);

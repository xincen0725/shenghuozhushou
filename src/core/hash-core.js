(function (root) {
  'use strict';

  /* ---------- 字节与文本工具 ---------- */

  function utf8Encode(input) {
    var s = String(input == null ? '' : input);
    var out = [], i = 0, n = s.length;
    while (i < n) {
      var c = s.charCodeAt(i++);
      if (c >= 0xd800 && c <= 0xdbff && i < n) {
        var c2 = s.charCodeAt(i);
        if (c2 >= 0xdc00 && c2 <= 0xdfff) {
          c = 0x10000 + ((c - 0xd800) << 10) + (c2 - 0xdc00);
          i++;
        }
      }
      if (c < 0x80) { out.push(c); }
      else if (c < 0x800) { out.push(0xc0 | (c >> 6), 0x80 | (c & 63)); }
      else if (c < 0x10000) { out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63)); }
      else { out.push(0xf0 | (c >> 18), 0x80 | ((c >> 12) & 63), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63)); }
    }
    return new Uint8Array(out);
  }

  function utf8Decode(bytes) {
    var b = toBytes(bytes), out = [], i = 0, n = b.length;
    while (i < n) {
      var c = b[i++];
      if (c < 0x80) { out.push(c); continue; }
      var need = c >= 0xf0 ? 3 : c >= 0xe0 ? 2 : c >= 0xc0 ? 1 : -1;
      if (need < 0) { out.push(0xfffd); continue; }
      var cp = c & (need === 3 ? 7 : need === 2 ? 15 : need === 1 ? 31 : 0);
      var ok = true;
      if (i + need > n) { ok = false; }
      else {
        for (var k = 0; k < need; k++) {
          var cc = b[i + k];
          if ((cc & 0xc0) !== 0x80) { ok = false; break; }
          cp = (cp << 6) | (cc & 63);
        }
      }
      if (!ok) { out.push(0xfffd); continue; }
      i += need;
      out.push(cp);
    }
    var s = '';
    for (var j = 0; j < out.length; j++) {
      var v = out[j];
      if (v > 0xffff) {
        v -= 0x10000;
        s += String.fromCharCode(0xd800 + (v >> 10), 0xdc00 + (v & 1023));
      } else {
        s += String.fromCharCode(v);
      }
    }
    return s;
  }

  function toBytes(v) {
    if (v instanceof Uint8Array) return v;
    if (v instanceof ArrayBuffer) return new Uint8Array(v);
    if (v && v.buffer instanceof ArrayBuffer) {
      return new Uint8Array(v.buffer, v.byteOffset || 0, v.length != null ? v.length : v.byteLength);
    }
    if (typeof v === 'string') return utf8Encode(v);
    if (Array.isArray(v)) return new Uint8Array(v);
    return new Uint8Array(0);
  }

  function bytesToHex(b) {
    var a = toBytes(b), s = '', i;
    for (i = 0; i < a.length; i++) s += (a[i] < 16 ? '0' : '') + a[i].toString(16);
    return s;
  }

  function hexToBytes(hex) {
    var s = String(hex || '').replace(/[^0-9a-fA-F]/g, '');
    if (s.length % 2) s = '0' + s;
    var out = new Uint8Array(s.length / 2), i;
    for (i = 0; i < out.length; i++) out[i] = parseInt(s.substr(i * 2, 2), 16);
    return out;
  }

  var B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

  function bytesToBase64(b) {
    var a = toBytes(b), s = '', i;
    for (i = 0; i < a.length; i += 3) {
      var n = (a[i] << 16) | ((a[i + 1] || 0) << 8) | (a[i + 2] || 0);
      s += B64[(n >> 18) & 63] + B64[(n >> 12) & 63];
      s += i + 1 < a.length ? B64[(n >> 6) & 63] : '=';
      s += i + 2 < a.length ? B64[n & 63] : '=';
    }
    return s;
  }

  function base64ToBytes(text) {
    var s = String(text || '').replace(/[^A-Za-z0-9+/]/g, '');
    var out = [], buf = 0, bits = 0, i;
    for (i = 0; i < s.length; i++) {
      buf = (buf << 6) | B64.indexOf(s.charAt(i));
      bits += 6;
      if (bits >= 8) { bits -= 8; out.push((buf >> bits) & 0xff); }
    }
    return new Uint8Array(out);
  }

  function concatBytes(list) {
    var total = 0, i;
    for (i = 0; i < list.length; i++) total += list[i].length;
    var out = new Uint8Array(total), off = 0;
    for (i = 0; i < list.length; i++) { out.set(list[i], off); off += list[i].length; }
    return out;
  }

  function toWordArray(bytes) {
    var a = toBytes(bytes), out = new Uint32Array((a.length / 4) | 0), i;
    for (i = 0; i < out.length; i++) {
      out[i] = (a[i * 4] << 24) | (a[i * 4 + 1] << 16) | (a[i * 4 + 2] << 8) | a[i * 4 + 3];
    }
    return out;
  }

  function toWordArrayLE(bytes) {
    var a = toBytes(bytes), out = new Uint32Array((a.length / 4) | 0), i;
    for (i = 0; i < out.length; i++) {
      out[i] = (a[i * 4 + 3] << 24) | (a[i * 4 + 2] << 16) | (a[i * 4 + 1] << 8) | a[i * 4];
    }
    return out;
  }

  function wordsToBytes(words) {
    var out = new Uint8Array(words.length * 4), i;
    for (i = 0; i < words.length; i++) {
      out[i * 4] = (words[i] >>> 24) & 0xff;
      out[i * 4 + 1] = (words[i] >>> 16) & 0xff;
      out[i * 4 + 2] = (words[i] >>> 8) & 0xff;
      out[i * 4 + 3] = words[i] & 0xff;
    }
    return out;
  }

  function rotr(x, n) { return (x >>> n) | (x << (32 - n)); }
  function rol(x, n) { return ((x << n) | (x >>> (32 - n))) >>> 0; }

  /* 尾部：0x80 + 补零 + 长度字段；le=true 时长度字段按小端写入（RFC 1321、RIPEMD-160 要求） */
  function padTail(byteLen, blockSize, le) {
    var lenField = blockSize === 64 ? 8 : 16;
    var need = blockSize - (byteLen % blockSize);
    if (need < 1 + lenField) need += blockSize;
    var out = new Uint8Array(need);
    out[0] = 0x80;
    var bitLen = byteLen * 8;
    var hi = Math.floor(bitLen / 4294967296);
    var lo = bitLen >>> 0;
    var p = need - 8;
    if (le) {
      out[p] = lo & 0xff; out[p + 1] = (lo >>> 8) & 0xff; out[p + 2] = (lo >>> 16) & 0xff; out[p + 3] = lo >>> 24;
      out[p + 4] = hi & 0xff; out[p + 5] = (hi >>> 8) & 0xff; out[p + 6] = (hi >>> 16) & 0xff; out[p + 7] = hi >>> 24;
    } else {
      out[p] = hi >>> 24; out[p + 1] = (hi >>> 16) & 0xff; out[p + 2] = (hi >>> 8) & 0xff; out[p + 3] = hi & 0xff;
      out[p + 4] = lo >>> 24; out[p + 5] = (lo >>> 16) & 0xff; out[p + 6] = (lo >>> 8) & 0xff; out[p + 7] = lo & 0xff;
    }
    return out;
  }

  function padMessage(bytes, blockSize, le) {
    var a = toBytes(bytes);
    return concatBytes([a, padTail(a.length, blockSize, !!le)]);
  }

  /* ---------- MD5（RFC 1321） ---------- */

  var MD5_S = [7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22,
    5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20,
    4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23,
    6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21];

  var MD5_K = (function () {
    var out = [], i;
    for (i = 1; i <= 64; i++) out.push((Math.floor(Math.abs(Math.sin(i)) * 4294967296)) >>> 0);
    return out;
  })();

  var MD5_IV = [0x67452301, 0xefcdab89, 0x98badcfe, 0x10325476];

  function md5Block(st, data, off) {
    var m = new Uint32Array(16), i, f, g;
    for (i = 0; i < 16; i++) {
      var o = off + i * 4;
      m[i] = (data[o] | (data[o + 1] << 8) | (data[o + 2] << 16) | (data[o + 3] << 24)) >>> 0;
    }
    var a = st[0], b = st[1], c = st[2], d = st[3];
    for (i = 0; i < 64; i++) {
      if (i < 16) { f = (b & c) | (~b & d); g = i; }
      else if (i < 32) { f = (d & b) | (~d & c); g = (5 * i + 1) % 16; }
      else if (i < 48) { f = b ^ c ^ d; g = (3 * i + 5) % 16; }
      else { f = c ^ (b | ~d); g = (7 * i) % 16; }
      var x = (a + (f >>> 0) + MD5_K[i] + m[g]) >>> 0;
      var t = d; d = c; c = b;
      b = (b + rol(x, MD5_S[i])) >>> 0;
      a = t;
    }
    st[0] = (st[0] + a) >>> 0; st[1] = (st[1] + b) >>> 0;
    st[2] = (st[2] + c) >>> 0; st[3] = (st[3] + d) >>> 0;
  }

  function md5StateToBytes(st) {
    var out = new Uint8Array(16), i;
    for (i = 0; i < 4; i++) {
      out[i * 4] = st[i] & 0xff;
      out[i * 4 + 1] = (st[i] >>> 8) & 0xff;
      out[i * 4 + 2] = (st[i] >>> 16) & 0xff;
      out[i * 4 + 3] = (st[i] >>> 24) & 0xff;
    }
    return out;
  }

  function md5(input) {
    var data = padMessage(input, 64, true);
    var st = MD5_IV.slice();
    for (var off = 0; off < data.length; off += 64) md5Block(st, data, off);
    return md5StateToBytes(st);
  }

  /* ---------- SHA-1（FIPS 180-4） ---------- */

  var SHA1_IV = [0x67452301, 0xefcdab89, 0x98badcfe, 0x10325476, 0xc3d2e1f0];

  function sha1Block(h, data, off, w) {
    var t;
    for (t = 0; t < 16; t++) {
      var o = off + t * 4;
      w[t] = (data[o] << 24) | (data[o + 1] << 16) | (data[o + 2] << 8) | data[o + 3];
    }
    for (t = 16; t < 80; t++) {
      var x = w[t - 3] ^ w[t - 8] ^ w[t - 14] ^ w[t - 16];
      w[t] = (x << 1) | (x >>> 31);
    }
    var a = h[0], b = h[1], c = h[2], d = h[3], e = h[4];
    for (t = 0; t < 80; t++) {
      var f, k;
      if (t < 20) { f = (b & c) | (~b & d); k = 0x5a827999; }
      else if (t < 40) { f = b ^ c ^ d; k = 0x6ed9eba1; }
      else if (t < 60) { f = (b & c) | (b & d) | (c & d); k = 0x8f1bbcdc; }
      else { f = b ^ c ^ d; k = 0xca62c1d6; }
      var tmp = (((a << 5) | (a >>> 27)) + f + e + k + w[t]) >>> 0;
      e = d; d = c; c = (b << 30) | (b >>> 2); b = a; a = tmp;
    }
    h[0] = (h[0] + a) >>> 0; h[1] = (h[1] + b) >>> 0; h[2] = (h[2] + c) >>> 0;
    h[3] = (h[3] + d) >>> 0; h[4] = (h[4] + e) >>> 0;
  }

  function sha1(input) {
    var data = padMessage(input, 64);
    var h = SHA1_IV.slice();
    var w = new Uint32Array(80);
    for (var off = 0; off < data.length; off += 64) sha1Block(h, data, off, w);
    return wordsToBytes(h);
  }

  /* ---------- SHA-256 / SHA-224（FIPS 180-4） ---------- */

  var SHA256_K_HEX =
    '428a2f9871374491b5c0fbcfe9b5dba53956c25b59f111f1923f82a4ab1c5ed5d807aa9812835b01243185be' +
    '550c7dc372be5d7480deb1fe9bdc06a7c19bf174e49b69c1efbe47860fc19dc6240ca1cc2de92c6f4a7484aa' +
    '5cb0a9dc76f988da983e5152a831c66db00327c8bf597fc7c6e00bf3d5a7914706ca63511429296727b70a85' +
    '2e1b21384d2c6dfc53380d13650a7354766a0abb81c2c92e92722c85a2bfe8a1a81a664bc24b8b70c76c51a3' +
    'd192e819d6990624f40e3585106aa07019a4c1161e376c082748774c34b0bcb5391c0cb34ed8aa4a5b9cca4f' +
    '682e6ff3748f82ee78a5636f84c878148cc7020890befffaa4506cebbef9a3f7c67178f2';

  var SHA256_KT = toWordArray(hexToBytes(SHA256_K_HEX));
  var SHA256_IV = toWordArray(hexToBytes('6a09e667bb67ae853c6ef372a54ff53a510e527f9b05688c1f83d9ab5be0cd19'));
  var SHA224_IV = toWordArray(hexToBytes('c1059ed8367cd5073070dd17f70e5939ffc00b316858151164f98fa7befa4fa4'));

  function sha256Block(h, data, off, kt, w) {
    var t;
    for (t = 0; t < 16; t++) {
      var o = off + t * 4;
      w[t] = (data[o] << 24) | (data[o + 1] << 16) | (data[o + 2] << 8) | data[o + 3];
    }
    for (t = 16; t < 64; t++) {
      var p15 = w[t - 15], p2 = w[t - 2];
      var s0 = rotr(p15, 7) ^ rotr(p15, 18) ^ (p15 >>> 3);
      var s1 = rotr(p2, 17) ^ rotr(p2, 19) ^ (p2 >>> 10);
      w[t] = (w[t - 16] + s0 + w[t - 7] + s1) >>> 0;
    }
    var a = h[0], b = h[1], c = h[2], d = h[3], e = h[4], f = h[5], g = h[6], hh = h[7];
    for (t = 0; t < 64; t++) {
      var S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      var t1 = (hh + S1 + ((e & f) ^ (~e & g)) + kt[t] + w[t]) >>> 0;
      var S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      var t2 = (S0 + ((a & b) ^ (a & c) ^ (b & c))) >>> 0;
      hh = g; g = f; f = e; e = (d + t1) >>> 0;
      d = c; c = b; b = a; a = (t1 + t2) >>> 0;
    }
    h[0] = (h[0] + a) >>> 0; h[1] = (h[1] + b) >>> 0; h[2] = (h[2] + c) >>> 0; h[3] = (h[3] + d) >>> 0;
    h[4] = (h[4] + e) >>> 0; h[5] = (h[5] + f) >>> 0; h[6] = (h[6] + g) >>> 0; h[7] = (h[7] + hh) >>> 0;
  }

  function sha256Core(input, iv) {
    var data = padMessage(input, 64);
    var h = new Uint32Array(iv);
    var w = new Uint32Array(64);
    for (var off = 0; off < data.length; off += 64) sha256Block(h, data, off, SHA256_KT, w);
    return wordsToBytes(h);
  }

  function sha256(input) { return sha256Core(input, SHA256_IV); }
  function sha224(input) { return sha256Core(input, SHA224_IV).subarray(0, 28); }

  /* ---------- SHA-512 / SHA-384（FIPS 180-4，64 位通道用 BigInt） ---------- */

  var SHA512_K_HEX = [
    '428a2f98d728ae22', '7137449123ef65cd', 'b5c0fbcfec4d3b2f', 'e9b5dba58189dbbc',
    '3956c25bf348b538', '59f111f1b605d019', '923f82a4af194f9b', 'ab1c5ed5da6d8118',
    'd807aa98a3030242', '12835b0145706fbe', '243185be4ee4b28c', '550c7dc3d5ffb4e2',
    '72be5d74f27b896f', '80deb1fe3b1696b1', '9bdc06a725c71235', 'c19bf174cf692694',
    'e49b69c19ef14ad2', 'efbe4786384f25e3', '0fc19dc68b8cd5b5', '240ca1cc77ac9c65',
    '2de92c6f592b0275', '4a7484aa6ea6e483', '5cb0a9dcbd41fbd4', '76f988da831153b5',
    '983e5152ee66dfab', 'a831c66d2db43210', 'b00327c898fb213f', 'bf597fc7beef0ee4',
    'c6e00bf33da88fc2', 'd5a79147930aa725', '06ca6351e003826f', '142929670a0e6e70',
    '27b70a8546d22ffc', '2e1b21385c26c926', '4d2c6dfc5ac42aed', '53380d139d95b3df',
    '650a73548baf63de', '766a0abb3c77b2a8', '81c2c92e47edaee6', '92722c851482353b',
    'a2bfe8a14cf10364', 'a81a664bbc423001', 'c24b8b70d0f89791', 'c76c51a30654be30',
    'd192e819d6ef5218', 'd69906245565a910', 'f40e35855771202a', '106aa07032bbd1b8',
    '19a4c116b8d2d0c8', '1e376c085141ab53', '2748774cdf8eeb99', '34b0bcb5e19b48a8',
    '391c0cb3c5c95a63', '4ed8aa4ae3418acb', '5b9cca4f7763e373', '682e6ff3d6b2b8a3',
    '748f82ee5defb2fc', '78a5636f43172f60', '84c87814a1f0ab72', '8cc702081a6439ec',
    '90befffa23631e28', 'a4506cebde82bde9', 'bef9a3f7b2c67915', 'c67178f2e372532b',
    'ca273eceea26619c', 'd186b8c721c0c207', 'eada7dd6cde0eb1e', 'f57d4f7fee6ed178',
    '06f067aa72176fba', '0a637dc5a2c898a6', '113f9804bef90dae', '1b710b35131c471b',
    '28db77f523047d84', '32caab7b40c72493', '3c9ebe0a15c9bebc', '431d67c49c100d4c',
    '4cc5d4becb3e42b6', '597f299cfc657e2a', '5fcb6fab3ad6faec', '6c44198c4a475817'
  ];

  var SHA512_IV_HEX = [
    '6a09e667f3bcc908', 'bb67ae8584caa73b', '3c6ef372fe94f82b', 'a54ff53a5f1d36f1',
    '510e527fade682d1', '9b05688c2b3e6c1f', '1f83d9abfb41bd6b', '5be0cd19137e2179'
  ];

  var SHA384_IV_HEX = [
    'cbbb9d5dc1059ed8', '629a292a367cd507', '9159015a3070dd17', '152fecd8f70e5939',
    '67332667ffc00b31', '8eb44a8768581511', 'db0c2e0d64f98fa7', '47b5481dbefa4fa4'
  ];

  var M64 = (1n << 64n) - 1n;

  var SHA512_K = (function () {
    var out = [], i;
    for (i = 0; i < SHA512_K_HEX.length; i++) out.push(BigInt('0x' + SHA512_K_HEX[i]));
    return out;
  })();

  function rotr64(x, n) {
    var b = BigInt(n);
    return ((x >> b) | (x << (64n - b))) & M64;
  }

  function read64(data, off) {
    var v = 0n, i;
    for (i = 0; i < 8; i++) v = (v << 8n) | BigInt(data[off + i]);
    return v;
  }

  function write64(v, out, off) {
    var i;
    for (i = 7; i >= 0; i--) { out[off + i] = Number(v & 0xffn); v >>= 8n; }
  }

  function sha512Block(H, data, off, kk) {
    var w = new Array(80), t;
    for (t = 0; t < 16; t++) w[t] = read64(data, off + t * 8);
    for (t = 16; t < 80; t++) {
      var x = w[t - 15], y = w[t - 2];
      var s0 = rotr64(x, 1) ^ rotr64(x, 8) ^ (x >> 7n);
      var s1 = rotr64(y, 19) ^ rotr64(y, 61) ^ (y >> 6n);
      w[t] = (w[t - 16] + s0 + w[t - 7] + s1) & M64;
    }
    var a = H[0], b = H[1], c = H[2], d = H[3], e = H[4], f = H[5], g = H[6], h = H[7];
    for (t = 0; t < 80; t++) {
      var S1 = rotr64(e, 14) ^ rotr64(e, 18) ^ rotr64(e, 41);
      var ch = ((e & f) ^ (~e & g)) & M64;
      var t1 = (h + S1 + ch + kk[t] + w[t]) & M64;
      var S0 = rotr64(a, 28) ^ rotr64(a, 34) ^ rotr64(a, 39);
      var mj = (a & b) ^ (a & c) ^ (b & c);
      var t2 = (S0 + mj) & M64;
      h = g; g = f; f = e; e = (d + t1) & M64;
      d = c; c = b; b = a; a = (t1 + t2) & M64;
    }
    H[0] = (H[0] + a) & M64; H[1] = (H[1] + b) & M64;
    H[2] = (H[2] + c) & M64; H[3] = (H[3] + d) & M64;
    H[4] = (H[4] + e) & M64; H[5] = (H[5] + f) & M64;
    H[6] = (H[6] + g) & M64; H[7] = (H[7] + h) & M64;
  }

  function sha512StateToBytes(H) {
    var out = new Uint8Array(64), i;
    for (i = 0; i < 8; i++) write64(H[i], out, i * 8);
    return out;
  }

  function sha512Core(input, ivHex) {
    var data = padMessage(input, 128);
    var H = [], i;
    for (i = 0; i < ivHex.length; i++) H.push(BigInt('0x' + ivHex[i]));
    for (var off = 0; off < data.length; off += 128) sha512Block(H, data, off, SHA512_K);
    return sha512StateToBytes(H);
  }

  function sha512(input) { return sha512Core(input, SHA512_IV_HEX); }
  function sha384(input) { return sha512Core(input, SHA384_IV_HEX).subarray(0, 48); }

  /* ---------- RIPEMD-160（ISO/IEC 10118-3） ---------- */

  var R160_R = [
    [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15,
      7, 4, 13, 1, 10, 6, 15, 3, 12, 0, 9, 5, 2, 14, 11, 8,
      3, 10, 14, 4, 9, 15, 8, 1, 2, 7, 0, 6, 13, 11, 5, 12,
      1, 9, 11, 10, 0, 8, 12, 4, 13, 3, 7, 15, 14, 5, 6, 2,
      4, 0, 5, 9, 7, 12, 2, 10, 14, 1, 3, 8, 11, 6, 15, 13],
    [5, 14, 7, 0, 9, 2, 11, 4, 13, 6, 15, 8, 1, 10, 3, 12,
      6, 11, 3, 7, 0, 13, 5, 10, 14, 15, 8, 12, 4, 9, 1, 2,
      15, 5, 1, 3, 7, 14, 6, 9, 11, 8, 12, 2, 10, 0, 4, 13,
      8, 6, 4, 1, 3, 11, 15, 0, 5, 12, 2, 13, 9, 7, 10, 14,
      12, 15, 10, 4, 1, 5, 8, 7, 6, 2, 13, 14, 0, 3, 9, 11]
  ];

  var R160_S = [
    [11, 14, 15, 12, 5, 8, 7, 9, 11, 13, 14, 15, 6, 7, 9, 8,
      7, 6, 8, 13, 11, 9, 7, 15, 7, 12, 15, 9, 11, 7, 13, 12,
      11, 13, 6, 7, 14, 9, 13, 15, 14, 8, 13, 6, 5, 12, 7, 5,
      11, 12, 14, 15, 14, 15, 9, 8, 9, 14, 5, 6, 8, 6, 5, 12,
      9, 15, 5, 11, 6, 8, 13, 12, 5, 12, 13, 14, 11, 8, 5, 6],
    [8, 9, 9, 11, 13, 15, 15, 5, 7, 7, 8, 11, 14, 14, 12, 6,
      9, 13, 15, 7, 12, 8, 9, 11, 7, 7, 12, 7, 6, 15, 13, 11,
      9, 7, 15, 11, 8, 6, 6, 14, 12, 13, 5, 14, 13, 13, 7, 5,
      15, 5, 8, 11, 14, 14, 6, 14, 6, 9, 12, 9, 12, 5, 15, 8,
      8, 5, 12, 9, 12, 5, 14, 6, 8, 13, 6, 5, 15, 13, 11, 11]
  ];

  var R160_K = [0x00000000, 0x5a827999, 0x6ed9eba1, 0x8f1bbcdc, 0xa953fd4e];
  var R160_KK = [0x50a28be6, 0x5c4dd124, 0x6d703ef3, 0x7a6d76e9, 0x00000000];
  var R160_IV = [0x67452301, 0xefcdab89, 0x98badcfe, 0x10325476, 0xc3d2e1f0];

  function r160f(j, x, y, z) {
    if (j < 16) return x ^ y ^ z;
    if (j < 32) return (x & y) | (~x & z);
    if (j < 48) return (x | ~y) ^ z;
    if (j < 64) return (x & z) | (y & ~z);
    return x ^ (y | ~z);
  }

  function ripemd160Block(h, data, off) {
    var x = new Uint32Array(16), t;
    for (t = 0; t < 16; t++) {
      var o = off + t * 4;
      x[t] = (data[o] | (data[o + 1] << 8) | (data[o + 2] << 16) | (data[o + 3] << 24)) >>> 0;
    }
    var al = h[0], bl = h[1], cl = h[2], dl = h[3], el = h[4];
    var ar = h[0], br = h[1], cr = h[2], dr = h[3], er = h[4];
    for (t = 0; t < 80; t++) {
      var rnd = (t / 16) | 0;
      var u = (al + (r160f(t, bl, cl, dl) >>> 0) + x[R160_R[0][t]] + R160_K[rnd]) >>> 0;
      u = (rol(u, R160_S[0][t]) + el) >>> 0;
      al = el; el = dl; dl = rol(cl, 10); cl = bl; bl = u;
      var v = (ar + (r160f(79 - t, br, cr, dr) >>> 0) + x[R160_R[1][t]] + R160_KK[rnd]) >>> 0;
      v = (rol(v, R160_S[1][t]) + er) >>> 0;
      ar = er; er = dr; dr = rol(cr, 10); cr = br; br = v;
    }
    var tt = (h[1] + cl + dr) >>> 0;
    h[1] = (h[2] + dl + er) >>> 0;
    h[2] = (h[3] + el + ar) >>> 0;
    h[3] = (h[4] + al + br) >>> 0;
    h[4] = (h[0] + bl + cr) >>> 0;
    h[0] = tt;
  }

  function ripemd160StateToBytes(h) {
    var out = new Uint8Array(20), i;
    for (i = 0; i < 5; i++) {
      out[i * 4] = h[i] & 0xff;
      out[i * 4 + 1] = (h[i] >>> 8) & 0xff;
      out[i * 4 + 2] = (h[i] >>> 16) & 0xff;
      out[i * 4 + 3] = (h[i] >>> 24) & 0xff;
    }
    return out;
  }

  function ripemd160(input) {
    var data = padMessage(input, 64, true);
    var h = R160_IV.slice();
    for (var off = 0; off < data.length; off += 64) ripemd160Block(h, data, off);
    return ripemd160StateToBytes(h);
  }

  /* ---------- CRC-32（IEEE 802.3，反射多项式 0xEDB88320） ---------- */

  var CRC_TABLE = null;
  function crcTable() {
    if (CRC_TABLE) return CRC_TABLE;
    var t = new Uint32Array(256), i, j, c;
    for (i = 0; i < 256; i++) {
      c = i;
      for (j = 0; j < 8; j++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
      t[i] = c >>> 0;
    }
    CRC_TABLE = t;
    return t;
  }

  function crc32Update(c, a) {
    var t = crcTable(), i;
    for (i = 0; i < a.length; i++) c = t[(c ^ a[i]) & 0xff] ^ (c >>> 8);
    return c;
  }

  function crc32(input) {
    var c = crc32Update(0xffffffff, toBytes(input));
    c = (c ^ 0xffffffff) >>> 0;
    return new Uint8Array([(c >>> 24) & 0xff, (c >>> 16) & 0xff, (c >>> 8) & 0xff, c & 0xff]);
  }

  var api = {
    utf8Encode: utf8Encode,
    utf8Decode: utf8Decode,
    toBytes: toBytes,
    bytesToHex: bytesToHex,
    hexToBytes: hexToBytes,
    bytesToBase64: bytesToBase64,
    base64ToBytes: base64ToBytes,
    concatBytes: concatBytes,
    toWordArray: toWordArray,
    toWordArrayLE: toWordArrayLE,
    toWordArrayBE: toWordArray,
    wordsToBytes: wordsToBytes,
    rotr: rotr,
    rol: rol,
    padTail: padTail,
    padMessage: padMessage,
    md5Block: md5Block,
    sha1Block: sha1Block,
    sha256Block: sha256Block,
    sha512Block: sha512Block,
    ripemd160Block: ripemd160Block,
    crc32Update: crc32Update,
    md5StateToBytes: md5StateToBytes,
    sha512StateToBytes: sha512StateToBytes,
    ripemd160StateToBytes: ripemd160StateToBytes,
    IVS: {
      md5: MD5_IV,
      sha1: SHA1_IV,
      sha224: Array.prototype.slice.call(SHA224_IV),
      sha256: Array.prototype.slice.call(SHA256_IV),
      sha384: SHA384_IV_HEX.slice(),
      sha512: SHA512_IV_HEX.slice()
    },
    SHA256_KT: SHA256_KT,
    SHA512_K: SHA512_K,
    md5: md5,
    sha1: sha1,
    sha224: sha224,
    sha256: sha256,
    sha384: sha384,
    sha512: sha512,
    ripemd160: ripemd160,
    crc32: crc32
  };

  root.SHT = root.SHT || {};
  root.SHT.hashCore = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);

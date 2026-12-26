(function (root) {
  'use strict';

  var SHT = root.SHT = root.SHT || {};

  /*
    原始 DEFLATE（RFC 1951）解压与 Base64 解码，纯 ES5 实现。
    不依赖 DecompressionStream：内置浏览器内核版本参差时仍可解出内联数据。
  */
  var LEN_BASE = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258];
  var LEN_EXTRA = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0];
  var DIST_BASE = [1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577];
  var DIST_EXTRA = [0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13];
  var CL_ORDER = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15];

  function Huffman(lengths) {
    var maxBits = 0;
    var i;
    for (i = 0; i < lengths.length; i += 1) if (lengths[i] > maxBits) maxBits = lengths[i];
    this.maxBits = maxBits;
    this.map = {};

    var blCount = [];
    for (i = 0; i <= maxBits; i += 1) blCount.push(0);
    for (i = 0; i < lengths.length; i += 1) {
      if (lengths[i]) blCount[lengths[i]] += 1;
    }
    var nextCode = [];
    var code = 0;
    for (var bits = 1; bits <= maxBits; bits += 1) {
      code = (code + blCount[bits - 1]) << 1;
      nextCode[bits] = code;
    }
    for (i = 0; i < lengths.length; i += 1) {
      var len = lengths[i];
      if (!len) continue;
      this.map[(len << 16) | nextCode[len]] = i;
      nextCode[len] += 1;
    }
  }

  Huffman.prototype.decode = function (reader) {
    var code = 0;
    for (var len = 1; len <= this.maxBits; len += 1) {
      code = (code << 1) | reader.bit();
      var sym = this.map[(len << 16) | code];
      if (sym !== undefined) return sym;
    }
    throw new Error('bad-huffman-code');
  };

  function BitReader(bytes, pos) {
    this.bytes = bytes;
    this.pos = pos || 0;
    this.bitBuf = 0;
    this.bitCnt = 0;
  }

  BitReader.prototype.bit = function () {
    if (this.bitCnt === 0) {
      if (this.pos >= this.bytes.length) throw new Error('unexpected-eof');
      this.bitBuf = this.bytes[this.pos++];
      this.bitCnt = 8;
    }
    var b = this.bitBuf & 1;
    this.bitBuf >>= 1;
    this.bitCnt -= 1;
    return b;
  };

  BitReader.prototype.bits = function (n) {
    var v = 0;
    for (var i = 0; i < n; i += 1) v |= this.bit() << i;
    return v;
  };

  BitReader.prototype.align = function () {
    this.bitBuf = 0;
    this.bitCnt = 0;
  };

  function fixedTables() {
    var ll = [];
    var i;
    for (i = 0; i < 144; i += 1) ll.push(8);
    for (i = 144; i < 256; i += 1) ll.push(9);
    for (i = 256; i < 280; i += 1) ll.push(7);
    for (i = 280; i < 288; i += 1) ll.push(8);
    var dist = [];
    for (i = 0; i < 30; i += 1) dist.push(5);
    dist.push(0); dist.push(0);
    return { lit: new Huffman(ll), dist: new Huffman(dist) };
  }

  function dynamicTables(reader) {
    var hlit = reader.bits(5) + 257;
    var hdist = reader.bits(5) + 1;
    var hclen = reader.bits(4) + 4;
    var clLengths = [];
    var i;
    for (i = 0; i < 19; i += 1) clLengths.push(0);
    for (i = 0; i < hclen; i += 1) clLengths[CL_ORDER[i]] = reader.bits(3);
    var clHuff = new Huffman(clLengths);

    var lengths = [];
    var total = hlit + hdist;
    while (lengths.length < total) {
      var sym = clHuff.decode(reader);
      if (sym < 16) { lengths.push(sym); continue; }
      var repeat;
      var value = 0;
      if (sym === 16) {
        if (!lengths.length) throw new Error('bad-repeat');
        value = lengths[lengths.length - 1];
        repeat = 3 + reader.bits(2);
      } else if (sym === 17) {
        repeat = 3 + reader.bits(3);
      } else {
        repeat = 11 + reader.bits(7);
      }
      /* 码长重复写不得越过码表总长；zlib 对此报 invalid bit length repeat，
         旧实现静默越界后由 slice 截断，会把损坏流解成另一种「看似合法」的输出 */
      if (lengths.length + repeat > total) throw new Error('bad-repeat-overflow');
      for (i = 0; i < repeat; i += 1) lengths.push(value);
    }
    var ll = lengths.slice(0, hlit);
    var dist = lengths.slice(hlit, hlit + hdist);
    return { lit: new Huffman(ll), dist: new Huffman(dist) };
  }

  function inflateRaw(input) {
    var bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
    var reader = new BitReader(bytes, 0);
    var out = new Uint8Array(Math.max(64, bytes.length * 4));
    var outLen = 0;

    function push(b) {
      if (outLen >= out.length) {
        var next = new Uint8Array(out.length * 2);
        next.set(out.subarray(0, outLen));
        out = next;
      }
      out[outLen] = b;
      outLen += 1;
    }

    var fixed = null;
    var final = 0;
    while (!final) {
      final = reader.bit();
      var type = reader.bits(2);
      if (type === 0) {
        reader.align();
        if (reader.pos + 4 > bytes.length) throw new Error('bad-stored-block');
        var len = bytes[reader.pos] | (bytes[reader.pos + 1] << 8);
        var nlen = bytes[reader.pos + 2] | (bytes[reader.pos + 3] << 8);
        if ((len ^ 0xffff) !== nlen) throw new Error('bad-stored-length');
        reader.pos += 4;
        if (reader.pos + len > bytes.length) throw new Error('unexpected-eof');
        for (var s = 0; s < len; s += 1) push(bytes[reader.pos + s]);
        reader.pos += len;
        continue;
      }
      var tables;
      if (type === 1) {
        if (!fixed) fixed = fixedTables();
        tables = fixed;
      } else if (type === 2) {
        tables = dynamicTables(reader);
      } else {
        throw new Error('bad-block-type');
      }
      for (;;) {
        var sym = tables.lit.decode(reader);
        if (sym < 256) { push(sym); continue; }
        if (sym === 256) break;
        var li = sym - 257;
        if (li >= LEN_BASE.length) throw new Error('bad-length-code');
        var length = LEN_BASE[li] + (LEN_EXTRA[li] ? reader.bits(LEN_EXTRA[li]) : 0);
        var di = tables.dist.decode(reader);
        if (di >= DIST_BASE.length) throw new Error('bad-distance-code');
        var distance = DIST_BASE[di] + (DIST_EXTRA[di] ? reader.bits(DIST_EXTRA[di]) : 0);
        if (distance > outLen) throw new Error('bad-distance');
        for (var k = 0; k < length; k += 1) {
          push(out[outLen - distance]);
        }
      }
    }
    return out.subarray(0, outLen);
  }

  var B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  var B64_LOOKUP = {};
  for (var bi = 0; bi < B64.length; bi += 1) B64_LOOKUP[B64.charAt(bi)] = bi;

  function decodeBase64(text) {
    var s = String(text === null || text === undefined ? '' : text).replace(/[^A-Za-z0-9+/=]/g, '');
    s = s.replace(/=+$/, '');
    var out = new Uint8Array(Math.floor(s.length * 3 / 4) + 2);
    var p = 0;
    var acc = 0;
    var bits = 0;
    for (var i = 0; i < s.length; i += 1) {
      var v = B64_LOOKUP[s.charAt(i)];
      if (v === undefined) continue;
      acc = (acc << 6) | v;
      bits += 6;
      if (bits >= 8) {
        bits -= 8;
        out[p++] = (acc >> bits) & 0xff;
      }
      /* 只保留尚未消费的位，避免累加值超出 32 位被位运算截断 */
      acc &= (1 << bits) - 1;
    }
    return out.subarray(0, p);
  }

  function utf8Decode(bytes) {
    if (typeof TextDecoder === 'function') {
      try { return new TextDecoder('utf-8').decode(bytes); } catch (e) { /* 回退手工解码 */ }
    }
    var out = '';
    var i = 0;
    while (i < bytes.length) {
      var c = bytes[i++];
      if (c < 0x80) out += String.fromCharCode(c);
      else if (c < 0xe0) out += String.fromCharCode(((c & 0x1f) << 6) | (bytes[i++] & 0x3f));
      else if (c < 0xf0) out += String.fromCharCode(((c & 0x0f) << 12) | ((bytes[i++] & 0x3f) << 6) | (bytes[i++] & 0x3f));
      else {
        var cp = ((c & 0x07) << 18) | ((bytes[i++] & 0x3f) << 12) | ((bytes[i++] & 0x3f) << 6) | (bytes[i++] & 0x3f);
        cp -= 0x10000;
        out += String.fromCharCode(0xd800 + (cp >> 10), 0xdc00 + (cp & 0x3ff));
      }
    }
    return out;
  }

  function packBytes(bytes) {
    /* 打包成 Base64 字符串，供内联数据使用 */
    var out = '';
    var i;
    for (i = 0; i < bytes.length; i += 3) {
      var b0 = bytes[i];
      var b1 = i + 1 < bytes.length ? bytes[i + 1] : 0;
      var b2 = i + 2 < bytes.length ? bytes[i + 2] : 0;
      out += B64.charAt(b0 >> 2);
      out += B64.charAt(((b0 & 3) << 4) | (b1 >> 4));
      out += i + 1 < bytes.length ? B64.charAt(((b1 & 0xf) << 2) | (b2 >> 6)) : '=';
      out += i + 2 < bytes.length ? B64.charAt(b2 & 0x3f) : '=';
    }
    return out;
  }

  function unpack(text) {
    return utf8Decode(inflateRaw(decodeBase64(text)));
  }

  /* 只解压不转文本：紧凑二进制块要保留原始字节自行解析 */
  function unpackRaw(text) {
    return inflateRaw(decodeBase64(text));
  }

  SHT.pack = {
    unpack: unpack,
    unpackRaw: unpackRaw,
    inflateRaw: inflateRaw,
    decodeBase64: decodeBase64,
    utf8Decode: utf8Decode,
    packBytes: packBytes
  };

  if (typeof module === 'object' && module.exports) module.exports = SHT.pack;
})(typeof globalThis !== 'undefined' ? globalThis : this);

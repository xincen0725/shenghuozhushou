(function (root) {
  'use strict';

  var SHT = root.SHT = root.SHT || {};

  /*
    归属库的紧凑内联格式。

    契约 JSON 解压后还要 JSON.parse 七十多兆文本，首次查询要两三秒。
    这里改成固定 16 字节/条的记录表加一张字符串池：
      uint32 s | uint32 e | uint16 cc | uint16 prov | uint16 city | uint16 isp
    索引 0xffff 表示空串。字符串池接在记录表之后，为 \0 分隔的 UTF-8 文本。
    实测同数据解析从约 1000ms 降到约 290ms。
  */
  var EMPTY = 0xffff;
  var REC = 16;

  function utf8Encode(str) {
    if (typeof TextEncoder === 'function') return new TextEncoder().encode(str);
    var out = [];
    for (var i = 0; i < str.length; i += 1) {
      var c = str.charCodeAt(i);
      if (c < 0x80) out.push(c);
      else if (c < 0x800) { out.push(0xc0 | (c >> 6), 0x80 | (c & 0x3f)); }
      else if (c < 0xd800 || c >= 0xe000) { out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 0x3f), 0x80 | (c & 0x3f)); }
      else {
        var cp = 0x10000 + (((c & 0x3ff) << 10) | (str.charCodeAt(++i) & 0x3ff));
        out.push(0xf0 | (cp >> 18), 0x80 | ((cp >> 12) & 0x3f), 0x80 | ((cp >> 6) & 0x3f), 0x80 | (cp & 0x3f));
      }
    }
    return new Uint8Array(out);
  }

  function utf8Decode(bytes) {
    if (root.SHT.pack && typeof root.SHT.pack.utf8Decode === 'function') return root.SHT.pack.utf8Decode(bytes);
    if (typeof TextDecoder === 'function') {
      try { return new TextDecoder('utf-8').decode(bytes); } catch (e) { /* 回退 */ }
    }
    var s = '';
    for (var i = 0; i < bytes.length; i += 1) s += String.fromCharCode(bytes[i]);
    return s;
  }

  /* 把字符串池字节切成数组，索引即池内序号 */
  function splitPool(bytes) {
    var parts = [];
    var start = 0;
    for (var i = 0; i < bytes.length; i += 1) {
      if (bytes[i] === 0) {
        parts.push(utf8Decode(bytes.subarray(start, i)));
        start = i + 1;
      }
    }
    if (start < bytes.length) parts.push(utf8Decode(bytes.subarray(start)));
    return parts;
  }

  function u32(b, o) { return ((b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) >>> 0); }
  function u16(b, o) { return (b[o] | (b[o + 1] << 8)); }

  function prepare(blob) {
    if (!root.SHT.pack || typeof root.SHT.pack.unpackRaw !== 'function') return null;
    var bytes;
    try { bytes = root.SHT.pack.unpackRaw(blob); } catch (e) { return null; }
    if (!bytes || bytes.length < 8) return null;
    var count = u32(bytes, 0);
    if (bytes.length < 4 + count * REC) return null;
    return { bytes: bytes, count: count, pool: splitPool(bytes.subarray(4 + count * REC)) };
  }

  function field(prep, index) {
    return index === EMPTY ? '' : (prep.pool[index] || '');
  }

  /* ipv4 紧凑块 → [{s,e,cc,prov,city,isp}] */
  function decodeRanges(blob) {
    var prep = prepare(blob);
    if (!prep) return null;
    var bytes = prep.bytes;
    var out = new Array(prep.count);
    for (var i = 0; i < prep.count; i += 1) {
      var o = 4 + i * REC;
      out[i] = {
        s: u32(bytes, o),
        e: u32(bytes, o + 4),
        cc: field(prep, u16(bytes, o + 8)),
        prov: field(prep, u16(bytes, o + 10)),
        city: field(prep, u16(bytes, o + 12)),
        isp: field(prep, u16(bytes, o + 14))
      };
    }
    return out;
  }

  /* phone 紧凑块 → [{seg,prov,city,carrier,areaCode,type}] */
  var PHONE_TYPES = ['mobile', 'virtual', 'iot', 'landline', 'unknown'];

  function decodeSegs(blob) {
    var prep = prepare(blob);
    if (!prep) return null;
    var bytes = prep.bytes;
    var out = new Array(prep.count);
    for (var i = 0; i < prep.count; i += 1) {
      var o = 4 + i * REC;
      var seg = u32(bytes, o);
      /* 最后一个 uint16：低 13 位是区号池索引，高 3 位是类型枚举索引 */
      var packed = u16(bytes, o + 14);
      var areaIdx = packed & 0x1fff;
      var typeIdx = (packed >> 13) & 0x07;
      out[i] = {
        seg: String(seg).padStart(7, '0'),
        prov: field(prep, u16(bytes, o + 8)),
        city: field(prep, u16(bytes, o + 10)),
        carrier: field(prep, u16(bytes, o + 12)),
        areaCode: areaIdx === 0x1fff ? '' : (prep.pool[areaIdx] || ''),
        type: PHONE_TYPES[typeIdx] || 'unknown'
      };
    }
    return out;
  }

  SHT.bin = {
    decodeRanges: decodeRanges,
    decodeSegs: decodeSegs,
    utf8Encode: utf8Encode
  };

  if (typeof module === 'object' && module.exports) module.exports = SHT.bin;
})(typeof globalThis !== 'undefined' ? globalThis : this);

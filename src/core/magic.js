(function (root) {
  'use strict';

  var SHT = root.SHT = root.SHT || {};
  var codec = SHT.codec = SHT.codec || {};

  /* 自动识别输入最像哪种编码/格式，返回置信度排序的候选列表。
     只做可判定格式的探测，不给任意文本强行贴标签。 */

  function looksBase64(s) {
    return /^[A-Za-z0-9+/]{4,}={0,2}$/.test(s) && s.length % 4 === 0;
  }

  function looksBase64Url(s) {
    return /^[A-Za-z0-9_-]{4,}={0,2}$/.test(s) && s.length % 4 === 0 && /[-_]/.test(s);
  }

  function looksHex(s) {
    return /^(0x)?[0-9a-fA-F]{4,}$/.test(s) && s.replace(/^0x/, '').length % 2 === 0;
  }

  function looksBase32(s) {
    /* RFC 4648 字母表 A-Z2-7；带填充时总长为 8 的倍数，去掉尾部填充后余下长度也应落在合法区间。
       注意 MZXW6=== 这类短输入只有 5 个有效字符，主体下限应为 4 而非 8 */
    if (!/^[A-Z2-7]{4,}={0,6}$/.test(s)) return false;
    if (s.length % 8 !== 0) return false;
    var body = s.replace(/=+$/, '');
    var rem = body.length % 8;
    return rem === 0 || rem === 2 || rem === 4 || rem === 5 || rem === 7;
  }

  function looksUrl(s) {
    return s.indexOf('%') >= 0 && /%(?:[0-9a-fA-F]{2})+/.test(s);
  }

  function looksJson(s) {
    var t = s.trim();
    if (!/^[{[]/.test(t) || !/[}\]]$/.test(t)) return false;
    try { JSON.parse(t); return true; } catch (e) { return false; }
  }

  function looksUnixTs(s) {
    /* 10 位（秒）或 13 位（毫秒）纯数字，落在 2000–2100 合理区间 */
    if (!/^\d{10}$/.test(s) && !/^\d{13}$/.test(s)) return false;
    var n = Number(s);
    var ms = s.length === 10 ? n * 1000 : n;
    return ms > 946684800000 && ms < 4102444800000;
  }

  function looksJwt(s) {
    var parts = s.split('.');
    return parts.length === 3 && parts.every(function (p) { return /^[A-Za-z0-9_-]{4,}$/.test(p); }) &&
      (s.slice(0, 30).indexOf('eyJ') >= 0 || s.slice(0, 30).indexOf('e30') >= 0);
  }

  function decodeTry(s, fn) {
    try {
      var r = fn(s);
      return r && r.ok === false ? null : r;
    } catch (e) { return null; }
  }

  function isLikelyText(s) {
    /* 解码结果含大量可打印字符；U+FFFD 是非法 UTF-8 被替换后的产物，计入不可打印，
       否则任意随机字节都会被当成「文本」而把普通英文单词误报成 Base64 */
    var bad = 0;
    for (var i = 0; i < s.length; i += 1) {
      var c = s.charCodeAt(i);
      if (c === 0xfffd || c < 9 || (c > 13 && c < 32)) bad += 1;
    }
    return bad === 0 || bad * 20 < s.length;
  }

  function candidate(label, decoded, rawHint) {
    return { label: label, decoded: String(decoded), raw: rawHint || '' };
  }

  function magic(input) {
    var s = String(input === null || input === undefined ? '' : input);
    if (!s.trim()) return { ok: true, candidates: [] };
    var t = s.trim();
    var list = [];
    var push = function (label, decoded) {
      if (decoded !== null && decoded !== undefined && decoded !== t && isLikelyText(String(decoded))) {
        list.push(candidate(label, decoded));
      }
    };

    /* 有强结构特征的最优先 */
    if (looksJwt(t)) {
      list.push(candidate('JWT（三段结构）', SHT.codec.jwtDecode ? decodeTry(t, function (x) {
        var r = SHT.codec.jwtDecode(x);
        return r && r.ok !== false ? JSON.stringify(r.payload || r, null, 2) : null;
      }) : '', '每段为 Base64URL，中间那段落是 JSON 载荷'));
    }
    if (looksJson(t)) {
      list.push(candidate('JSON（可解析）', SHT.codec.jsonPretty ? (decodeTry(t, function (x) {
        var r = SHT.codec.jsonPretty(x);
        return r && r.ok !== false ? r.text : null;
      }) || t) : t, '结构合法的对象或数组'));
    }
    if (looksUnixTs(t)) {
      var n = Number(t);
      var ms = t.length === 10 ? n * 1000 : n;
      var d = new Date(ms);
      if (root.SHT.conv && root.SHT.conv.tsFrom) {
        list.push(candidate('Unix 时间戳（' + (t.length === 10 ? '秒' : '毫秒') + '）', root.SHT.conv.tsFrom(t, t.length === 10 ? 's' : 'ms').local, d.toISOString()));
      } else {
        list.push(candidate('Unix 时间戳（' + (t.length === 10 ? '秒' : '毫秒') + '）', d.toISOString(), ''));
      }
    }
    if (looksBase64Url(t) && !looksJwt(t)) {
      push('Base64URL', decodeTry(t, function (x) { var r = SHT.codec.b64UrlDecode(x); return r && r.ok !== false ? r.text : null; }));
    } else if (looksBase64(t)) {
      push('Base64', decodeTry(t, function (x) { var r = SHT.codec.b64Decode(x); return r && r.ok !== false ? r.text : null; }));
    }
    if (looksBase32(t)) {
      push('Base32', decodeTry(t, function (x) { var r = SHT.codec.base32Decode(x); return r && r.ok !== false ? r.text : null; }));
    }
    if (looksHex(t)) {
      push('Hex', decodeTry(t.replace(/^0x/, ''), function (x) { var r = SHT.codec.hexDecode(x); return r && r.ok !== false ? r.text : null; }));
    }
    if (looksUrl(t)) {
      push('URL 百分号编码', decodeTry(t, function (x) { var r = SHT.codec.urlDecode(x); return r && r.ok !== false ? r.text : null; }));
    }
    return { ok: true, candidates: list };
  }

  codec.magic = magic;
  codec._probes = {
    looksBase64: looksBase64,
    looksBase64Url: looksBase64Url,
    looksHex: looksHex,
    looksBase32: looksBase32,
    looksUrl: looksUrl,
    looksJson: looksJson,
    looksUnixTs: looksUnixTs,
    looksJwt: looksJwt
  };

  if (typeof module === 'object' && module.exports) module.exports = codec.magic;
})(typeof globalThis !== 'undefined' ? globalThis : this);
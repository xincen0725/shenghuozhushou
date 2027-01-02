/* codec.js — 编码转换、令牌解析与文本比对
   依据标准：RFC 4648（Base16 / Base32 / Base64）、RFC 3986（URI）、
   RFC 7515（JWS）、RFC 7519（JWT）、RFC 2104（HMAC）、RFC 8259（JSON） */
(function (root) {
  'use strict';

  var SHT = root.SHT = root.SHT || {};
  var CORE = null;
  var HASH = null;
  var B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  var B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  var B58 = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
  var BS = String.fromCharCode(92);

  function core() {
    if (CORE) return CORE;
    CORE = SHT.hashCore || null;
    if (!CORE && typeof require === 'function') {
      try { CORE = require('./hash-core.js'); } catch (e) { CORE = null; }
    }
    return CORE;
  }

  function hashApi() {
    if (HASH) return HASH;
    HASH = SHT.hash || null;
    if (!HASH && typeof require === 'function') {
      try { HASH = require('./hash.js'); } catch (e) { HASH = null; }
    }
    return HASH;
  }

  function fail(reason, error) {
    var out = { ok: false, reason: reason };
    if (error !== undefined && error !== null) out.error = String(error);
    return out;
  }

  function guard(fn) {
    return function () {
      try {
        var out = fn.apply(null, arguments);
        if (out && typeof out === 'object') return out;
        return { ok: true, text: out === null || out === undefined ? '' : String(out) };
      } catch (e) {
        return fail('failed', e && e.message);
      }
    };
  }

  function bytesOf(value) {
    var c = core();
    if (!c) throw new Error('hash-core-missing');
    if (value === null || value === undefined) return new Uint8Array(0);
    if (typeof value === 'string') return c.utf8Encode(value);
    if (value instanceof Uint8Array) return value;
    if (typeof ArrayBuffer !== 'undefined' && value instanceof ArrayBuffer) return new Uint8Array(value);
    if (Array.isArray(value)) return new Uint8Array(value);
    if (typeof value === 'object' && typeof value.length === 'number') {
      return new Uint8Array(Array.prototype.slice.call(value));
    }
    return c.utf8Encode(String(value));
  }

  function textOf(bytes) {
    return core().utf8Decode(bytes);
  }

  function hex4(code) {
    var s = code.toString(16).toUpperCase();
    return '0000'.slice(s.length) + s;
  }

  /* ---------- Base64 / Base64URL ---------- */

  function b64FromBytes(bytes) {
    var out = [];
    var n = bytes.length;
    var i = 0;
    for (; i + 2 < n; i += 3) {
      var x = (bytes[i] << 16) | (bytes[i + 1] << 8) | bytes[i + 2];
      out.push(B64.charAt((x >>> 18) & 63) + B64.charAt((x >>> 12) & 63)
        + B64.charAt((x >>> 6) & 63) + B64.charAt(x & 63));
    }
    if (n - i === 1) {
      var a = bytes[i] << 16;
      out.push(B64.charAt((a >>> 18) & 63) + B64.charAt((a >>> 12) & 63) + '==');
    } else if (n - i === 2) {
      var b = (bytes[i] << 16) | (bytes[i + 1] << 8);
      out.push(B64.charAt((b >>> 18) & 63) + B64.charAt((b >>> 12) & 63)
        + B64.charAt((b >>> 6) & 63) + '=');
    }
    return out.join('');
  }

  function bytesFromB64(value, urlSafe) {
    var s = String(value === null || value === undefined ? '' : value).replace(/\s+/g, '');
    if (!s.length) return new Uint8Array(0);
    if (urlSafe) s = s.replace(/-/g, '+').replace(/_/g, '/');
    if (!/^[A-Za-z0-9+/]*={0,2}$/.test(s)) return null;
    var rem = s.length % 4;
    if (rem === 1) return null;
    if (rem === 2) s += '==';
    else if (rem === 3) s += '=';
    var out = [];
    for (var i = 0; i < s.length; i += 4) {
      var e2 = s.charAt(i + 2) === '=';
      var e3 = s.charAt(i + 3) === '=';
      if (e2 && !e3) return null;
      var c0 = B64.indexOf(s.charAt(i));
      var c1 = B64.indexOf(s.charAt(i + 1));
      var c2 = e2 ? 0 : B64.indexOf(s.charAt(i + 2));
      var c3 = e3 ? 0 : B64.indexOf(s.charAt(i + 3));
      if (c0 < 0 || c1 < 0 || c2 < 0 || c3 < 0) return null;
      out.push((c0 << 2) | (c1 >>> 4));
      if (!e2) out.push(((c1 & 15) << 4) | (c2 >>> 2));
      if (!e3 && !e2) out.push(((c2 & 3) << 6) | c3);
    }
    return new Uint8Array(out);
  }

  function b64Encode(value) {
    var bytes = bytesOf(value);
    return { ok: true, text: b64FromBytes(bytes), bytes: Array.from(bytes) };
  }

  function b64Decode(value) {
    var bytes = bytesFromB64(value, false);
    if (!bytes) return fail('bad-base64');
    return { ok: true, text: textOf(bytes), bytes: Array.from(bytes) };
  }

  function b64UrlEncode(value) {
    var bytes = bytesOf(value);
    var b64 = b64FromBytes(bytes);
    var text = b64.replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
    return { ok: true, text: text, bytes: Array.from(bytes) };
  }

  function b64UrlDecode(value) {
    var bytes = bytesFromB64(value, true);
    if (!bytes) return fail('bad-base64');
    return { ok: true, text: textOf(bytes), bytes: Array.from(bytes) };
  }

  /* ---------- Base32（RFC 4648） ---------- */

  function b32FromBytes(bytes) {
    var out = [];
    var buffer = 0;
    var bits = 0;
    for (var i = 0; i < bytes.length; i += 1) {
      buffer = ((buffer << 8) | bytes[i]) & 0xfff;
      bits += 8;
      while (bits >= 5) {
        out.push(B32.charAt((buffer >>> (bits - 5)) & 31));
        bits -= 5;
      }
    }
    if (bits > 0) out.push(B32.charAt((buffer << (5 - bits)) & 31));
    while (out.length % 8 !== 0) out.push('=');
    return out.join('');
  }

  function b32ToBytes(value) {
    var s = String(value === null || value === undefined ? '' : value)
      .replace(/\s+/g, '').replace(/=+$/, '').toUpperCase();
    if (!s.length) return new Uint8Array(0);
    var out = [];
    var buffer = 0;
    var bits = 0;
    for (var i = 0; i < s.length; i += 1) {
      var v = B32.indexOf(s.charAt(i));
      if (v < 0) return null;
      buffer = ((buffer << 5) | v) & 0x7fff;
      bits += 5;
      if (bits >= 8) {
        out.push((buffer >>> (bits - 8)) & 255);
        bits -= 8;
      }
    }
    if (bits > 0 && (buffer & ((1 << bits) - 1)) !== 0) return null;
    return new Uint8Array(out);
  }

  function base32Encode(value) {
    var bytes = bytesOf(value);
    return { ok: true, text: b32FromBytes(bytes), bytes: Array.from(bytes) };
  }

  function base32Decode(value) {
    var bytes = b32ToBytes(value);
    if (!bytes) return fail('bad-base32');
    return { ok: true, text: textOf(bytes), bytes: Array.from(bytes) };
  }

  /* ---------- Base58（Bitcoin 字母表） ---------- */

  function b58FromBytes(bytes) {
    var zeros = 0;
    while (zeros < bytes.length && bytes[zeros] === 0) zeros += 1;
    var num = 0n;
    for (var i = zeros; i < bytes.length; i += 1) num = num * 256n + BigInt(bytes[i]);
    var out = '';
    while (num > 0n) {
      out = B58.charAt(Number(num % 58n)) + out;
      num = num / 58n;
    }
    return '1'.repeat(zeros) + out;
  }

  function b58ToBytes(value) {
    var s = String(value === null || value === undefined ? '' : value).replace(/\s+/g, '');
    if (!s.length) return new Uint8Array(0);
    var zeros = 0;
    while (zeros < s.length && s.charAt(zeros) === '1') zeros += 1;
    var num = 0n;
    for (var i = zeros; i < s.length; i += 1) {
      var v = B58.indexOf(s.charAt(i));
      if (v < 0) return null;
      num = num * 58n + BigInt(v);
    }
    var out = [];
    while (num > 0n) {
      out.unshift(Number(num % 256n));
      num = num / 256n;
    }
    for (var z = 0; z < zeros; z += 1) out.unshift(0);
    return new Uint8Array(out);
  }

  function base58Encode(value) {
    var bytes = bytesOf(value);
    return { ok: true, text: b58FromBytes(bytes), bytes: Array.from(bytes) };
  }

  function base58Decode(value) {
    var bytes = b58ToBytes(value);
    if (!bytes) return fail('bad-base58');
    return { ok: true, text: textOf(bytes), bytes: Array.from(bytes) };
  }

  /* ---------- Hex ---------- */

  function hexEncode(value) {
    var bytes = bytesOf(value);
    var out = '';
    for (var i = 0; i < bytes.length; i += 1) {
      out += (bytes[i] < 16 ? '0' : '') + bytes[i].toString(16);
    }
    return { ok: true, text: out, bytes: Array.from(bytes) };
  }

  function hexDecode(value) {
    var s = String(value === null || value === undefined ? '' : value).replace(/\s+/g, '');
    if (/^0x/i.test(s)) s = s.slice(2);
    if (!s.length) return { ok: true, text: '', bytes: [] };
    if (s.length % 2 !== 0 || !/^[0-9a-fA-F]+$/.test(s)) return fail('bad-hex');
    var out = new Uint8Array(s.length / 2);
    for (var i = 0; i < out.length; i += 1) out[i] = parseInt(s.substr(i * 2, 2), 16);
    return { ok: true, text: textOf(out), bytes: Array.from(out) };
  }

  /* ---------- URL ---------- */

  function urlEncode(value, opts) {
    var component = !opts || opts.component !== false;
    var s = value === null || value === undefined ? '' : String(value);
    try {
      return { ok: true, text: component ? encodeURIComponent(s) : encodeURI(s) };
    } catch (e) {
      return fail('invalid-input', e && e.message);
    }
  }

  function urlDecode(value) {
    var s = value === null || value === undefined ? '' : String(value);
    try {
      return { ok: true, text: decodeURIComponent(s) };
    } catch (e) {
      try {
        return { ok: true, text: decodeURI(s) };
      } catch (e2) {
        return fail('invalid-input', e2 && e2.message);
      }
    }
  }

  /* ---------- HTML 实体 ---------- */

  var HTML_ENT = {
    amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: '\u00a0',
    copy: '\u00a9', reg: '\u00ae', trade: '\u2122', hellip: '\u2026',
    mdash: '\u2014', ndash: '\u2013', times: '\u00d7', divide: '\u00f7',
    laquo: '\u00ab', raquo: '\u00bb', deg: '\u00b0', middot: '\u00b7'
  };

  var HTML_MAP = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

  function htmlEncode(value) {
    var s = value === null || value === undefined ? '' : String(value);
    return { ok: true, text: s.replace(/[&<>"']/g, function (ch) { return HTML_MAP[ch]; }) };
  }

  function htmlDecode(value) {
    var s = value === null || value === undefined ? '' : String(value);
    var text = s.replace(/&(#[xX]?[0-9a-fA-F]+|[a-zA-Z][a-zA-Z0-9]*);/g, function (all, body) {
      if (body.charAt(0) === '#') {
        var hex = body.charAt(1) === 'x' || body.charAt(1) === 'X';
        var code = parseInt(hex ? body.slice(2) : body.slice(1), hex ? 16 : 10);
        if (!isFinite(code) || code < 0 || code > 0x10ffff) return all;
        try { return String.fromCodePoint(code); } catch (e) { return all; }
      }
      var named = HTML_ENT[body.toLowerCase()];
      return named === undefined ? all : named;
    });
    return { ok: true, text: text };
  }

  /* ---------- Unicode 转义 ---------- */

  function unicodeEscape(value, opts) {
    var style = opts && opts.style === 'html' ? 'html' : 'js';
    var s = value === null || value === undefined ? '' : String(value);
    var out = [];
    for (var i = 0; i < s.length; i += 1) {
      if (style === 'html') {
        var code = s.codePointAt(i);
        var ch = String.fromCodePoint(code);
        if (code > 0x7e || code < 0x20 || '&<>"\''.indexOf(s.charAt(i)) >= 0) {
          out.push('&#x' + code.toString(16).toUpperCase() + ';');
        } else {
          out.push(s.charAt(i));
        }
        if (ch.length > 1) i += 1;
        continue;
      }
      var cu = s.charCodeAt(i);
      if (cu < 0x20 || cu > 0x7e || cu === 0x5c) out.push(BS + 'u' + hex4(cu));
      else out.push(s.charAt(i));
    }
    return { ok: true, text: out.join('') };
  }

  function unicodeUnescape(value) {
    var s = value === null || value === undefined ? '' : String(value);
    var pattern = new RegExp('(' + BS + BS + '+)(?:u\\{([0-9a-fA-F]{1,6})\\}|u([0-9a-fA-F]{4})|x([0-9a-fA-F]{2}))|&#[xX]([0-9a-fA-F]{1,6});|&#([0-9]{1,7});', 'g');
    var text = s.replace(pattern, function (all, slashes, brace, u4, x2, hexEnt, decEnt) {
      if (slashes !== undefined) {
        /* 偶数个反斜杠表示字面反斜杠，其后的 u/x 不是转义序列；
           但 HTML 实体 &#...; 不受反斜杠影响，需保留原始前缀 */
        var half = Math.floor(slashes.length / 2);
        var literal = BS.repeat(half);
        if (slashes.length % 2 === 0) return literal + all.slice(slashes.length);
        var raw = brace || u4 || x2;
        var code = parseInt(raw, 16);
        if (!isFinite(code) || code < 0 || code > 0x10ffff) return literal + all.slice(slashes.length);
        try { return literal + String.fromCodePoint(code) + (hexEnt ? '&#x' + hexEnt + ';' : (decEnt ? '&#' + decEnt + ';' : '')); }
        catch (e) { return literal + all.slice(slashes.length); }
      }
      var ent = hexEnt || decEnt;
      if (!ent) return all;
      var num = parseInt(ent, hexEnt ? 16 : 10);
      if (!isFinite(num) || num < 0 || num > 0x10ffff) return all;
      try { return String.fromCodePoint(num); } catch (e) { return all; }
    });
    return { ok: true, text: text };
  }

  /* ---------- JWT ---------- */

  function jsonFromB64Url(segment) {
    var bytes = bytesFromB64(segment, true);
    if (!bytes) return { ok: false };
    try {
      return { ok: true, value: JSON.parse(textOf(bytes)) };
    } catch (e) {
      return { ok: false };
    }
  }

  function jwtDecode(token) {
    var raw = String(token === null || token === undefined ? '' : token).trim();
    if (!raw) return fail('bad-token', 'empty');
    var parts = raw.split('.');
    if (parts.length !== 3) return fail('bad-token', 'expect 3 segments');
    var header = jsonFromB64Url(parts[0]);
    var payload = jsonFromB64Url(parts[1]);
    if (!header.ok) return fail('bad-token', 'header segment');
    if (!payload.ok) return fail('bad-token', 'payload segment');
    if (!bytesFromB64(parts[2], true)) return fail('bad-token', 'signature segment');
    var exp = payload.value && typeof payload.value === 'object' ? payload.value.exp : undefined;
    var expired = typeof exp === 'number' && isFinite(exp) ? exp * 1000 < Date.now() : false;
    return {
      ok: true,
      header: header.value,
      payload: payload.value,
      signature: parts[2],
      expired: expired
    };
  }

  var JWT_ALGOS = { HS256: 'sha256', HS384: 'sha384', HS512: 'sha512' };

  function b64UrlFromBytes(bytes) {
    return b64FromBytes(bytes).replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
  }

  function jwtSign(payload, secret, algo) {
    var name = String(algo || 'HS256').toUpperCase();
    var digest = JWT_ALGOS[name];
    if (!digest) return fail('unsupported', 'algo ' + name);
    var body;
    if (typeof payload === 'string') {
      try { body = JSON.stringify(JSON.parse(payload)); } catch (e) { return fail('invalid-json', e.message); }
    } else if (payload && typeof payload === 'object') {
      try { body = JSON.stringify(payload); } catch (e) { return fail('invalid-json', e.message); }
    } else {
      return fail('invalid-input', 'payload');
    }
    var hash = hashApi();
    if (!hash || typeof hash.hmac !== 'function') return fail('not-loaded');
    var c = core();
    var head = b64UrlFromBytes(c.utf8Encode(JSON.stringify({ alg: name, typ: 'JWT' })));
    var pay = b64UrlFromBytes(c.utf8Encode(body));
    var mac = hash.hmac(head + '.' + pay, secret === null || secret === undefined ? '' : String(secret), digest);
    if (!mac || mac.ok === false) return fail('failed', mac && mac.reason);
    return { ok: true, token: head + '.' + pay + '.' + b64UrlFromBytes(c.hexToBytes(mac.hex)), algo: name };
  }

  /* ---------- JSON / YAML ---------- */

  function parseJson(value) {
    if (typeof value === 'string') {
      try { return { ok: true, value: JSON.parse(value) }; } catch (e) { return { ok: false }; }
    }
    if (value === undefined) return { ok: false };
    return { ok: true, value: value };
  }

  /* 按结构字符重排，数字与字符串一律原样搬运。
     JSON.parse → JSON.stringify 的写法会把 9007199254740993 变成 …992、1.0 变成 1，
     对「压缩/格式化」来说等于篡改内容，所以只扫结构不做解析重建。 */
  function jsonRewrite(text, indent) {
    var out = '';
    var depth = 0;
    var i = 0;
    var n = text.length;
    var nl = function (d) {
      return indent > 0 ? '\n' + new Array(d * indent + 1).join(' ') : '';
    };
    while (i < n) {
      var ch = text.charAt(i);
      if (ch === '"') {
        var j = i + 1;
        while (j < n) {
          var cj = text.charAt(j);
          if (cj === '\\') { j += 2; continue; }
          j += 1;
          if (cj === '"') break;
        }
        out += text.slice(i, j);
        i = j;
        continue;
      }
      if (ch === ' ' || ch === '\t' || ch === '\n' || ch === '\r') { i += 1; continue; }
      if (ch === '{' || ch === '[') {
        var close = ch === '{' ? '}' : ']';
        var k = i + 1;
        while (k < n && /\s/.test(text.charAt(k))) k += 1;
        if (text.charAt(k) === close) { out += ch + close; i = k + 1; continue; }
        depth += 1;
        out += ch + nl(depth);
        i += 1;
        continue;
      }
      if (ch === '}' || ch === ']') {
        depth -= 1;
        out += nl(depth) + ch;
        i += 1;
        continue;
      }
      if (ch === ',') { out += ',' + nl(depth); i += 1; continue; }
      if (ch === ':') { out += indent > 0 ? ': ' : ':'; i += 1; continue; }
      var start = i;
      while (i < n && !/[\s,:\[\]{}"]/.test(text.charAt(i))) i += 1;
      out += text.slice(start, i);
    }
    return out;
  }

  function jsonPretty(value, opts) {
    var indent = opts && isFinite(Number(opts.indent)) ? Math.max(0, Math.min(8, Number(opts.indent))) : 2;
    if (typeof value === 'string') {
      var src = parseJson(value);
      if (!src.ok) return fail('invalid-json');
      return { ok: true, text: jsonRewrite(value, indent) };
    }
    var parsed = parseJson(value);
    if (!parsed.ok) return fail('invalid-json');
    try {
      return { ok: true, text: JSON.stringify(parsed.value, null, indent) };
    } catch (e) {
      return fail('not-serializable', e.message);
    }
  }

  function jsonMinify(value) {
    if (typeof value === 'string') {
      var src = parseJson(value);
      if (!src.ok) return fail('invalid-json');
      return { ok: true, text: jsonRewrite(value, 0) };
    }
    var parsed = parseJson(value);
    if (!parsed.ok) return fail('invalid-json');
    try {
      return { ok: true, text: JSON.stringify(parsed.value) };
    } catch (e) {
      return fail('not-serializable', e.message);
    }
  }

  function yamlString(s) {
    var need = false;
    if (!s.length) need = true;
    else if (/^\s|\s$/.test(s)) need = true;
    /* YAML 1.1/1.2 隐式数字、布尔、空值与特殊浮点标量必须加引号，避免往返类型漂移 */
    else if (/^[0-9+\-.]/.test(s)) need = true;
    else if (/[:#]/.test(s)) need = true;
    else if (/^[-?*&!|>'"%@`{}\[\],]/.test(s)) need = true;
    else if (/(?:^|[\s])#/.test(s)) need = true;
    else if (/^(?:true|false|null|yes|no|on|off|y|n|~|\.inf|\.nan|\.Inf|\.INF|\.NaN|\.NAN|[+-]?\.(?:inf|nan))$/i.test(s)) need = true;
    else if (/[\u0000-\u001f\u0085\u00a0\u2028\u2029"\\]/.test(s)) need = true;
    if (!need) return s;
    var body = s.replace(/\\/g, BS + BS).replace(/"/g, BS + '"')
      .replace(/\n/g, BS + 'n').replace(/\r/g, BS + 'r').replace(/\t/g, BS + 't')
      .replace(/\u0085/g, BS + 'N').replace(/\u00a0/g, BS + '_').replace(/\u2028/g, BS + 'L').replace(/\u2029/g, BS + 'P');
    return '"' + body + '"';
  }

  function yamlScalar(v) {
    if (v === null || v === undefined) return 'null';
    if (typeof v === 'number') return isFinite(v) ? String(v) : 'null';
    if (typeof v === 'boolean') return v ? 'true' : 'false';
    var s = String(v);
    return yamlString(s);
  }

  function isPlain(v) {
    return v === null || v === undefined || typeof v !== 'object';
  }

  function yamlArray(list, indent, lines) {
    var pad = ' '.repeat(indent);
    for (var i = 0; i < list.length; i += 1) {
      var item = list[i];
      if (isPlain(item)) {
        lines.push(pad + '- ' + yamlScalar(item));
      } else if (Array.isArray(item) && !item.length) {
        lines.push(pad + '- []');
      } else if (!Array.isArray(item) && !Object.keys(item).length) {
        lines.push(pad + '- {}');
      } else {
        lines.push(pad + '-');
        yamlNode(item, indent + 2, lines);
      }
    }
  }

  function yamlObject(obj, indent, lines) {
    var pad = ' '.repeat(indent);
    var keys = Object.keys(obj);
    for (var i = 0; i < keys.length; i += 1) {
      var key = yamlString(keys[i]);
      var val = obj[keys[i]];
      if (isPlain(val)) {
        lines.push(pad + key + ': ' + yamlScalar(val));
      } else if (Array.isArray(val) && !val.length) {
        lines.push(pad + key + ': []');
      } else if (!Array.isArray(val) && !Object.keys(val).length) {
        lines.push(pad + key + ': {}');
      } else {
        lines.push(pad + key + ':');
        yamlNode(val, indent + 2, lines);
      }
    }
  }

  function yamlNode(value, indent, lines) {
    if (Array.isArray(value)) yamlArray(value, indent, lines);
    else if (value && typeof value === 'object') yamlObject(value, indent, lines);
    else lines.push(' '.repeat(indent) + yamlScalar(value));
  }

  function jsonToYaml(value) {
    var parsed = parseJson(value);
    if (!parsed.ok) return fail('invalid-json');
    try {
      var lines = [];
      yamlNode(parsed.value, 0, lines);
      /* 空对象/空数组在块式 YAML 里没有子节点，空文本会被当成「没有文档」 */
      if (!lines.length) lines.push(Array.isArray(parsed.value) ? '[]' : '{}');
      return { ok: true, text: lines.join('\n') };
    } catch (e) {
      return fail('not-serializable', e.message);
    }
  }

  /* ---------- 正则 ---------- */

  /* 灾难性回溯启发式：只看"分组 + 无界量词"的形状。
     判定为高风险的三种形态：
       a) 组内最后一个原子本身带无界量词，例如 (a+)+ (.*)* (\w+)+ (x+x+)+y
       b) 组内顶层有分支，且分支之间存在前缀关系，例如 (a|aa)+ (ab|a)*
       c) 组内相邻两个原子都带无界量词，例如 (.*a*)+
     组内有"必须出现的字面分隔符"时回溯深度受限于分隔符个数，不算风险：
     (\d{3}-)+ 与 ([a-z]+\s)+ 都判为安全。 */
  var GROUP_RE = new RegExp('\\((?:\\?:|\\?=|\\?!|\\?<[!=])?([^()]*)\\)', 'g');

  function tokenize(seg) {
    var out = [];
    var i = 0;
    while (i < seg.length) {
      var ch = seg.charAt(i);
      var text = ch;
      if (ch === BS) {
        text = seg.substr(i, 2);
        i += 2;
      } else if (ch === '[') {
        var close = i + 1;
        while (close < seg.length && seg.charAt(close) !== ']') {
          if (seg.charAt(close) === BS) close += 1;
          close += 1;
        }
        text = seg.slice(i, Math.min(close + 1, seg.length));
        i = Math.min(close + 1, seg.length);
      } else if (ch === '(') {
        var depth = 0;
        var j = i;
        while (j < seg.length) {
          if (seg.charAt(j) === BS) { j += 2; continue; }
          if (seg.charAt(j) === '(') depth += 1;
          else if (seg.charAt(j) === ')') { depth -= 1; if (!depth) { j += 1; break; } }
          j += 1;
        }
        text = seg.slice(i, j);
        i = j;
      } else {
        i += 1;
      }
      var quant = '';
      var next = seg.charAt(i);
      if (next === '*' || next === '+' || next === '?') { quant = next; i += 1; if (seg.charAt(i) === '?') i += 1; }
      else if (next === '{') {
        var end = seg.indexOf('}', i);
        if (end > 0) {
          quant = seg.slice(i, end + 1);
          i = end + 1;
          if (seg.charAt(i) === '?') i += 1;
        }
      }
      out.push({ text: text, quant: quant });
    }
    return out;
  }

  function unbounded(quant) {
    return quant === '*' || quant === '+';
  }

  function topAlternatives(seg) {
    var parts = [];
    var depth = 0;
    var start = 0;
    for (var i = 0; i < seg.length; i += 1) {
      var ch = seg.charAt(i);
      if (ch === BS) { i += 1; continue; }
      if (ch === '[') {
        var close = seg.indexOf(']', i + 1);
        i = close < 0 ? seg.length : close;
        continue;
      }
      if (ch === '(') depth += 1;
      else if (ch === ')') depth -= 1;
      else if (ch === '|' && depth === 0) { parts.push(seg.slice(start, i)); start = i + 1; }
    }
    parts.push(seg.slice(start));
    return parts;
  }

  function overlappingAlternatives(body) {
    var alts = topAlternatives(body);
    if (alts.length < 2) return false;
    for (var i = 0; i < alts.length; i += 1) {
      for (var j = i + 1; j < alts.length; j += 1) {
        var a = alts[i];
        var b = alts[j];
        if (!a.length || !b.length) return true;
        if (a.indexOf(b) === 0 || b.indexOf(a) === 0) return true;
        var ta = tokenize(a);
        var tb = tokenize(b);
        if (ta.length && tb.length && ta[0].text === tb[0].text) return true;
      }
    }
    return false;
  }

  function riskyBody(body) {
    if (overlappingAlternatives(body)) return true;
    var atoms = tokenize(body);
    if (!atoms.length) return false;
    var last = atoms[atoms.length - 1];
    if (!last.quant && last.text.length === 2 && last.text.charAt(0) === BS) return false;
    if (unbounded(last.quant)) return true;
    for (var i = 0; i + 1 < atoms.length; i += 1) {
      if (unbounded(atoms[i].quant) && unbounded(atoms[i + 1].quant)) return true;
    }
    return false;
  }

  function riskyPattern(pattern) {
    if (pattern.length > 800) return true;
    var m;
    GROUP_RE.lastIndex = 0;
    while ((m = GROUP_RE.exec(pattern)) !== null) {
      var after = pattern.charAt(m.index + m[0].length);
      if (after !== '*' && after !== '+' && after !== '{') continue;
      if (riskyBody(m[1] || '')) return true;
    }
    /* 双层嵌套：((a|b)+)+ 的量词挂在外层组后面，flat 扫描只看到内层组 a|b，
       看不到「组体里还有组」这个结构。括号深度配对取顶层组体，
       组体含嵌套组且外层接量词 → 直接拒（覆盖 ((a|b)+)+、((?:x|y){2})+ 整个嵌套类）。 */
    var i = 0;
    while (i < pattern.length) {
      if (pattern.charAt(i) !== '(') { i += 1; continue; }
      var depth = 0;
      var j = i;
      while (j < pattern.length) {
        var cj = pattern.charAt(j);
        if (cj === '\\') { j += 2; continue; }
        if (cj === '[') { var close = pattern.indexOf(']', j + 1); j = close > 0 ? close + 1 : pattern.length; continue; }
        if (cj === '(') depth += 1;
        else if (cj === ')') { depth -= 1; if (!depth) { j += 1; break; } }
        j += 1;
      }
      var topBody = pattern.slice(i + 1, j - 1);
      var q = pattern.charAt(j);
      if ((q === '*' || q === '+' || q === '{') && /\(/.test(topBody.replace(/\[(?:[^\]\\\n]|\\.)*\]/g, ''))) {
        return true;
      }
      i = j < pattern.length ? j : i + 1;
      if (j >= pattern.length) break;
    }
    return false;
  }

  function regexTest(pattern, flags, text) {
    var src = String(pattern === null || pattern === undefined ? '' : pattern);
    var fl = String(flags === null || flags === undefined ? '' : flags).replace(/\s+/g, '');
    var body = String(text === null || text === undefined ? '' : text);
    if (!/^[gimsuy]*$/.test(fl)) return fail('bad-regex', 'invalid flags');
    if (riskyPattern(src)) {
      return { ok: false, reason: 'risky-pattern', hint: '模式可能存在灾难性回溯' };
    }
    var re;
    try {
      re = new RegExp(src, fl.indexOf('g') >= 0 ? fl : fl + 'g');
    } catch (e) {
      return fail('bad-regex', e.message);
    }
    var matches = [];
    var iter;
    try {
      iter = body.matchAll(re);
    } catch (e2) {
      return fail('bad-regex', e2.message);
    }
    try {
      for (var step of iter) {
        matches.push({
          index: step.index,
          value: step[0],
          groups: Array.prototype.slice.call(step, 1)
        });
        if (matches.length >= 1000) break;
      }
    } catch (e3) {
      return fail('bad-regex', e3.message);
    }
    return { ok: true, matches: matches, count: matches.length };
  }

  /* ---------- 行级 Diff（LCS） ---------- */

  var DIFF_LIMIT = 2000;

  function lcsTable(left, right) {
    var n = left.length;
    var m = right.length;
    var width = m + 1;
    var dp = new Uint16Array((n + 1) * width);
    for (var i = n - 1; i >= 0; i -= 1) {
      for (var j = m - 1; j >= 0; j -= 1) {
        var at = i * width + j;
        dp[at] = left[i] === right[j]
          ? dp[(i + 1) * width + j + 1] + 1
          : Math.max(dp[(i + 1) * width + j], dp[i * width + j + 1]);
      }
    }
    return { dp: dp, width: width };
  }

  function diffRows(left, right, table) {
    var dp = table.dp;
    var width = table.width;
    var rows = [];
    var i = 0;
    var j = 0;
    var lineL = 1;
    var lineR = 1;
    while (i < left.length && j < right.length) {
      if (left[i] === right[j]) {
        rows.push({ type: 'same', left: left[i], right: right[j], lineNoL: lineL, lineNoR: lineR });
        i += 1; j += 1; lineL += 1; lineR += 1;
      } else if (dp[(i + 1) * width + j] >= dp[i * width + j + 1]) {
        rows.push({ type: 'del', left: left[i], lineNoL: lineL });
        i += 1; lineL += 1;
      } else {
        rows.push({ type: 'add', right: right[j], lineNoR: lineR });
        j += 1; lineR += 1;
      }
    }
    while (i < left.length) {
      rows.push({ type: 'del', left: left[i], lineNoL: lineL });
      i += 1; lineL += 1;
    }
    while (j < right.length) {
      rows.push({ type: 'add', right: right[j], lineNoR: lineR });
      j += 1; lineR += 1;
    }
    return rows;
  }

  function textDiff(a, b) {
    var left = String(a === null || a === undefined ? '' : a).split(/\r?\n/);
    var right = String(b === null || b === undefined ? '' : b).split(/\r?\n/);
    if (left.length > DIFF_LIMIT || right.length > DIFF_LIMIT) return fail('too-large');
    var rows = diffRows(left, right, lcsTable(left, right));
    var stat = { same: 0, add: 0, del: 0 };
    for (var i = 0; i < rows.length; i += 1) stat[rows[i].type] += 1;
    return { ok: true, lines: rows, stat: stat };
  }

  var api = {
    b64Encode: guard(b64Encode),
    b64Decode: guard(b64Decode),
    b64UrlEncode: guard(b64UrlEncode),
    b64UrlDecode: guard(b64UrlDecode),
    base32Encode: guard(base32Encode),
    base32Decode: guard(base32Decode),
    base58Encode: guard(base58Encode),
    base58Decode: guard(base58Decode),
    hexEncode: guard(hexEncode),
    hexDecode: guard(hexDecode),
    urlEncode: guard(urlEncode),
    urlDecode: guard(urlDecode),
    htmlEncode: guard(htmlEncode),
    htmlDecode: guard(htmlDecode),
    unicodeEscape: guard(unicodeEscape),
    unicodeUnescape: guard(unicodeUnescape),
    jwtDecode: guard(jwtDecode),
    jwtSign: guard(jwtSign),
    jsonPretty: guard(jsonPretty),
    jsonMinify: guard(jsonMinify),
    jsonToYaml: guard(jsonToYaml),
    regexTest: guard(regexTest),
    textDiff: guard(textDiff)
  };

  SHT.codec = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);

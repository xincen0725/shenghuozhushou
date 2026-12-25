/* password.js — 随机口令生成、熵评估与破解量级估算
   随机源：Web Crypto 的 getRandomValues（Node 下等价接口），拒绝采样消除模偏差。
   口令短语词源为 wordlist.js 的 2048 词表，每词 11 bit。 */
(function (root) {
  'use strict';

  var SHT = root.SHT = root.SHT || {};

  var CHARSETS = {
    upper: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
    lower: 'abcdefghijklmnopqrstuvwxyz',
    digits: '0123456789',
    symbols: '!@#$%^&*()-_=+[]{};:,.?/',
    symbolsSafe: '!@#$%^&*-_=+.'
  };

  var AMBIGUOUS = '0O1lI|`';
  var CROCKFORD = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

  var WEAK = [
    '123456', 'password', '12345678', 'qwerty', '111111', '123123', 'abc123',
    '123456789', 'admin', 'letmein', 'iloveyou', 'monkey', 'dragon', '000000',
    '666666', '888888', '88888888', '5201314', 'woaini1314', 'a123456', 'qwe123',
    'password1', 'passw0rd', 'iloveyou1', 'welcome', 'sunshine', 'princess',
    'football', 'baseball', 'master', 'shadow', 'michael', 'superman', 'trustno1'
  ];

  var SEQ_ROWS = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm', '1234567890', 'abcdefghijklmnopqrstuvwxyz'];

  function cryptoApi() {
    var g = typeof globalThis !== 'undefined' ? globalThis : root;
    if (g && g.crypto && typeof g.crypto.getRandomValues === 'function') return g.crypto;
    if (typeof require === 'function') {
      try {
        var nodeCrypto = require('crypto');
        if (nodeCrypto && typeof nodeCrypto.randomBytes === 'function') {
          return {
            getRandomValues: function (buf) {
              var bytes = nodeCrypto.randomBytes(buf.length);
              buf.set(bytes);
              return buf;
            }
          };
        }
      } catch (e) {
        return null;
      }
    }
    return null;
  }

  var CRYPTO = null;

  function hasRandom() {
    if (!CRYPTO) CRYPTO = cryptoApi();
    return !!CRYPTO;
  }

  function randomUint32() {
    if (!hasRandom()) return null;
    var buf = new Uint32Array(1);
    CRYPTO.getRandomValues(buf);
    return buf[0] >>> 0;
  }

  /* 拒绝采样：丢弃超出 2^32 最大整数倍的尾部余量，保证各下标等概率 */
  function randomIndex(size) {
    if (!size || size < 1) return -1;
    var limit = Math.floor(4294967296 / size) * size;
    for (var guard = 0; guard < 64; guard += 1) {
      var v = randomUint32();
      if (v === null) return -1;
      if (v < limit) return v % size;
    }
    return -1;
  }

  function pick(charset) {
    var i = randomIndex(charset.length);
    return i < 0 ? '' : charset.charAt(i);
  }

  function shuffle(list) {
    for (var i = list.length - 1; i > 0; i -= 1) {
      var j = randomIndex(i + 1);
      if (j < 0) continue;
      var tmp = list[i];
      list[i] = list[j];
      list[j] = tmp;
    }
    return list;
  }

  function uniqChars(s) {
    var seen = Object.create(null);
    var out = '';
    for (var i = 0; i < s.length; i += 1) {
      var ch = s.charAt(i);
      if (seen[ch]) continue;
      seen[ch] = true;
      out += ch;
    }
    return out;
  }

  function stripAmbiguous(s) {
    var out = '';
    for (var i = 0; i < s.length; i += 1) {
      if (AMBIGUOUS.indexOf(s.charAt(i)) < 0) out += s.charAt(i);
    }
    return out;
  }

  function fail(reason, error) {
    var out = { ok: false, reason: reason };
    if (error !== undefined && error !== null) out.error = String(error);
    return out;
  }

  function guard(fn) {
    return function () {
      try { return fn.apply(null, arguments); } catch (e) { return fail('failed', e && e.message); }
    };
  }

  function round2(n) {
    return Math.round(n * 100) / 100;
  }

  /* ---------- 字符集装配 ---------- */

  function buildPools(opts) {
    var o = opts || {};
    var flag = function (key) { return o[key] !== false; };
    var pools = [];
    if (flag('upper')) pools.push(CHARSETS.upper);
    if (flag('lower')) pools.push(CHARSETS.lower);
    if (flag('digits')) pools.push(CHARSETS.digits);
    var custom = typeof o.customSymbols === 'string' ? uniqChars(o.customSymbols) : '';
    if (flag('symbols')) pools.push(CHARSETS.symbols);
    if (custom) pools.push(custom);
    if (o.excludeAmbiguous) {
      pools = pools.map(stripAmbiguous).filter(function (p) { return p.length > 0; });
    }
    var all = '';
    pools.forEach(function (p) { all += p; });
    all = uniqChars(all);
    return { pools: pools, all: all };
  }

  function lengthOf(value, def, min, max) {
    var n = Math.floor(Number(value));
    if (!isFinite(n) || n <= 0) n = def;
    if (n < min) return { ok: false, n: n };
    if (n > max) n = max;
    return { ok: true, n: n };
  }

  function hasAllClasses(chars, pools) {
    for (var i = 0; i < pools.length; i += 1) {
      var hit = false;
      for (var j = 0; j < chars.length; j += 1) {
        if (pools[i].indexOf(chars[j]) >= 0) { hit = true; break; }
      }
      if (!hit) return false;
    }
    return true;
  }

  /* 整串拒绝重采样：保证各类至少一次，同时不把某类字符强插进结果，
     避免小字符集（数字 10 个）因强插而系统性超配 */
  function generate(opts) {
    var o = opts || {};
    var lenRes = lengthOf(o.length, 16, 8, 128);
    if (!lenRes.ok) return fail('too-short', 'length ' + lenRes.n);
    var length = lenRes.n;
    var built = buildPools(o);
    if (!built.all.length) return fail('no-charset');
    if (!hasRandom()) return fail('unsupported', 'no-random-source');

    var needAll = built.pools.length > 1 && length >= built.pools.length;
    var chars = null;
    var tries = needAll ? 400 : 1;
    for (var attempt = 0; attempt < tries; attempt += 1) {
      var buf = [];
      for (var i = 0; i < length; i += 1) {
        var ch = pick(built.all);
        if (!ch) return fail('failed', 'random-source');
        buf.push(ch);
      }
      if (!needAll || hasAllClasses(buf, built.pools)) { chars = buf; break; }
    }
    if (!chars) return fail('failed', 'class-coverage');

    shuffle(chars);
    var value = chars.join('');
    return {
      ok: true,
      value: value,
      entropy: round2(length * Math.log2(built.all.length)),
      charsetSize: built.all.length
    };
  }

  function batch(n, opts) {
    var count = Math.floor(Number(n));
    if (!isFinite(count) || count <= 0) count = 1;
    if (count > 1000) count = 1000;
    var list = [];
    for (var i = 0; i < count; i += 1) {
      var one = generate(opts);
      if (one.ok === false) return one;
      list.push({ value: one.value, entropy: one.entropy });
    }
    return { ok: true, list: list };
  }

  /* ---------- 口令短语 ---------- */

  function wordPool(custom) {
    var wl = SHT.wordlist;
    var list = [];
    if (custom && Array.isArray(custom)) list = custom;
    else if (custom && Array.isArray(custom.words)) list = custom.words;
    else if (wl && Array.isArray(wl.words)) list = wl.words;
    var out = [];
    for (var i = 0; i < list.length; i += 1) {
      var w = String(list[i] === null || list[i] === undefined ? '' : list[i]).trim();
      if (w) out.push(w);
    }
    return out;
  }

  function capitalize(w) {
    return w.charAt(0).toUpperCase() + w.slice(1).toLowerCase();
  }

  function passphrase(opts) {
    var o = opts || {};
    var count = Math.floor(Number(o.words));
    if (!isFinite(count) || count <= 0) count = 5;
    if (count > 32) count = 32;
    var separator = typeof o.separator === 'string' ? o.separator : '-';
    var pool = wordPool(o.wordlist);
    if (pool.length < 2) return fail('not-loaded', 'wordlist');
    if (!hasRandom()) return fail('unsupported', 'no-random-source');
    var picked = [];
    for (var i = 0; i < count; i += 1) {
      var idx = randomIndex(pool.length);
      if (idx < 0) return fail('failed', 'random-source');
      var w = pool[idx];
      if (o.capitalize) w = capitalize(w);
      picked.push(w);
    }
    var entropy = round2(count * Math.log2(pool.length));
    if (o.addDigit) {
      var d = pick(CHARSETS.digits);
      if (!d) return fail('failed', 'random-source');
      picked.push(d);
      entropy = round2(entropy + Math.log2(10));
    }
    return { ok: true, value: picked.join(separator), entropy: entropy, wordCount: pool.length };
  }

  function pin(len) {
    var res = lengthOf(len, 6, 1, 64);
    if (!res.ok) return fail('invalid-input', 'length');
    if (!hasRandom()) return fail('unsupported', 'no-random-source');
    var out = '';
    for (var i = 0; i < res.n; i += 1) {
      var d = pick(CHARSETS.digits);
      if (!d) return fail('failed', 'random-source');
      out += d;
    }
    return { ok: true, value: out, entropy: round2(res.n * Math.log2(10)) };
  }

  function recoveryCode(groups, size) {
    var g = Math.floor(Number(groups));
    var s = Math.floor(Number(size));
    if (!isFinite(g) || g <= 0) g = 4;
    if (g > 16) g = 16;
    if (!isFinite(s) || s <= 0) s = 4;
    if (s > 12) s = 12;
    if (!hasRandom()) return fail('unsupported', 'no-random-source');
    var parts = [];
    for (var i = 0; i < g; i += 1) {
      var chunk = '';
      for (var j = 0; j < s; j += 1) {
        var ch = pick(CROCKFORD);
        if (!ch) return fail('failed', 'random-source');
        chunk += ch;
      }
      parts.push(chunk);
    }
    return { ok: true, value: parts.join('-'), entropy: round2(g * s * Math.log2(CROCKFORD.length)) };
  }

  /* ---------- 强度评估 ---------- */

  function poolSizeOf(pw) {
    var size = 0;
    if (/[a-z]/.test(pw)) size += 26;
    if (/[A-Z]/.test(pw)) size += 26;
    if (/[0-9]/.test(pw)) size += 10;
    if (/[^A-Za-z0-9]/.test(pw)) size += 33;
    return size || 1;
  }

  function keyboardSeq(pw) {
    var low = pw.toLowerCase();
    for (var r = 0; r < SEQ_ROWS.length; r += 1) {
      var row = SEQ_ROWS[r];
      for (var i = 0; i + 4 <= row.length; i += 1) {
        var chunk = row.substr(i, 4);
        if (low.indexOf(chunk) >= 0) return true;
        if (low.indexOf(chunk.split('').reverse().join('')) >= 0) return true;
      }
    }
    return false;
  }

  function hasRepeat(pw) {
    var same = /(.)\1{2,}/.test(pw);
    if (same) return true;
    for (var size = 1; size <= 4; size += 1) {
      for (var i = 0; i + size * 2 <= pw.length; i += 1) {
        if (pw.substr(i, size) === pw.substr(i + size, size)) {
          if (i + size * 3 <= pw.length && pw.substr(i, size) === pw.substr(i + size * 2, size)) return true;
        }
      }
    }
    return false;
  }

  function strength(pw) {
    var s = pw === null || pw === undefined ? '' : String(pw);
    var warnings = [];
    var size = poolSizeOf(s);
    var entropy = s.length ? s.length * Math.log2(size) : 0;
    var classes = 0;
    if (/[a-z]/.test(s)) classes += 1;
    if (/[A-Z]/.test(s)) classes += 1;
    if (/[0-9]/.test(s)) classes += 1;
    if (/[^A-Za-z0-9]/.test(s)) classes += 1;

    if (s.length < 8) warnings.push('长度不足 8 位，容易被快速穷举');
    else if (s.length < 12) warnings.push('长度偏短，建议 12 位以上');
    if (classes <= 1) warnings.push('字符集单一，只用了大写、小写、数字、符号中的一类');
    var low = s.toLowerCase();
    for (var i = 0; i < WEAK.length; i += 1) {
      if (low.indexOf(WEAK[i]) >= 0) { warnings.push('包含常见弱口令片段'); break; }
    }
    if (keyboardSeq(s)) warnings.push('包含键盘相邻序列，容易被规则字典命中');
    if (hasRepeat(s)) warnings.push('存在连续重复字符或短片段');
    if (/(?:19|20)\d{2}/.test(s)) warnings.push('包含四位年份，容易被针对性字典覆盖');
    if (/^\d+$/.test(s) && s.length) warnings.push('纯数字口令，搜索空间很小');

    var score;
    if (!s.length) score = 0;
    else if (entropy < 28) score = 0;
    else if (entropy < 40) score = 1;
    else if (entropy < 60) score = 2;
    else if (entropy < 80) score = 3;
    else score = 4;
    var severe = false;
    for (var w = 0; w < warnings.length; w += 1) {
      if (warnings[w].indexOf('长度') !== 0 && warnings[w].indexOf('年份') < 0) { severe = true; break; }
    }
    if (score > 0 && severe) score -= 1;
    if (score < 0) score = 0;
    var LABELS = ['很弱', '弱', '中等', '强', '很强'];
    return {
      score: score,
      entropy: round2(entropy),
      label: LABELS[score],
      warnings: warnings,
      charsetSize: size
    };
  }

  /* ---------- 破解耗时 ---------- */

  function humanSeconds(sec) {
    if (!isFinite(sec) || sec <= 0) return '瞬间';
    if (sec < 1) return '不到 1 秒';
    var units = [
      { n: 60, label: '秒' },
      { n: 60, label: '分钟' },
      { n: 24, label: '小时' },
      { n: 365, label: '天' }
    ];
    var v = sec;
    var unitIndex = 0;
    for (var i = 0; i < units.length; i += 1) {
      if (v < units[i].n) break;
      v = v / units[i].n;
      unitIndex = i + 1;
    }
    if (unitIndex < 4) {
      var names = ['秒', '分钟', '小时', '天'];
      return '约 ' + (v < 10 ? round2(v) : Math.round(v)) + ' ' + names[unitIndex];
    }
    if (v < 1000) return '约 ' + Math.round(v) + ' 年';
    if (v < 1e6) return '约 ' + Math.round(v / 1000) + ' 千年';
    if (v < 1e9) return '约 ' + Math.round(v / 1e6) + ' 百万年';
    return '超过 10 亿年';
  }

  function maskCrack(keyspace, guessesPerSec) {
    var space = Number(keyspace);
    var rate = Number(guessesPerSec);
    if (!isFinite(rate) || rate <= 0) rate = 1e10;
    if (!isFinite(space) || space <= 0) return { ok: false, reason: 'invalid-input', seconds: 0, human: '—' };
    var seconds = space / rate;
    return { ok: true, seconds: seconds, human: humanSeconds(seconds), keyspace: space, rate: rate };
  }

  /* ---------- 掩码展开 ---------- */

  function printableSet() {
    var out = '';
    for (var c = 0x20; c <= 0x7e; c += 1) out += String.fromCharCode(c);
    return out;
  }

  function byteSet() {
    var out = '';
    for (var c = 0; c <= 0xff; c += 1) {
      if (c === 0x0a || c === 0x0d) continue;
      out += String.fromCharCode(c);
    }
    return out;
  }

  function maskSets(custom) {
    var extra = typeof custom === 'string' && custom ? uniqChars(custom) : '';
    return {
      l: CHARSETS.lower,
      u: CHARSETS.upper,
      d: CHARSETS.digits,
      s: extra || CHARSETS.symbols,
      a: printableSet(),
      b: byteSet()
    };
  }

  function maskSlots(pattern, sets) {
    var slots = [];
    var i = 0;
    while (i < pattern.length) {
      var ch = pattern.charAt(i);
      if (ch === '?' && i + 1 < pattern.length) {
        var code = pattern.charAt(i + 1);
        if (sets[code]) {
          slots.push({ set: sets[code], literal: null });
          i += 2;
          continue;
        }
      }
      slots.push({ set: null, literal: ch });
      i += 1;
    }
    return slots;
  }

  function generateMask(pattern, opts) {
    var o = opts || {};
    var src = String(pattern === null || pattern === undefined ? '' : pattern);
    if (!src) return fail('invalid-input', 'pattern');
    var sets = maskSets(o.charset);
    var slots = maskSlots(src, sets);
    if (!slots.length) return fail('invalid-input', 'pattern');
    var total = 1;
    for (var i = 0; i < slots.length; i += 1) {
      var size = slots[i].set ? slots[i].set.length : 1;
      total *= size;
      if (!isFinite(total) || total > 1e7) { total = Math.max(total, 1e7 + 1); break; }
    }
    var limit = Math.floor(Number(o.limit));
    if (!isFinite(limit) || limit <= 0) limit = 1000;
    if (limit > 10000) limit = 10000;
    if (total > 1e7) return { ok: true, total: total, list: [], truncated: true };
    var want = Math.min(limit, total);
    var list = [];
    for (var n = 0; n < want; n += 1) {
      var rest = n;
      var text = '';
      for (var k = slots.length - 1; k >= 0; k -= 1) {
        var slot = slots[k];
        if (!slot.set) { text = slot.literal + text; continue; }
        var mod = slot.set.length;
        text = slot.set.charAt(rest % mod) + text;
        rest = Math.floor(rest / mod);
      }
      list.push(text);
    }
    return { ok: true, total: total, list: list, truncated: false };
  }

  /* ---------- 变形规则 ---------- */

  var SPECIALS = '!@#$%&*?';

  function mutateRule(word, rules) {
    var base = String(word === null || word === undefined ? '' : word);
    if (!base) return [];
    var codes = Array.isArray(rules) ? rules : String(rules || '').replace(/[^lucCrds]/g, '');
    var out = [];
    for (var i = 0; i < codes.length; i += 1) {
      var r = codes[i];
      if (r === 'l') out.push(base.toLowerCase());
      else if (r === 'u') out.push(base.toUpperCase());
      else if (r === 'c') out.push(base.charAt(0).toUpperCase() + base.slice(1).toLowerCase());
      else if (r === 'C') out.push(base.charAt(0).toUpperCase() + base.slice(1));
      else if (r === 'r') out.push(base.split('').reverse().join(''));
      else if (r === 'd') out.push(base + String(Math.floor(Math.random() * 100)));
      else if (r === 's') out.push(base + SPECIALS.charAt(0));
    }
    return out;
  }

  function checkPwned(pw, dictLines) {
    var target = pw === null || pw === undefined ? '' : String(pw);
    var list = Array.isArray(dictLines) ? dictLines
      : String(dictLines === null || dictLines === undefined ? '' : dictLines).split(/\r?\n/);
    for (var i = 0; i < list.length; i += 1) {
      var line = list[i] === null || list[i] === undefined ? '' : String(list[i]);
      if (line === target) return { hit: true, index: i, total: list.length };
    }
    return { hit: false, index: -1, total: list.length };
  }

  var api = {
    CHARSETS: CHARSETS,
    generate: guard(generate),
    batch: guard(batch),
    passphrase: guard(passphrase),
    pin: guard(pin),
    recoveryCode: guard(recoveryCode),
    strength: guard(strength),
    maskCrack: guard(maskCrack),
    generateMask: guard(generateMask),
    mutateRule: guard(mutateRule),
    checkPwned: guard(checkPwned)
  };

  SHT.password = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);

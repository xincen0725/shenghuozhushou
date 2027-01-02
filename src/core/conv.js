(function (root) {
  'use strict';

  var SHT = root.SHT = root.SHT || {};

  /* ---------- 时间戳 ---------- */

  function tsNow() {
    var d = new Date();
    return { s: Math.floor(d.getTime() / 1000), ms: d.getTime(), iso: d.toISOString() };
  }

  function tsUnitToMs(v, unit) {
    var n = Number(v);
    if (!isFinite(n)) return null;
    if (unit === 's') return n * 1000;
    if (unit === 'ms') return n;
    if (unit === 'us') return n / 1000;
    if (unit === 'ns') return n / 1e6;
    return null;
  }

  function tsFrom(value, unit) {
    var raw = String(value === null || value === undefined ? '' : value).trim();
    if (!raw) return { ok: false, reason: 'empty' };
    var ms = tsUnitToMs(raw, unit || 's');
    if (ms === null) return { ok: false, reason: 'invalid-input' };
    if (!isFinite(ms) || ms > 8.64e15 || ms < -8.64e15) return { ok: false, reason: 'invalid-input' };
    var d = new Date(ms);
    var p = function (n, w) { n = String(n); while (n.length < (w || 2)) n = '0' + n; return n; };
    var off = -d.getTimezoneOffset();
    var offSign = off >= 0 ? '+' : '-';
    var iso = p(d.getFullYear(), 4) + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + 'T' + p(d.getHours()) + ':' + p(d.getMinutes()) + ':' + p(d.getSeconds()) + offSign + p(Math.floor(Math.abs(off) / 60)) + ':' + p(Math.abs(off) % 60);
    var unix = Math.floor(d.getTime() / 1000);
    return {
      ok: true,
      unixS: unix,
      unixMs: d.getTime(),
      iso: d.toISOString(),
      local: iso,
      utc: d.toUTCString(),
      weekday: ['周日', '周一', '周二', '周三', '周四', '周五', '周六'][d.getDay()],
      date: p(d.getFullYear(), 4) + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()),
      time: p(d.getHours()) + ':' + p(d.getMinutes()) + ':' + p(d.getSeconds())
    };
  }

  function tsFromDate(dateText, timeText) {
    var dm = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(String(dateText || '').trim());
    var tm = /^(\d{1,2}):(\d{2})(?::(\d{2}))?$/.exec(String(timeText || '').trim());
    if (!dm || !tm) return { ok: false, reason: 'bad-input' };
    var year = Number(dm[1]);
    var month = Number(dm[2]);
    var day = Number(dm[3]);
    var hour = Number(tm[1]);
    var minute = Number(tm[2]);
    var second = Number(tm[3] || 0);
    if (month < 1 || month > 12 || day < 1 || hour > 23 || minute > 59 || second > 59) {
      return { ok: false, reason: 'bad-input' };
    }
    if (year < 1) return { ok: false, reason: 'bad-input' };
    /* 月长自己算：new Date(Date.UTC(year, …)) 对 0–99 年同样有 +1900 特例，
       拿它取月末日等于借 1996 年的月历（1–99 年闰年判定恰好同余，但别依赖这个巧合）。 */
    var MONTH_DAYS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
    var daysInMonth = MONTH_DAYS[month - 1];
    if (month === 2 && ((year % 4 === 0 && year % 100 !== 0) || year % 400 === 0)) daysInMonth = 29;
    if (day > daysInMonth) return { ok: false, reason: 'bad-input' };
    var d;
    if (year < 100) {
      /* 0–99 年 new Date(year, …) 与 setUTCFullYear 都会跨语义：前者 +1900，
         后者按 UTC 定年。这里要的是「本地民用时间 12:00 就是 12:00」，
         所以先造同月日的 2000 年本地时间，再用 setFullYear 落到真年份
         （setFullYear 无 0–99 特例，且保持本地时区字段不变）。 */
      d = new Date(2000, month - 1, day, hour, minute, second);
      d.setFullYear(year);
    } else {
      d = new Date(year, month - 1, day, hour, minute, second);
    }
    return tsFrom(d.getTime(), 'ms');
  }

  /* ---------- Cron ---------- */

  var MONTHS = ['一月', '二月', '三月', '四月', '五月', '六月', '七月', '八月', '九月', '十月', '十一月', '十二月'];
  var DOWS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];

  var FIELD = [
    { name: '分钟', min: 0, max: 59 },
    { name: '小时', min: 0, max: 23 },
    { name: '日', min: 1, max: 31 },
    { name: '月', min: 1, max: 12 },
    { name: '星期', min: 0, max: 7 }
  ];

  var MONTH_ALIAS = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
  var DOW_ALIAS = { sun: 0, mon: 1, tue: 2, wed: 3, thu: 4, fri: 5, sat: 6 };

  /* 解析一个 cron 字段为 [值数组, 是否每个值都合法] */
  function parseField(text, spec) {
    var s = String(text === null || text === undefined ? '' : text).trim().toLowerCase();
    if (!s) return { values: [], ok: false };
    if (s === '*') {
      var all = [];
      for (var i = spec.min; i <= spec.max; i += 1) all.push(i);
      return { values: all, ok: true };
    }
    var out = [];
    var parts = s.split(',');
    for (var pi = 0; pi < parts.length; pi += 1) {
      var part = parts[pi].trim();
      if (!part) return { values: [], ok: false };
      var step = 1;
      var base = part;
      var slash = part.indexOf('/');
      if (slash >= 0) {
        base = part.slice(0, slash);
        step = parseInt(part.slice(slash + 1), 10);
        if (!isFinite(step) || step < 1) return { values: [], ok: false };
      }
      var range = null;
      if (base === '*') {
        range = [spec.min, spec.max];
      } else {
        var dash = base.indexOf('-');
        if (dash >= 0) {
          var a = parseAtom(base.slice(0, dash), spec);
          var b = parseAtom(base.slice(dash + 1), spec);
          if (a === null || b === null) return { values: [], ok: false };
          /* cron 惯例：星期域 7 即周日（parseAtom 已把它归一为 0）。区间 5-7
             在归一后变成 5-0，vixie cron 语义是周五、周六、周日（= 5-6 + 0）。
             识别「a>0 且 b===0 且右端原文是 7」并拆为两段。7-7/0-7 已各自成 0。 */
          if (spec.name === '星期' && a > 0 && b === 0 && /^7$/.test(base.slice(dash + 1).trim())) {
            for (var w = a; w <= 6; w += step) out.push(w);
            out.push(0);
            continue;
          }
          if (a > b) return { values: [], ok: false };
          range = [a, b];
        } else {
          var single = parseAtom(base, spec);
          if (single === null) return { values: [], ok: false };
          range = [single, single];
        }
      }
      for (var v = range[0]; v <= range[1]; v += step) out.push(v);
    }
    /* 去重 + 范围校验 */
    var seen = Object.create(null);
    var clean = [];
    for (var ci = 0; ci < out.length; ci += 1) {
      var val = out[ci];
      if (val < spec.min || val > spec.max) return { values: [], ok: false };
      if (!seen[val]) { seen[val] = 1; clean.push(val); }
    }
    return { values: clean.sort(function (a, b) { return a - b; }), ok: true };
  }

  function parseAtom(atom, spec) {
    var s = String(atom).trim();
    if (!s) return null;
    if (spec.name === '月' && MONTH_ALIAS[s]) return MONTH_ALIAS[s];
    if (spec.name === '星期' && DOW_ALIAS[s] !== undefined) return DOW_ALIAS[s];
    var n = parseInt(s, 10);
    if (!isFinite(n)) return null;
    if (spec.name === '星期' && n === 7) n = 0; /* cron 的 7 即周日 */
    return n;
  }

  function cronParse(expr) {
    var s = String(expr === null || expr === undefined ? '' : expr).trim();
    if (!s) return { ok: false, reason: 'empty' };
    var parts = s.split(/\s+/);
    if (parts.length !== 5) return { ok: false, reason: 'bad-fields', got: parts.length };
    var fields = [];
    for (var i = 0; i < 5; i += 1) {
      var f = parseField(parts[i], FIELD[i]);
      if (!f.ok) return { ok: false, reason: 'bad-field', field: FIELD[i].name, text: parts[i] };
      fields.push(f.values);
    }
    var rows = fields.map(function (values, idx) {
      var text = values.join(' ');
      return { name: FIELD[idx].name, values: values, text: text };
    });
    return { ok: true, fields: fields, rows: rows, next: cronNext(fields) };
  }

  /* 计算未来 n 次执行时间。逐秒推进太慢时按分钟推进。 */
  function cronNext(fields, n, fromMs) {
    var count = n || 5;
    var from = fromMs === undefined ? Date.now() : fromMs;
    var out = [];
    var curr = new Date(from);
    curr.setSeconds(0, 0);
    curr.setMinutes(curr.getMinutes() + 1);
    var guard = 0;
    while (out.length < count && guard < 400000) {
      guard += 1;
      var minute = curr.getMinutes();
      var hour = curr.getHours();
      var day = curr.getDate();
      var month = curr.getMonth() + 1;
      var dow = curr.getDay();
      if (fields[0].indexOf(minute) >= 0 &&
          fields[1].indexOf(hour) >= 0 &&
          fields[2].indexOf(day) >= 0 &&
          fields[3].indexOf(month) >= 0 &&
          fields[4].indexOf(dow) >= 0) {
        var p = function (n) { return n < 10 ? '0' + n : '' + n; };
        out.push({
          ts: curr.getTime(),
          local: curr.getFullYear() + '-' + p(curr.getMonth() + 1) + '-' + p(curr.getDate()) + ' ' + p(curr.getHours()) + ':' + p(curr.getMinutes()),
          weekday: DOWS[dow]
        });
      }
      curr.setMinutes(curr.getMinutes() + 1);
    }
    return out;
  }

  /* ---------- 颜色 ---------- */

  function clamp255(n) { return Math.max(0, Math.min(255, Math.round(n))); }

  function hexToRgb(hex) {
    var s = String(hex || '').trim().replace(/^#/, '');
    if (/^[0-9a-f]{3}$/i.test(s)) s = s[0] + s[0] + s[1] + s[1] + s[2] + s[2];
    if (!/^[0-9a-f]{6}$/i.test(s)) return null;
    return { r: parseInt(s.slice(0, 2), 16), g: parseInt(s.slice(2, 4), 16), b: parseInt(s.slice(4, 6), 16) };
  }

  function rgbToHex(r, g, b) {
    var h = function (n) { n = clamp255(n); var s = n.toString(16); return s.length === 1 ? '0' + s : s; };
    return '#' + h(r) + h(g) + h(b);
  }

  function rgbToHsl(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    var max = Math.max(r, g, b), min = Math.min(r, g, b);
    var l = (max + min) / 2;
    var h = 0, s = 0;
    if (max !== min) {
      var d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
      else if (max === g) h = (b - r) / d + 2;
      else h = (r - g) / d + 4;
      h /= 6;
    }
    return { h: Math.round(h * 360), s: Math.round(s * 100), l: Math.round(l * 100) };
  }

  function hslToRgb(h, s, l) {
    h = ((h % 360) + 360) % 360 / 360;
    s = Math.max(0, Math.min(100, s)) / 100;
    l = Math.max(0, Math.min(100, l)) / 100;
    var r, g, b;
    if (s === 0) {
      r = g = b = l;
    } else {
      var q = l < 0.5 ? l * (1 + s) : l + s - l * s;
      var p = 2 * l - q;
      var hue2rgb = function (t) {
        if (t < 0) t += 1;
        if (t > 1) t -= 1;
        if (t < 1 / 6) return p + (q - p) * 6 * t;
        if (t < 1 / 2) return q;
        if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
        return p;
      };
      r = hue2rgb(h + 1 / 3);
      g = hue2rgb(h);
      b = hue2rgb(h - 1 / 3);
    }
    return { r: Math.round(r * 255), g: Math.round(g * 255), b: Math.round(b * 255) };
  }

  function shade(rgb, pct) {
    /* pct 正数靠白，负数靠黑 */
    var f = function (v) {
      var t = pct >= 0 ? 255 : 0;
      var k = Math.abs(pct) / 100;
      return Math.round(v + (t - v) * k);
    };
    return { r: f(rgb.r), g: f(rgb.g), b: f(rgb.b) };
  }

  function colorParse(input) {
    var s = String(input === null || input === undefined ? '' : input).trim();
    if (!s) return { ok: false, reason: 'empty' };
    var rgb = null;
    if (s.charAt(0) === '#') {
      rgb = hexToRgb(s);
      if (!rgb) return { ok: false, reason: 'bad-color' };
    } else if (/^rgba?\(/i.test(s)) {
      var m = /^rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})/.exec(s);
      if (!m) return { ok: false, reason: 'bad-color' };
      rgb = { r: clamp255(Number(m[1])), g: clamp255(Number(m[2])), b: clamp255(Number(m[3])) };
    } else if (/^hsl\(/i.test(s)) {
      var hm = /^hsl\(\s*(\d{1,3})\s*,\s*(\d{1,3})%\s*,\s*(\d{1,3})%/.exec(s);
      if (!hm) return { ok: false, reason: 'bad-color' };
      rgb = hslToRgb(Number(hm[1]), Number(hm[2]), Number(hm[3]));
    } else {
      return { ok: false, reason: 'bad-color' };
    }
    var hsl = rgbToHsl(rgb.r, rgb.g, rgb.b);
    return {
      ok: true,
      hex: rgbToHex(rgb.r, rgb.g, rgb.b),
      rgb: 'rgb(' + rgb.r + ', ' + rgb.g + ', ' + rgb.b + ')',
      hsl: 'hsl(' + hsl.h + ', ' + hsl.s + '%, ' + hsl.l + '%)',
      ramp: [-80, -60, -40, -20, -10, 0, 10, 20, 40, 60, 80].map(function (pct) {
        var c = shade(rgb, pct);
        return { pct: pct, hex: rgbToHex(c.r, c.g, c.b) };
      })
    };
  }

  /* ---------- 文本 ---------- */

  var CASE_MAP = { camel: 'camelCase', pascal: 'PascalCase', snake: 'snake_case', kebab: 'kebab-case', upper: 'UPPER CASE', lower: 'lower case', title: 'Title Case', constant: 'CONSTANT_CASE' };

  function words(text) {
    var s = String(text || '').replace(/([a-z0-9])([A-Z])/g, '$1 $2');
    return s.split(/[^A-Za-z0-9]+/).filter(function (w) { return w; });
  }

  function caseConvert(text, kind) {
    var ws = words(text);
    if (kind === 'camel') return ws.map(function (w, i) { w = w.toLowerCase(); return i === 0 ? w : w.charAt(0).toUpperCase() + w.slice(1); }).join('');
    if (kind === 'pascal') return ws.map(function (w) { w = w.toLowerCase(); return w.charAt(0).toUpperCase() + w.slice(1); }).join('');
    if (kind === 'snake') return ws.map(function (w) { return w.toLowerCase(); }).join('_');
    if (kind === 'kebab') return ws.map(function (w) { return w.toLowerCase(); }).join('-');
    if (kind === 'constant') return ws.map(function (w) { return w.toUpperCase(); }).join('_');
    if (kind === 'upper') return String(text || '').toUpperCase();
    if (kind === 'lower') return String(text || '').toLowerCase();
    if (kind === 'title') return ws.map(function (w) { return w.charAt(0).toUpperCase() + w.slice(1).toLowerCase(); }).join(' ');
    return String(text || '');
  }

  function slugify(text, separator) {
    var sep = String(separator || '-').slice(0, 1) || '-';
    /* 中文保留，西文转小写，空白与符号换成分隔符；分隔符按字面量转义，防正则元字符炸 RegExp */
    var esc = sep.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    var s = String(text || '').toLowerCase().trim();
    s = s.replace(/[^\u4e00-\u9fa5a-z0-9]+/g, sep);
    s = s.replace(new RegExp(esc + '+', 'g'), sep);
    s = s.replace(new RegExp('^' + esc + '+|' + esc + '+$', 'g'), '');
    return s;
  }

  function textStats(text) {
    var s = String(text || '');
    /* 词数按中文字符或拉丁词 */
    var cn = (s.match(/[\u4e00-\u9fa5]/g) || []).length;
    var latinWords = (s.match(/[A-Za-z0-9]+/g) || []).length;
    var chars = s.replace(/\s/g, '').length;
    /* 结尾换行是「结束最后一行」而不是又开一行，否则从编辑器复制来的文本会多算一行 */
    var body = s.replace(/\r?\n$/, '');
    var lines = body ? body.split(/\r?\n/).length : 0;
    var paras = s.trim() ? s.trim().split(/\n\s*\n/).length : 0;
    return {
      chars: chars,
      words: cn + latinWords,
      chinese: cn,
      bytes: (new TextEncoder().encode(s)).length,
      lines: lines,
      paras: paras,
      readMin: Math.max(1, Math.round((cn + latinWords) / 300))
    };
  }

  function lorem(kind, count) {
    var n = Math.max(1, Math.min(100, Number(count) || 1));
    var wordPool = 'lorem ipsum dolor sit amet consectetur adipiscing elit sed do eiusmod tempor incididunt ut labore et dolore magna aliqua enim ad minim veniam quis nostrud exercitation ullamco laboris nisi aliquip ex ea commodo consequat duis aute irure in reprehenderit voluptate velit esse cillum eu fugiat nulla pariatur excepteur sint occaecat cupidatat non proident sunt culpa qui officia deserunt mollit anim id est laborum'.split(' ');
    var pick = function () { return wordPool[Math.floor(Math.random() * wordPool.length)]; };
    var sentence = function () {
      var len = 6 + Math.floor(Math.random() * 10);
      var out = [];
      for (var i = 0; i < len; i += 1) out.push(pick());
      out[0] = out[0].charAt(0).toUpperCase() + out[0].slice(1);
      return out.join(' ') + '.';
    };
    if (kind === 'words') {
      var ws = [];
      for (var wi = 0; wi < n; wi += 1) ws.push(pick());
      return ws.join(' ');
    }
    if (kind === 'sentences') {
      var ss = [];
      for (var si = 0; si < n; si += 1) ss.push(sentence());
      return ss.join(' ');
    }
    var ps = [];
    for (var pi = 0; pi < n; pi += 1) {
      var lines = [];
      var sentenceCount = 3 + Math.floor(Math.random() * 4);
      for (var li = 0; li < sentenceCount; li += 1) lines.push(sentence());
      ps.push(lines.join(' '));
    }
    return ps.join('\n\n');
  }

  function sortLines(text, mode) {
    var lines = String(text || '').split(/\r?\n/);
    if (mode === 'reverse') return lines.reverse().join('\n');
    var dir = mode === 'desc' ? -1 : 1;
    var needsNatural = mode === 'natural' || mode === 'natural-desc';
    var cmp;
    if (needsNatural) {
      cmp = function (a, b) {
        return a.localeCompare(b, 'zh-Hans-CN', { numeric: true, sensitivity: 'base' }) * (mode === 'natural-desc' ? -1 : 1);
      };
    } else {
      cmp = function (a, b) { return a.localeCompare(b, 'zh-Hans-CN') * dir; };
    }
    return lines.sort(cmp).join('\n');
  }

  function dedupeLines(text) {
    var seen = Object.create(null);
    return String(text || '').split(/\r?\n/).filter(function (line) {
      if (seen[line]) return false;
      seen[line] = 1;
      return true;
    }).join('\n');
  }

  /* ---------- 单位与进制 ---------- */

  var LENGTH = {
    mm: 0.001, cm: 0.01, m: 1, km: 1000, in: 0.0254, ft: 0.3048, yd: 0.9144, mi: 1609.344,
    shi_cun: 1 / 30, shi_chi: 1 / 3, shi_zhang: 10 / 3, shi_li: 500
  };
  var WEIGHT = {
    mg: 1e-6, g: 0.001, kg: 1, t: 1000, oz: 0.028349523125, lb: 0.45359237,
    shi_liang: 0.05, shi_jin: 0.5, shi_dan: 50
  };
  var AREA = { m2: 1, km2: 1e6, cm2: 1e-4, ha: 1e4, acre: 4046.8564224, mu: 2000 / 3 };
  var STORAGE = {
    B: 1, KB: 1024, MB: 1048576, GB: 1073741824, TB: 1099511627776,
    KiB: 1024, MiB: 1048576, GiB: 1073741824, TiB: 1099511627776,
    kB: 1000, mB: 1000000, gB: 1e9, tB: 1e12
  };

  function convertUnit(value, from, to, table) {
    var n = Number(value);
    if (!isFinite(n)) return null;
    var f = table[from];
    var t = table[to];
    if (!f || !t) return null;
    return n * f / t;
  }

  function tempConvert(value, from, to) {
    var n = Number(value);
    if (!isFinite(n)) return null;
    /* 统一转开尔文 */
    var k;
    if (from === 'c') k = n + 273.15;
    else if (from === 'f') k = (n - 32) * 5 / 9 + 273.15;
    else if (from === 'k') k = n;
    else return null;
    /* 低于绝对零度不是可表示的温度，返回 null 交由调用方提示，不静默给出负开尔文 */
    if (k < 0) return null;
    if (to === 'c') return k - 273.15;
    if (to === 'f') return (k - 273.15) * 9 / 5 + 32;
    if (to === 'k') return k;
    return null;
  }

  /* 与 tempConvert 分开：告诉调用方失败原因是「低于绝对零度」还是「单位非法」 */
  function tempCheck(value, from) {
    var n = Number(value);
    if (!isFinite(n)) return { ok: false, reason: 'invalid-input' };
    var k;
    if (from === 'c') k = n + 273.15;
    else if (from === 'f') k = (n - 32) * 5 / 9 + 273.15;
    else if (from === 'k') k = n;
    else return { ok: false, reason: 'bad-unit' };
    if (k < 0) return { ok: false, reason: 'below-absolute-zero' };
    return { ok: true, kelvin: k };
  }

  function baseConvert(input, fromBase, toBase) {
    var s = String(input === null || input === undefined ? '' : input).trim();
    var from = parseInt(fromBase, 10);
    var to = parseInt(toBase, 10);
    if (!isFinite(from) || from < 2 || from > 36 || !isFinite(to) || to < 2 || to > 36) return null;
    /* BigInt 逐位解析：严格校验每一位属于源进制，支持负号；杜绝 >2^53 精度丢失
       与 parseInt 宽松解析（0x 前缀、小数截断） */
    var neg = false;
    if (s.charAt(0) === '-') { neg = true; s = s.slice(1); }
    else if (s.charAt(0) === '+') s = s.slice(1);
    if (!s.length) return null;
    var digits = '0123456789abcdefghijklmnopqrstuvwxyz';
    var n = 0n;
    for (var i = 0; i < s.length; i += 1) {
      var v = digits.indexOf(s.charAt(i).toLowerCase());
      if (v < 0 || v >= from) return null;
      n = n * BigInt(from) + BigInt(v);
    }
    var out = n.toString(to).toUpperCase();
    return neg && n !== 0n ? '-' + out : out;
  }

  function formatUnit(v) {
    /* 允许直接喂输入框里的字符串：先 trim，空串与非数值一律按缺失处理 */
    var raw = typeof v === 'string' ? v.trim() : v;
    if (raw === '' || raw === null || raw === undefined) return null;
    var n = Number(raw);
    if (!isFinite(n)) return null;
    if (n !== 0 && (Math.abs(n) > 1e12 || Math.abs(n) < 1e-9)) return n.toExponential(8);
    var s = Number(n.toPrecision(12)).toString();
    return s;
  }

  SHT.conv = {
    tsNow: tsNow,
    tsFrom: tsFrom,
    tsFromDate: tsFromDate,
    cronParse: cronParse,
    colorParse: colorParse,
    caseConvert: caseConvert,
    slugify: slugify,
    textStats: textStats,
    lorem: lorem,
    sortLines: sortLines,
    dedupeLines: dedupeLines,
    convertUnit: convertUnit,
    tempConvert: tempConvert,
    tempCheck: tempCheck,
    baseConvert: baseConvert,
    formatUnit: formatUnit,
    CASE_KINDS: Object.keys(CASE_MAP),
    unitTables: { length: LENGTH, weight: WEIGHT, area: AREA, storage: STORAGE }
  };

  if (typeof module === 'object' && module.exports) module.exports = SHT.conv;
})(typeof globalThis !== 'undefined' ? globalThis : this);
(function (root) {
  'use strict';

  var OCTET_RE = /^(0|[1-9]\d{0,2})$/;

  function parseIpv4(s) {
    if (typeof s !== 'string') return null;
    var parts = s.trim().split('.');
    if (parts.length !== 4) return null;
    var out = 0;
    for (var i = 0; i < 4; i++) {
      var p = parts[i];
      if (!OCTET_RE.test(p)) return null;
      var n = Number(p);
      if (n > 255) return null;
      out = (out * 256) + n;
    }
    return out >>> 0;
  }

  function ipToLong(ip) {
    var n = parseIpv4(ip);
    return n === null ? null : n;
  }

  function longToIp(n) {
    var v = (typeof n === 'number' && isFinite(n)) ? (Math.floor(n) >>> 0) : null;
    if (v === null) return null;
    return [(v >>> 24) & 255, (v >>> 16) & 255, (v >>> 8) & 255, v & 255].join('.');
  }

  function maskOf(prefix) {
    if (prefix <= 0) return 0;
    return (0xFFFFFFFF << (32 - prefix)) >>> 0;
  }

  function prefixOfMask(n) {
    var v = n >>> 0;
    var count = 0;
    while (v) {
      count += v & 1;
      v >>>= 1;
    }
    return count;
  }

  function parseCidr(s) {
    var text = String(s === null || s === undefined ? '' : s).trim();
    var slash = text.indexOf('/');
    var ipText = slash < 0 ? text : text.slice(0, slash);
    var prefixText = slash < 0 ? null : text.slice(slash + 1);
    var base = parseIpv4(ipText);
    if (base === null) return { ok: false, reason: 'invalid-ip' };
    var prefix = prefixText === null ? 32 : Number(prefixText);
    if (!/^\d{1,2}$/.test(String(prefixText === null ? 32 : prefixText)) || prefix < 0 || prefix > 32) {
      return { ok: false, reason: 'invalid-prefix' };
    }
    var mask = maskOf(prefix);
    var network = (base & mask) >>> 0;
    var broadcast = (network | (~mask >>> 0)) >>> 0;
    var total = Math.pow(2, 32 - prefix);
    var usable = prefix >= 31 ? (prefix === 32 ? 1 : 2) : total - 2;
    return {
      ok: true,
      network: longToIp(network),
      prefix: prefix,
      mask: longToIp(mask),
      first: longToIp(prefix >= 31 ? network : network + 1),
      last: longToIp(prefix >= 31 ? broadcast : broadcast - 1),
      broadcast: longToIp(broadcast),
      total: total,
      usable: usable,
      input: longToIp(base),
      family: 'ipv4',
      cidr: longToIp(network) + '/' + prefix
    };
  }

  function subnets(cidr, newPrefix) {
    var info = parseCidr(cidr);
    if (!info.ok) return info;
    var np = Number(newPrefix);
    if (!/^\d{1,2}$/.test(String(newPrefix)) || np < info.prefix || np > 32) {
      return { ok: false, reason: 'invalid-prefix' };
    }
    var base = parseIpv4(info.network);
    var step = Math.pow(2, 32 - np);
    var count = Math.pow(2, np - info.prefix);
    if (count > 65536) return { ok: false, reason: 'too-many' };
    var list = [];
    for (var i = 0; i < count; i++) {
      var net = (base + i * step) >>> 0;
      var item = parseCidr(longToIp(net) + '/' + np);
      if (item.ok) list.push(item);
    }
    return { ok: true, list: list, count: list.length, prefix: np };
  }

  function trailingZeros(v) {
    if (v === 0) return 32;
    var n = 0;
    var x = v >>> 0;
    while ((x & 1) === 0) {
      n++;
      x >>>= 1;
    }
    return n;
  }

  function floorLog2(v) {
    var n = 0;
    var x = v;
    while (x > 1) {
      x = Math.floor(x / 2);
      n++;
    }
    return n;
  }

  function rangeBlocks(a, b) {
    var list = [];
    var cur = a;
    while (cur <= b) {
      var alignBits = trailingZeros(cur);
      var spanBits = floorLog2(b - cur + 1);
      var bits = Math.min(alignBits, spanBits);
      list.push(longToIp(cur) + '/' + (32 - bits));
      cur = cur + Math.pow(2, bits);
      if (list.length > 200000) return null;
    }
    return list;
  }

  function rangeToCidrs(start, end) {
    var a = parseIpv4(start);
    var b = parseIpv4(end);
    if (a === null || b === null) return { ok: false, reason: 'invalid-ip' };
    if (a > b) {
      var t = a;
      a = b;
      b = t;
    }
    var list = rangeBlocks(a, b);
    if (!list) return { ok: false, reason: 'too-many' };
    return { ok: true, list: list, count: list.length };
  }

  function aggregateCidrs(input) {
    if (!Array.isArray(input)) return { ok: false, reason: 'invalid-list' };
    var ranges = [];
    for (var i = 0; i < input.length; i++) {
      var info = parseCidr(input[i]);
      if (!info.ok) return { ok: false, reason: 'invalid-cidr', at: i };
      var net = parseIpv4(info.network);
      ranges.push({ s: net, e: net + Math.pow(2, 32 - info.prefix) - 1 });
    }
    if (!ranges.length) return { ok: true, list: [], count: 0, input: 0 };
    ranges.sort(function (x, y) { return x.s - y.s || x.e - y.e; });
    var merged = [{ s: ranges[0].s, e: ranges[0].e }];
    for (var j = 1; j < ranges.length; j++) {
      var last = merged[merged.length - 1];
      var cur = ranges[j];
      if (cur.s <= last.e + 1) {
        if (cur.e > last.e) last.e = cur.e;
        continue;
      }
      merged.push({ s: cur.s, e: cur.e });
    }
    var list = [];
    for (var k = 0; k < merged.length; k++) {
      var blocks = rangeBlocks(merged[k].s, merged[k].e);
      if (!blocks) return { ok: false, reason: 'too-many' };
      list = list.concat(blocks);
    }
    return { ok: true, list: list, count: list.length, input: input.length };
  }

  function ipInCidr(ip, cidr) {
    var info = parseCidr(cidr);
    if (!info.ok) return info;
    var v = parseIpv4(ip);
    if (v === null) return { ok: false, reason: 'invalid-ip' };
    var mask = maskOf(info.prefix);
    return { ok: true, inside: ((v & mask) >>> 0) === parseIpv4(info.network), cidr: info.cidr };
  }

  function ipv6Normalize(input) {
    var s = String(input === null || input === undefined ? '' : input).trim().toLowerCase();
    if (!s) return null;
    if (s.indexOf('::') !== s.lastIndexOf('::')) return null;
    var tail = '';
    var dot = s.indexOf('.');
    if (dot >= 0) {
      var lastColon = s.lastIndexOf(':');
      var v4 = s.slice(lastColon + 1);
      var n = parseIpv4(v4);
      if (n === null) return null;
      tail = ((n >>> 16) & 0xffff).toString(16) + ':' + (n & 0xffff).toString(16);
      s = s.slice(0, lastColon + 1) + tail;
    }
    var halves = s.split('::');
    var headParts = halves[0] ? halves[0].split(':') : [];
    var restParts = halves.length > 1 && halves[1] ? halves[1].split(':') : [];
    var all = headParts.concat(restParts);
    for (var i = 0; i < all.length; i++) {
      if (!/^[0-9a-f]{1,4}$/.test(all[i])) return null;
    }
    var total = all.length;
    if (halves.length > 1) {
      if (total > 7) return null;
      var fill = 8 - total;
      var middle = [];
      for (var j = 0; j < fill; j++) middle.push('0');
      all = headParts.concat(middle, restParts);
    } else if (total !== 8) {
      return null;
    }
    var groups = [];
    for (var k = 0; k < all.length; k++) groups.push(all[k].replace(/^0+(?=.)/, ''));
    return compressIpv6(groups);
  }

  function compressIpv6(groups) {
    var bestStart = -1;
    var bestLen = 0;
    var curStart = -1;
    var curLen = 0;
    for (var i = 0; i < groups.length; i++) {
      if (groups[i] === '0') {
        if (curStart < 0) { curStart = i; curLen = 0; }
        curLen++;
        if (curLen > bestLen) { bestLen = curLen; bestStart = curStart; }
      } else {
        curStart = -1;
        curLen = 0;
      }
    }
    if (bestLen < 2) return groups.join(':');
    var head = groups.slice(0, bestStart).join(':');
    var tail = groups.slice(bestStart + bestLen).join(':');
    return head + '::' + tail;
  }

  var BROWSER_RULES = [
    { name: '微信', re: /MicroMessenger\/([\d.]+)/i },
    { name: '企业微信', re: /wxwork\/([\d.]+)/i },
    { name: '钉钉', re: /DingTalk\/([\d.]+)/i },
    { name: '夸克', re: /Quark\/([\d.]+)/i },
    { name: '头条', re: /NewsArticle\/([\d.]+)/i },
    { name: 'UC', re: /UCBrowser\/([\d.]+)/i },
    { name: 'QQ', re: /MQQBrowser\/([\d.]+)/i },
    { name: 'QQ', re: /QQBrowser\/([\d.]+)/i },
    { name: 'Edge', re: /Edg\/([\d.]+)/i },
    { name: 'Edge', re: /EdgA\/([\d.]+)/i },
    { name: 'Edge', re: /Edge\/([\d.]+)/i },
    { name: 'Opera', re: /OPR\/([\d.]+)/i },
    { name: 'Opera', re: /Opera[ /]([\d.]+)/i },
    { name: 'Chrome', re: /Chrome\/([\d.]+)/i },
    { name: 'Firefox', re: /Firefox\/([\d.]+)/i },
    { name: 'Safari', re: /Version\/([\d.]+).*Safari/i }
  ];

  var OS_RULES = [
    { name: 'HarmonyOS', re: /(?:Open)?HarmonyOS[ /]?([\d._]*)/i },
    { name: 'Windows', re: /Windows NT ([\d.]+)/i },
    { name: 'Android', re: /Android[ /]([\d.]+)/i },
    { name: 'iOS', re: /(?:iPhone|iPad|iPod).*?OS ([\d_]+)/i },
    { name: 'macOS', re: /Mac OS X[ /]([\d_.]+)/i },
    { name: 'Linux', re: /Linux/i }
  ];

  var BOT_RE = /bot|crawler|spider|slurp|bingpreview|facebookexternalhit|curl\/|wget\/|python-requests|headlesschrome|phantomjs|scrapy/i;

  function parseUa(ua) {
    var s = String(ua === null || ua === undefined ? '' : ua);
    var out = {
      browser: 'Unknown',
      version: '',
      engine: 'Unknown',
      os: 'Unknown',
      osVersion: '',
      device: 'desktop',
      isBot: BOT_RE.test(s)
    };
    if (!s) return out;
    for (var i = 0; i < BROWSER_RULES.length; i++) {
      var m = BROWSER_RULES[i].re.exec(s);
      if (m) {
        out.browser = BROWSER_RULES[i].name;
        out.version = m[1] || '';
        break;
      }
    }
    for (var j = 0; j < OS_RULES.length; j++) {
      var om = OS_RULES[j].re.exec(s);
      if (om) {
        out.os = OS_RULES[j].name;
        out.osVersion = (om[1] || '').replace(/_/g, '.');
        break;
      }
    }
    if (/Chrome\/|CriOS\/|Chromium\//i.test(s)) out.engine = 'Blink';
    else if (/Gecko\/|Firefox\/|FxiOS\//i.test(s)) out.engine = 'Gecko';
    else if (/Trident\/|MSIE /i.test(s)) out.engine = 'Trident';
    else if (/Presto\//i.test(s)) out.engine = 'Presto';
    else if (/AppleWebKit\//i.test(s)) out.engine = 'WebKit';
    if (/Mobile|iPhone|Android.*Mobile|iPod/i.test(s)) out.device = 'mobile';
    if (/iPad|Tablet/i.test(s)) out.device = 'tablet';
    if (/TV|SmartTV|AppleTV/i.test(s)) out.device = 'tv';
    if (out.isBot) out.device = 'bot';
    return out;
  }

  var api = {
    parseCidr: parseCidr,
    ipToLong: ipToLong,
    longToIp: longToIp,
    maskOfPrefix: function (p) { return longToIp(maskOf(p)); },
    prefixOfMask: function (m) { var n = parseIpv4(m); return n === null ? null : prefixOfMask(n); },
    subnets: subnets,
    rangeToCidrs: rangeToCidrs,
    aggregateCidrs: aggregateCidrs,
    ipInCidr: ipInCidr,
    parseUa: parseUa,
    ipv6Normalize: ipv6Normalize
  };

  root.SHT = root.SHT || {};
  root.SHT.netcalc = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);

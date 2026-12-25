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
    if (text.indexOf(':') >= 0) return parseCidr6(text);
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
    if (String(cidr === null || cidr === undefined ? '' : cidr).indexOf(':') >= 0) return subnets6(cidr, newPrefix);
    var info = parseCidr(cidr);
    if (!info.ok) return info;
    var np = Number(newPrefix);
    if (!/^\d{1,2}$/.test(String(newPrefix)) || np < info.prefix || np > 32) {
      return { ok: false, reason: 'invalid-prefix' };
    }
    var base = parseIpv4(info.network);
    var step = Math.pow(2, 32 - np);
    var count = Math.pow(2, np - info.prefix);
    if (count >= 65536) return { ok: false, reason: 'too-many' };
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
    var st = String(start === null || start === undefined ? '' : start);
    var en = String(end === null || end === undefined ? '' : end);
    if (st.indexOf(':') >= 0 || en.indexOf(':') >= 0) return rangeToCidrs6(start, end);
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
    for (var q = 0; q < input.length; q++) {
      if (String(input[q] === null || input[q] === undefined ? '' : input[q]).indexOf(':') >= 0) return aggregateCidrs6(input);
    }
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
    if (String(cidr === null || cidr === undefined ? '' : cidr).indexOf(':') >= 0) return ipInCidr6(ip, cidr);
    var info = parseCidr(cidr);
    if (!info.ok) return info;
    var v = parseIpv4(ip);
    if (v === null) {
      if (String(ip === null || ip === undefined ? '' : ip).indexOf(':') >= 0 && ipv6Normalize(ip)) {
        return { ok: false, reason: 'family-mismatch' };
      }
      return { ok: false, reason: 'invalid-ip' };
    }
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

  /* ---------- IPv6 数学（128 位，BigInt('...') 构造） ---------- */

  var B0 = BigInt(0);
  var B1 = BigInt(1);
  var B128 = BigInt(128);
  var B65535 = BigInt(65535);
  var B65536 = BigInt(65536);
  var V6_ALL = (B1 << B128) - B1;
  var V6_V4MASK = BigInt('0xffffffff');

  function maskOf6(prefix) {
    if (prefix <= 0) return B0;
    if (prefix >= 128) return V6_ALL;
    return V6_ALL ^ ((B1 << BigInt(128 - prefix)) - B1);
  }

  function pad4(h) {
    while (h.length < 4) h = '0' + h;
    return h;
  }

  function ipv6ToBigInt(input) {
    var norm = ipv6Normalize(input);
    if (!norm) return null;
    var halves = norm.split('::');
    var head = halves[0] ? halves[0].split(':') : [];
    var rest = halves.length > 1 && halves[1] ? halves[1].split(':') : [];
    var fill = halves.length > 1 ? 8 - head.length - rest.length : 0;
    var n = B0, i, j;
    for (i = 0; i < head.length; i++) n = (n << BigInt(16)) + BigInt(parseInt(head[i], 16));
    for (j = 0; j < fill; j++) n = n << BigInt(16);
    for (i = 0; i < rest.length; i++) n = (n << BigInt(16)) + BigInt(parseInt(rest[i], 16));
    return n;
  }

  function ipv6Expand(input) {
    var n = ipv6ToBigInt(input);
    if (n === null) return null;
    var groups = [], i;
    for (i = 7; i >= 0; i--) groups.push(pad4(((n >> BigInt(i * 16)) & B65535).toString(16)));
    return groups.join(':');
  }

  function bigIntToIpv6(value) {
    if (value === null || value === undefined) return null;
    var n;
    try { n = typeof value === 'bigint' ? value : BigInt(value); } catch (e) { return null; }
    if (n < B0 || n > V6_ALL) return null;
    var groups = [], i;
    for (i = 7; i >= 0; i--) groups.push(((n >> BigInt(i * 16)) & B65535).toString(16));
    return compressIpv6(groups);
  }

  function parseCidr6(s) {
    var text = String(s === null || s === undefined ? '' : s).trim();
    var slash = text.indexOf('/');
    var ipText = slash < 0 ? text : text.slice(0, slash);
    var prefixText = slash < 0 ? null : text.slice(slash + 1);
    var base = ipText.indexOf(':') >= 0 ? ipv6ToBigInt(ipText) : null;
    if (base === null) {
      if (ipText.indexOf(':') < 0 && parseIpv4(ipText) !== null) return { ok: false, reason: 'family-mismatch' };
      return { ok: false, reason: 'invalid-ip' };
    }
    var prefix = prefixText === null ? 128 : Number(prefixText);
    if (prefixText !== null && (!/^\d{1,3}$/.test(prefixText) || prefix > 128)) {
      return { ok: false, reason: 'invalid-prefix' };
    }
    var mask = maskOf6(prefix);
    var net = base & mask;
    var last = net | (V6_ALL ^ mask);
    return {
      ok: true,
      network: bigIntToIpv6(net),
      prefix: prefix,
      first: bigIntToIpv6(net),
      last: bigIntToIpv6(last),
      total: (B1 << BigInt(128 - prefix)).toString(),
      input: bigIntToIpv6(base),
      family: 'ipv6',
      cidr: bigIntToIpv6(net) + '/' + prefix
    };
  }

  function subnets6(cidr, newPrefix) {
    var info = parseCidr6(cidr);
    if (!info.ok) return info;
    var np = Number(newPrefix);
    if (!/^\d{1,3}$/.test(String(newPrefix)) || np < info.prefix || np > 128) {
      return { ok: false, reason: 'invalid-prefix' };
    }
    var count = B1 << BigInt(np - info.prefix);
    if (count >= B65536) return { ok: false, reason: 'too-many' };
    var totalN = Number(count);
    var base = ipv6ToBigInt(info.network);
    var step = B1 << BigInt(128 - np);
    var list = [];
    for (var i = 0; i < totalN; i++) {
      var item = parseCidr6(bigIntToIpv6(base + step * BigInt(i)) + '/' + np);
      if (item.ok) list.push(item);
    }
    return { ok: true, list: list, count: list.length, prefix: np };
  }

  function trailingZeros6(v) {
    if (v === B0) return 128;
    var n = 0, x = v;
    while ((x & B1) === B0) { n++; x >>= B1; }
    return n;
  }

  function floorLog2_6(v) {
    var n = -1, x = v;
    while (x > B0) { x >>= B1; n++; }
    return n;
  }

  function rangeBlocks6(a, b) {
    var list = [], cur = a;
    while (cur <= b) {
      var bits = Math.min(trailingZeros6(cur), floorLog2_6(b - cur + B1));
      list.push(bigIntToIpv6(cur) + '/' + (128 - bits));
      cur = cur + (B1 << BigInt(bits));
      if (list.length > 200000) return null;
    }
    return list;
  }

  function rangeToCidrs6(start, end) {
    var a = ipv6ToBigInt(start);
    var b = ipv6ToBigInt(end);
    if (a === null || b === null) {
      var sTx = String(start === null || start === undefined ? '' : start).trim();
      var eTx = String(end === null || end === undefined ? '' : end).trim();
      if ((a === null && parseIpv4(sTx) !== null) || (b === null && parseIpv4(eTx) !== null)) {
        return { ok: false, reason: 'family-mismatch' };
      }
      return { ok: false, reason: 'invalid-ip' };
    }
    if (a > b) { var t = a; a = b; b = t; }
    var list = rangeBlocks6(a, b);
    if (!list) return { ok: false, reason: 'too-many' };
    return { ok: true, list: list, count: list.length };
  }

  function aggregateCidrs6(input) {
    if (!Array.isArray(input)) return { ok: false, reason: 'invalid-list' };
    var ranges = [];
    for (var i = 0; i < input.length; i++) {
      var info = parseCidr6(input[i]);
      if (!info.ok) {
        if (info.reason === 'family-mismatch') return { ok: false, reason: 'family-mismatch', at: i };
        return { ok: false, reason: 'invalid-cidr', at: i };
      }
      var net = ipv6ToBigInt(info.network);
      ranges.push({ s: net, e: net + (B1 << BigInt(128 - info.prefix)) - B1 });
    }
    if (!ranges.length) return { ok: true, list: [], count: 0, input: 0 };
    ranges.sort(function (x, y) {
      if (x.s !== y.s) return x.s < y.s ? -1 : 1;
      if (x.e !== y.e) return x.e < y.e ? -1 : 1;
      return 0;
    });
    var merged = [{ s: ranges[0].s, e: ranges[0].e }];
    for (var j = 1; j < ranges.length; j++) {
      var last = merged[merged.length - 1];
      var cur = ranges[j];
      if (cur.s <= last.e + B1) {
        if (cur.e > last.e) last.e = cur.e;
        continue;
      }
      merged.push({ s: cur.s, e: cur.e });
    }
    var list = [];
    for (var k = 0; k < merged.length; k++) {
      var blocks = rangeBlocks6(merged[k].s, merged[k].e);
      if (!blocks) return { ok: false, reason: 'too-many' };
      list = list.concat(blocks);
    }
    return { ok: true, list: list, count: list.length, input: input.length };
  }

  function ipInCidr6(ip, cidr) {
    var info = parseCidr6(cidr);
    var v = ipv6ToBigInt(ip);
    var ipTx = String(ip === null || ip === undefined ? '' : ip).trim();
    var ipIsV4 = v === null && parseIpv4(ipTx) !== null;
    if (!info.ok) {
      if (info.reason === 'family-mismatch') {
        if (v !== null || ipIsV4) return { ok: false, reason: 'family-mismatch' };
        return { ok: false, reason: 'invalid-ip' };
      }
      return info;
    }
    if (v === null) return ipIsV4 ? { ok: false, reason: 'family-mismatch' } : { ok: false, reason: 'invalid-ip' };
    var mask = maskOf6(info.prefix);
    return { ok: true, inside: (v & mask) === ipv6ToBigInt(info.network), cidr: info.cidr };
  }

  /* ---------- IPv6 注册表分类 ---------- */

  var V6_SPECIAL = [
    ['::1/128', 'loopback', '回环地址', ''],
    ['::/128', 'unspecified', '未指定地址', ''],
    ['::ffff:0:0/96', 'ipv4-mapped', 'IPv4 映射地址', 'tail'],
    ['64:ff9b::/96', 'nat64', 'NAT64 转换地址', 'tail'],
    ['64:ff9b:1::/48', 'nat64-local', '本地 NAT64 转换地址', ''],
    ['100::/64', 'discard', '丢弃专用地址', ''],
    ['2001::/32', 'teredo', 'Teredo 隧道地址', ''],
    ['2001:2::/48', 'benchmark', '基准测试地址', ''],
    ['2001:db8::/32', 'documentation', '文档示例地址', ''],
    ['3fff::/20', 'documentation', '文档示例地址', ''],
    ['2002::/16', '6to4', '6to4 隧道地址', '6to4'],
    ['fc00::/7', 'ula', '唯一本地地址', ''],
    ['fe80::/10', 'link-local', '链路本地地址', ''],
    ['ff00::/8', 'multicast', '组播地址', ''],
    ['5f00::/16', 'srv6', 'SRv6 段标识', ''],
    ['2001:1::1/128', 'pcp-anycast', 'PCP 任播地址', ''],
    ['2001:1::3/128', 'dns-sd-anycast', 'DNS-SD 任播地址', '']
  ];

  var V6_RIR = [
    ['2400::/12', 'apnic', '亚太地区（APNIC）'],
    ['2410::/12', 'apnic', '亚太地区（APNIC）'],
    ['2600::/12', 'arin', '北美地区（ARIN）'],
    ['2610::/23', 'arin', '北美地区（ARIN）'],
    ['2620::/23', 'arin', '北美地区（ARIN）'],
    ['2630::/12', 'arin', '北美地区（ARIN）'],
    ['2800::/12', 'lacnic', '拉美与加勒比（LACNIC）'],
    ['2a00::/12', 'ripe', '欧洲、中东与中亚（RIPE NCC）'],
    ['2a10::/12', 'ripe', '欧洲、中东与中亚（RIPE NCC）'],
    ['2c00::/12', 'afrinic', '非洲（AfriNIC）']
  ];

  var v6TableCache = null;

  function v6Row(cidr, kind, label, emb) {
    var parts = cidr.split('/');
    var prefix = Number(parts[1]);
    var mask = maskOf6(prefix);
    var base = ipv6ToBigInt(parts[0]) & mask;
    return { base: base, mask: mask, kind: kind, label: label, emb: emb, cidr: bigIntToIpv6(base) + '/' + prefix };
  }

  function v6Table() {
    if (v6TableCache) return v6TableCache;
    var list = [], i;
    for (i = 0; i < V6_SPECIAL.length; i++) {
      var sp = V6_SPECIAL[i];
      list.push(v6Row(sp[0], sp[1], sp[2], sp[3]));
    }
    for (i = 0; i < V6_RIR.length; i++) {
      var rr = V6_RIR[i];
      list.push(v6Row(rr[0], rr[1], rr[2], ''));
    }
    v6TableCache = list;
    return list;
  }

  function v4FromLow(value) {
    var x = Number(value);
    return [x >>> 24, (x >>> 16) & 255, (x >>> 8) & 255, x & 255].join('.');
  }

  function ipv6Classify(address) {
    var n = ipv6ToBigInt(address);
    if (n === null) return { ok: false, reason: 'invalid-ip' };
    var ip = bigIntToIpv6(n);
    var out = { ok: true, ip: ip, expand: ipv6Expand(ip), kind: '', label: '', cidr: '' };
    var table = v6Table(), i;
    for (i = 0; i < table.length; i++) {
      var row = table[i];
      if ((n & row.mask) === row.base) {
        out.kind = row.kind;
        out.label = row.label;
        out.cidr = row.cidr;
        if (row.emb === 'tail') out.embeddedV4 = v4FromLow(n & V6_V4MASK);
        else if (row.emb === '6to4') out.embeddedV4 = v4FromLow((n >> BigInt(80)) & V6_V4MASK);
        return out;
      }
    }
    var block = n & maskOf6(3);
    if (block === ipv6ToBigInt('2000::')) {
      out.kind = 'global';
      out.label = '全球单播（未细分）';
      out.cidr = '2000::/3';
    } else {
      out.kind = 'reserved';
      out.label = '保留或未分配';
      out.cidr = bigIntToIpv6(block) + '/3';
    }
    return out;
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
    ipv6Normalize: ipv6Normalize,
    ipv6Expand: ipv6Expand,
    ipv6ToBigInt: ipv6ToBigInt,
    bigIntToIpv6: bigIntToIpv6,
    parseCidr6: parseCidr6,
    subnets6: subnets6,
    rangeToCidrs6: rangeToCidrs6,
    aggregateCidrs6: aggregateCidrs6,
    ipInCidr6: ipInCidr6,
    ipv6Classify: ipv6Classify
  };

  root.SHT = root.SHT || {};
  root.SHT.netcalc = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);

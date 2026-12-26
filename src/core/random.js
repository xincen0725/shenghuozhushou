(function (root) {
  'use strict';

  var DATA = null;

  function data() {
    if (DATA) return DATA;
    if (root.SHT && root.SHT.randomData) DATA = root.SHT.randomData;
    if (!DATA && typeof require === 'function') DATA = require('./random-data.js');
    return DATA;
  }

  var direct = Object.create(null);

  var KEYS = [
    'ouiMap', 'ouiKeys', 'regionMap', 'regionKeys', 'provMap',
    'street', 'streetKind', 'companyA', 'companyB', 'companyC',
    'cardBrands', 'cardAlias', 'uaPool', 'v4Template', 'datasetFields'
  ];

  function part(name) {
    if (name in direct) return direct[name];
    var d = data();
    direct[name] = d ? d[name] : undefined;
    return direct[name];
  }

  function rngOf(seed) {
    if (typeof seed === 'function') return seed;
    var s = (typeof seed === 'number' && isFinite(seed)) ? (Math.floor(seed) >>> 0) : 0;
    if (!s) return function () { return Math.random(); };
    return function () {
      s = (Math.imul(s, 1103515245) + 12345) >>> 0;
      return s / 4294967296;
    };
  }

  function intOf(rng, n) {
    return Math.floor(rng() * n);
  }

  function pick(rng, arr) {
    return arr[intOf(rng, arr.length)];
  }

  function digitStr(rng, n) {
    var s = '';
    for (var i = 0; i < n; i++) s += String(intOf(rng, 10));
    return s;
  }

  function clampInt(v, min, max, def) {
    var n = (typeof v === 'number' && isFinite(v)) ? Math.floor(v) : def;
    if (n < min) n = min;
    if (n > max) n = max;
    return n;
  }

  function luhnCheck(input) {
    var s = String(input === null || input === undefined ? '' : input).replace(/[\s-]/g, '');
    if (!/^\d{2,19}$/.test(s)) return false;
    var sum = 0;
    var alt = false;
    for (var i = s.length - 1; i >= 0; i--) {
      var d = s.charCodeAt(i) - 48;
      if (alt) {
        d *= 2;
        if (d > 9) d -= 9;
      }
      sum += d;
      alt = !alt;
    }
    return sum % 10 === 0;
  }

  function luhnDigit(prefix) {
    var sum = 0;
    var alt = true;
    for (var i = prefix.length - 1; i >= 0; i--) {
      var d = prefix.charCodeAt(i) - 48;
      if (alt) {
        d *= 2;
        if (d > 9) d -= 9;
      }
      sum += d;
      alt = !alt;
    }
    return String((10 - (sum % 10)) % 10);
  }

  function macAddress(opts) {
    var o = opts || {};
    var rng = rngOf(o.seed);
    var OUI_MAP = part('ouiMap') || {};
    var OUI_KEYS = part('ouiKeys') || [];
    var vendor = null;
    var head;
    if (o.oui) {
      var want = String(o.oui).toUpperCase().replace(/[^0-9A-F]/g, '');
      if (want.length !== 6) return { ok: false, reason: 'invalid-oui' };
      head = want;
      vendor = OUI_MAP[want] || null;
    } else {
      head = pick(rng, OUI_KEYS);
      vendor = OUI_MAP[head] || null;
    }
    var octets = [
      parseInt(head.slice(0, 2), 16),
      parseInt(head.slice(2, 4), 16),
      parseInt(head.slice(4, 6), 16)
    ];
    var local = o.localAdmin === true;
    if (local) octets[0] = (octets[0] | 2) & 0xFE;
    var rest = [];
    for (var i = 0; i < 3; i++) rest.push(intOf(rng, 256));
    var hex = [];
    for (var j = 0; j < 3; j++) hex.push((octets[j] < 16 ? '0' : '') + octets[j].toString(16));
    for (var k = 0; k < 3; k++) hex.push((rest[k] < 16 ? '0' : '') + rest[k].toString(16));
    var sep = o.dash === true ? '-' : ':';
    var value = hex.join(sep);
    if (o.upper === true) value = value.toUpperCase();
    return { ok: true, value: value, vendor: vendor, oui: head, localAdmin: local };
  }

  function brandOf(binStr) {
    var CARD_BRANDS = part('cardBrands') || {};
    var best = null;
    var s = String(binStr || '');
    var names = Object.keys(CARD_BRANDS);
    for (var i = 0; i < names.length; i++) {
      var def = CARD_BRANDS[names[i]];
      for (var j = 0; j < def.bins.length; j++) {
        var b = def.bins[j];
        if (s.indexOf(b) === 0 && (!best || b.length > best.bin.length)) {
          best = { key: names[i], bin: b, name: def.name };
        }
      }
    }
    return best;
  }

  function resolveBrand(o) {
    var CARD_BRANDS = part('cardBrands') || {};
    var CARD_ALIAS = part('cardAlias') || {};
    if (o.brand) {
      var k = String(o.brand).toLowerCase().replace(/\s+/g, '');
      var key = CARD_ALIAS[k];
      if (key) return { key: key, name: CARD_BRANDS[key].name, bin: null };
      return null;
    }
    if (o.bin) {
      var found = brandOf(o.bin);
      if (found) return { key: found.key, name: found.name, bin: found.bin };
      return null;
    }
    return { key: 'visa', name: CARD_BRANDS.visa.name, bin: '4' };
  }

  function oneCard(rng, brand, lengthHint, binHint) {
    var CARD_BRANDS = part('cardBrands') || {};
    var def = CARD_BRANDS[brand.key];
    var length = clampInt(lengthHint, 12, 19, def.defaultLength);
    if (def.lengths.indexOf(length) < 0) length = def.lengths[0];
    var bin = binHint || (brand.bin && brand.bin.length < length - 1 ? brand.bin : pick(rng, def.bins));
    while (bin.length > length - 1) bin = bin.slice(0, Math.max(1, bin.length - 1));
    var body = bin + digitStr(rng, length - 1 - bin.length);
    return body + luhnDigit(body);
  }

  function cardNumber(opts) {
    var o = opts || {};
    var rng = rngOf(o.seed);
    var brand = resolveBrand(o);
    if (!brand) return { ok: false, reason: 'unknown-brand' };
    var count = clampInt(o.count, 1, 1000, 1);
    if (count > 1) {
      var seen = Object.create(null);
      var list = [];
      var guard = 0;
      while (list.length < count && guard < count * 40) {
        guard++;
        var v1 = oneCard(rng, brand, o.length, brand.bin);
        if (seen[v1]) continue;
        seen[v1] = 1;
        list.push({ value: v1, brand: brand.name });
      }
      return { ok: true, list: list, brand: brand.name };
    }
    var value = oneCard(rng, brand, o.length, brand.bin);
    var out = {
      ok: true,
      value: value,
      brand: brand.name,
      length: value.length,
      luhn: luhnCheck(value)
    };
    if (o.formatted === true) out.formatted = value.replace(/(\d{4})(?=\d)/g, '$1 ');
    if (o.cvv === true) out.cvv = digitStr(rng, brand.key === 'amex' ? 4 : 3);
    if (o.expiry === true) {
      var y = 2026 + intOf(rng, 6);
      var m = 1 + intOf(rng, 12);
      out.expiry = (m < 10 ? '0' + m : String(m)) + '/' + String(y).slice(2);
    }
    return out;
  }

  var ID_WEIGHTS = [7, 9, 10, 5, 8, 4, 2, 1, 6, 3, 7, 9, 10, 5, 8, 4, 2];
  var ID_CHECK = '10X98765432';

  function idCheckDigit(first17) {
    var sum = 0;
    for (var i = 0; i < 17; i++) sum += (first17.charCodeAt(i) - 48) * ID_WEIGHTS[i];
    return ID_CHECK.charAt(sum % 11);
  }

  function pad2(n) {
    return n < 10 ? '0' + n : String(n);
  }

  function dateStr(y, m, d) {
    return String(y) + pad2(m) + pad2(d);
  }

  function daysInMonth(y, m) {
    return new Date(Date.UTC(y, m, 0)).getUTCDate();
  }

  function parseBirth(birth) {
    if (typeof birth === 'string') {
      var s = birth.replace(/[^0-9]/g, '');
      if (s.length !== 8) return null;
      var y = Number(s.slice(0, 4));
      var m = Number(s.slice(4, 6));
      var d = Number(s.slice(6, 8));
      if (y < 1900 || y > 2100) return null;
      if (m < 1 || m > 12) return null;
      if (d < 1 || d > daysInMonth(y, m)) return null;
      return { y: y, m: m, d: d, text: dateStr(y, m, d) };
    }
    return null;
  }

  function idCard(opts) {
    var o = opts || {};
    var rng = rngOf(o.seed);
    var region = String(o.region || '110101').replace(/[^0-9]/g, '');
    if (region.length !== 6) return { ok: false, reason: 'invalid-region' };
    var regionName = (part('regionMap') || {})[region] || null;
    if (!regionName) return { ok: false, reason: 'unknown-region' };
    var birth;
    if (o.birth) {
      birth = parseBirth(o.birth);
      if (!birth) return { ok: false, reason: 'invalid-birth' };
    } else {
      var span = 63 * 365.25;
      var offset = intOf(rng, Math.floor(span));
      var t = Date.UTC(1960, 0, 1) + offset * 86400000;
      var dt = new Date(t);
      birth = {
        y: dt.getUTCFullYear(),
        m: dt.getUTCMonth() + 1,
        d: dt.getUTCDate(),
        text: dateStr(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate())
      };
    }
    var gender = (o.gender === 'male' || o.gender === 'female') ? o.gender : 'any';
    var odd = gender === 'male' ? true : gender === 'female' ? false : rng() < 0.5;
    var seqHead = digitStr(rng, 2);
    var seqTail = String(intOf(rng, 5) * 2 + (odd ? 1 : 0));
    var seq = seqHead + seqTail;
    var first17 = region + birth.text + seq;
    var value = first17 + idCheckDigit(first17);
    return {
      ok: true,
      value: value,
      parts: {
        region: region,
        regionName: regionName,
        birth: birth.text,
        seq: seq,
        gender: seqTail.charCodeAt(0) % 2 === 1 ? 'male' : 'female',
        check: value.charAt(17)
      }
    };
  }

  function idCardParse(input) {
    var s = String(input === null || input === undefined ? '' : input).trim().toUpperCase();
    if (!/^\d{17}[0-9X]$/.test(s)) return { ok: false, valid: false, reason: 'invalid-format' };
    var region = s.slice(0, 6);
    var birthText = s.slice(6, 14);
    var seq = s.slice(14, 17);
    var birth = parseBirth(birthText);
    if (!birth) return { ok: false, valid: false, reason: 'invalid-birth', region: region };
    var expect = idCheckDigit(s.slice(0, 17));
    var valid = expect === s.charAt(17);
    var out = {
      ok: true,
      region: region,
      regionName: (part('regionMap') || {})[region] || null,
      birth: birthText,
      gender: Number(seq.charAt(2)) % 2 === 1 ? 'male' : 'female',
      seq: seq,
      valid: valid
    };
    if (!valid) out.error = 'checksum';
    return out;
  }

  var USCC_CHARSET = '0123456789ABCDEFGHJKLMNPQRTUWXY';
  var USCC_WEIGHTS = [1, 3, 9, 27, 19, 26, 16, 17, 20, 29, 25, 13, 8, 24, 10, 30, 28];
  var USCC_DEPT = '159Y';
  var USCC_CATEGORY = '1239';

  function usccCheck(first17) {
    var sum = 0;
    for (var i = 0; i < 17; i++) {
      var idx = USCC_CHARSET.indexOf(first17.charAt(i));
      if (idx < 0) return null;
      sum += idx * USCC_WEIGHTS[i];
    }
    var c = 31 - (sum % 31);
    if (c === 31) c = 0;
    return USCC_CHARSET.charAt(c);
  }

  function usccValid(code) {
    var s = String(code === null || code === undefined ? '' : code).trim().toUpperCase();
    if (s.length !== 18) return false;
    var expect = usccCheck(s.slice(0, 17));
    return expect !== null && expect === s.charAt(17);
  }

  function uscc(opts) {
    var o = opts || {};
    var rng = rngOf(o.seed);
    var prefix = String(o.region || '91350100').replace(/[^0-9A-Z]/gi, '').toUpperCase();
    if (prefix.length !== 8 && prefix.length !== 2) return { ok: false, reason: 'invalid-region' };
    var head;
    if (prefix.length === 8) {
      head = prefix;
    } else {
      var city = pick(rng, part('regionKeys') || []).slice(0, 6);
      var dept = USCC_DEPT.indexOf(prefix.charAt(0)) >= 0 ? prefix.charAt(0) : '9';
      var cat = USCC_CATEGORY.indexOf(prefix.charAt(1)) >= 0 ? prefix.charAt(1) : '1';
      head = dept + cat + city;
    }
    if (USCC_DEPT.indexOf(head.charAt(0)) < 0) return { ok: false, reason: 'invalid-dept' };
    if (USCC_CATEGORY.indexOf(head.charAt(1)) < 0) return { ok: false, reason: 'invalid-category' };
    var body = '';
    for (var i = 0; i < 9; i++) body += USCC_CHARSET.charAt(intOf(rng, 31));
    var first17 = head + body;
    var check = usccCheck(first17);
    if (check === null) return { ok: false, reason: 'invalid-charset' };
    var value = first17 + check;
    return {
      ok: true,
      value: value,
      valid: usccValid(value),
      parts: { dept: head.charAt(0), category: head.charAt(1), region: head.slice(2, 8), body: body, check: check }
    };
  }

  function slug(s) {
    return String(s).toLowerCase().replace(/[^a-z0-9]+/g, '.').replace(/^\.|\.$/g, '');
  }

  var ND = null;

  function namesData() {
    if (ND) return ND;
    if (root.SHT && root.SHT.namesData) ND = root.SHT.namesData;
    if (!ND && typeof require === 'function') {
      try { ND = require('./names-data.js'); } catch (e) { ND = null; }
    }
    return ND;
  }

  /* 各家邮箱厂商域名（公开通用域名），按 国内 / 国际 / 临时 分组 */
  var EMAIL_DOMAINS = [
    { id: 'qq', zh: 'QQ 邮箱', domain: 'qq.com', group: '国内', local: 'numeric' },
    { id: 'foxmail', zh: 'Foxmail', domain: 'foxmail.com', group: '国内', local: 'name' },
    { id: '163', zh: '网易 163', domain: '163.com', group: '国内', local: 'name' },
    { id: '126', zh: '网易 126', domain: '126.com', group: '国内', local: 'name' },
    { id: 'yeah', zh: '网易 Yeah', domain: 'yeah.net', group: '国内', local: 'name' },
    { id: 'sina', zh: '新浪邮箱', domain: 'sina.com', group: '国内', local: 'name' },
    { id: 'sohu', zh: '搜狐邮箱', domain: 'sohu.com', group: '国内', local: 'name' },
    { id: 'aliyun', zh: '阿里邮箱', domain: 'aliyun.com', group: '国内', local: 'name' },
    { id: '139', zh: '中国移动 139', domain: '139.com', group: '国内', local: 'numeric' },
    { id: '189', zh: '中国电信 189', domain: '189.cn', group: '国内', local: 'numeric' },
    { id: 'gmail', zh: 'Gmail', domain: 'gmail.com', group: '国际', local: 'name' },
    { id: 'outlook', zh: 'Outlook / Hotmail', domain: 'outlook.com', group: '国际', local: 'name' },
    { id: 'hotmail', zh: 'Hotmail', domain: 'hotmail.com', group: '国际', local: 'name' },
    { id: 'yahoo', zh: 'Yahoo Mail', domain: 'yahoo.com', group: '国际', local: 'name' },
    { id: 'icloud', zh: 'iCloud', domain: 'icloud.com', group: '国际', local: 'name' },
    { id: 'proton', zh: 'Proton Mail', domain: 'proton.me', group: '国际', local: 'name' },
    { id: 'gmx', zh: 'GMX', domain: 'gmx.com', group: '国际', local: 'name' },
    { id: 'yandex', zh: 'Yandex Mail', domain: 'yandex.com', group: '国际', local: 'name' },
    { id: 'aol', zh: 'AOL Mail', domain: 'aol.com', group: '国际', local: 'name' },
    { id: 'zoho', zh: 'Zoho Mail', domain: 'zoho.com', group: '国际', local: 'name' },
    { id: 'mailru', zh: 'Mail.ru', domain: 'mail.ru', group: '国际', local: 'name' },
    { id: 'example', zh: '示例域名', domain: 'example.com', group: '保留', local: 'name' }
  ];

  function emailDomains() {
    return EMAIL_DOMAINS.map(function (d) { return { id: d.id, zh: d.zh, domain: d.domain, group: d.group, local: d.local }; });
  }

  function emailLocal(rng, style, first, last, domain) {
    if (style === 'numeric') {
      /* 纯数字：QQ 邮箱 5–10 位，139/189 用 11 位手机号样式 */
      if (domain === '139.com' || domain === '189.cn') {
        var head = domain === '139.com' ? '139' : '189';
        return head + digitStr(rng, 8);
      }
      return String(100000 + intOf(rng, 900000000)).slice(0, 5 + intOf(rng, 6));
    }
    var styles = [first + '.' + last, first.charAt(0) + last, first + digitStr(rng, 2), first + '_' + last, first + last];
    return pick(rng, styles);
  }

  /* email(opts)
     opts.vendor: 'mixed'（默认，从全部厂商随机）| '国内' | '国际' | 'QQ' 等厂商 id
     opts.domain: 指定自定义域名（优先级高于 vendor）
     opts.domainList: 指定候选域名单（不走内置厂商表） */
  function email(opts) {
    var o = opts || {};
    var rng = rngOf(o.seed);
    var nd = namesData();
    var first = 'user';
    var last = 'mail';
    if (nd && nd.enMale && nd.enMale.length) {
      var pool = o.gender === 'female' ? nd.enFemale : nd.enMale;
      first = String(pick(rng, pool)).toLowerCase();
      last = String(pick(rng, nd.enLast)).toLowerCase();
    }
    var domain = String(o.domain || '').trim();
    var localStyle = 'name';
    if (!domain) {
      var vendors = EMAIL_DOMAINS;
      if (o.vendor && o.vendor !== 'mixed' && o.vendor !== 'all') {
        var v = String(o.vendor).toLowerCase();
        vendors = EMAIL_DOMAINS.filter(function (d) {
          return d.id === v || d.domain === v || d.group === o.vendor || d.zh === o.vendor;
        });
        if (!vendors.length) vendors = EMAIL_DOMAINS;
      }
      var picked = pick(rng, vendors);
      domain = picked.domain;
      localStyle = picked.local;
    }
    if (!/^[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/.test(domain)) return { ok: false, reason: 'invalid-domain' };
    var local = o.local ? slug(o.local) : emailLocal(rng, localStyle, first, last, domain);
    if (!local) local = 'user';
    return { ok: true, value: local + '@' + domain, local: local, domain: domain };
  }

  function ipv4(opts) {
    var o = opts || {};
    var rng = rngOf(o.seed);
    var parts;
    if (o.private === true) {
      var mode = intOf(rng, 3);
      if (mode === 0) parts = [10, intOf(rng, 256), intOf(rng, 256), 1 + intOf(rng, 254)];
      else if (mode === 1) parts = [172, 16 + intOf(rng, 16), intOf(rng, 256), 1 + intOf(rng, 254)];
      else parts = [192, 168, intOf(rng, 256), 1 + intOf(rng, 254)];
    } else {
      var first = 1 + intOf(rng, 223);
      while (first === 10 || first === 127) first = 1 + intOf(rng, 223);
      parts = [first, intOf(rng, 256), intOf(rng, 256), 1 + intOf(rng, 254)];
      if (first === 172) parts[1] = intOf(rng, 16);
      if (first === 192 && parts[1] === 168) parts[1] = 0;
    }
    var v = parts.join('.');
    var isPriv = parts[0] === 10 || (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) || (parts[0] === 192 && parts[1] === 168);
    return { ok: true, value: v, private: isPriv };
  }

  function ipv6(opts) {
    var o = opts || {};
    var rng = rngOf(o.seed);
    var groups = [];
    for (var i = 0; i < 8; i++) groups.push(intOf(rng, 65536).toString(16));
    var full = groups.join(':');
    var compressed = full.replace(/(^|:)0(:0)+(:|$)/, '::');
    if (compressed === full) compressed = full;
    return { ok: true, value: full, compressed: compressed };
  }

  function port(opts) {
    var o = opts || {};
    var rng = rngOf(o.seed);
    var min = o.all === true ? 1 : 1024;
    var value = min + intOf(rng, 65536 - min);
    return { ok: true, value: value };
  }

  function ua(opts) {
    var o = opts || {};
    var rng = rngOf(o.seed);
    return { ok: true, value: pick(rng, part('uaPool') || ['Mozilla/5.0']) };
  }

  function companyEn(opts) {
    var o = opts || {};
    var rng = rngOf(o.seed);
    var a = pick(rng, String(part('companyA') || 'Global').split(' '));
    var b = pick(rng, String(part('companyB') || 'Group').split(' '));
    var c = pick(rng, String(part('companyC') || 'Inc.').split('|'));
    var head = o.style === 'short' ? a + ' ' + b : a + ' ' + b + ' ' + c;
    return { ok: true, value: head };
  }

  function indexOfRegion(idx) {
    var REGION_KEYS = part('regionKeys') || [];
    return REGION_KEYS[((idx % REGION_KEYS.length) + REGION_KEYS.length) % REGION_KEYS.length];
  }

  function provinceOf(code) {
    var PROV_MAP = part('provMap') || {};
    return PROV_MAP[String(code).slice(0, 2)] || null;
  }

  function addressZh(opts) {
    var REGION_KEYS = part('regionKeys') || [];
    var REGION_MAP = part('regionMap') || {};
    var o = opts || {};
    var rng = rngOf(o.seed);
    var code = o.region ? String(o.region) : null;
    var city = o.city ? String(o.city) : null;
    if (!code && city) {
      for (var i = 0; i < REGION_KEYS.length; i++) {
        var k = REGION_KEYS[i];
        var nm = REGION_MAP[k];
        if (nm === city || nm.replace(/[市省]$/, '') === city) { code = k; break; }
      }
      if (!code) return { ok: false, reason: 'unknown-city' };
    }
    if (!code) code = pick(rng, REGION_KEYS);
    if (!REGION_MAP[code]) return { ok: false, reason: 'unknown-region' };
    var prov = provinceOf(code);
    var prefix = prov && prov.indexOf('省') > 0 ? prov : prov || '';
    var cityName = REGION_MAP[code];
    if (prov && /市$/.test(prov)) prefix = '';
    var street = pick(rng, String(part('street') || '人民').split(' ')) + pick(rng, String(part('streetKind') || '路').split(' '));
    var no = 1 + intOf(rng, 999);
    var room = 1 + intOf(rng, 30);
    var value = prefix + cityName + street + no + '号' + room + '栋' + (1 + intOf(rng, 8)) + '0' + (1 + intOf(rng, 9)) + '室';
    return { ok: true, value: value, province: prov, city: cityName, region: code };
  }

  function uuid4(rng) {
    var hex = '0123456789abcdef';
    var out = '';
    for (var i = 0; i < 36; i++) {
      var c = (part('v4Template') || 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx').charAt(i);
      if (c === '-') out += '-';
      else if (c === 'x') out += hex.charAt(intOf(rng, 16));
      else if (c === '4') out += '4';
      else out += '89ab'.charAt(intOf(rng, 4));
    }
    return out;
  }

  function fieldValue(field, rng, i) {
    var REGION_MAP = part('regionMap') || {};
    var REGION_KEYS = part('regionKeys') || [];
    var PROV_MAP = part('provMap') || {};
    var f = String(field);
    switch (f) {
      case 'name': return nameEnOf(rng);
      case 'nameZh': return nameZhOf(rng);
      case 'email': return email({ seed: rng, local: 'user' + i, domain: 'example.com' }).value;
      case 'phone': return '1' + (3 + intOf(rng, 7)) + digitStr(rng, 9);
      case 'ipv4': return ipv4({ seed: rng, private: intOf(rng, 2) === 1 }).value;
      case 'ipv6': return ipv6({ seed: rng }).value;
      case 'mac': return macAddress({ seed: rng }).value;
      case 'uuid': return uuid4(rng);
      case 'idCard': return idCard({ seed: rng }).value;
      case 'uscc': return uscc({ seed: rng }).value;
      case 'card': return cardNumber({ seed: rng, brand: pick(rng, ['visa', 'mastercard', 'unionpay', 'amex', 'jcb', 'diners']) }).value;
      case 'date': return new Date(Date.UTC(2000, 0, 1) + intOf(rng, 9000) * 86400000).toISOString().slice(0, 10);
      case 'int': return intOf(rng, 10000);
      case 'float': return Math.round(rng() * 100000) / 100;
      case 'bool': return rng() < 0.5;
      case 'company': return companyEn({ seed: rng }).value;
      case 'address': return addressZh({ seed: rng }).value;
      case 'city': return REGION_MAP[pick(rng, REGION_KEYS)];
      case 'province': return PROV_MAP[String(pick(rng, REGION_KEYS)).slice(0, 2)] || '';
      default: return '';
    }
  }

  function nameEnOf(rng) {
    var nd = namesData();
    if (!nd || !nd.enMale || !nd.enMale.length) return 'User Example';
    return String(pick(rng, nd.enMale)) + ' ' + String(pick(rng, nd.enLast));
  }

  function nameZhOf(rng) {
    var nd = namesData();
    if (!nd || !nd.surnameSingle) return '张伟';
    var s = nd.surnameSingle.charAt(intOf(rng, nd.surnameSingle.length));
    var g = (nd.givenMale + nd.givenNeutral).split('');
    return s + pick(rng, g);
  }

  function dataset(spec, n, opts) {
    var DATASET_FIELDS = part('datasetFields') || [];
    var o = opts || {};
    var fields = Array.isArray(spec) ? spec.map(function (x) { return String(x); }) : String(spec || '').split(/[,\s]+/).filter(Boolean);
    if (!fields.length) return { ok: false, reason: 'empty-spec' };
    var count = clampInt(n, 1, 5000, 10);
    var unknown = [];
    for (var i = 0; i < fields.length; i++) if (DATASET_FIELDS.indexOf(fields[i]) < 0) unknown.push(fields[i]);
    var rng = rngOf(o.seed);
    var rows = [];
    for (var r = 0; r < count; r++) {
      var row = [];
      for (var c = 0; c < fields.length; c++) row.push(fieldValue(fields[c], rng, r));
      rows.push(row);
    }
    return { ok: true, rows: rows, columns: fields, unknown: unknown };
  }

  var api = {
    macAddress: macAddress,
    luhnCheck: luhnCheck,
    luhnDigit: luhnDigit,
    cardNumber: cardNumber,
    idCard: idCard,
    idCardParse: idCardParse,
    uscc: uscc,
    usccValid: usccValid,
    email: email,
    emailDomains: emailDomains,
    ipv4: ipv4,
    ipv6: ipv6,
    port: port,
    ua: ua,
    companyEn: companyEn,
    addressZh: addressZh,
    dataset: dataset,
    regionList: function () { return (part('regionKeys') || []).slice(); },
    ouiCount: function () { return (part('ouiKeys') || []).length; }
  };

  root.SHT = root.SHT || {};
  root.SHT.random = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);

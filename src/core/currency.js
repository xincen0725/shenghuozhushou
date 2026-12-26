(function (root) {
  'use strict';

  var SHT = root.SHT = root.SHT || {};

  /*
    货币与贵金属换算：只内置货币代码、符号、小数位与重量单位换算系数，不内置任何汇率。
    汇率必须由调用方手动传入，结果仅按传入值计算，不做网络查询也不做缓存。
  */

  var SYMBOLS = {
    CNY: '¥', USD: '$', EUR: '€', JPY: '¥', GBP: '£', HKD: 'HK$', TWD: 'NT$', MOP: 'MOP$',
    KRW: '₩', SGD: 'S$', AUD: 'A$', CAD: 'C$', NZD: 'NZ$', CHF: 'CHF', SEK: 'kr', NOK: 'kr',
    DKK: 'kr', ISK: 'kr', PLN: 'zł', CZK: 'Kč', HUF: 'Ft', RON: 'lei', BGN: 'лв', RSD: 'дин',
    RUB: '₽', UAH: '₴', BYN: 'Br', TRY: '₺', INR: '₹', IDR: 'Rp', MYR: 'RM', PHP: '₱',
    THB: '฿', VND: '₫', AED: 'د.إ', SAR: '﷼', QAR: 'ر.ق', KWD: 'د.ك', BHD: '.د.ب', OMR: 'ر.ع.',
    ILS: '₪', EGP: 'E£', ZAR: 'R', NGN: '₦', KES: 'KSh', BRL: 'R$', MXN: 'MX$', ARS: 'AR$',
    CLP: 'CL$', COP: 'CO$', PEN: 'S/', PKR: '₨', BDT: '৳', LKR: 'Rs', NPR: '₨', UZS: "so'm",
    KZT: '₸', GEL: '₾', AMD: '֏', AZN: '₼', TJS: 'SM', MNT: '₮', KHR: '៛', LAK: '₭',
    MMK: 'K', UYU: '$U', PYG: '₲', CRC: '₡', GTQ: 'Q', HNL: 'L', NIO: 'C$', DOP: 'RD$',
    BOB: 'Bs', GHS: '₵', TZS: 'TSh', UGX: 'USh', ZMW: 'ZK', MZN: 'MT', AOA: 'Kz'
  };

  /* ISO 4217 规定的小数位不是 2 的货币 */
  var ZERO_DEC = {
    BIF: 1, CLP: 1, DJF: 1, GNF: 1, ISK: 1, JPY: 1, KMF: 1, KRW: 1, PYG: 1,
    RWF: 1, UGX: 1, VND: 1, VUV: 1, XAF: 1, XOF: 1, XPF: 1
  };
  var THREE_DEC = { BHD: 1, IQD: 1, JOD: 1, KWD: 1, LYD: 1, OMR: 1, TND: 1 };

  /* 世界模块缺失时的兜底法币名表，覆盖常用币种 */
  var FALLBACK_FIAT = {
    CNY: '人民币', USD: '美元', EUR: '欧元', JPY: '日元', GBP: '英镑', HKD: '港元',
    TWD: '新台币', KRW: '韩元', SGD: '新加坡元', AUD: '澳大利亚元', CAD: '加拿大元',
    NZD: '新西兰元', CHF: '瑞士法郎', SEK: '瑞典克朗', NOK: '挪威克朗', DKK: '丹麦克朗',
    RUB: '俄罗斯卢布', INR: '印度卢比', IDR: '印尼盾', MYR: '马来西亚林吉特',
    THB: '泰铢', VND: '越南盾', PHP: '菲律宾比索', BRL: '巴西雷亚尔', MXN: '墨西哥比索',
    ZAR: '南非兰特', TRY: '土耳其里拉', AED: '阿联酋迪拉姆', SAR: '沙特里亚尔',
    ILS: '以色列新谢克尔', PLN: '波兰兹罗提', CZK: '捷克克朗', HUF: '匈牙利福林'
  };

  var CRYPTO = [
    ['BTC', '比特币', 8], ['ETH', '以太坊', 6], ['USDT', '泰达币', 2], ['USDC', '美元硬币', 2],
    ['BNB', '币安币', 2], ['XRP', '瑞波币', 2], ['SOL', '索拉纳', 2], ['ADA', '艾达币', 2],
    ['DOGE', '狗狗币', 2], ['TRX', '波场', 2], ['TON', 'Toncoin', 2], ['DOT', '波卡', 2],
    ['LTC', '莱特币', 8], ['BCH', '比特币现金', 8], ['AVAX', '雪崩', 2], ['LINK', 'Chainlink', 2],
    ['XLM', '恒星币', 2], ['XMR', '门罗币', 6], ['ZEC', '大零币', 8], ['DAI', '戴', 2]
  ];

  var METALS = [
    ['XAU', '黄金', '金衡盎司', [
      ['999', '足金 999', 0.999], ['24K', '24K 金', 0.9999], ['18K', '18K 金', 0.75],
      ['14K', '14K 金', 0.585], ['12K', '12K 金', 0.5], ['10K', '10K 金', 0.417]
    ]],
    ['XAG', '白银', '金衡盎司', [
      ['999', '足银 999', 0.999], ['925', '925 银', 0.925], ['900', '900 银', 0.9], ['800', '800 银', 0.8]
    ]],
    ['XPT', '铂金', '金衡盎司', [
      ['999', '足铂 999', 0.999], ['950', '950 铂', 0.95], ['900', '900 铂', 0.9]
    ]],
    ['XPD', '钯金', '金衡盎司', [
      ['999', '足钯 999', 0.999], ['950', '950 钯', 0.95], ['500', '500 钯', 0.5]
    ]]
  ];

  var UNITS = [
    { id: 'g', zh: '克', en: 'gram', grams: 1 },
    { id: 'mg', zh: '毫克', en: 'milligram', grams: 0.001 },
    { id: 'kg', zh: '千克', en: 'kilogram', grams: 1000 },
    { id: 't', zh: '吨', en: 'tonne', grams: 1000000 },
    { id: 'oz', zh: '常衡盎司', en: 'ounce', grams: 28.349523125 },
    { id: 'ozt', zh: '金衡盎司', en: 'troy ounce', grams: 31.1034768 },
    { id: 'lb', zh: '磅', en: 'pound', grams: 453.59237 },
    { id: 'ct', zh: '克拉', en: 'carat', grams: 0.2 }
  ];

  function worldOf() {
    if (root.SHT && root.SHT.world && root.SHT.world.currencies) return root.SHT.world;
    try {
      if (typeof require === 'function') return require('./world.js');
    } catch (e) { /* 降级：只用内置法币名表 */ }
    return null;
  }

  var fiatCache = null;
  var indexCache = null;

  function normalizeCode(code) {
    return String(code === null || code === undefined ? '' : code).trim().toUpperCase();
  }

  function buildFiat() {
    if (fiatCache) return fiatCache;
    var w = worldOf();
    var names = w && w.currencies ? w.currencies : FALLBACK_FIAT;
    var list = Object.keys(names).sort().map(function (code) {
      return {
        code: code, kind: 'fiat', zh: names[code],
        symbol: SYMBOLS[code] || code,
        decimals: ZERO_DEC[code] ? 0 : THREE_DEC[code] ? 3 : 2
      };
    });
    fiatCache = list;
    return list;
  }

  function buildIndex() {
    if (indexCache) return indexCache;
    var idx = {};
    buildFiat().forEach(function (item) { idx[item.code] = item; });
    CRYPTO.forEach(function (row) {
      idx[row[0]] = { code: row[0], kind: 'crypto', zh: row[1], symbol: row[0], decimals: row[2] };
    });
    METALS.forEach(function (row) {
      idx[row[0]] = {
        code: row[0], kind: 'metal', zh: row[1], symbol: row[0], decimals: 4,
        ounce: row[2],
        purity: row[3].map(function (p) { return { id: p[0], label: p[1], value: p[2] }; })
      };
    });
    indexCache = idx;
    return idx;
  }

  function list(kind) {
    var idx = buildIndex();
    return Object.keys(idx).sort(function (a, b) {
      var ka = idx[a].kind, kb = idx[b].kind;
      if (ka !== kb) return ['fiat', 'crypto', 'metal'].indexOf(ka) - ['fiat', 'crypto', 'metal'].indexOf(kb);
      return a < b ? -1 : a > b ? 1 : 0;
    }).filter(function (c) { return !kind || idx[c].kind === kind; }).map(function (c) { return idx[c]; });
  }

  function lookup(code) {
    var key = normalizeCode(code);
    if (!key) return null;
    return buildIndex()[key] || null;
  }

  function countriesOf(code) {
    var key = normalizeCode(code);
    var w = worldOf();
    if (!w || !Array.isArray(w.list)) return [];
    return w.list.filter(function (c) { return c.currency === key; }).map(function (c) { return c.zh; });
  }

  function search(q) {
    var needle = String(q === null || q === undefined ? '' : q).trim().toLowerCase();
    var all = list();
    if (!needle) return all;
    return all.filter(function (c) {
      return c.code.toLowerCase().indexOf(needle) >= 0
        || c.zh.toLowerCase().indexOf(needle) >= 0
        || (c.symbol && c.symbol.toLowerCase().indexOf(needle) >= 0);
    });
  }

  function toNumber(text) {
    var s = String(text === null || text === undefined ? '' : text).trim().replace(/,/g, '');
    if (!s) return null;
    var n = Number(s);
    return isFinite(n) ? n : null;
  }

  function groupDigits(intPart) {
    return String(intPart).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }

  function formatMoney(value, code) {
    var item = lookup(code);
    var num = Number(value);
    if (!isFinite(num)) return '';
    var decimals = item ? item.decimals : 2;
    var symbol = item ? item.symbol : normalizeCode(code);
    var fixed = num.toFixed(decimals);
    var neg = fixed.charAt(0) === '-';
    if (neg) fixed = fixed.slice(1);
    var parts = fixed.split('.');
    parts[0] = groupDigits(parts[0]);
    return (neg ? '-' : '') + symbol + ' ' + parts.join('.');
  }

  /* 按手动输入的汇率换算：rate 表示 1 单位 from 折合多少单位 to */
  function convert(amount, fromCode, toCode, rate) {
    var from = lookup(fromCode);
    var to = lookup(toCode);
    if (!from || !to) return { ok: false, reason: 'unknown-currency' };
    var n = toNumber(amount);
    if (n === null || n < 0) return { ok: false, reason: 'bad-amount' };
    var r = toNumber(rate);
    if (r === null || r <= 0) return { ok: false, reason: 'bad-rate' };
    var value = n * r;
    /* 乘积溢出双精度时给出明确理由，不用 Infinity 冒充结果 */
    if (!isFinite(value)) return { ok: false, reason: 'overflow' };
    return {
      ok: true,
      amount: n, from: from.code, to: to.code, rate: r, value: value,
      text: formatMoney(n, from.code) + ' × ' + r + ' = ' + formatMoney(value, to.code),
      valueText: formatMoney(value, to.code),
      fromName: from.zh, toName: to.zh
    };
  }

  function weightUnits() {
    return UNITS.map(function (u) { return { id: u.id, zh: u.zh, en: u.en, grams: u.grams }; });
  }

  function findUnit(id) {
    var key = String(id === null || id === undefined ? '' : id).trim().toLowerCase();
    for (var i = 0; i < UNITS.length; i += 1) {
      if (UNITS[i].id === key || UNITS[i].zh === key) return UNITS[i];
    }
    return null;
  }

  function weightConvert(value, fromId, toId) {
    var from = findUnit(fromId);
    var to = findUnit(toId);
    if (!from || !to) return { ok: false, reason: 'unknown-unit' };
    var v = toNumber(value);
    if (v === null || v < 0) return { ok: false, reason: 'bad-weight' };
    var grams = v * from.grams;
    var out = grams / to.grams;
    if (!isFinite(out) || !isFinite(grams)) return { ok: false, reason: 'overflow' };
    return {
      ok: true,
      value: out,
      grams: grams,
      from: from.id, to: to.id,
      text: v + ' ' + from.zh + ' = ' + formatNumber(out, 6) + ' ' + to.zh
    };
  }

  function formatNumber(n, maxDec) {
    var num = Number(n);
    if (!isFinite(num)) return '';
    var decimals = maxDec === undefined ? 4 : maxDec;
    var fixed = num.toFixed(decimals);
    if (fixed.indexOf('.') >= 0) fixed = fixed.replace(/0+$/, '').replace(/\.$/, '');
    var parts = fixed.split('.');
    parts[0] = groupDigits(parts[0]);
    return parts.join('.');
  }

  /* purity 接受 0–1 的成色小数、带千分号含义的三位整数（999/925）或 18K 这类 K 数写法 */
  function toPurity(p) {
    if (p === undefined || p === null || p === '') return 1;
    var s = String(p).trim().toUpperCase();
    var m = /^(\d+(?:\.\d+)?)\s*K$/.exec(s);
    if (m) {
      var k = Number(m[1]);
      return k > 0 && k <= 24 ? k / 24 : null;
    }
    if (/^\d{3,4}$/.test(s)) {
      var milli = Number(s);
      return milli > 0 && milli <= 1000 ? milli / 1000 : null;
    }
    var v = Number(s);
    if (!isFinite(v) || v <= 0 || v > 1) return null;
    return v;
  }

  /* metalValue：按每金衡盎司 pricePerOunce 报价，折算出 grams 克、成色 purity 的金属价值 */
  function metalValue(grams, pricePerOunce, purity) {
    var g = toNumber(grams);
    if (g === null || g < 0) return { ok: false, reason: 'bad-weight' };
    var price = toNumber(pricePerOunce);
    if (price === null || price <= 0) return { ok: false, reason: 'bad-price' };
    var p = toPurity(purity);
    if (p === null) return { ok: false, reason: 'bad-amount' };
    var pureGrams = g * p;
    var ounces = pureGrams / 31.1034768;
    var value = ounces * price;
    if (!isFinite(value)) return { ok: false, reason: 'overflow' };
    return {
      ok: true,
      grams: g, purity: p, pureGrams: pureGrams, ounces: ounces,
      pricePerOunce: price, value: value,
      text: formatNumber(ounces, 6) + ' ozt × ' + formatNumber(price, 4) + ' = ' + formatNumber(value, 2)
    };
  }

  /* ---------- 加密货币最小单位 ---------- */
  /* 每个币的 base 单位（decimals 位小数）：BTC→satoshi(1e8)、ETH→wei(1e18)、USDT/USDC→微单位(1e6)等。
     只做同一币种内 主单位 ↔ 最小单位 的换算，不涉及任何汇率。 */
  var CRYPTO_BASE = {
    BTC: { id: 'satoshi', zh: '聪', exp: 8 },
    ETH: { id: 'wei', zh: 'Wei', exp: 18 },
    BNB: { id: 'wei', zh: 'Wei', exp: 18 },
    USDT: { id: 'micro', zh: '微 USDT', exp: 6 },
    USDC: { id: 'micro', zh: '微 USDC', exp: 6 },
    XRP: { id: 'drop', zh: 'Drop', exp: 6 },
    SOL: { id: 'lamport', zh: 'Lamport', exp: 9 },
    ADA: { id: 'lovelace', zh: 'Lovelace', exp: 6 },
    DOGE: { id: 'shibe', zh: 'Shibe', exp: 8 },
    TRX: { id: 'sun', zh: 'Sun', exp: 6 },
    TON: { id: 'nanoton', zh: 'Nanoton', exp: 9 },
    DOT: { id: 'planck', zh: 'Planck', exp: 10 },
    LTC: { id: 'litoshi', zh: 'Litoshi', exp: 8 },
    BCH: { id: 'satoshi', zh: '聪', exp: 8 },
    AVAX: { id: 'nAVAX', zh: 'nAVAX', exp: 9 },
    LINK: { id: 'juul', zh: 'Juul', exp: 18 },
    XLM: { id: 'stroop', zh: 'Stroop', exp: 7 },
    XMR: { id: 'piconero', zh: 'Piconero', exp: 12 },
    ZEC: { id: 'zatoshi', zh: 'Zatoshi', exp: 8 },
    DAI: { id: 'wei', zh: 'Wei', exp: 18 }
  };

  function cryptoBase(code) {
    var item = lookup(code);
    if (!item || item.kind !== 'crypto') return null;
    var b = CRYPTO_BASE[item.code] || { id: 'unit', zh: '最小单位', exp: item.decimals };
    return { code: item.code, zh: item.zh, base: b.id, baseZh: b.zh, exp: b.exp };
  }

  /* 精确整数换算：字符串解析成定点数，避开 1.005*1e8 这类浮点误差 */
  function parseScaled(text, exp) {
    var s = String(text === null || text === undefined ? '' : text).trim().replace(/,/g, '');
    if (!s) return null;
    if (!/^\d+(\.\d+)?$/.test(s)) return null;
    var parts = s.split('.');
    var fracFull = parts[1] || '';
    /* 超出最小单位精度的小数若含非零数字则拒绝，避免静默截断出错账 */
    if (fracFull.length > exp && /[^0]/.test(fracFull.slice(exp))) return null;
    var frac = fracFull.slice(0, exp);
    var whole = parts[0].replace(/^0+(?=\d)/, '');
    var mant = (whole + frac).replace(/^0+(?=\d)/, '');
    try {
      var big = BigInt(mant || '0');
      return big * 10n ** BigInt(exp - frac.length);
    } catch (e) {
      return null;
    }
  }

  function scaleText(big, exp) {
    var neg = big < 0n;
    var s = (neg ? -big : big).toString();
    if (exp <= 0) return (neg ? '-' : '') + s;
    while (s.length <= exp) s = '0' + s;
    var i = s.length - exp;
    var intPart = s.slice(0, i);
    var frac = s.slice(i).replace(/0+$/, '');
    return (neg ? '-' : '') + intPart + (frac ? '.' + frac : '');
  }

  function scaledToNumber(big, exp) { return Number(scaleText(big, exp)); }

  /* 科学计数法按十进制定点展开，不走 Number 浮点，避免大数精度丢失与 Infinity→BigInt 崩溃 */
  function parseSciScaled(raw, exp) {
    var m = /^(\d+(?:\.\d*)?|\.\d+)[eE]([+-]?\d+)$/.exec(raw);
    if (!m) return null;
    var mant = m[1];
    var shift = Number(m[2]);
    if (!Number.isInteger(shift) || shift < -1000 || shift > 1000) return null;
    var dot = mant.indexOf('.');
    var frac = dot < 0 ? 0 : mant.length - dot - 1;
    var digits = mant.replace('.', '').replace(/^0+(?=\d)/, '');
    var pointExp = shift - frac + exp;
    if (pointExp < 0) {
      var cut = -pointExp;
      if (digits.slice(-cut).replace(/0/g, '')) return null;
      digits = digits.slice(0, -cut);
    } else if (pointExp > 0) {
      digits += '0'.repeat(pointExp);
    }
    return BigInt(digits || '0');
  }

  function toBase(amount, code) {
    var b = cryptoBase(code);
    if (!b) return { ok: false, reason: 'unknown-currency' };
    var scaled = parseScaled(amount, b.exp);
    if (scaled === null) {
      var raw = String(amount === null || amount === undefined ? '' : amount).trim().replace(/,/g, '');
      if (/^\d+(\.\d+)?$/.test(raw)) return { ok: false, reason: 'bad-amount' };
      scaled = parseSciScaled(raw, b.exp);
      if (scaled === null) return { ok: false, reason: 'bad-amount' };
    }
    if (scaled < 0n) return { ok: false, reason: 'bad-amount' };
    var text = scaleText(scaled, 0).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return { ok: true, code: b.code, base: b.base, baseZh: b.baseZh, exp: b.exp,
      value: scaledToNumber(scaled, 0), text: text + ' ' + b.baseZh };
  }

  function fromBase(amount, code) {
    var b = cryptoBase(code);
    if (!b) return { ok: false, reason: 'unknown-currency' };
    var s = String(amount === null || amount === undefined ? '' : amount).trim().replace(/,/g, '');
    if (!/^\d+$/.test(s)) {
      var n = toNumber(amount);
      if (n === null || n < 0 || Math.floor(n) !== n) return { ok: false, reason: 'bad-amount' };
      s = String(n);
    }
    var big = 0n;
    try { big = BigInt(s); } catch (e) { return { ok: false, reason: 'bad-amount' }; }
    var valueText = scaleText(big, b.exp);
    var num = Number(valueText);
    return { ok: true, code: b.code, base: b.base, baseZh: b.baseZh, exp: b.exp,
      value: num, text: valueText + ' ' + b.code };
  }

  SHT.currency = {
    list: list,
    lookup: lookup,
    search: search,
    countriesOf: countriesOf,
    convert: convert,
    formatMoney: formatMoney,
    formatNumber: formatNumber,
    weightUnits: weightUnits,
    weightConvert: weightConvert,
    toPurity: toPurity,
    metalValue: metalValue,
    cryptoBase: cryptoBase,
    toBase: toBase,
    fromBase: fromBase,
    count: function () { return list().length; }
  };

  if (typeof module === 'object' && module.exports) module.exports = SHT.currency;
})(typeof globalThis !== 'undefined' ? globalThis : this);

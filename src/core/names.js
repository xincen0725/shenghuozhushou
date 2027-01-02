(function (root) {
  'use strict';

  var DATA = null;

  function data() {
    if (DATA) return DATA;
    if (root.SHT && root.SHT.namesData) DATA = root.SHT.namesData;
    if (!DATA && typeof require === 'function') DATA = require('./names-data.js');
    if (!DATA) DATA = { surnameSingle: '', surnameCompound: [], givenMale: '', givenFemale: '', givenNeutral: '', enMale: [], enFemale: [], enLast: [], pinyin: {} };
    return DATA;
  }

  var CONV = null;

  function conv() {
    if (CONV) return CONV;
    if (root.SHT && root.SHT.hanconvData) CONV = root.SHT.hanconvData;
    if (!CONV && typeof require === 'function') CONV = require('./hanconv-data.js');
    if (!CONV) CONV = { toTraditional: {}, toSimplified: {} };
    return CONV;
  }

  function makeRng(seed) {
    var s = (typeof seed === 'number' && isFinite(seed)) ? (Math.floor(seed) >>> 0) : 0;
    if (!s) return function () { return Math.random(); };
    return function () {
      s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }

  function int(rng, n) {
    return Math.floor(rng() * n);
  }

  function pick(rng, list) {
    return list[int(rng, list.length)];
  }

  function digits(rng, n) {
    var s = '';
    for (var i = 0; i < n; i++) s += String(int(rng, 10));
    return s;
  }

  function numOpt(v, def) {
    return (typeof v === 'number' && isFinite(v)) ? v : def;
  }

  function cap(s) {
    return s ? s.charAt(0).toUpperCase() + s.slice(1).toLowerCase() : s;
  }

  function enPools(gender) {
    var d = data();
    if (gender === 'male') return { first: d.enMale, last: d.enLast };
    if (gender === 'female') return { first: d.enFemale, last: d.enLast };
    return { first: d.enMale.concat(d.enFemale), last: d.enLast };
  }

  function personName(rng, pools, middle) {
    var first = pick(rng, pools.first);
    var last = pick(rng, pools.last);
    if (!middle) return first + ' ' + last;
    return first + ' ' + pick(rng, pools.first) + ' ' + last;
  }

  function handleName(rng, pools) {
    var first = pick(rng, pools.first).toLowerCase();
    var last = pick(rng, pools.last).toLowerCase();
    var mode = int(rng, 3);
    if (mode === 0) return first + '.' + last;
    if (mode === 1) return first.charAt(0) + last;
    return first + '_' + last.charAt(0) + '_' + digits(rng, 2);
  }

  function userName(rng, pools) {
    var base = pick(rng, pools.first).toLowerCase();
    var n = 2 + int(rng, 3);
    return base + digits(rng, n);
  }

  function nameEn(opts) {
    var o = opts || {};
    var count = Math.max(1, Math.min(1000, numOpt(o.count, 10)));
    var gender = (o.gender === 'male' || o.gender === 'female') ? o.gender : 'any';
    var style = (o.style === 'handle' || o.style === 'username') ? o.style : 'person';
    var middle = o.middle === true;
    var rng = makeRng(o.seed);
    var pools = enPools(gender);
    if (!pools.first.length || !pools.last.length) return { ok: false, reason: 'data-missing' };
    var seen = Object.create(null);
    var list = [];
    var guard = 0;
    while (list.length < count && guard < count * 40) {
      guard++;
      var v = style === 'handle' ? handleName(rng, pools)
        : style === 'username' ? userName(rng, pools)
          : personName(rng, pools, middle);
      if (seen[v]) continue;
      seen[v] = 1;
      list.push(v);
    }
    return { ok: true, list: list };
  }

  function zhPools(gender) {
    var d = data();
    var single = d.surnameSingle.split('');
    var given;
    if (gender === 'male') given = (d.givenMale + d.givenNeutral).split('');
    else if (gender === 'female') given = (d.givenFemale + d.givenNeutral).split('');
    else given = (d.givenMale + d.givenFemale + d.givenNeutral).split('');
    return { single: single, compound: d.surnameCompound.slice(), given: given };
  }

  function avoidSet(list) {
    var set = Object.create(null);
    if (!list) return set;
    var arr = Array.isArray(list) ? list : String(list).split('');
    for (var i = 0; i < arr.length; i++) {
      var c = String(arr[i]);
      for (var j = 0; j < c.length; j++) set[c.charAt(j)] = 1;
    }
    return set;
  }

  function filterChars(chars, avoid) {
    var out = [];
    for (var i = 0; i < chars.length; i++) if (!avoid[chars[i]]) out.push(chars[i]);
    return out;
  }

  function givenOf(rng, chars, style, fixedMiddle) {
    var n = style === 'two' ? 1 : style === 'three' ? 2 : (rng() < 0.5 ? 1 : 2);
    var out = [];
    if (fixedMiddle && n === 2) out.push(fixedMiddle);
    while (out.length < n) {
      if (!chars.length) return out;
      out.push(pick(rng, chars));
    }
    return out;
  }

  function detectGender(given) {
    var d = data();
    var male = 0;
    var female = 0;
    var neutral = 0;
    for (var i = 0; i < given.length; i++) {
      var c = given.charAt(i);
      if (d.givenNeutral.indexOf(c) >= 0) neutral++;
      else if (d.givenMale.indexOf(c) >= 0) male++;
      else if (d.givenFemale.indexOf(c) >= 0) female++;
    }
    if (male > female) return 'male';
    if (female > male) return 'female';
    return 'any';
  }

  function pinyinOf(hanzi) {
    var map = data().pinyin;
    var s = (hanzi === null || hanzi === undefined) ? '' : String(hanzi);
    var out = [];
    /* 按码位遍历：charAt 会把 emoji 与增补平面汉字拆成两个孤立代理项 */
    var chars = Array.from(s);
    for (var i = 0; i < chars.length; i++) {
      var c = chars[i];
      out.push(map[c] || c);
    }
    return out.join(' ');
  }

  function nameZh(opts) {
    var o = opts || {};
    var count = Math.max(1, Math.min(500, numOpt(o.count, 10)));
    var gender = (o.gender === 'male' || o.gender === 'female') ? o.gender : 'any';
    var style = (o.style === 'two' || o.style === 'three') ? o.style : 'auto';
    var rng = makeRng(o.seed);
    var pools = zhPools(gender);
    var avoid = avoidSet(o.avoidChars);
    var givenChars = filterChars(pools.given, avoid);
    var fixedMiddle = null;
    if (o.fixedMiddle) {
      var fm = String(o.fixedMiddle).charAt(0);
      if (data().pinyin[fm] && !avoid[fm]) fixedMiddle = fm;
    }
    if (!givenChars.length) return { ok: false, reason: 'empty-charset' };
    var seen = Object.create(null);
    var list = [];
    var guard = 0;
    while (list.length < count && guard < count * 60) {
      guard++;
      var surname = o.doubleSurname === true ? pick(rng, pools.compound) : pick(rng, pools.single);
      if (!surname) continue;
      var given = givenOf(rng, givenChars, style, fixedMiddle);
      var name = surname + given.join('');
      if (seen[name]) continue;
      seen[name] = 1;
      var item = {
        name: name,
        surname: surname,
        given: given.join(''),
        gender: gender === 'any' ? detectGender(given.join('')) : gender
      };
      if (o.withPinyin === true) item.pinyin = pinyinOf(name);
      list.push(item);
    }
    return { ok: true, list: list };
  }

  function convert(s, table) {
    var str = (s === null || s === undefined) ? '' : String(s);
    var out = '';
    for (var i = 0; i < str.length; i++) {
      var c = str.charAt(i);
      out += table[c] || c;
    }
    return out;
  }

  function toSimplified(s) {
    return convert(s, conv().toSimplified);
  }

  function toTraditional(s) {
    return convert(s, conv().toTraditional);
  }

  var api = {
    nameEn: nameEn,
    nameZh: nameZh,
    pinyinOf: pinyinOf,
    toSimplified: toSimplified,
    toTraditional: toTraditional
  };

  root.SHT = root.SHT || {};
  root.SHT.names = api;
  root.SHT.nameEn = nameEn;
  root.SHT.nameZh = nameZh;
  root.SHT.pinyinOf = pinyinOf;
  root.SHT.toSimplified = toSimplified;
  root.SHT.toTraditional = toTraditional;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);

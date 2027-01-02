(function (root) {
  'use strict';

  var DATA = null;

  function db() {
    if (DATA) return DATA;
    if (root.SHT && root.SHT.lookupData) DATA = root.SHT.lookupData;
    if (!DATA && typeof require === 'function') DATA = require('./lookup-data.js');
    if (!DATA) {
      DATA = { status: {}, mimeByExt: {}, mimeExts: [], ports: {}, dnsByCode: {}, dnsByName: {}, plate: {}, province: {}, areas: [], tracking: [] };
    }
    return DATA;
  }

  function httpStatus(code) {
    var key = String(code === null || code === undefined ? '' : code).trim();
    if (!/^\d{3}$/.test(key)) return { ok: false, reason: 'invalid-code' };
    var rec = db().status[key];
    if (!rec) return { ok: false, reason: 'not-found', code: Number(key) };
    return { ok: true, code: rec.code, name: rec.name, title: rec.title, desc: rec.desc };
  }

  function normalizeExt(input) {
    var key = String(input === null || input === undefined ? '' : input).trim().toLowerCase();
    if (!key) return '';
    var q = key.indexOf('?');
    if (q >= 0) key = key.slice(0, q);
    var hash = key.indexOf('#');
    if (hash >= 0) key = key.slice(0, hash);
    var slash = key.lastIndexOf('/');
    if (slash >= 0) key = key.slice(slash + 1);
    var dot = key.lastIndexOf('.');
    if (dot >= 0) key = key.slice(dot + 1);
    return key.replace(/^\./, '');
  }

  function mimeOf(ext) {
    var key = normalizeExt(ext);
    if (!key) return { ok: false, reason: 'empty' };
    var rec = db().mimeByExt[key];
    if (!rec) return { ok: false, reason: 'not-found', ext: key };
    return { ok: true, ext: key, mime: rec.mime, desc: rec.desc };
  }

  function mimeLookup(q) {
    var query = String(q === null || q === undefined ? '' : q).trim().toLowerCase();
    if (!query) return { ok: false, reason: 'empty' };
    var d = db();
    var list = [];
    var i;
    if (query.indexOf('/') >= 0) {
      for (i = 0; i < d.mimeExts.length; i++) {
        var e = d.mimeExts[i];
        if (d.mimeByExt[e].mime.toLowerCase() === query) {
          list.push({ ext: e, mime: d.mimeByExt[e].mime, desc: d.mimeByExt[e].desc });
        }
      }
      if (!list.length) return { ok: false, reason: 'not-found', list: [] };
      return { ok: true, list: list, count: list.length };
    }
    var one = mimeOf(query);
    if (one.ok) return { ok: true, list: [one], count: 1 };
    for (i = 0; i < d.mimeExts.length; i++) {
      var k = d.mimeExts[i];
      var rec = d.mimeByExt[k];
      if (k.indexOf(query) === 0 || rec.desc.indexOf(query) >= 0) {
        list.push({ ext: k, mime: rec.mime, desc: rec.desc });
      }
    }
    if (!list.length) return { ok: false, reason: 'not-found', list: [] };
    return { ok: true, list: list, count: list.length };
  }

  function portInfo(p) {
    var key = String(p === null || p === undefined ? '' : p).trim();
    if (!/^\d{1,5}$/.test(key)) return { ok: false, reason: 'invalid-port' };
    var n = Number(key);
    if (n < 1 || n > 65535) return { ok: false, reason: 'invalid-port' };
    var rec = db().ports[String(n)];
    if (!rec) return { ok: false, reason: 'not-found', port: n };
    return { ok: true, port: rec.port, service: rec.service, proto: rec.proto, desc: rec.desc };
  }

  function dnsType(t) {
    var key = String(t === null || t === undefined ? '' : t).trim().toUpperCase();
    if (!key) return { ok: false, reason: 'empty' };
    var d = db();
    var rec = /^\d+$/.test(key) ? d.dnsByCode[key] : d.dnsByName[key];
    if (!rec) return { ok: false, reason: 'not-found' };
    return { ok: true, type: rec.type, code: rec.code, desc: rec.desc };
  }

  function plateRegion(plate) {
    var s = String(plate === null || plate === undefined ? '' : plate).trim().toUpperCase().replace(/\s+/g, '');
    if (!s) return { ok: false, reason: 'empty' };
    var d = db();
    var abbr = s.charAt(0);
    if (!d.province[abbr]) return { ok: false, reason: 'unknown-province' };
    var rest = s.slice(1);
    if (!/^[A-Z]/.test(rest)) return { ok: false, reason: 'missing-city-letter' };
    var letter = rest.charAt(0);
    var map = d.plate[abbr] || {};
    var city = map[letter];
    if (!city) return { ok: false, reason: 'unknown-city-letter', province: d.province[abbr], letter: letter };
    return { ok: true, province: d.province[abbr], city: city, letter: letter, abbr: abbr };
  }

  function areaCode(q) {
    var key = String(q === null || q === undefined ? '' : q).trim();
    if (!key) return { ok: false, reason: 'empty' };
    var d = db();
    var list = [];
    var i;
    if (/^\d+$/.test(key)) {
      var code = key.replace(/^0/, '');
      for (i = 0; i < d.areas.length; i++) {
        if (d.areas[i].code.replace(/^0/, '') === code) list.push({ code: d.areas[i].code, city: d.areas[i].city });
      }
    } else {
      for (i = 0; i < d.areas.length; i++) {
        var nm = d.areas[i].city;
        if (nm === key || nm.indexOf(key) === 0 || key.indexOf(nm) === 0) {
          list.push({ code: d.areas[i].code, city: nm });
        }
      }
    }
    if (!list.length) return { ok: false, reason: 'not-found', list: [] };
    return { ok: true, list: list, count: list.length };
  }

  function carrierByTracking(no) {
    var s = String(no === null || no === undefined ? '' : no).trim().toUpperCase().replace(/[\s-]/g, '');
    if (!s) return { ok: false, reason: 'empty' };
    if (!/^[0-9A-Z]{6,32}$/.test(s)) return { ok: false, reason: 'invalid-format' };
    var rules = db().tracking;
    var hits = [];
    for (var i = 0; i < rules.length; i++) {
      if (rules[i].re.test(s)) hits.push({ carrier: rules[i].carrier, rule: rules[i].source });
    }
    if (!hits.length) return { ok: false, reason: 'not-found' };
    /* 同一单号常同时命中泛规则（^\d{12}$）与带前缀的具体规则。规则串越长约束越具体，
       按长度降序取第一条作为主判，候选列表仍全量返回。 */
    hits.sort(function (a, b) { return b.rule.length - a.rule.length; });
    return { ok: true, carrier: hits[0].carrier, rule: hits[0].rule, candidates: hits };
  }

  var api = {
    httpStatus: httpStatus,
    mimeOf: mimeOf,
    mimeLookup: mimeLookup,
    portInfo: portInfo,
    dnsType: dnsType,
    plateRegion: plateRegion,
    areaCode: areaCode,
    carrierByTracking: carrierByTracking,
    stats: function () {
      var d = db();
      return {
        httpStatus: Object.keys(d.status).length,
        mime: d.mimeExts.length,
        port: Object.keys(d.ports).length,
        dns: Object.keys(d.dnsByCode).length,
        plate: Object.keys(d.plate).length,
        areaCode: d.areas.length,
        tracking: d.tracking.length
      };
    }
  };

  root.SHT = root.SHT || {};
  root.SHT.lookup = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);

(function (root) {
  'use strict';

  var MAX_U32 = 4294967295;
  var db = { meta: null, ranges: [], starts: [] };

  function pick(v) {
    return v === undefined || v === null ? '' : String(v).trim();
  }

  var gbkCache = null;

  function gbkDecoder() {
    if (gbkCache) return gbkCache;
    if (typeof TextDecoder !== 'function') return null;
    var labels = ['gbk', 'gb18030'];
    for (var i = 0; i < labels.length; i++) {
      try {
        gbkCache = new TextDecoder(labels[i]);
        return gbkCache;
      } catch (e) { /* 尝试下一个标签 */ }
    }
    return null;
  }

  function gbkCString(bytes, start) {
    var end = start;
    while (end < bytes.length && bytes[end] !== 0) end += 1;
    var slice = bytes.subarray ? bytes.subarray(start, end) : Array.prototype.slice.call(bytes, start, end);
    var dec = gbkDecoder();
    if (!dec) return { ok: false, reason: 'gbk-decoder-unavailable' };
    var text;
    try {
      text = dec.decode(slice);
    } catch (e) {
      return { ok: false, reason: 'gbk-decode-failed' };
    }
    return { ok: true, text: text, next: end + 1 };
  }

  function u32(bytes, at) {
    return (bytes[at] | (bytes[at + 1] << 8) | (bytes[at + 2] << 16) | (bytes[at + 3] << 24)) >>> 0;
  }

  function u24(bytes, at) {
    return bytes[at] | (bytes[at + 1] << 8) | (bytes[at + 2] << 16);
  }

  function ipToU32(ip) {
    var parts = String(ip).trim().split('.');
    if (parts.length !== 4) return null;
    var n = 0;
    for (var i = 0; i < 4; i++) {
      if (!/^\d{1,3}$/.test(parts[i])) return null;
      var v = Number(parts[i]);
      if (v > 255) return null;
      n = n * 256 + v;
    }
    return n >>> 0;
  }

  function u32ToIp(n) {
    n = n >>> 0;
    return [n >>> 24, (n >>> 16) & 255, (n >>> 8) & 255, n & 255].join('.');
  }

  function cidrOf(s, e) {
    if (!(s <= e)) return '';
    var span = e - s + 1;
    var bits = 32;
    while (bits > 0 && Math.pow(2, 32 - bits) < span) bits -= 1;
    if (Math.pow(2, 32 - bits) === span && s % span === 0) return u32ToIp(s) + '/' + bits;
    return u32ToIp(s) + '-' + u32ToIp(e);
  }

  function normalizeRange(raw) {
    if (!raw || typeof raw !== 'object') return null;
    var s = Number(raw.s);
    var e = raw.e === undefined || raw.e === null || raw.e === '' ? s : Number(raw.e);
    if (!isFinite(s) || !isFinite(e)) return null;
    if (s < 0 || e < 0 || s > MAX_U32 || e > MAX_U32 || s > e) return null;
    return {
      s: s >>> 0,
      e: e >>> 0,
      cc: pick(raw.cc || raw.country || raw.countryCode),
      prov: pick(raw.prov || raw.province),
      city: pick(raw.city),
      isp: pick(raw.isp)
    };
  }

  function reindex(ranges, dropped, metaIn) {
    /* 按起点稳定排序，丢弃重叠区间（保留先导入者），避免二分查找取到任意重叠段 */
    var indexed = ranges.map(function (r, i) { return { r: r, i: i }; });
    indexed.sort(function (a, b) { return a.r.s - b.r.s || a.i - b.i; });
    var clean = [];
    var maxEnd = -1;
    for (var i = 0; i < indexed.length; i += 1) {
      var rec = indexed[i].r;
      if (rec.s <= maxEnd) dropped += 1;
      else { clean.push(rec); maxEnd = rec.e; }
    }
    db.ranges = clean;
    db.starts = clean.map(function (r) { return r.s; });
    var meta = metaIn && typeof metaIn === 'object' ? metaIn : {};
    db.meta = {
      source: pick(meta.source) || '未标注来源',
      updatedAt: pick(meta.updatedAt),
      count: clean.length,
      dropped: dropped,
      format: pick(meta.format) || 'json'
    };
    return { ok: true, meta: db.meta };
  }

  function collect(list) {
    var ranges = [];
    var dropped = 0;
    for (var i = 0; i < list.length; i++) {
      var rec = normalizeRange(list[i]);
      if (rec) ranges.push(rec);
      else dropped += 1;
    }
    return { ranges: ranges, dropped: dropped };
  }

  function normalizeDoc(doc, source) {
    if (typeof doc === 'string') {
      try {
        doc = JSON.parse(doc);
      } catch (e) {
        return { ok: false, reason: 'invalid-json', error: e.message };
      }
    }
    if (!doc || typeof doc !== 'object') return { ok: false, reason: 'invalid-format' };
    var list = Array.isArray(doc) ? doc : Array.isArray(doc.ranges) ? doc.ranges : null;
    if (!list) return { ok: false, reason: 'invalid-format' };
    var got = collect(list);
    var metaIn = Array.isArray(doc) ? { source: source, format: 'json' } : doc.meta;
    if (!Array.isArray(doc) && !(metaIn && typeof metaIn === 'object')) metaIn = { source: source, format: 'json' };
    return reindex(got.ranges, got.dropped, metaIn);
  }

  function splitCsvLine(line) {
    var out = [];
    var cur = '';
    var quoted = false;
    for (var i = 0; i < line.length; i++) {
      var ch = line.charAt(i);
      if (quoted) {
        if (ch === '"' && line.charAt(i + 1) === '"') { cur += '"'; i += 1; }
        else if (ch === '"') quoted = false;
        else cur += ch;
      } else if (ch === '"') quoted = true;
      else if (ch === ',') { out.push(cur); cur = ''; }
      else cur += ch;
    }
    out.push(cur);
    return out;
  }

  function importCsv(text, source) {
    if (typeof text !== 'string') return { ok: false, reason: 'invalid-format' };
    var lines = text.replace(/^\uFEFF/, '').split(/\r\n|\n|\r/);
    var ranges = [];
    var errors = [];
    var seenHeader = false;
    for (var i = 0; i < lines.length; i++) {
      if (!lines[i].trim()) continue;
      var cells = splitCsvLine(lines[i]);
      var sText = pick(cells[0]);
      if (!seenHeader && !/^\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(sText)) {
        seenHeader = true;
        continue;
      }
      seenHeader = true;
      var s = ipToU32(sText);
      var eText = pick(cells[1]);
      var e = eText ? ipToU32(eText) : s;
      if (s === null || e === null || s > e) {
        errors.push({ line: i + 1, msg: 'IP 段起止地址非法' });
        continue;
      }
      ranges.push({
        s: s, e: e, cc: pick(cells[2]), prov: pick(cells[3]),
        city: pick(cells[4]), isp: pick(cells[5])
      });
    }
    var res = reindex(ranges, 0, { source: pick(source) || '本地 CSV 导入', format: 'csv' });
    res.meta.errors = errors.length;
    res.errors = errors;
    return res;
  }

  function redirect(buf, at) {
    var p24 = u24(buf, at);
    if (p24 > 0 && p24 < buf.length) return p24;
    var p32 = u32(buf, at);
    return p32 > 0 && p32 < buf.length ? p32 : -1;
  }

  function readArea(buf, off) {
    if (off <= 0 || off >= buf.length) return { ok: true, text: '' };
    var at = buf[off] === 0x02 ? redirect(buf, off + 1) : off;
    if (at < 0) return { ok: true, text: '' };
    return gbkCString(buf, at);
  }

  function readRecord(buf, off, depth) {
    if (off <= 0 || off >= buf.length || depth > 3) return { ok: false, reason: 'binary-format-unsupported' };
    var at = off;
    if (buf[at] === 0x01) {
      at = redirect(buf, at + 1);
      if (at < 0) return { ok: false, reason: 'binary-format-unsupported' };
      return readRecord(buf, at, depth + 1);
    }
    if (buf[at] === 0x02) {
      var ccOff = redirect(buf, at + 1);
      if (ccOff < 0) return { ok: false, reason: 'binary-format-unsupported' };
      var cc = gbkCString(buf, ccOff);
      if (!cc.ok) return cc;
      var acOff = redirect(buf, at + 4);
      var ac = readArea(buf, acOff);
      if (!ac.ok) return ac;
      return { ok: true, country: cc.text, area: ac.text };
    }
    var country = gbkCString(buf, at);
    if (!country.ok) return country;
    var area = readArea(buf, u24(buf, country.next));
    if (!area.ok) return area;
    return { ok: true, country: country.text, area: area.text };
  }

  function toBytes(src) {
    if (!src) return null;
    if (typeof ArrayBuffer !== 'undefined' && src instanceof ArrayBuffer) return new Uint8Array(src);
    if (typeof ArrayBuffer !== 'undefined' && ArrayBuffer.isView(src)) {
      return new Uint8Array(src.buffer, src.byteOffset || 0, src.byteLength);
    }
    if (typeof src.length === 'number') return src;
    return null;
  }

  function importBinary(src) {
    var buf = toBytes(src);
    if (!buf || buf.length < 16) return { ok: false, reason: 'invalid-bytes' };
    var first = u32(buf, 0);
    var last = u32(buf, 4);
    if (!(first >= 8 && last >= first && last + 7 <= buf.length)) return { ok: false, reason: 'binary-format-unsupported' };
    var count = Math.floor((last - first) / 7) + 1;
    if (count > 4000000) return { ok: false, reason: 'binary-format-unsupported' };
    if (!gbkDecoder()) return { ok: false, reason: 'gbk-decoder-unavailable' };
    var ranges = [];
    var dropped = 0;
    for (var i = 0; i < count; i++) {
      var at = first + i * 7;
      if (at + 7 > buf.length) break;
      var start = u32(buf, at);
      var end = i + 1 < count ? Math.max(start, u32(buf, at + 7) - 1) : start;
      var rec = readRecord(buf, u24(buf, at + 4), 0);
      if (!rec || !rec.ok) { dropped += 1; continue; }
      var seg = splitArea(rec.country, rec.area);
      ranges.push({ s: start, e: end, cc: '', prov: seg.prov, city: seg.city, isp: seg.isp });
    }
    var res = reindex(ranges, dropped, { source: '本地二进制库导入', format: 'binary' });
    if (res.meta.count === 0 && dropped > 0) return { ok: false, reason: 'binary-format-unsupported', dropped: dropped };
    return res;
  }

  var ISP_TOKEN = /(电信|联通|移动|铁通|广电|网通|教育网|宽带|有线|通信|网络)/;
  var CN_NAME = /(省|市|区|县|自治区|特别行政区|中国)/;

  function splitArea(countryText, areaText) {
    var country = pick(countryText);
    var tokens = String(areaText || '').trim().split(/\s+/)
      .filter(function (t) { return t && t !== '-' && t !== 'CZ88.NET'; });
    var ispParts = [];
    var regionParts = [];
    tokens.forEach(function (t) {
      if (ISP_TOKEN.test(t)) ispParts.push(t);
      else regionParts.push(t);
    });
    var prov = '';
    var city = '';
    if (country && country.indexOf('中国') < 0) {
      prov = country;
      city = regionParts[0] || '';
    } else {
      prov = regionParts[0] || '';
      city = regionParts[1] || '';
    }
    var isp = ispParts.join(' ').trim();
    if (!isp && regionParts.length > 2) isp = regionParts.slice(2).join(' ');
    if (!prov && !isp && country && CN_NAME.test(country)) prov = country;
    return { prov: prov, city: city, isp: isp };
  }

  function findSlot(n) {
    var starts = db.starts;
    var lo = 0;
    var hi = starts.length - 1;
    while (lo <= hi) {
      var mid = (lo + hi) >> 1;
      if (starts[mid] <= n) lo = mid + 1;
      else hi = mid - 1;
    }
    return hi;
  }

  function isEmpty() {
    return !db.meta || !db.ranges.length;
  }

  var V6_META = { source: '公开注册表（IANA/RIR 主要段）', updatedAt: '2024-11' };

  function netcalcApi() {
    if (root.SHT && root.SHT.netcalc && typeof root.SHT.netcalc.ipv6Classify === 'function') return root.SHT.netcalc;
    try {
      if (typeof require === 'function') return require('./netcalc.js');
    } catch (e) { /* 降级：netcalc 未加载 */ }
    return null;
  }

  function lookupV6(text) {
    var nc = netcalcApi();
    if (!nc) return { input: text, ok: false, reason: 'not-loaded' };
    var info = nc.ipv6Classify(text);
    if (!info || !info.ok) return { input: text, ok: false, reason: 'invalid-ip' };
    return {
      input: text,
      ok: true,
      ip: info.ip,
      family: 'ipv6',
      country: info.label,
      province: '—',
      city: '—',
      isp: '—',
      cidr: info.cidr,
      kind: info.kind,
      meta: { source: V6_META.source, updatedAt: V6_META.updatedAt }
    };
  }

  function lookupOne(input) {
    var text = String(input === undefined || input === null ? '' : input).trim();
    var miss = { input: text, ok: false, reason: 'invalid-ip' };
    if (!text) return miss;
    if (text.indexOf(':') >= 0) return lookupV6(text);
    var n = ipToU32(text);
    if (n === null) return miss;
    if (isEmpty()) return { input: text, ok: false, reason: 'db-missing' };
    var idx = findSlot(n);
    if (idx < 0) return { input: text, ok: false, reason: 'not-found', meta: db.meta };
    var rec = db.ranges[idx];
    if (n > rec.e) return { input: text, ok: false, reason: 'not-found', meta: db.meta };
    return {
      input: text,
      ok: true,
      ip: u32ToIp(n),
      country: rec.cc,
      province: rec.prov,
      city: rec.city,
      isp: rec.isp,
      cidr: cidrOf(rec.s, rec.e),
      meta: db.meta
    };
  }

  function lookup(ip) {
    return Promise.resolve().then(function () { return lookupOne(ip); });
  }

  function batch(text) {
    return Promise.resolve().then(function () {
      var inputs = String(text === undefined || text === null ? '' : text)
        .split(/[\s,;，；、|]+/)
        .filter(function (s) { return s.length > 0; });
      var rows = inputs.map(lookupOne);
      var hit = rows.filter(function (r) { return r.ok; }).length;
      return { ok: true, rows: rows, summary: { total: rows.length, hit: hit, miss: rows.length - hit }, meta: db.meta };
    });
  }

  function matches(rec, probe) {
    if (probe.cc && rec.cc !== probe.cc) return false;
    if (probe.province && rec.prov.indexOf(probe.province) < 0) return false;
    if (probe.city && rec.city.indexOf(probe.city) < 0) return false;
    if (probe.isp) {
      var want = probe.isp.toLowerCase();
      if (rec.isp.toLowerCase().indexOf(want) < 0) return false;
    }
    return true;
  }

  function search(query) {
    return Promise.resolve().then(function () {
      var q = query || {};
      var probe = { cc: pick(q.cc).toUpperCase(), province: pick(q.province), city: pick(q.city), isp: pick(q.isp) };
      if (isEmpty()) return { ok: true, total: 0, page: 1, size: 20, rows: [], meta: db.meta };
      var hit = db.ranges.filter(function (rec) { return matches(rec, probe); });
      var page = Math.max(1, parseInt(q.page, 10) || 1);
      var size = Math.min(500, Math.max(1, parseInt(q.size, 10) || 20));
      var rows = hit.slice((page - 1) * size, page * size).map(function (rec) {
        return {
          start: u32ToIp(rec.s),
          end: u32ToIp(rec.e),
          cc: rec.cc,
          province: rec.prov,
          city: rec.city,
          isp: rec.isp
        };
      });
      return { ok: true, total: hit.length, page: page, size: size, rows: rows, meta: db.meta };
    });
  }

  /* 库内国家/地区分布（供筛选下拉使用）：返回 [{cc, count}]，按数量降序 */
  function countries() {
    return Promise.resolve().then(function () {
      if (isEmpty()) return { ok: true, list: [], meta: db.meta };
      var count = Object.create(null);
      for (var i = 0; i < db.ranges.length; i += 1) {
        var cc = db.ranges[i].cc || '';
        count[cc] = (count[cc] || 0) + 1;
      }
      var list = Object.keys(count).map(function (k) { return { cc: k, count: count[k] }; });
      list.sort(function (a, b) { return b.count - a.count || (a.cc < b.cc ? -1 : 1); });
      return { ok: true, list: list, meta: db.meta };
    });
  }

  function fromText(input) {
    var s = input.replace(/^\uFEFF/, '').trim();
    if (!s) return { ok: false, reason: 'no-source' };
    if (s.charAt(0) === '{' || s.charAt(0) === '[') return normalizeDoc(s);
    if (/[\r\n]/.test(s) && s.indexOf(',') >= 0) return importCsv(s);
    return { ok: false, reason: 'invalid-format' };
  }

  function fromObject(input) {
    if (input instanceof ArrayBuffer) return importBinary(input);
    if (typeof ArrayBuffer !== 'undefined' && ArrayBuffer.isView(input)) return importBinary(input);
    if (typeof input.bytes === 'string' || Array.isArray(input.bytes)) return importBinary(input.bytes);
    if (typeof input.binary === 'string' || Array.isArray(input.binary)) return importBinary(input.binary);
    if (typeof input.text === 'string') return fromText(input.text);
    if (Array.isArray(input) || Array.isArray(input.ranges)) return normalizeDoc(input, input.source);
    return { ok: false, reason: 'invalid-format' };
  }

  function load(src) {
    return Promise.resolve(src).then(function (input) {
      if (typeof input === 'function') return load(input());
      if (input === undefined || input === null) return { ok: false, reason: 'no-source' };
      if (typeof input === 'string') return fromText(input);
      if (typeof input === 'object') return fromObject(input);
      return { ok: false, reason: 'invalid-format' };
    });
  }

  function meta() {
    return db.meta ? JSON.parse(JSON.stringify(db.meta)) : null;
  }

  function exportDoc() {
    return {
      meta: db.meta ? JSON.parse(JSON.stringify(db.meta)) : { source: '未导入（空库）', updatedAt: '', count: 0 },
      ranges: db.ranges.map(function (r) {
        return { s: r.s, e: r.e, cc: r.cc, prov: r.prov, city: r.city, isp: r.isp };
      })
    };
  }

  /* 构建时内联的归属库按需解压。数据量大，打开页面时不解，首次查询才付出解压代价。
     用户显式清空后置 suppressed，避免下次查询又把内联数据解回来，让清空形同无效。 */
  var inlineTried = false;
  var inlineSuppressed = false;

  function ensureInline() {
    if (inlineTried || inlineSuppressed) return;
    inlineTried = true;
    if (db.ranges.length) return;
    var box = root.SHT && root.SHT.inlinePacked;
    if (!box) return;
    var blob = box.ipv4;
    if (typeof blob !== 'string' || !blob) return;
    /* 归属库存的是紧凑二进制块，直接解成记录数组，跳过 JSON.parse 七十多兆文本 */
    var ranges = (root.SHT.bin && typeof root.SHT.bin.decodeRanges === 'function')
      ? root.SHT.bin.decodeRanges(blob) : null;
    if (ranges && ranges.length) {
      var metaIn = (root.SHT.inlineMeta && root.SHT.inlineMeta.ipv4) || {};
      reindex(ranges, 0, {
        source: metaIn.source || '内联数据',
        updatedAt: metaIn.updatedAt || '',
        format: 'inline-bin'
      });
      return;
    }
    /* 兼容旧产物：压缩的契约 JSON */
    if (!root.SHT.pack || typeof root.SHT.pack.unpack !== 'function') return;
    try {
      normalizeDoc(root.SHT.pack.unpack(blob));
    } catch (e) { /* 解压失败时保持空库，页面显示库内无记录 */ }
  }

  function drop() {
    db.ranges = [];
    db.starts = [];
    db.meta = null;
    inlineSuppressed = true;
    return Promise.resolve({ ok: true });
  }

  function hasV4Token(text) {
    var list = String(text === undefined || text === null ? '' : text).split(/[\s,;，；、|]+/);
    for (var i = 0; i < list.length; i++) {
      if (list[i] && list[i].indexOf(':') < 0) return true;
    }
    return false;
  }

  var ipdb = {
    load: load,
    lookup: function (ip) {
      if (String(ip === undefined || ip === null ? '' : ip).indexOf(':') < 0) ensureInline();
      return lookup(ip);
    },
    batch: function (text) { if (hasV4Token(text)) ensureInline(); return batch(text); },
    search: function (q) { ensureInline(); return search(q); },
    countries: function () { ensureInline(); return countries(); },
    importJson: function (text) { return normalizeDoc(text); },
    importCsv: importCsv,
    importBinary: importBinary,
    meta: function () { ensureInline(); return meta(); },
    exportDoc: exportDoc,
    drop: drop,
    ipToU32: ipToU32,
    u32ToIp: u32ToIp
  };

  root.SHT = root.SHT || {};
  root.SHT.ipdb = ipdb;
  if (typeof module === 'object' && module.exports) module.exports = ipdb;
})(typeof globalThis !== 'undefined' ? globalThis : this);

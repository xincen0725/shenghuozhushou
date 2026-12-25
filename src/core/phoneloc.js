(function (root) {
  'use strict';

  var TYPES = ['mobile', 'virtual', 'iot', 'landline', 'unknown'];
  var NOTE = '携号转网后归属可能已变更';
  var MIN_SEG = 3;
  var MAX_SEG = 7;

  var db = { meta: null, map: new Map(), lengths: [], segCount: 0 };

  function pick(v) {
    return v === undefined || v === null ? '' : String(v).trim();
  }

  function digitsOf(v) {
    return String(v === undefined || v === null ? '' : v).replace(/[\s-]/g, '');
  }

  function validMsisdn(text) {
    return /^1\d{10}$/.test(text);
  }

  function normalizeType(v) {
    var t = pick(v).toLowerCase();
    return TYPES.indexOf(t) >= 0 ? t : 'unknown';
  }

  function normalizeSeg(raw) {
    if (!raw || typeof raw !== 'object') return null;
    var seg = digitsOf(raw.seg);
    if (!/^\d+$/.test(seg) || seg.length < MIN_SEG || seg.length > MAX_SEG) return null;
    return {
      seg: seg,
      prov: pick(raw.prov || raw.province),
      city: pick(raw.city),
      carrier: pick(raw.carrier || raw.isp),
      areaCode: pick(raw.areaCode),
      type: normalizeType(raw.type)
    };
  }

  function buildMap(segs) {
    var map = new Map();
    var dropped = 0;
    for (var i = 0; i < segs.length; i++) {
      var rec = normalizeSeg(segs[i]);
      if (!rec) { dropped += 1; continue; }
      if (map.has(rec.seg)) { dropped += 1; continue; }
      map.set(rec.seg, rec);
    }
    var lengths = Array.from(new Set(Array.from(map.keys()).map(function (k) { return k.length; })))
      .sort(function (a, b) { return b - a; });
    db.map = map;
    db.lengths = lengths;
    db.segCount = map.size;
    return dropped;
  }

  function setMeta(metaIn, source, dropped, format) {
    var meta = metaIn && typeof metaIn === 'object' ? metaIn : {};
    db.meta = {
      source: pick(meta.source) || pick(source) || '未标注来源',
      updatedAt: pick(meta.updatedAt),
      count: db.segCount,
      dropped: dropped,
      format: pick(meta.format) || format || 'json'
    };
    return { ok: true, meta: db.meta };
  }

  function normalizeDoc(doc, source) {
    if (typeof doc === 'string') {
      try {
        doc = JSON.parse(doc.replace(/^\uFEFF/, ''));
      } catch (e) {
        return { ok: false, reason: 'invalid-json', error: e.message };
      }
    }
    if (!doc || typeof doc !== 'object') return { ok: false, reason: 'invalid-format' };
    var list = Array.isArray(doc) ? doc : Array.isArray(doc.segs) ? doc.segs : null;
    if (!list) return { ok: false, reason: 'invalid-format' };
    var dropped = buildMap(list);
    return setMeta(Array.isArray(doc) ? null : doc.meta, source, dropped, 'json');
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
    var segs = [];
    var errors = [];
    var seenHeader = false;
    for (var i = 0; i < lines.length; i++) {
      if (!lines[i].trim()) continue;
      var cells = splitCsvLine(lines[i]);
      var seg = pick(cells[0]);
      if (!seenHeader && !/^\d+$/.test(seg)) { seenHeader = true; continue; }
      seenHeader = true;
      if (!/^\d{3,7}$/.test(seg)) {
        errors.push({ line: i + 1, msg: '号段须为 3-7 位数字' });
        continue;
      }
      segs.push({
        seg: seg, prov: pick(cells[1]), city: pick(cells[2]),
        carrier: pick(cells[3]), areaCode: pick(cells[4]), type: pick(cells[5])
      });
    }
    var dropped = buildMap(segs);
    var res = setMeta(null, pick(source) || '本地 CSV 导入', dropped, 'csv');
    res.meta.errors = errors.length;
    res.errors = errors;
    return res;
  }

  function isEmpty() {
    return !db.meta || db.segCount === 0;
  }

  function findSeg(msisdn) {
    var lens = db.lengths;
    for (var i = 0; i < lens.length; i++) {
      var prefix = msisdn.slice(0, lens[i]);
      var rec = db.map.get(prefix);
      if (rec) return rec;
    }
    return null;
  }

  function lookupOne(input) {
    var text = digitsOf(input);
    if (!validMsisdn(text)) return { input: text, ok: false, reason: 'invalid-phone', note: NOTE };
    if (isEmpty()) return { input: text, ok: false, reason: 'db-missing', note: NOTE };
    var rec = findSeg(text);
    if (!rec) return { input: text, ok: false, reason: 'not-found', meta: db.meta, note: NOTE };
    return {
      input: text,
      ok: true,
      msisdn: text,
      seg: rec.seg,
      province: rec.prov,
      city: rec.city,
      carrier: rec.carrier,
      areaCode: rec.areaCode,
      type: rec.type,
      note: NOTE,
      meta: db.meta
    };
  }

  function lookup(msisdn) {
    return Promise.resolve().then(function () { return lookupOne(msisdn); });
  }

  function batch(text) {
    return Promise.resolve().then(function () {
      var inputs = String(text === undefined || text === null ? '' : text)
        .split(/[\s,;，；、|]+/)
        .filter(function (s) { return s.length > 0; });
      var rows = inputs.map(lookupOne);
      var hit = rows.filter(function (r) { return r.ok; }).length;
      var invalid = rows.filter(function (r) { return r.reason === 'invalid-phone'; }).length;
      return {
        ok: true,
        rows: rows,
        summary: { total: rows.length, hit: hit, miss: rows.length - hit, invalid: invalid },
        meta: db.meta
      };
    });
  }

  function matches(rec, probe) {
    if (probe.province && rec.prov.indexOf(probe.province) < 0) return false;
    if (probe.city && rec.city.indexOf(probe.city) < 0) return false;
    if (probe.carrier && rec.carrier.indexOf(probe.carrier) < 0) return false;
    if (probe.type && rec.type !== probe.type) return false;
    if (probe.seg && rec.seg.indexOf(probe.seg) !== 0) return false;
    return true;
  }

  function search(query) {
    return Promise.resolve().then(function () {
      var q = query || {};
      var probe = {
        province: pick(q.province),
        city: pick(q.city),
        carrier: pick(q.carrier),
        type: pick(q.type).toLowerCase(),
        seg: digitsOf(q.seg)
      };
      if (probe.type && TYPES.indexOf(probe.type) < 0) return { ok: false, reason: 'invalid-type' };
      if (isEmpty()) return { ok: true, total: 0, page: 1, size: 20, rows: [], meta: db.meta };
      var hit = Array.from(db.map.values()).filter(function (rec) { return matches(rec, probe); });
      hit.sort(function (a, b) { return a.seg < b.seg ? -1 : a.seg > b.seg ? 1 : 0; });
      var page = Math.max(1, parseInt(q.page, 10) || 1);
      var size = Math.min(500, Math.max(1, parseInt(q.size, 10) || 20));
      var rows = hit.slice((page - 1) * size, page * size).map(function (rec) {
        return {
          seg: rec.seg, province: rec.prov, city: rec.city,
          carrier: rec.carrier, areaCode: rec.areaCode, type: rec.type, note: NOTE
        };
      });
      return { ok: true, total: hit.length, page: page, size: size, rows: rows, meta: db.meta };
    });
  }

  function fromText(input) {
    var s = input.replace(/^\uFEFF/, '').trim();
    if (!s) return { ok: false, reason: 'no-source' };
    if (s.charAt(0) === '{' || s.charAt(0) === '[') return normalizeDoc(s);
    return { ok: false, reason: 'invalid-format' };
  }

  function load(src) {
    return Promise.resolve(src).then(function (input) {
      if (typeof input === 'function') return load(input());
      if (input === undefined || input === null) return { ok: false, reason: 'no-source' };
      if (typeof input === 'string') return fromText(input);
      if (typeof input === 'object') {
        if (typeof input.csv === 'string') return importCsv(input.csv, input.source);
        if (typeof input.text === 'string') return fromText(input.text);
        if (Array.isArray(input) || Array.isArray(input.segs)) return normalizeDoc(input, input.source);
      }
      return { ok: false, reason: 'invalid-format' };
    });
  }

  function meta() {
    return db.meta ? JSON.parse(JSON.stringify(db.meta)) : null;
  }

  function exportDoc() {
    return {
      meta: db.meta ? JSON.parse(JSON.stringify(db.meta)) : { source: '未导入（空库）', updatedAt: '', count: 0 },
      segs: Array.from(db.map.values()).map(function (r) {
        return { seg: r.seg, prov: r.prov, city: r.city, carrier: r.carrier, areaCode: r.areaCode, type: r.type };
      })
    };
  }

  function drop() {
    db.map = new Map();
    db.lengths = [];
    db.segCount = 0;
    db.meta = null;
    inlineSuppressed = true;
    return Promise.resolve({ ok: true });
  }

  /* 构建时内联的号段库按需解压。首次查询才付出解压代价，打开页面不解。
     用户显式清空后置 suppressed，避免下次查询又解回内联数据。 */
  var inlineTried = false;
  var inlineSuppressed = false;

  function ensureInline() {
    if (inlineTried || inlineSuppressed) return;
    inlineTried = true;
    if (db.segCount) return;
    var box = root.SHT && root.SHT.inlinePacked;
    if (!box) return;
    var blob = box.phone;
    if (typeof blob !== 'string' || !blob) return;
    /* 归属库存的是紧凑二进制块，直接解成记录数组，跳过 JSON.parse 七十多兆文本 */
    var segs = (root.SHT.bin && typeof root.SHT.bin.decodeSegs === 'function')
      ? root.SHT.bin.decodeSegs(blob) : null;
    if (segs && segs.length) {
      var dropped = buildMap(segs);
      var metaIn = (root.SHT.inlineMeta && root.SHT.inlineMeta.phone) || {};
      setMeta(metaIn, '内联数据', dropped || 0, 'inline-bin');
      return;
    }
    /* 兼容旧产物：压缩的契约 JSON */
    if (!root.SHT.pack || typeof root.SHT.pack.unpack !== 'function') return;
    try {
      normalizeDoc(root.SHT.pack.unpack(blob), '内联号段库');
    } catch (e) { /* 解压失败时保持空库，页面显示库内无记录 */ }
  }

  var phoneloc = {
    load: load,
    lookup: function (msisdn) { ensureInline(); return lookup(msisdn); },
    batch: function (text) { ensureInline(); return batch(text); },
    search: function (q) { ensureInline(); return search(q); },
    importJson: normalizeDoc,
    importCsv: importCsv,
    meta: function () { ensureInline(); return meta(); },
    exportDoc: exportDoc,
    drop: drop,
    TYPES: TYPES.slice(),
    NOTE: NOTE
  };

  root.SHT = root.SHT || {};
  root.SHT.phoneloc = phoneloc;
  if (typeof module === 'object' && module.exports) module.exports = phoneloc;
})(typeof globalThis !== 'undefined' ? globalThis : this);

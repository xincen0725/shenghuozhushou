(function (root) {
  'use strict';

  var KINDS = ['biz', 'site'];
  var FIELDS = {
    biz: ['name', 'category', 'region', 'city', 'phone', 'address', 'tags', 'desc'],
    site: ['name', 'category', 'region', 'url', 'tags', 'desc']
  };
  var store = { biz: null, site: null };
  var builtin = { biz: null, site: null };
  var dropped = { biz: false, site: false };

  function pick(v) {
    return v === undefined || v === null ? '' : String(v).trim();
  }

  function lower(v) {
    return pick(v).toLowerCase();
  }

  function isKind(kind) {
    return KINDS.indexOf(kind) >= 0;
  }

  function normTags(v) {
    if (Array.isArray(v)) {
      return v.map(function (t) { return pick(t); }).filter(function (t) { return t.length > 0; });
    }
    var text = pick(v);
    if (!text) return [];
    return text.split(/[|;；、,，]/).map(function (t) { return t.trim(); })
      .filter(function (t) { return t.length > 0; });
  }

  function normalizeItem(raw, kind) {
    if (!raw || typeof raw !== 'object') return null;
    var name = pick(raw.name);
    if (!name) return null;
    var item = {
      name: name, category: pick(raw.category), region: pick(raw.region),
      tags: normTags(raw.tags), desc: pick(raw.desc)
    };
    if (kind === 'biz') {
      item.city = pick(raw.city);
      item.phone = pick(raw.phone);
      item.address = pick(raw.address);
    } else {
      item.url = pick(raw.url);
    }
    item.id = pick(raw.id) || '';
    return item;
  }

  function isUrl(v) {
    return /^([a-z][a-z0-9+.\-]*:)?\/\/\S+$/i.test(v);
  }

  function collect(list, kind) {
    var items = [];
    var errors = [];
    for (var i = 0; i < list.length; i++) {
      var item = normalizeItem(list[i], kind);
      if (!item) {
        errors.push({ line: i + 1, msg: '名称缺失' });
        continue;
      }
      if (kind === 'site' && !isUrl(item.url)) {
        errors.push({ line: i + 1, msg: '网址缺失或非法' });
        continue;
      }
      items.push(item);
    }
    return { items: items, errors: errors };
  }

  function assignIds(items, kind) {
    var prefix = kind === 'biz' ? 'b' : 's';
    var used = new Set();
    var seq = 0;
    items.forEach(function (it) {
      if (!it.id) return;
      /* 导入数据中的重复 id 重新分配，避免导出再导入产生重复主键 */
      if (used.has(it.id)) {
        var candidate;
        do {
          seq += 1;
          candidate = prefix + String(seq).padStart(4, '0');
        } while (used.has(candidate));
        used.add(candidate);
        it.id = candidate;
      } else used.add(it.id);
    });
    items.forEach(function (it) {
      if (it.id) return;
      var candidate;
      do {
        seq += 1;
        candidate = prefix + String(seq).padStart(4, '0');
      } while (used.has(candidate));
      used.add(candidate);
      it.id = candidate;
    });
    return items;
  }

  function toDoc(items, meta, kind) {
    return {
      meta: {
        source: pick(meta && meta.source),
        updatedAt: pick(meta && meta.updatedAt),
        count: items.length,
        kind: kind
      },
      items: items
    };
  }

  function setStore(kind, items, meta) {
    var doc = toDoc(items, meta, kind);
    store[kind] = doc;
    dropped[kind] = false;
    return { ok: true, meta: doc.meta };
  }

  function readSeedFile(kind) {
    if (typeof require !== 'function') return null;
    try {
      var fs = require('fs');
      var path = require('path');
      var file = path.join(__dirname, '..', '..', 'data', 'yellow-' + kind + '.json');
      if (!fs.existsSync(file)) return null;
      return JSON.parse(String(fs.readFileSync(file, 'utf8')).replace(/^\uFEFF/, ''));
    } catch (e) {
      return null;
    }
  }

  function inlineDoc(kind) {
    var packed = root.SHT && root.SHT.inlinePacked;
    if (packed) {
      var blob = packed['yellow-' + kind] || packed['data/yellow-' + kind + '.json'];
      if (typeof blob === 'string' && root.SHT.pack && typeof root.SHT.pack.unpack === 'function') {
        try { return safeParse(root.SHT.pack.unpack(blob)); } catch (e) { return null; }
      }
    }
    var store = root.SHT && root.SHT.inlineData;
    if (!store) return null;
    var doc = store['yellow-' + kind] || store['data/yellow-' + kind + '.json'];
    return typeof doc === 'string' ? safeParse(doc) : doc;
  }

  function resolveSeed(kind) {
    if (builtin[kind]) return builtin[kind];
    return inlineDoc(kind) || readSeedFile(kind);
  }

  function safeParse(text) {
    try {
      return JSON.parse(String(text).replace(/^\uFEFF/, ''));
    } catch (e) {
      return null;
    }
  }

  function register(kind, doc) {
    if (!isKind(kind)) return { ok: false, reason: 'invalid-kind' };
    var parsed = typeof doc === 'string' ? safeParse(doc) : doc;
    if (!parsed) return { ok: false, reason: 'invalid-json' };
    builtin[kind] = parsed;
    /* store 可能已被 ensure 用旧 seed 填充，注册新数据后必须同步覆盖，
       否则后续查询会继续读到旧数据。 */
    var res = importDoc(kind, parsed);
    if (!res.ok) return res;
    return { ok: true };
  }

  function importDoc(kind, parsed) {
    var list = Array.isArray(parsed) ? parsed : parsed && Array.isArray(parsed.items) ? parsed.items : null;
    if (!list) return { ok: false, reason: 'invalid-format' };
    var got = collect(list, kind);
    assignIds(got.items, kind);
    var meta = Array.isArray(parsed) ? {} : parsed.meta;
    if (!meta || typeof meta !== 'object') meta = {};
    var res = setStore(kind, got.items, meta);
    return {
      ok: true,
      added: got.items.length,
      skipped: got.errors.length,
      errors: got.errors,
      meta: res.meta,
      reason: got.items.length ? undefined : 'no-valid-rows'
    };
  }

  function importJson(kind, text) {
    return Promise.resolve().then(function () {
      if (!isKind(kind)) return { ok: false, reason: 'invalid-kind' };
      var parsed = typeof text === 'string' ? safeParse(text) : text;
      if (!parsed) return { ok: false, reason: 'invalid-json' };
      return importDoc(kind, parsed);
    });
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

  function headerIndex(header, kind) {
    var idx = {};
    var wanted = FIELDS[kind];
    header.forEach(function (cell, i) {
      var key = lower(cell).replace(/^\uFEFF/, '');
      var alias = wanted.filter(function (f) { return f === key; });
      if (alias.length) idx[alias[0]] = i;
    });
    return idx;
  }

  function rowToRaw(cells, idx, kind) {
    var raw = {};
    FIELDS[kind].forEach(function (f) {
      if (idx[f] === undefined) return;
      raw[f] = cells[idx[f]] === undefined ? '' : cells[idx[f]];
    });
    return raw;
  }

  /* RFC 4180：引号字段内允许换行与转义双引号，按逻辑记录切分并记录起始物理行号 */
  function splitCsvRecords(text) {
    var recs = [];
    var cur = '';
    var quoted = false;
    var line = 1;
    var start = 1;
    for (var i = 0; i < text.length; i += 1) {
      var ch = text.charAt(i);
      if (ch === '"') {
        if (quoted && text.charAt(i + 1) === '"') { cur += '""'; i += 1; }
        else { quoted = !quoted; cur += ch; }
      } else if (!quoted && (ch === '\n' || ch === '\r')) {
        recs.push({ line: start, text: cur });
        if (ch === '\r' && text.charAt(i + 1) === '\n') i += 1;
        cur = '';
        line += 1;
        start = line;
      } else {
        if (ch === '\n') line += 1;
        cur += ch;
      }
    }
    recs.push({ line: start, text: cur });
    return recs;
  }

  function importCsv(kind, text) {
    return Promise.resolve().then(function () {
      if (!isKind(kind)) return { ok: false, reason: 'invalid-kind' };
      if (typeof text !== 'string') return { ok: false, reason: 'invalid-format' };
      var lines = splitCsvRecords(text.replace(/^\uFEFF/, ''));
      var start = 0;
      while (start < lines.length && !lines[start].text.trim()) start += 1;
      if (start >= lines.length) return { ok: true, added: 0, skipped: 0, errors: [], meta: null };
      var idx = headerIndex(splitCsvLine(lines[start].text), kind);
      if (idx.name === undefined) return { ok: false, reason: 'missing-header', errors: [{ line: lines[start].line, msg: '表头缺少 name 列' }] };
      var got = { items: [], errors: [] };
      for (var i = start + 1; i < lines.length; i++) {
        if (!lines[i].text.trim()) continue;
        var raw = rowToRaw(splitCsvLine(lines[i].text), idx, kind);
        var item = normalizeItem(raw, kind);
        if (!item) { got.errors.push({ line: lines[i].line, msg: '名称缺失' }); continue; }
        if (kind === 'site' && !isUrl(item.url)) {
          got.errors.push({ line: lines[i].line, msg: '网址缺失或非法' });
          continue;
        }
        got.items.push(item);
      }
      assignIds(got.items, kind);
      var res = setStore(kind, got.items, { source: '本地 CSV 导入', updatedAt: new Date().toISOString().slice(0, 10) });
      return { ok: true, added: got.items.length, skipped: got.errors.length, errors: got.errors, meta: res.meta };
    });
  }

  function load(kind, doc) {
    return Promise.resolve().then(function () {
      if (!isKind(kind)) return { ok: false, reason: 'invalid-kind' };
      if (doc !== undefined) {
        var parsed = typeof doc === 'string' ? safeParse(doc) : doc;
        if (!parsed) return { ok: false, reason: 'invalid-json' };
        return importDoc(kind, parsed);
      }
      /* 已有数据（用户导入或已加载的内置示例）直接返回，不能再灌种子覆盖 */
      if (store[kind]) return { ok: true, meta: store[kind].meta, loaded: true };
      /* 空库（已清空）不自动回填示例数据，避免「清空」被重新填充 */
      if (dropped[kind]) return { ok: true, meta: null, loaded: false, dropped: true };
      var seed = resolveSeed(kind);
      if (!seed) return { ok: false, reason: 'no-source' };
      return importDoc(kind, seed);
    });
  }

  function ready(kind) {
    return store[kind] ? store[kind].items : null;
  }

  function haystack(item, kind) {
    if (!item._hay) {
      var parts = [item.name, item.category, item.region, item.desc, item.tags.join(' ')];
      if (kind === 'biz') parts.push(item.phone, item.address, item.city);
      else parts.push(item.url);
      item._hay = parts.join(' ').toLowerCase();
    }
    return item._hay;
  }

  function hits(item, kind, q) {
    if (!q.q) return true;
    return haystack(item, kind).indexOf(q.q) >= 0;
  }

  function dictHits(item, kind, q) {
    if (q.category && item.category.indexOf(q.category) < 0) return false;
    if (q.region && item.region !== q.region) return false;
    if (q.city) {
      if (kind !== 'biz') return false;
      if (item.city.indexOf(q.city) < 0) return false;
    }
    if (q.tag) {
      var want = q.tag;
      if (!item.tags.some(function (t) { return t.indexOf(want) >= 0; })) return false;
    }
    return true;
  }

  function ensure(kind) {
    if (store[kind]) return true;
    if (dropped[kind]) return false;
    var seed = resolveSeed(kind);
    if (!seed) return false;
    importDoc(kind, seed);
    return !!store[kind];
  }

  function search(kind, query) {
    return Promise.resolve().then(function () {
      if (!isKind(kind)) return { ok: false, reason: 'invalid-kind' };
      ensure(kind);
      var q = query || {};
      var probe = {
        q: lower(q.q),
        category: pick(q.category),
        region: pick(q.region),
        city: pick(q.city),
        tag: pick(q.tag)
      };
      var items = ready(kind);
      if (!items) return { ok: true, total: 0, page: 1, size: 20, rows: [], meta: null, loaded: false };
      var hit = items.filter(function (item) { return hits(item, kind, probe) && dictHits(item, kind, probe); });
      var page = Math.max(1, parseInt(q.page, 10) || 1);
      /* 上限放宽到 20000：列表由虚拟滚动渲染，节点数与条目数无关。
         早期上限 200 会让导入大库后第 200 条之后的条目无法访问。 */
      var size = Math.min(20000, Math.max(1, parseInt(q.size, 10) || 20));
      var rows = hit.slice((page - 1) * size, page * size).map(function (item) {
        var copy = {};
        Object.keys(item).forEach(function (k) {
          if (k.charAt(0) === '_') return;
          copy[k] = Array.isArray(item[k]) ? item[k].slice() : item[k];
        });
        return copy;
      });
      return { ok: true, total: hit.length, page: page, size: size, rows: rows, meta: store[kind].meta };
    });
  }

  function categories(kind) {
    return Promise.resolve().then(function () {
      if (!isKind(kind)) return { ok: false, reason: 'invalid-kind' };
      var items = ready(kind);
      if (!items) return { ok: true, list: [], meta: null, loaded: false };
      var count = new Map();
      items.forEach(function (item) {
        var key = item.category || '未分类';
        count.set(key, (count.get(key) || 0) + 1);
      });
      var list = Array.from(count.entries()).map(function (e) { return { name: e[0], count: e[1] }; });
      list.sort(function (a, b) { return b.count - a.count || (a.name < b.name ? -1 : 1); });
      return { ok: true, list: list, meta: store[kind].meta };
    });
  }

  /* 区域（国家/地区）分布：供筛选下拉使用，按条目数降序 */
  function regions(kind) {
    return Promise.resolve().then(function () {
      if (!isKind(kind)) return { ok: false, reason: 'invalid-kind' };
      var items = ready(kind);
      if (!items) return { ok: true, list: [], meta: null, loaded: false };
      var count = new Map();
      items.forEach(function (item) {
        var key = item.region || '未标注';
        count.set(key, (count.get(key) || 0) + 1);
      });
      var list = Array.from(count.entries()).map(function (e) { return { name: e[0], count: e[1] }; });
      list.sort(function (a, b) { return b.count - a.count || (a.name < b.name ? -1 : 1); });
      return { ok: true, list: list, meta: store[kind].meta };
    });
  }

  function drop(kind) {
    return Promise.resolve().then(function () {
      if (!isKind(kind)) return { ok: false, reason: 'invalid-kind' };
      store[kind] = null;
      dropped[kind] = true;
      return { ok: true, kind: kind };
    });
  }

  function meta(kind) {
    if (!isKind(kind)) return null;
    ensure(kind);
    if (!store[kind]) return null;
    return JSON.parse(JSON.stringify(store[kind].meta));
  }

  function exportDoc(kind) {
    if (!isKind(kind)) return null;
    if (!store[kind]) return { meta: { source: '未导入（空库）', updatedAt: '', count: 0, kind: kind }, items: [] };
    return JSON.parse(JSON.stringify(store[kind]));
  }

  var yellow = {
    KINDS: KINDS.slice(),
    FIELDS: { biz: FIELDS.biz.slice(), site: FIELDS.site.slice() },
    register: register,
    load: load,
    search: search,
    categories: categories,
    regions: regions,
    importCsv: importCsv,
    importJson: importJson,
    drop: drop,
    meta: meta,
    exportDoc: exportDoc
  };

  root.SHT = root.SHT || {};
  root.SHT.yellow = yellow;
  if (typeof module === 'object' && module.exports) module.exports = yellow;
})(typeof globalThis !== 'undefined' ? globalThis : this);

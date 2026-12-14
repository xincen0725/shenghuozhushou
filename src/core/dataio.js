(function (root) {
  'use strict';

  var DB_NAME = 'sht-store';
  var DB_VERSION = 1;
  var STORE = 'kv';
  var LS_PREFIX = 'sht:kv:';

  var mem = new Map();
  var backend = { resolved: false, kind: 'memory', db: null };

  function lsProbe() {
    try {
      var ls = root.localStorage;
      if (!ls) return false;
      var probe = LS_PREFIX + '__probe__';
      ls.setItem(probe, '1');
      ls.removeItem(probe);
      return true;
    } catch (e) {
      return false;
    }
  }

  function openDb() {
    var factory = root.indexedDB;
    if (!factory) return Promise.resolve(null);
    return new Promise(function (resolve) {
      var req;
      try {
        req = factory.open(DB_NAME, DB_VERSION);
      } catch (e) {
        resolve(null);
        return;
      }
      req.onupgradeneeded = function () {
        var db = req.result;
        if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: 'name' });
      };
      req.onsuccess = function () {
        var db = req.result;
        db.onversionchange = function () {
          try { db.close(); } catch (e) { /* 连接已由别处关闭 */ }
          if (backend.db === db) { backend.db = null; backend.kind = 'memory'; }
        };
        resolve(db);
      };
      req.onerror = function () { resolve(null); };
      req.onblocked = function () { resolve(null); };
    });
  }

  function resolveBackend() {
    if (backend.resolved) return Promise.resolve(backend.kind);
    backend.resolved = true;
    return openDb().then(function (db) {
      if (db) {
        backend.db = db;
        backend.kind = 'indexedDB';
      } else {
        backend.kind = lsProbe() ? 'localStorage' : 'memory';
      }
      return backend.kind;
    });
  }

  function degrade() {
    if (backend.kind === 'indexedDB') {
      backend.db = null;
      backend.kind = lsProbe() ? 'localStorage' : 'memory';
    } else if (backend.kind === 'localStorage') {
      backend.kind = 'memory';
    }
    return backend.kind;
  }

  function tx(mode, fn) {
    var db = backend.db;
    if (!db) return Promise.resolve({ ok: false, reason: 'no-indexeddb' });
    return new Promise(function (resolve) {
      var t;
      try {
        t = db.transaction(STORE, mode);
      } catch (e) {
        resolve({ ok: false, reason: 'tx-failed', error: e.message });
        return;
      }
      var outcome;
      try {
        outcome = fn(t.objectStore(STORE)) || { ok: false };
      } catch (e) {
        resolve({ ok: false, reason: 'op-failed', error: e.message });
        return;
      }
      t.oncomplete = function () {
        outcome.ok = true;
        resolve(outcome);
      };
      t.onerror = function () { resolve({ ok: false, reason: 'tx-error' }); };
      t.onabort = function () { resolve({ ok: false, reason: 'tx-abort' }); };
    });
  }

  function encode(value) {
    try {
      var json = JSON.stringify(value === undefined ? null : value);
      return { ok: true, json: json, size: json.length };
    } catch (e) {
      return { ok: false, reason: 'not-serializable', error: e.message };
    }
  }

  function decode(json) {
    if (typeof json !== 'string') return null;
    try {
      return JSON.parse(json);
    } catch (e) {
      return null;
    }
  }

  function lsKeys() {
    var out = [];
    var ls = root.localStorage;
    if (!ls) return out;
    for (var i = 0; i < ls.length; i++) {
      var k = ls.key(i);
      if (k && k.indexOf(LS_PREFIX) === 0) out.push(k.slice(LS_PREFIX.length));
    }
    return out.sort();
  }

  function lsRead(name) {
    try {
      return decode(root.localStorage.getItem(LS_PREFIX + name));
    } catch (e) {
      return null;
    }
  }

  function lsWrite(name, rec) {
    try {
      root.localStorage.setItem(LS_PREFIX + name, JSON.stringify(rec));
      return true;
    } catch (e) {
      return false;
    }
  }

  function memMeta() {
    var out = [];
    mem.forEach(function (rec, name) {
      out.push({ name: name, size: rec.size, updatedAt: rec.updatedAt });
    });
    return out;
  }

  function lsMeta() {
    var out = [];
    lsKeys().forEach(function (n) {
      var rec = lsRead(n);
      if (rec) out.push({ name: n, size: rec.size || 0, updatedAt: rec.updatedAt || 0 });
    });
    return out;
  }

  function sortByName(rows) {
    return rows.sort(function (a, b) { return a.name < b.name ? -1 : a.name > b.name ? 1 : 0; });
  }

  function persist(name, rec) {
    if (backend.kind === 'indexedDB') {
      return tx('readwrite', function (store) {
        store.put(rec);
        return { ok: false, name: name, size: rec.size, updatedAt: rec.updatedAt, backend: 'indexedDB' };
      }).then(function (r) {
        if (r.ok) return r;
        degrade();
        return persist(name, rec);
      });
    }
    if (backend.kind === 'localStorage' && lsWrite(name, rec)) {
      return Promise.resolve({ ok: true, name: name, size: rec.size, updatedAt: rec.updatedAt, backend: 'localStorage' });
    }
    if (backend.kind === 'localStorage') degrade();
    mem.set(name, { json: rec.json, size: rec.size, updatedAt: rec.updatedAt });
    return Promise.resolve({ ok: true, name: name, size: rec.size, updatedAt: rec.updatedAt, backend: 'memory' });
  }

  function save(name, value) {
    return resolveBackend().then(function () {
      if (typeof name !== 'string' || !name) return { ok: false, reason: 'invalid-name' };
      var enc = encode(value);
      if (!enc.ok) return enc;
      var rec = { name: name, json: enc.json, size: enc.size, updatedAt: Date.now() };
      return persist(name, rec);
    });
  }

  function readOne(name) {
    if (backend.kind === 'indexedDB') {
      return tx('readonly', function (store) {
        var holder = { ok: false, rec: null };
        store.get(name).onsuccess = function (ev) {
          holder.rec = (ev.target && ev.target.result) || null;
        };
        return holder;
      }).then(function (r) {
        if (r.rec) return r.rec;
        return lsRead(name) || mem.get(name) || null;
      });
    }
    if (backend.kind === 'localStorage') {
      return Promise.resolve(lsRead(name) || mem.get(name) || null);
    }
    return Promise.resolve(mem.get(name) || null);
  }

  function get(name) {
    return resolveBackend().then(function () {
      if (typeof name !== 'string' || !name) return null;
      return readOne(name).then(function (rec) { return rec ? decode(rec.json) : null; });
    });
  }

  function remove(name) {
    return resolveBackend().then(function () {
      if (typeof name !== 'string' || !name) return { ok: false, reason: 'invalid-name' };
      mem.delete(name);
      if (backend.kind === 'localStorage') {
        try { root.localStorage.removeItem(LS_PREFIX + name); } catch (e) { /* 单键删除失败不阻塞其余清理 */ }
        return { ok: true, name: name, backend: 'localStorage' };
      }
      if (backend.kind === 'indexedDB') {
        return tx('readwrite', function (store) {
          store.delete(name);
          return { ok: false };
        }).then(function (r) {
          return { ok: true, name: name, backend: r.ok ? 'indexedDB' : 'memory' };
        });
      }
      return { ok: true, name: name, backend: 'memory' };
    });
  }

  function clearAll() {
    return resolveBackend().then(function () {
      mem.clear();
      if (backend.kind === 'localStorage') {
        lsKeys().forEach(function (n) {
          try { root.localStorage.removeItem(LS_PREFIX + n); } catch (e) { /* 继续清其余键 */ }
        });
        return { ok: true, backend: 'localStorage' };
      }
      if (backend.kind === 'indexedDB') {
        return tx('readwrite', function (store) {
          store.clear();
          return { ok: false };
        }).then(function () { return { ok: true, backend: 'indexedDB' }; });
      }
      return { ok: true, backend: 'memory' };
    });
  }

  function list() {
    return resolveBackend().then(function () {
      if (backend.kind !== 'indexedDB') {
        var local = sortByName(backend.kind === 'localStorage' ? lsMeta() : memMeta());
        return local;
      }
      return tx('readonly', function (store) {
        var holder = { ok: false, rows: [] };
        store.getAll().onsuccess = function (ev) {
          holder.rows = ((ev.target && ev.target.result) || []).map(function (r) {
            return { name: r.name, size: r.size, updatedAt: r.updatedAt };
          });
        };
        return holder;
      }).then(function (r) { return sortByName(r.rows || []); });
    });
  }

  var SECRET_KEY = /(pass(word)?|secret|token|key|salt|iv|credential|private|signature|sig|pwd|pin|seed|otp)/i;

  function scrub(value, depth) {
    if (depth > 8) return null;
    if (value === null || typeof value !== 'object') return value;
    if (Array.isArray(value)) return value.map(function (v) { return scrub(v, depth + 1); });
    var out = {};
    Object.keys(value).forEach(function (k) {
      if (SECRET_KEY.test(k)) return;
      out[k] = scrub(value[k], depth + 1);
    });
    return out;
  }

  function exportAll() {
    return list().then(function (meta) {
      return Promise.all(meta.map(function (m) {
        return get(m.name).then(function (v) { return { name: m.name, value: v }; });
      })).then(function (pairs) {
        var data = {};
        pairs.forEach(function (p) { data[p.name] = scrub(p.value, 0); });
        return {
          ok: true,
          json: JSON.stringify({
            format: 'sht-export',
            version: 1,
            exportedAt: new Date().toISOString(),
            scrubbed: '密钥/口令类字段不入导出',
            data: data
          }, null, 2)
        };
      });
    });
  }

  function importAll(json) {
    return Promise.resolve().then(function () {
      var parsed;
      try {
        parsed = typeof json === 'string' ? JSON.parse(json) : json;
      } catch (e) {
        return { ok: false, reason: 'invalid-json', error: e.message };
      }
      if (!parsed || typeof parsed !== 'object' || !parsed.data || typeof parsed.data !== 'object') {
        return { ok: false, reason: 'invalid-format' };
      }
      var names = Object.keys(parsed.data);
      var acc = { imported: 0, failed: [] };
      return names.reduce(function (chain, n) {
        return chain.then(function () {
          return save(n, parsed.data[n]).then(function (r) {
            if (r.ok) acc.imported++;
            else acc.failed.push(n);
          });
        });
      }, Promise.resolve()).then(function () {
        return { ok: true, imported: acc.imported, failed: acc.failed };
      });
    });
  }

  function capabilities() {
    return {
      secureContext: root.isSecureContext === true,
      subtle: !!(root.crypto && root.crypto.subtle),
      randomUUID: !!(root.crypto && typeof root.crypto.randomUUID === 'function'),
      indexedDB: !!root.indexedDB,
      worker: typeof root.Worker === 'function',
      blob: typeof root.Blob === 'function',
      bigint: typeof BigInt === 'function',
      localStorage: lsProbe()
    };
  }

  var dataio = {
    save: save,
    get: get,
    remove: remove,
    clearAll: clearAll,
    list: list,
    exportAll: exportAll,
    importAll: importAll,
    capabilities: capabilities
  };

  root.SHT = root.SHT || {};
  root.SHT.dataio = dataio;
  if (typeof module === 'object' && module.exports) module.exports = dataio;
})(typeof globalThis !== 'undefined' ? globalThis : this);

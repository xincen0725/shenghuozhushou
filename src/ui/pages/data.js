(function (root) {
  'use strict';

  var SHT = root.SHT = root.SHT || {};
  var ui = SHT.ui = SHT.ui || {};
  ui.pages = ui.pages || {};

  function el(tag, props, kids) { return ui.h.el(tag, props, kids); }

  var LIBS = [
    { id: 'ipv4', label: 'IP 归属库', load: 'ipdb.load', size: 'ranges', hint: 'data/ipv4.json' },
    { id: 'phone', label: '手机号段库', load: 'phoneloc.load', size: 'segs', hint: 'data/phone.json' },
    { id: 'yellow-biz', label: '商家名录', load: 'yellow.load', arg: 'biz', size: 'items', hint: 'data/yellow-biz.json' },
    { id: 'yellow-site', label: '站点导航', load: 'yellow.load', arg: 'site', size: 'items', hint: 'data/yellow-site.json' }
  ];

  function metaCell(value) {
    return value === null || value === undefined || value === '' ? '—' : String(value);
  }

  function capRows() {
    var caps = capsOf();
    return FEATURE_IDS.map(function (f) {
      return { label: f.label, state: caps[f.id] === true ? '可用' : '不可用' };
    });
  }

  var FEATURE_IDS = [
    { id: 'secureContext', label: '安全上下文' },
    { id: 'subtle', label: '网页加密接口' },
    { id: 'randomUUID', label: '随机标识' },
    { id: 'indexedDB', label: '本地数据库' },
    { id: 'localStorage', label: '本地键值存储' },
    { id: 'worker', label: '后台线程' },
    { id: 'blob', label: '二进制对象' },
    { id: 'bigint', label: '大整数' }
  ];

  function capsOf() {
    if (ui.h.callable('dataio.capabilities')) {
      var res = SHT.dataio.capabilities();
      if (res && typeof res === 'object') return res;
    }
    return {
      secureContext: root.isSecureContext === true,
      subtle: !!(root.crypto && root.crypto.subtle),
      randomUUID: !!(root.crypto && typeof root.crypto.randomUUID === 'function'),
      indexedDB: typeof root.indexedDB !== 'undefined' && root.indexedDB !== null,
      localStorage: (function () { try { root.localStorage.setItem('__p', '1'); root.localStorage.removeItem('__p'); return true; } catch (e) { return false; } })(),
      worker: typeof root.Worker === 'function',
      blob: typeof root.Blob === 'function',
      bigint: typeof root.BigInt === 'function'
    };
  }

  ui.pages.data = {
    id: 'data',
    title: '数据管理',
    group: '数据',
    desc: '查看每个本地库的来源、更新时间与记录数，导入 JSON / CSV 数据，导出或清空，并检查当前运行环境能力。',
    render: function (host) {
      var stack = ui.h.openPage(host, this);
      var libSlot = el('div');
      var capsSlot = el('div');
      var ioSlot = el('div');

      function loadOne(lib) {
        var checker = lib.id === 'ipv4' ? 'ipdb.lookup' : lib.id === 'phone' ? 'phoneloc.lookup' : 'yellow.search';
        if (!ui.h.callable(lib.load)) return Promise.resolve({ ok: false, reason: 'not-loaded' });
        if (!ui.h.callable(checker)) return Promise.resolve({ ok: false, reason: 'not-loaded' });
        var probe;
        try {
          if (lib.id === 'ipv4') probe = SHT.ipdb.lookup('127.0.0.1');
          else if (lib.id === 'phone') probe = SHT.phoneloc.lookup('13800138000');
          else probe = SHT.yellow.load(lib.arg);
        } catch (e) {
          return Promise.resolve({ ok: false, reason: 'failed' });
        }
        return Promise.resolve(probe).then(function (res) {
          if (lib.id === 'ipv4' || lib.id === 'phone') {
            if (res && res.ok === false && res.reason === 'db-missing') return { ok: true, meta: null, empty: true };
            return { ok: true, meta: res && res.meta ? res.meta : null };
          }
          if (res && res.ok === false) return { ok: false, reason: res.reason };
          return { ok: true, meta: res && res.meta ? res.meta : null, empty: !(res && res.meta) };
        }, function () { return { ok: false, reason: 'failed' }; });
      }

      function refresh() {
        ui.h.clear(libSlot);
        ui.h.clear(ioSlot);
        var rows = [];
        var done = 0;
        libSlot.appendChild(ui.h.note('正在读取各库状态…'));
        LIBS.forEach(function (lib) {
          loadOne(lib).then(function (r) {
            rows.push({ lib: lib, res: r });
            done += 1;
            if (done === LIBS.length) paint();
          });
        });
        function paint() {
          ui.h.clear(libSlot);
          var tableRows = rows.sort(function (a, b) {
            return LIBS.indexOf(a.lib) - LIBS.indexOf(b.lib);
          }).map(function (item) {
            var meta = item.res.meta;
            var empty = !meta;
            return {
              name: item.lib.label,
              source: empty ? '未导入' : metaCell(meta.source),
              updatedAt: empty ? '—' : metaCell(meta.updatedAt),
              count: empty ? '0' : metaCell(meta.count),
              file: item.lib.hint
            };
          });
          libSlot.appendChild(ui.comp.table({
            name: 'libs',
            exportName: false,
            columns: [
              { key: 'name', label: '数据源' }, { key: 'source', label: '来源' },
              { key: 'updatedAt', label: '更新时间' }, { key: 'count', label: '记录数' },
              { key: 'file', label: '导入文件名参考' }
            ],
            rows: tableRows
          }));
          var allEmpty = tableRows.every(function (r) { return r.source === '未导入'; });
          if (allEmpty) libSlot.appendChild(el('div', { class: 'mt12' }, ui.h.note('目前所有本地库都是空的。导入数据文件后，IP 与手机号页面才会显示归属。', 'warn')));
        }
      }

      function paintCaps() {
        ui.h.clear(capsSlot);
        capsSlot.appendChild(ui.comp.table({
          name: 'caps',
          exportName: false,
          columns: [{ key: 'label', label: '能力' }, { key: 'state', label: '状态' }],
          rows: capRows()
        }));
      }

      function paintIo() {
        ui.h.clear(ioSlot);
        var bar = el('div', { class: 'row' });
        bar.appendChild(ui.h.button('导出全部数据', function () { exportAll(); }, 'primary'));
        bar.appendChild(ui.h.button('从备份导入', function () { importAll(); }));
        bar.appendChild(ui.h.button('清空全部数据', function () { dropAll(); }, 'danger'));
        ioSlot.appendChild(bar);
      }

      function exportAll() {
        if (!ui.h.callable('dataio.exportAll')) { ui.toast('导出模块未加载', 'bad'); return; }
        Promise.resolve(SHT.dataio.exportAll()).then(function (res) {
          var json = res && typeof res === 'object' ? res.json : res;
          var doc = null;
          try { doc = json ? JSON.parse(json) : null; } catch (e) { doc = null; }
          if (!doc || typeof doc !== 'object') { ui.toast('没有可导出的数据', 'bad'); return; }
          /* 黄页数据不在 dataio 键值库里，导出时并入备份；IP/手机号大库体积过大，不进备份 */
          if (ui.h.callable('yellow.exportDoc')) {
            try {
              doc.yellow = {
                biz: SHT.yellow.exportDoc('biz'),
                site: SHT.yellow.exportDoc('site')
              };
            } catch (e) { /* 黄页导出失败不阻塞其余数据备份 */ }
          }
          ui.download('toolbox-backup.json', JSON.stringify(doc), 'application/json');
          ui.toast('已导出备份（黄页数据已并入）');
        }, function () { ui.toast(ui.reason('failed'), 'bad'); });
      }

      function importAll() {
        if (!ui.h.callable('dataio.importAll')) { ui.toast('导入模块未加载', 'bad'); return; }
        ui.pickFile('.json,application/json', function (file, text) {
          Promise.resolve(SHT.dataio.importAll(text)).then(function (res) {
            if (res && res.ok === false) { ui.toast(ui.reason(res.reason), 'bad'); return; }
            var yellowDone = restoreYellow(text);
            ui.toast(yellowDone
              ? '已从 ' + file.name + ' 导入（黄页数据已恢复）'
              : '已从 ' + file.name + ' 导入');
            refresh();
          }, function () { ui.toast(ui.reason('failed'), 'bad'); });
        });
      }

      function restoreYellow(text) {
        var doc = null;
        try { doc = JSON.parse(text); } catch (e) { return false; }
        if (!doc || typeof doc !== 'object' || !doc.yellow) return false;
        if (!ui.h.callable('yellow.register')) return false;
        var ok = 0;
        ['biz', 'site'].forEach(function (kind) {
          var part = doc.yellow[kind];
          if (!part || !Array.isArray(part.items)) return;
          try {
            var r = SHT.yellow.register(kind, { meta: part.meta, items: part.items });
            if (!r || r.ok !== false) ok += 1;
          } catch (e) { /* 单个数据集失败不阻塞另一个 */ }
        });
        return ok > 0;
      }

      function dropAll() {
        var target = LIBS.map(function (l) { return l.label; }).join('、');
        var sure = root.confirm ? root.confirm('将清空以下本地库：' + target + '。此操作不可撤销，继续？') : true;
        if (!sure) return;
        var jobs = [];
        if (ui.h.callable('ipdb.load') && SHT.ipdb && typeof SHT.ipdb.drop === 'function') jobs.push(SHT.ipdb.drop());
        if (ui.h.callable('phoneloc.lookup') && SHT.phoneloc && typeof SHT.phoneloc.drop === 'function') jobs.push(SHT.phoneloc.drop());
        if (ui.h.callable('yellow.drop')) { jobs.push(SHT.yellow.drop('biz')); jobs.push(SHT.yellow.drop('site')); }
        if (ui.h.callable('dataio.clearAll')) jobs.push(SHT.dataio.clearAll());
        if (!jobs.length) { ui.toast('清空模块未加载', 'bad'); return; }
        Promise.all(jobs.map(function (p) { return Promise.resolve(p).catch(function () { return null; }); })).then(function () {
          ui.toast('已清空本地数据');
          refresh();
        });
      }

      function importOne(lib) {
        var isYellow = lib.id.indexOf('yellow') === 0;
        ui.pickFile('.json,application/json,.csv,text/csv', function (file, text) {
          if (isYellow) {
            var kind = file.name.toLowerCase().indexOf('.csv') >= 0 ? 'csv' : 'json';
            var fn = kind === 'csv' ? 'importCsv' : 'importJson';
            if (!ui.h.callable('yellow.' + fn)) { ui.toast('导入模块未加载', 'bad'); return; }
            ui.toast('正在解析 ' + file.name + '…');
            Promise.resolve(SHT.yellow[fn](lib.arg, text)).then(function (res) {
              if (res && res.ok === false) { ui.toast(ui.reason(res.reason), 'bad'); return; }
              ui.toast('新增 ' + (res.added || 0) + ' 条');
              refresh();
            }, function () { ui.toast(ui.reason('failed'), 'bad'); });
            return;
          }
          /* IP/手机号库直接喂给对应模块；不走 dataio，避免几十 MB 塞进 localStorage */
          var mod = lib.id === 'ipv4' ? 'ipdb' : 'phoneloc';
          var isCsv = file.name.toLowerCase().indexOf('.csv') >= 0;
          var call;
          if (isCsv && SHT[mod] && typeof SHT[mod].importCsv === 'function') call = SHT[mod].importCsv(text, file.name);
          else call = SHT[mod] && typeof SHT[mod].importJson === 'function' ? SHT[mod].importJson(text, file.name) : null;
          if (!call) { ui.toast('导入通道未加载', 'bad'); return; }
          ui.toast('正在解析 ' + file.name + '…');
          Promise.resolve(call).then(function (res) {
            if (res && res.ok === false) { ui.toast(ui.reason(res.reason), 'bad'); return; }
            var meta = (res && res.meta) || {};
            var n = meta.count !== undefined ? meta.count : (res && res.ranges ? res.ranges.length : undefined);
            ui.toast('已导入 ' + lib.label + (n !== undefined ? '：' + n + ' 条' : ''));
            refresh();
          }, function () { ui.toast(ui.reason('failed'), 'bad'); });
        });
      }

      var importBar = el('div', { class: 'row' });
      LIBS.forEach(function (lib) {
        importBar.appendChild(ui.h.button('导入 ' + lib.label, function () { importOne(lib); }, 'sm ghost'));
      });

      stack.appendChild(ui.h.section({
        title: '本地库状态',
        desc: '来源与更新时间为数据文件自带信息，导入后才会显示。',
        actions: [ui.h.button('刷新', refresh, 'primary')],
        body: libSlot
      }));
      stack.appendChild(ui.h.section({
        title: '导入数据',
        desc: 'IP 与手机号库需为标准 JSON；黄页支持 CSV 与 JSON。文件只在本机浏览器内读取；导入内容保存在本次会话内存中，刷新页面后需重新导入或从备份恢复。',
        body: importBar
      }));
      stack.appendChild(ui.h.section({
        title: '备份与清理',
        desc: '备份导出不含任何密钥；备份包含黄页数据与键值设置，IP 与手机号大库体积过大不进备份，可在导入页重新载入。清空操作不可撤销。',
        body: ioSlot
      }));
      stack.appendChild(ui.h.section({
        title: '运行环境自检',
        desc: '部分功能依赖浏览器能力，不可用时对应页面会给出提示。',
        body: capsSlot
      }));

      refresh();
      paintCaps();
      paintIo();
      return stack;
    }
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);

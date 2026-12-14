(function (root) {
  'use strict';

  var SHT = root.SHT = root.SHT || {};
  var ui = SHT.ui = SHT.ui || {};
  ui.pages = ui.pages || {};
  ui.comp = ui.comp || {};

  function el(tag, props, kids) { return ui.h.el(tag, props, kids); }

  var KINDS = [
    { value: 'v4', label: 'UUID v4' },
    { value: 'v7', label: 'UUID v7' },
    { value: 'v1', label: 'UUID v1' },
    { value: 'v3', label: 'UUID v3' },
    { value: 'v5', label: 'UUID v5' },
    { value: 'ulid', label: 'ULID' },
    { value: 'nanoid', label: 'NanoID' },
    { value: 'objectId', label: 'ObjectId' }
  ];

  var NS = [
    { value: 'dns', label: 'DNS 命名空间' },
    { value: 'url', label: 'URL 命名空间' },
    { value: 'oid', label: 'OID 命名空间' },
    { value: 'x500', label: 'X.500 命名空间' }
  ];

  var FN = { v4: 'id.v4', v7: 'id.v7', v1: 'id.v1', ulid: 'id.ulid', nanoid: 'id.nanoid', objectId: 'id.objectId' };

  function fmtOne(raw, kind, format) {
    if (kind === 'ulid' || kind === 'nanoid' || kind === 'objectId') return raw;
    if (!ui.h.callable('id.format')) return raw;
    try {
      var out = SHT.id.format(raw, format);
      return typeof out === 'string' && out ? out : raw;
    } catch (e) {
      return raw;
    }
  }

  function page() {
    var st = { kind: 'v4', count: 10, upper: false, hyphen: true, braces: false, ns: 'dns', name: 'example.com', naSize: 21 };
    var out = { rows: [] };

    function missingNames() {
      var names = [];
      if (!ui.h.callable('id.format')) names.push('id.format');
      KINDS.forEach(function (k) {
        var path = FN[k.value];
        if (path && k.value !== 'v3' && k.value !== 'v5' && !ui.h.callable(path)) names.push(path);
      });
      if (!ui.h.callable('id.v3')) names.push('id.v3');
      if (!ui.h.callable('id.v5')) names.push('id.v5');
      return names;
    }

    function gen() {
      var list = [];
      var want = Math.max(1, Math.min(1000, Math.round(st.count)));
      var format = { upper: st.upper, hyphen: st.hyphen, braces: st.braces };
      if (st.kind === 'v3' || st.kind === 'v5') {
        var fn = st.kind === 'v3' ? 'id.v3' : 'id.v5';
        if (!ui.h.callable(fn)) return { ok: false, reason: 'not-loaded' };
        if (!st.name) return { ok: false, reason: 'invalid-input' };
        var one = st.kind === 'v3' ? SHT.id.v3(st.ns, st.name) : SHT.id.v5(st.ns, st.name);
        if (!one) return { ok: false, reason: 'failed' };
        for (var n = 0; n < want; n += 1) list.push({ value: fmtOne(one, st.kind, format) });
        return { ok: true, rows: list, note: '同名同命名空间的结果恒定不变' };
      }
      var path = FN[st.kind];
      if (!ui.h.callable(path)) return { ok: false, reason: 'not-loaded' };
      for (var i = 0; i < want; i += 1) {
        var raw = st.kind === 'nanoid' ? SHT.id.nanoid(st.naSize) : SHT.id[st.kind]();
        if (!raw) return { ok: false, reason: 'failed' };
        list.push({ value: fmtOne(String(raw), st.kind, format) });
      }
      return { ok: true, rows: list };
    }

    return {
      id: 'uuid',
      title: 'UUID 生成',
      group: 'ID',
      desc: '批量生成 UUID v1/v3/v4/v5/v7 与 ULID、NanoID、ObjectId，可统一大小写与分隔格式。',
      render: function (host) {
        var stack = ui.h.openPage(host, this);
        var notes = [];
        var missing = missingNames();
        if (missing.length) stack.appendChild(ui.h.missingNotice(missing));

        var result = el('div');
        var tableSlot = el('div');
        var info = el('div', { class: 'mt12' });

        var countIn = ui.comp.field.number({ label: '数量', value: 10, min: 1, max: 1000, onChange: function (v) { st.count = v; } });
        var kindIn = ui.comp.field.select({ label: '类型', value: 'v4', options: KINDS, onChange: function (v) { st.kind = v; sync(); } });
        var upIn = ui.comp.field.toggle({ label: '大写字母', checked: false, onChange: function (v) { st.upper = v; } });
        var hyIn = ui.comp.field.toggle({ label: '保留横线', checked: true, onChange: function (v) { st.hyphen = v; } });
        var brIn = ui.comp.field.toggle({ label: '加花括号', checked: false, onChange: function (v) { st.braces = v; } });
        var nsIn = ui.comp.field.select({ label: '命名空间', value: 'dns', options: NS, onChange: function (v) { st.ns = v; } });
        var nameIn = ui.comp.field.text({ label: '名称', value: 'example.com', placeholder: '用于 v3 / v5 的固定名称', onChange: function (v) { st.name = v; } });
        var naIn = ui.comp.field.number({ label: 'NanoID 长度', value: 21, min: 1, max: 64, onChange: function (v) { st.naSize = v; } });

        var nsBlock = ui.h.grid([nsIn.el, nameIn.el]);
        var naBlock = ui.h.grid([naIn.el]);
        var formatBlock = ui.h.row([upIn.el, hyIn.el, brIn.el]);

        function sync() {
          var isHash = st.kind === 'v3' || st.kind === 'v5';
          nsBlock.hidden = !isHash;
          naBlock.hidden = st.kind !== 'nanoid';
          formatBlock.hidden = st.kind === 'ulid' || st.kind === 'nanoid' || st.kind === 'objectId';
        }

        function run() {
          ui.h.clear(info);
          var res = gen();
          if (!res.ok) {
            ui.h.clear(tableSlot);
            info.appendChild(ui.h.note(ui.reason(res.reason), 'warn'));
            return;
          }
          out.rows = res.rows;
          ui.h.clear(tableSlot);
          tableSlot.appendChild(ui.comp.table({
            name: 'uuid',
            columns: [{ key: 'value', label: '结果' }],
            rows: res.rows,
            empty: '还没有生成结果'
          }));
          if (res.note) info.appendChild(ui.h.note(res.note));
        }

        stack.appendChild(ui.h.section({
          title: '生成选项',
          desc: '选择类型后设置数量与格式，点击生成。',
          actions: [
            ui.h.button('生成', run, 'primary'),
            ui.h.button('清空结果', function () { ui.h.clear(tableSlot); ui.h.clear(info); })
          ],
          body: [
            ui.h.grid([kindIn.el, countIn.el]),
            nsBlock, naBlock,
            el('div', { class: 'mt16' }, formatBlock)
          ]
        }));

        stack.appendChild(ui.h.section({ title: '结果', desc: '点击任意单元格可全选该行文本。', body: tableSlot }));
        sync();
        run();

        return stack;
      }
    };
  }

  ui.pages.uuid = page();
})(typeof globalThis !== 'undefined' ? globalThis : this);

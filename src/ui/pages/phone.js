(function (root) {
  'use strict';

  var SHT = root.SHT = root.SHT || {};
  var ui = SHT.ui = SHT.ui || {};
  ui.pages = ui.pages || {};

  function el(tag, props, kids) { return ui.h.el(tag, props, kids); }

  var TYPE_LABEL = {
    mobile: '手机号', virtual: '虚拟运营商', iot: '物联网号',
    landline: '固定电话', unknown: '未知类型'
  };

  function typeLabel(t) {
    if (!t) return '—';
    return TYPE_LABEL[String(t)] || String(t);
  }

  ui.typeLabel = typeLabel;

  ui.pages.phone = {
    id: 'phone',
    title: '手机号归属',
    group: '查询',
    desc: '用本地号段库查手机号归属省份、城市、运营商与区号，并区分手机、虚拟、物联网与固话。数据未导入时不做推测。',
    render: function (host) {
      var stack = ui.h.openPage(host, this);
      if (!ui.h.callable('phoneloc.lookup')) stack.appendChild(ui.h.missingNotice(['phoneloc.lookup']));

      var card = queryCard();
      stack.appendChild(card);
      stack.appendChild(searchCard());
      card.probe();
      return stack;
    }
  };

  var NOTE = '携号转网后归属可能已变更';

  function queryCard() {
    var slot = el('div');
    var meta = el('div');
    var singleIn = ui.comp.field.text({ label: '号码', mono: true, placeholder: '例如 13800138000' });
    var batchIn = ui.comp.field.textarea({ label: '批量粘贴', rows: 4, placeholder: '换行、逗号或空格分隔' });
    var singlePane = el('div', {}, [singleIn.el]);
    var batchPane = el('div', { hidden: true }, [batchIn.el]);
    var modeIn = ui.comp.field.segmented({
      label: '查询方式', value: 'one',
      options: [{ value: 'one', label: '单条' }, { value: 'batch', label: '批量' }],
      onChange: function (v) { singlePane.hidden = v !== 'one'; batchPane.hidden = v !== 'batch'; }
    });

    function showMeta(m) {
      ui.h.clear(meta);
      var node = ui.comp.metaNote(m, '号段数');
      if (node) meta.appendChild(node);
    }

    function reasonToNode(reason) {
      if (reason === 'db-missing' || reason === 'no-source') return ui.comp.dbMissing();
      return ui.h.note(ui.reason(reason), 'warn');
    }

    function normRow(input, res) {
      var fail = ui.h.failOf(res);
      if (fail) {
        return {
          input: input, province: '—', city: '—', carrier: '—', areaCode: '—',
          type: ui.reason(fail), seg: '—',
          _missing: fail === 'db-missing' || fail === 'no-source'
        };
      }
      return {
        input: input,
        province: String(res.province || '—'),
        city: String(res.city || '—'),
        carrier: String(res.carrier || '—'),
        areaCode: String(res.areaCode || '—'),
        type: typeLabel(res.type),
        seg: String(res.seg || '—')
      };
    }

    function renderRows(list) {
      ui.h.clear(slot);
      if (!list.length) { slot.appendChild(ui.h.note('没有可显示的记录', 'warn')); return; }
      var missing = list.filter(function (r) { return r._missing; }).length;
      if (missing === list.length) { slot.appendChild(ui.comp.dbMissing()); return; }
      if (missing > 0) slot.appendChild(ui.h.note(missing + ' 个号码在本地库内没有记录，已标为未收录。', 'warn'));
      slot.appendChild(ui.comp.table({
        name: 'phone',
        columns: [
          { key: 'input', label: '号码' }, { key: 'province', label: '省' },
          { key: 'city', label: '市' }, { key: 'carrier', label: '运营商' },
          { key: 'areaCode', label: '区号' }, { key: 'type', label: '号码类型' },
          { key: 'seg', label: '号段' }
        ],
        rows: list.map(function (r) {
          return {
            input: r.input, province: r.province, city: r.city,
            carrier: r.carrier, areaCode: r.areaCode, type: r.type, seg: r.seg
          };
        })
      }));
      slot.appendChild(el('p', { class: 'field-hint mt12', text: '结果只表示原号段归属，' + NOTE + '。' }));
    }

    function run() {
      ui.h.clear(slot);
      ui.h.clear(meta);
      if (!ui.h.callable('phoneloc.lookup')) { slot.appendChild(ui.h.note('号段库模块未加载', 'warn')); return; }
      if (modeIn.get() === 'one') {
        var one = singleIn.get().trim();
        if (!one) { slot.appendChild(ui.h.note('请先输入号码', 'warn')); return; }
        Promise.resolve(SHT.phoneloc.lookup(one)).then(function (res) {
          renderRows([normRow(one, res)]);
          if (!ui.h.failOf(res)) showMeta(res.meta);
        }, function () {
          ui.h.clear(slot);
          slot.appendChild(ui.h.note(ui.reason('failed'), 'warn'));
        });
        return;
      }
      var items = ui.h.splitInput(batchIn.get());
      if (!items.length) { slot.appendChild(ui.h.note('请粘贴要查询的号码', 'warn')); return; }
      if (ui.h.callable('phoneloc.batch')) {
        Promise.resolve(SHT.phoneloc.batch(items.join('\n'))).then(function (res) {
          var rows = ui.h.okList(res);
          if (!rows) { ui.h.clear(slot); slot.appendChild(reasonToNode(ui.h.failOf(res) || 'failed')); return; }
          showMeta(res.meta);
          renderRows(rows.map(function (r) { return normRow(String(r.input || r.msisdn || ''), r); }));
        }, function () {
          ui.h.clear(slot);
          slot.appendChild(ui.h.note(ui.reason('failed'), 'warn'));
        });
        return;
      }
      Promise.all(items.map(function (n) {
        return Promise.resolve(SHT.phoneloc.lookup(n)).then(function (r) { return normRow(n, r); },
          function () { return normRow(n, { ok: false, reason: 'failed' }); });
      })).then(renderRows);
    }

    function probe() {
      if (!ui.h.callable('phoneloc.lookup')) return;
      Promise.resolve(SHT.phoneloc.lookup('13800138000')).then(function (res) {
        var fail = ui.h.failOf(res);
        if (!fail) { showMeta(res.meta); return; }
        ui.h.clear(slot);
        slot.appendChild(reasonToNode(fail));
      }, function () { /* 探测失败不占据结果区 */ });
    }

    var card = ui.h.section({
      title: '号码归属',
      desc: '号码与归属库都在本机处理，不上传、不联网。',
      actions: [ui.h.button('查询', run, 'primary')],
      body: [modeIn.el, el('div', { class: 'mt12' }, singlePane), batchPane, meta, el('div', { class: 'mt12' }, slot)]
    });
    card.probe = probe;
    return card;
  }

  function searchCard() {
    var slot = el('div');
    var provIn = ui.comp.field.text({ label: '省份', placeholder: '例如 广东' });
    var cityIn = ui.comp.field.text({ label: '城市', placeholder: '例如 深圳' });
    var carrierIn = ui.comp.field.text({ label: '运营商', placeholder: '例如 移动' });

    function run() {
      ui.h.clear(slot);
      if (!ui.h.callable('phoneloc.search')) { slot.appendChild(ui.h.note('号段反查模块未加载', 'warn')); return; }
      Promise.resolve(SHT.phoneloc.search({
        province: provIn.get().trim(), city: cityIn.get().trim(),
        carrier: carrierIn.get().trim(), page: 1, size: 200
      })).then(function (res) {
        ui.h.clear(slot);
        var list = ui.h.okList(res);
        if (!list) {
          var fail = ui.h.failOf(res);
          if (fail === 'db-missing' || fail === 'no-source') { slot.appendChild(ui.comp.dbMissing()); return; }
          slot.appendChild(ui.h.note(ui.reason(fail || 'failed'), 'warn'));
          return;
        }
        if (!list.length) { slot.appendChild(ui.h.note('库内没有匹配的号段。')); return; }
        slot.appendChild(ui.h.note('共 ' + (res.total !== undefined ? res.total : list.length) + ' 条，最多展示 200 条。'));
        slot.appendChild(ui.comp.table({
          name: 'phone-search',
          columns: [
            { key: 'seg', label: '号段' }, { key: 'province', label: '省' },
            { key: 'city', label: '市' }, { key: 'carrier', label: '运营商' },
            { key: 'areaCode', label: '区号' }, { key: 'type', label: '类型' }
          ],
          rows: list.map(function (r) {
            return {
              seg: String(r.seg || ''), province: String(r.province || ''),
              city: String(r.city || ''), carrier: String(r.carrier || ''),
              areaCode: String(r.areaCode || ''), type: typeLabel(r.type)
            };
          })
        }));
      }, function () {
        ui.h.clear(slot);
        slot.appendChild(ui.h.note(ui.reason('failed'), 'warn'));
      });
    }

    return ui.h.section({
      title: '号段反查',
      desc: '按省市与运营商反查库内号段。',
      actions: [ui.h.button('反查', run, 'primary')],
      body: [ui.h.grid([provIn.el, cityIn.el, carrierIn.el]), el('div', { class: 'mt12' }, slot)]
    });
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);

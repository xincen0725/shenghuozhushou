(function (root) {
  'use strict';

  var SHT = root.SHT = root.SHT || {};
  var ui = SHT.ui = SHT.ui || {};
  ui.pages = ui.pages || {};
  ui.comp = ui.comp || {};

  function el(tag, props, kids) { return ui.h.el(tag, props, kids); }

  var MISSING_TITLE = '库内无记录，请到数据管理导入';
  var MISSING_DESC = '本地归属库还没有数据，导入数据文件后这里才会显示真实归属。缺失时不显示任何推测结果。';

  ui.comp.dbMissing = function () {
    return ui.h.empty({
      title: MISSING_TITLE,
      desc: MISSING_DESC,
      action: ui.h.button('前往数据管理', function () { location.hash = '#/data'; }, 'primary')
    });
  };

  ui.comp.metaNote = function (meta, unit) {
    if (!meta) return null;
    var parts = [];
    if (meta.source) parts.push('数据来源：' + meta.source);
    if (meta.updatedAt) parts.push('更新：' + meta.updatedAt);
    if (meta.count !== undefined) parts.push((unit || '记录数') + '：' + meta.count);
    if (!parts.length) return null;
    return ui.h.note(parts.join(' · '));
  };

  ui.pages.ip = {
    id: 'ip',
    title: 'IP 归属查询',
    group: '查询',
    desc: '用本地数据查 IP 的国家、省、市与运营商，附带 CIDR 计算与号段反查。数据未导入时不做任何推测。',
    render: function (host) {
      var stack = ui.h.openPage(host, this);
      if (!ui.h.callable('ipdb.lookup')) stack.appendChild(ui.h.missingNotice(['ipdb.lookup']));

      var card = queryCard();
      stack.appendChild(card);
      stack.appendChild(ui.h.section({
        title: 'CIDR 计算器',
        desc: '网段与掩码换算、可用范围、按新前缀拆分、起止地址转网段与网段聚合。',
        body: [ui.comp.cidrBlock()]
      }));
      stack.appendChild(searchCard());
      card.probe();
      return stack;
    }
  };

  function queryCard() {
    var slot = el('div');
    var meta = el('div');
    var singleIn = ui.comp.field.text({ label: '单个 IP', mono: true, placeholder: '例如 203.0.113.10' });
    var batchIn = ui.comp.field.textarea({ label: '批量粘贴', rows: 4, placeholder: '每行一个，或用逗号、空格分隔' });
    var singlePane = el('div', {}, [singleIn.el]);
    var batchPane = el('div', { hidden: true }, [batchIn.el]);
    var modeIn = ui.comp.field.segmented({
      label: '查询方式', value: 'one',
      options: [{ value: 'one', label: '单条' }, { value: 'batch', label: '批量' }],
      onChange: function (v) { singlePane.hidden = v !== 'one'; batchPane.hidden = v !== 'batch'; }
    });

    function showMeta(m) {
      ui.h.clear(meta);
      var node = ui.comp.metaNote(m);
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
          input: input, country: '—', province: '—', city: '—',
          isp: ui.reason(fail), cidr: '—',
          _missing: fail === 'db-missing' || fail === 'no-source'
        };
      }
      return {
        input: input,
        country: String(res.country || '—'),
        province: String(res.province || '—'),
        city: String(res.city || '—'),
        isp: String(res.isp || '—'),
        cidr: String(res.cidr || '—')
      };
    }

    function renderRows(list) {
      ui.h.clear(slot);
      if (!list.length) { slot.appendChild(ui.h.note('没有可显示的记录', 'warn')); return; }
      var missing = list.filter(function (r) { return r._missing; }).length;
      if (missing === list.length) { slot.appendChild(ui.comp.dbMissing()); return; }
      if (missing > 0) slot.appendChild(ui.h.note(missing + ' 个地址在本地库内没有记录，已标为未收录。', 'warn'));
      slot.appendChild(ui.comp.table({
        name: 'ip-batch',
        columns: [
          { key: 'input', label: 'IP' }, { key: 'country', label: '国家/地区' },
          { key: 'province', label: '省' }, { key: 'city', label: '市' },
          { key: 'isp', label: '运营商' }, { key: 'cidr', label: '所属网段' }
        ],
        rows: list.map(function (r) {
          return { input: r.input, country: r.country, province: r.province, city: r.city, isp: r.isp, cidr: r.cidr };
        })
      }));
      slot.appendChild(el('p', { class: 'field-hint mt12', text: '归属数据来自本地导入的库文件，仅供参考；结论以运营商与官方登记为准。' }));
    }

    function run() {
      ui.h.clear(slot);
      ui.h.clear(meta);
      if (!ui.h.callable('ipdb.lookup')) { slot.appendChild(ui.h.note('归属库模块未加载', 'warn')); return; }
      if (modeIn.get() === 'one') {
        var ip = singleIn.get().trim();
        if (!ip) { slot.appendChild(ui.h.note('请先输入 IP 地址', 'warn')); return; }
        Promise.resolve(SHT.ipdb.lookup(ip)).then(function (res) {
          var fail = ui.h.failOf(res);
          ui.h.clear(slot);
          if (!fail) showMeta(res.meta);
          if (fail) { slot.appendChild(reasonToNode(fail)); return; }
          slot.appendChild(el('div', { class: 'stack' }, [ui.h.kv([
            ['IP', ip], ['国家/地区', res.country], ['省份', res.province],
            ['城市', res.city], ['运营商', res.isp], ['所属网段', res.cidr]
          ])]));
          slot.appendChild(el('p', { class: 'field-hint mt12', text: '归属数据来自本地导入的库文件，仅供参考。' }));
        }, function () {
          ui.h.clear(slot);
          slot.appendChild(ui.h.note(ui.reason('failed'), 'warn'));
        });
        return;
      }
      var items = ui.h.splitInput(batchIn.get());
      if (!items.length) { slot.appendChild(ui.h.note('请粘贴要查询的 IP', 'warn')); return; }
      if (ui.h.callable('ipdb.batch')) {
        Promise.resolve(SHT.ipdb.batch(items.join('\n'))).then(function (res) {
          var rows = ui.h.okList(res);
          if (!rows) { ui.h.clear(slot); slot.appendChild(reasonToNode(ui.h.failOf(res) || 'failed')); return; }
          showMeta(res.meta);
          renderRows(rows.map(function (r) { return normRow(String(r.input || ''), r); }));
        }, function () {
          ui.h.clear(slot);
          slot.appendChild(ui.h.note(ui.reason('failed'), 'warn'));
        });
        return;
      }
      Promise.all(items.map(function (ip) {
        return Promise.resolve(SHT.ipdb.lookup(ip)).then(function (r) { return normRow(ip, r); },
          function () { return normRow(ip, { ok: false, reason: 'failed' }); });
      })).then(renderRows);
    }

    function probe() {
      if (!ui.h.callable('ipdb.lookup')) return;
      Promise.resolve(SHT.ipdb.lookup('127.0.0.1')).then(function (res) {
        var fail = ui.h.failOf(res);
        if (!fail) { showMeta(res.meta); return; }
        ui.h.clear(slot);
        slot.appendChild(reasonToNode(fail));
      }, function () { /* 探测失败不占据结果区 */ });
    }

    var card = ui.h.section({
      title: 'IP 归属',
      desc: '归属库来自本地导入的数据文件，缺失时不会给出任何推测。',
      actions: [ui.h.button('查询', run, 'primary')],
      body: [modeIn.el, el('div', { class: 'mt12' }, singlePane), batchPane, meta, el('div', { class: 'mt12' }, slot)]
    });
    card.probe = probe;
    return card;
  }

  function searchCard() {
    var slot = el('div');
    var provinceIn = ui.comp.field.text({ label: '省份', placeholder: '例如 浙江' });
    var cityIn = ui.comp.field.text({ label: '城市', placeholder: '例如 杭州' });
    var ispIn = ui.comp.field.text({ label: '运营商', placeholder: '例如 电信' });

    function run() {
      ui.h.clear(slot);
      if (!ui.h.callable('ipdb.search')) { slot.appendChild(ui.h.note('号段反查模块未加载', 'warn')); return; }
      Promise.resolve(SHT.ipdb.search({
        province: provinceIn.get().trim(), city: cityIn.get().trim(),
        isp: ispIn.get().trim(), page: 1, size: 200
      })).then(function (res) {
        ui.h.clear(slot);
        var list = ui.h.okList(res);
        if (!list) {
          var fail = ui.h.failOf(res);
          if (fail === 'db-missing' || fail === 'no-source') { slot.appendChild(ui.comp.dbMissing()); return; }
          slot.appendChild(ui.h.note(ui.reason(fail || 'failed'), 'warn'));
          return;
        }
        if (!list.length) { slot.appendChild(ui.h.note('库内没有匹配的网段记录。')); return; }
        slot.appendChild(ui.h.note('共 ' + (res.total !== undefined ? res.total : list.length) + ' 条匹配，最多展示 200 条。'));
        slot.appendChild(ui.comp.table({
          name: 'ip-search',
          columns: [
            { key: 'start', label: '起始' }, { key: 'end', label: '结束' },
            { key: 'cc', label: '国家' }, { key: 'province', label: '省' },
            { key: 'city', label: '市' }, { key: 'isp', label: '运营商' }
          ],
          rows: list.map(function (r) {
            return {
              start: String(r.start || ''), end: String(r.end || ''), cc: String(r.cc || ''),
              province: String(r.province || ''), city: String(r.city || ''), isp: String(r.isp || '')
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
      desc: '按省、市、运营商反查库内网段，用于核对数据覆盖情况。',
      actions: [ui.h.button('反查', run, 'primary')],
      body: [ui.h.grid([provinceIn.el, cityIn.el, ispIn.el]), el('div', { class: 'mt12' }, slot)]
    });
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);

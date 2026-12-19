(function (root) {
  'use strict';

  var SHT = root.SHT = root.SHT || {};
  var ui = SHT.ui = SHT.ui || {};
  ui.pages = ui.pages || {};
  ui.comp = ui.comp || {};

  function el(tag, props, kids) { return ui.h.el(tag, props, kids); }

  /* 国家/地区代码 → 中文名（从 world 模块取，无模块时退回原代码） */
  function ccName(cc) {
    var code = String(cc || '').trim().toUpperCase();
    if (!code) return '—';
    try {
      if (SHT.world && Array.isArray(SHT.world.list)) {
        for (var i = 0; i < SHT.world.list.length; i += 1) {
          if (SHT.world.list[i].iso2 === code) return SHT.world.list[i].zh + '（' + code + '）';
        }
      }
    } catch (e) { /* 降级到代码 */ }
    return code;
  }

  ui.pages.ip = {
    id: 'ip',
    title: 'IP 与网段',
    group: '查询',
    desc: '用本地数据查 IP 归属（含 IPv6 注册表分类），附带 CIDR 网段计算、IPv6 规范化、号段反查与 UA 解析。数据未导入时不做任何推测。',
    render: function (host) {
      var stack = ui.h.openPage(host, this);
      var missing = [];
      ['ipdb.lookup', 'netcalc.parseCidr', 'netcalc.subnets', 'netcalc.aggregateCidrs', 'netcalc.ipInCidr', 'netcalc.parseUa', 'netcalc.ipv6Normalize']
        .forEach(function (n) { if (!ui.h.callable(n)) missing.push(n); });
      if (missing.length) stack.appendChild(ui.h.missingNotice(missing));

      var tabs = [
        { id: 'query', label: '归属', build: buildQueryTab },
        { id: 'v6', label: 'IPv6', build: function () { return v6Card(); } },
        { id: 'calc', label: '网段', build: function () {
          return ui.h.section({
            title: 'CIDR 计算、拆分与聚合',
            desc: '先算网段信息，再按新前缀拆分；也可以把起止地址转成 CIDR 列表，或把相邻网段合并。',
            body: [ui.comp.cidrBlock()]
          });
        } },
        { id: 'ua', label: 'UA', build: function () { return uaCard(); } }
      ];

      stack.appendChild(el('div', { class: 'card' }, el('div', { class: 'section-body' }, ui.h.tabs(tabs, { sync: true }))));
      return stack;
    }
  };

  function buildQueryTab() {
    var wrap = el('div');
    var card = queryCard();
    var search = searchCard();
    wrap.appendChild(card);
    wrap.appendChild(search);
    card.probe();
    if (search.refreshCountries) search.refreshCountries();
    return wrap;
  }

  function queryCard() {
    var slot = el('div');
    var meta = el('div');
    var singleIn = ui.comp.field.text({ label: '单个 IP', mono: true, placeholder: '例如 203.0.113.10 或 2606:4700::1111' });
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
        country: ccName(res.country),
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
            ['IP', ip], ['国家/地区', ccName(res.country)], ['省份', res.province],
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
        if (!fail || fail === 'not-found') { showMeta(res && res.meta); return; }
        if (fail === 'db-missing' || fail === 'no-source') {
          ui.h.clear(slot);
          slot.appendChild(ui.comp.dbMissing());
        }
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
    var ccIn = ui.comp.field.select({ label: '国家/地区', value: '', options: [{ value: '', label: '全部国家/地区' }] });
    var provinceIn = ui.comp.field.text({ label: '省份', placeholder: '例如 浙江' });
    var cityIn = ui.comp.field.text({ label: '城市', placeholder: '例如 杭州' });
    var ispIn = ui.comp.field.text({ label: '运营商', placeholder: '例如 电信' });
    var ccReady = false;

    function loadCountries() {
      if (ccReady || !ui.h.callable('ipdb.countries')) return;
      Promise.resolve(SHT.ipdb.countries()).then(function (res) {
        var list = (res && res.ok && res.list) ? res.list : [];
        var fresh = el('select', { class: 'select' });
        fresh.appendChild(el('option', { value: '', text: '全部国家/地区' }));
        list.forEach(function (c) {
          fresh.appendChild(el('option', { value: c.cc, text: ccName(c.cc) + ' · ' + c.count + ' 条' }));
        });
        fresh.value = ccIn.get() || '';
        fresh.addEventListener('change', function () { ccIn.set(fresh.value); });
        /* 就地替换 select：不能清空 label 包装，否则标签文字和 select 一起被删掉 */
        var old = ccIn.input;
        if (old && old.parentNode) old.parentNode.replaceChild(fresh, old);
        ccIn.input = fresh;
        ccIn.get = function () { return fresh.value; };
        ccIn.set = function (v) { fresh.value = v || ''; };
        ccReady = true;
      }, function () { /* 保持“全部国家/地区” */ });
    }

    function run() {
      ui.h.clear(slot);
      if (!ui.h.callable('ipdb.search')) { slot.appendChild(ui.h.note('号段反查模块未加载', 'warn')); return; }
      Promise.resolve(SHT.ipdb.search({
        cc: ccIn.get() || '', province: provinceIn.get().trim(), city: cityIn.get().trim(),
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
            { key: 'cc', label: '国家/地区' }, { key: 'province', label: '省/州' },
            { key: 'city', label: '市' }, { key: 'isp', label: '运营商' }
          ],
          rows: list.map(function (r) {
            return {
              start: String(r.start || ''), end: String(r.end || ''), cc: ccName(r.cc),
              province: String(r.province || ''), city: String(r.city || ''), isp: String(r.isp || '')
            };
          })
        }));
      }, function () {
        ui.h.clear(slot);
        slot.appendChild(ui.h.note(ui.reason('failed'), 'warn'));
      });
    }

    var card = ui.h.section({
      title: '号段反查',
      desc: '按国家/地区、省、市、运营商反查库内网段，用于核对数据覆盖情况。',
      actions: [ui.h.button('反查', run, 'primary')],
      body: [ui.h.grid([ccIn.el]), el('div', { class: 'mt12' }, ui.h.grid([provinceIn.el, cityIn.el, ispIn.el])), el('div', { class: 'mt12' }, slot)]
    });
    card.refreshCountries = loadCountries;
    return card;
  }

  function v6Card() {
    var slot = el('div');
    var input = ui.comp.field.text({ label: 'IPv6 地址', mono: true, placeholder: '例如 2001:0db8:0000:0000:0000:ff00:0042:8329' });

    function run() {
      ui.h.clear(slot);
      if (!ui.h.callable('netcalc.ipv6Normalize')) { slot.appendChild(ui.h.note('IPv6 规范化模块未加载', 'warn')); return; }
      var value = input.get().trim();
      if (!value) { slot.appendChild(ui.h.note('请先输入地址', 'warn')); return; }
      var res = SHT.netcalc.ipv6Normalize(value);
      var check = ui.h.okText(res);
      if (!check.ok) {
        var why = check.reason === 'empty-result' ? 'invalid-input' : check.reason;
        slot.appendChild(ui.h.note(ui.reason(why), 'warn'));
        return;
      }
      slot.appendChild(el('div', { class: 'result-block' }, [
        el('div', { class: 'result-value', text: check.text }),
        ui.h.button('复制', function () {
          ui.copy(check.text).then(function (ok) { ui.toast(ok ? '已复制' : '复制未完成，可选择后手动复制', ok ? '' : 'bad'); });
        }, 'sm')
      ]));
      slot.appendChild(el('p', { class: 'field-hint mt12', text: '规范化只改动写法，不涉及网络可达性判断。' }));
    }

    return ui.h.section({
      title: 'IPv6 规范化',
      desc: '把完整写法压缩成标准形式。',
      actions: [ui.h.button('规范化', run, 'primary')],
      body: [input.el, el('div', { class: 'mt12' }, slot)]
    });
  }

  function uaCard() {
    var slot = el('div');
    var input = ui.comp.field.textarea({
      label: 'User-Agent', rows: 3,
      placeholder: '粘贴浏览器 UA 字符串',
      value: typeof navigator !== 'undefined' ? navigator.userAgent : ''
    });

    function run() {
      ui.h.clear(slot);
      if (!ui.h.callable('netcalc.parseUa')) { slot.appendChild(ui.h.note('UA 解析模块未加载', 'warn')); return; }
      var value = input.get().trim();
      if (!value) { slot.appendChild(ui.h.note('请先输入 UA', 'warn')); return; }
      var res = SHT.netcalc.parseUa(value);
      if (!res || typeof res !== 'object' || res.ok === false) {
        slot.appendChild(ui.h.note(ui.reason(res && res.reason || 'failed'), 'warn'));
        return;
      }
      slot.appendChild(ui.h.kv([
        ['浏览器', res.browser], ['版本', res.version], ['内核', res.engine],
        ['操作系统', res.os], ['系统版本', res.osVersion],
        ['设备', res.device], ['自动化/爬虫', res.isBot ? '是' : '否']
      ]));
    }

    return ui.h.section({
      title: 'UA 解析器',
      desc: '识别浏览器、内核、系统与设备类型。',
      actions: [ui.h.button('解析', run, 'primary')],
      body: [input.el, el('div', { class: 'mt12' }, slot)]
    });
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);

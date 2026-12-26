(function (root) {
  'use strict';

  var SHT = root.SHT = root.SHT || {};
  var ui = SHT.ui = SHT.ui || {};
  ui.pages = ui.pages || {};

  function el(tag, props, kids) { return ui.h.el(tag, props, kids); }

  function countryOptions() {
    return (SHT.addr ? SHT.addr.list() : []).map(function (c) {
      return { value: c.code, label: c.code + ' · ' + c.zh + (c.hasPostcode ? '' : '（无邮编）') };
    });
  }

  /* 末级邮编库覆盖 40 国（含中国区县），其余国家只做格式校验。
     标注在首次查询解压邮编库后才准确，故初始只列国家，showMeta 时再刷新标签 */
  function postcodeDbOptions(withCoverage) {
    return (SHT.addr ? SHT.addr.list() : []).map(function (c) {
      var tail = '';
      if (!c.hasPostcode) tail = '（无邮编）';
      else if (withCoverage) tail = c.code === 'CN' ? ' · 末级：区县' : (SHT.addr.hasPostcodeData(c.code) ? '' : '（无末级库）');
      return { value: c.code, label: c.code + ' · ' + c.zh + tail };
    });
  }

  /* ---------- 邮编校验与识别 ---------- */
  function postcodeTab() {
    var wrap = el('div');
    var out = el('div');
    var detectOut = el('div');

    var ccIn = ui.comp.field.select({ label: '国家或地区', value: 'CN', options: countryOptions() });
    var codeIn = ui.comp.field.text({ label: '邮编', mono: true, value: '100000', placeholder: '输入邮编，例如 100000' });

    function run() {
      ui.h.clear(out);
      if (!ui.h.callable('addr.validatePostcode')) { out.appendChild(ui.h.note('地址模块未加载', 'warn')); return; }
      var res = SHT.addr.validatePostcode(ccIn.get(), codeIn.get());
      if (res && res.ok) {
        out.appendChild(ui.h.note('格式符合 ' + (res.countryZh || res.country) + ' 的邮编规则。', 'ok'));
        out.appendChild(el('div', { class: 'mt12' }, ui.h.kv([['规范化', res.code], ['示例', res.example || '—']])));
        return;
      }
      var reason = res && res.none ? ('该国家或地区不使用邮编（' + (SHT.addr.lookup(ccIn.get()) || {}).zh + '）')
        : ui.reason(res && res.reason || 'bad-postcode');
      out.appendChild(ui.h.note(reason, 'warn'));
      if (res && res.example) out.appendChild(el('p', { class: 'field-hint mt12', text: '该国家/地区邮编示例：' + res.example }));
    }

    function detect() {
      ui.h.clear(detectOut);
      if (!ui.h.callable('addr.detectPostcode')) { detectOut.appendChild(ui.h.note('地址模块未加载', 'warn')); return; }
      var res = SHT.addr.detectPostcode(codeIn.get());
      if (!res || res.ok === false) { detectOut.appendChild(ui.h.note(ui.reason(res && res.reason || 'bad-postcode'), 'warn')); return; }
      detectOut.appendChild(el('p', { class: 'field-hint', text: '该写法可匹配以下 ' + res.matches.length + ' 个国家或地区：' }));
      detectOut.appendChild(el('div', { class: 'mt12' }, ui.comp.table({
        name: 'postcode-detect',
        columns: [{ key: 'code', label: '代码' }, { key: 'zh', label: '国家/地区', mono: false }, { key: 'example', label: '示例' }],
        rows: res.matches
      })));
    }

    wrap.appendChild(ui.h.section({
      title: '邮编校验',
      desc: '按内置的各国邮编格式规则校验写法，只判断格式不判断是否存在。',
      actions: [ui.h.button('校验', run, 'primary'), ui.h.button('识别国家', detect)],
      body: [ui.h.grid([ccIn.el, codeIn.el]), el('div', { class: 'mt12' }, out), el('div', { class: 'mt12' }, detectOut)]
    }));
    return wrap;
  }

  /* ---------- 地址格式化与示例生成 ---------- */
  function formatTab() {
    var wrap = el('div');
    var partsSlot = el('div', { class: 'mt12' });
    var out = el('div');

    var ccIn = ui.comp.field.select({ label: '国家或地区', value: 'CN', options: countryOptions() });
    var fields = {};
    var inputs = {};

    function buildFields() {
      ui.h.clear(partsSlot);
      fields = {};
      inputs = {};
      if (!SHT.addr) return;
      var info = SHT.addr.lookup(ccIn.get());
      if (!info) return;
      info.fields.forEach(function (f) {
        var ph = f.key === 'postcode' ? ('例如 ' + (info.example || '')) : ('填写' + f.label);
        var inp = ui.comp.field.text({ label: f.label, placeholder: ph });
        inputs[f.key] = inp;
        fields[f.key] = f.label;
      });
      partsSlot.appendChild(ui.h.grid(Object.keys(inputs).map(function (k) { return inputs[k].el; })));
      partsSlot.appendChild(el('p', { class: 'field-hint mt12', text: '字段顺序按当地书写习惯排列；留空的字段不会出现在结果里。' }));
    }

    function collect() {
      var parts = {};
      Object.keys(inputs).forEach(function (k) {
        var v = inputs[k].get().trim();
        if (v) parts[k] = v;
      });
      return parts;
    }

    function runFormat() {
      ui.h.clear(out);
      if (!ui.h.callable('addr.formatAddress')) { out.appendChild(ui.h.note('地址模块未加载', 'warn')); return; }
      var res = SHT.addr.formatAddress(ccIn.get(), collect());
      if (!res || res.ok === false) { out.appendChild(ui.h.note(ui.reason(res && res.reason || 'failed'), 'warn')); return; }
      out.appendChild(ui.h.kv([['国家/地区', res.countryZh + ' (' + res.country + ')'], ['格式化结果', res.text]]));
    }

    function runSample() {
      ui.h.clear(out);
      if (!ui.h.callable('addr.randomAddress')) { out.appendChild(ui.h.note('地址模块未加载', 'warn')); return; }
      var res = SHT.addr.randomAddress(ccIn.get());
      if (!res || res.ok === false) { out.appendChild(ui.h.note(ui.reason(res && res.reason || 'failed'), 'warn')); return; }
      out.appendChild(ui.h.kv([['国家/地区', res.countryZh + ' (' + res.country + ')'], ['示例地址', res.text]]));
      out.appendChild(ui.h.note('示例数据：街道名与城市取自公开常见地名，门牌号为随机数，仅用于展示地址格式，不对应真实住户。', 'warn'));
      Object.keys(inputs).forEach(function (k) {
        if (res.parts[k] !== undefined) inputs[k].set(res.parts[k]);
      });
    }

    var listener = function () { ui.h.clear(out); buildFields(); };
    ccIn.input.addEventListener('change', listener);

    buildFields();

    wrap.appendChild(ui.h.section({
      title: '地址结构与格式化',
      desc: '选择国家或地区后按当地字段顺序填写，生成格式化后的地址文本。',
      actions: [ui.h.button('格式化', runFormat, 'primary'), ui.h.button('生成示例地址', runSample)],
      body: [ui.h.grid([ccIn.el]), partsSlot, el('div', { class: 'mt12' }, out)]
    }));
    return wrap;
  }

  /* ---------- 国家与地区邮编规则表 ---------- */
  function rulesTab() {
    var wrap = el('div');
    var slot = el('div');
    var qIn = ui.comp.field.text({ label: '检索', placeholder: '国家名、英文名或 ISO 代码' });

    function paint() {
      ui.h.clear(slot);
      if (!SHT.addr) { slot.appendChild(ui.h.note('地址模块未加载', 'warn')); return; }
      var needle = qIn.get().trim().toLowerCase();
      var rows = SHT.addr.list().filter(function (c) {
        if (!needle) return true;
        return c.code.toLowerCase() === needle || c.zh.indexOf(needle) >= 0 || c.en.toLowerCase().indexOf(needle) >= 0;
      }).map(function (c) {
        var info = SHT.addr.lookup(c.code);
        return {
          code: c.code, zh: c.zh, en: c.en,
          label: info.postcodeLabel || '—',
          example: c.example || '—',
          fields: info.fields.map(function (f) { return f.label; }).join(' → ')
        };
      });
      slot.appendChild(el('p', { class: 'field-hint', text: '共 ' + rows.length + ' 个国家和地区。' }));
      slot.appendChild(el('div', { class: 'mt12' }, ui.comp.table({
        name: 'addr-rules',
        columns: [
          { key: 'code', label: '代码' }, { key: 'zh', label: '国家/地区', mono: false },
          { key: 'en', label: '英文名', mono: false }, { key: 'label', label: '邮编称谓', mono: false },
          { key: 'example', label: '示例' }, { key: 'fields', label: '地址字段顺序', mono: false }
        ],
        rows: rows
      })));
    }

    qIn.input.addEventListener('input', paint);
    paint();

    wrap.appendChild(ui.h.section({
      title: '各国邮编与地址结构',
      desc: '邮编格式、示例与地址书写字段顺序一览，可复制或导出 CSV。',
      actions: [ui.h.button('检索', paint, 'primary')],
      body: [qIn.el, el('div', { class: 'mt12' }, slot)]
    }));
    return wrap;
  }

  /* ---------- 末级邮编查询（中国到区县，其余到末级） ---------- */
  function postcodeDbTab() {
    var wrap = el('div');
    var out = el('div');
    var searchOut = el('div');
    var metaOut = el('div');
    var countryOpts = postcodeDbOptions(false);

    var ccIn = ui.comp.field.select({ label: '国家或地区', value: 'CN', options: countryOpts });
    var pcIn = ui.comp.field.text({ label: '邮编', mono: true, value: '100010', placeholder: '输入末级邮编，例如 100010、SW1A 1AA、100-0001' });

    var qIn = ui.comp.field.text({ label: '按地名查邮编', value: '', placeholder: '省 / 市 / 区县 / 街道，例如 朝阳、London' });

    function refreshCoverage() {
      var cur = ccIn.get();
      while (ccIn.input.firstChild) ccIn.input.removeChild(ccIn.input.firstChild);
      postcodeDbOptions(true).forEach(function (o) {
        ccIn.input.appendChild(el('option', { value: o.value, text: o.label, selected: o.value === cur }));
      });
      ccIn.input.value = cur;
    }

    function showMeta() {
      ui.h.clear(metaOut);
      if (!ui.h.callable('addr.postcodeMeta')) return;
      var m = SHT.addr.postcodeMeta();
      if (!m || m.ok === false) { metaOut.appendChild(ui.h.note(ui.reason(m && m.reason || 'db-missing'), 'warn')); return; }
      refreshCoverage();
      metaOut.appendChild(el('p', { class: 'field-hint', text: '邮编库：' + m.count + ' 条 · ' + m.countries.length + ' 个国家/地区（另有中国区县级 ' + m.cnCount + ' 条）· 来源：' + m.source + ' · 更新：' + m.updatedAt }));
    }

    function runLookup() {
      ui.h.clear(out);
      if (!ui.h.callable('addr.lookupPostcode')) { out.appendChild(ui.h.note('邮编库模块未加载', 'warn')); return; }
      var res = SHT.addr.lookupPostcode(ccIn.get(), pcIn.get());
      if (!res || res.ok === false) { out.appendChild(ui.h.note(ui.reason(res && res.reason || 'not-found'), 'warn')); showMeta(); return; }
      out.appendChild(el('p', { class: 'field-hint', text: (res.exact ? '精确命中 '+ res.total + ' 条' : '按前缀命中 ' + res.total + ' 条（只输到部分位）') }));
      out.appendChild(el('div', { class: 'mt12' }, ui.comp.table({
        name: 'postcode-lookup',
        columns: [{ key: 'postcode', label: '邮编' }, { key: 'place', label: '末级地名', mono: false }, { key: 'city', label: '市/区', mono: false }, { key: 'province', label: '省/州', mono: false }],
        rows: res.rows
      })));
      showMeta();
    }

    function runSearch() {
      ui.h.clear(searchOut);
      if (!ui.h.callable('addr.searchPostcode')) { searchOut.appendChild(ui.h.note('邮编库模块未加载', 'warn')); return; }
      var res = SHT.addr.searchPostcode(ccIn.get(), qIn.get());
      if (!res || res.ok === false) { searchOut.appendChild(ui.h.note(ui.reason(res && res.reason || 'not-found'), 'warn')); showMeta(); return; }
      searchOut.appendChild(el('p', { class: 'field-hint', text: '命中 ' + res.total + ' 条' + (res.total > 100 ? '，显示前 100 条' : '') }));
      searchOut.appendChild(el('div', { class: 'mt12' }, ui.comp.table({
        name: 'postcode-search',
        columns: [{ key: 'postcode', label: '邮编' }, { key: 'place', label: '末级地名', mono: false }, { key: 'city', label: '市/区', mono: false }, { key: 'province', label: '省/州', mono: false }],
        rows: res.rows
      })));
      showMeta();
    }

    /* 邮编库 30MB（ defeate 后 ~4.6MB），首次查询才解压；build 阶段不碰，避免 tabs 急切构建拖慢页面打开 */
    metaOut.appendChild(el('p', { class: 'field-hint', text: '点击「查地名」或「检索邮编」后才会解压本地邮编库（首次约 1 秒）。' }));

    wrap.appendChild(ui.h.section({
      title: '末级邮编查询',
      desc: '中国到区县级，英国/加拿大/荷兰到完整末级邮编，其余到城市或末级邮编。内置库覆盖 40 国（另有中国区县 2878 条），未收录的国家在下拉中标注「无末级库」，仅做格式校验。数据来源与日期由本地数据文件提供。',
      actions: [ui.h.button('查地名', runLookup, 'primary')],
      body: [ui.h.grid([ccIn.el, pcIn.el]), el('div', { class: 'mt12' }, out), el('div', { class: 'mt12' }, metaOut)]
    }));
    wrap.appendChild(ui.h.section({
      title: '按地名查邮编',
      desc: '输入省、市、区县或街道名，返回该地包含的末级邮编列表。',
      actions: [ui.h.button('检索邮编', runSearch, 'primary')],
      body: [ui.h.grid([qIn.el]), el('div', { class: 'mt12' }, searchOut)]
    }));
    return wrap;
  }

  ui.pages.addr = {
    id: 'addr',
    title: '地址邮编',
    group: '查询',
    desc: '各国邮编格式校验、末级邮编查询、地址结构格式化与示例生成，含街道门牌号示例。',
    render: function (host) {
      var stack = ui.h.openPage(host, this);
      var missing = [];
      if (!ui.h.callable('addr.list')) missing.push('addr.list');
      if (!ui.h.callable('addr.validatePostcode')) missing.push('addr.validatePostcode');
      if (missing.length) stack.appendChild(ui.h.missingNotice(missing));
      var tabs = [
        { id: 'postcode', label: '邮编校验', build: postcodeTab },
        { id: 'db', label: '末级邮编', build: postcodeDbTab },
        { id: 'format', label: '地址格式化', build: formatTab },
        { id: 'rules', label: '规则表', build: rulesTab }
      ];
      stack.appendChild(el('div', { class: 'card' }, el('div', { class: 'section-body' }, ui.h.tabs(tabs, { sync: true }))));
      return stack;
    }
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);

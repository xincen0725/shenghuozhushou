(function (root) {
  'use strict';

  var SHT = root.SHT = root.SHT || {};
  var ui = SHT.ui = SHT.ui || {};
  ui.pages = ui.pages || {};

  function el(tag, props, kids) { return ui.h.el(tag, props, kids); }

  var FIELDS = [
    { id: 'idCard', label: '身份证', fn: 'idCard' },
    { id: 'bankCard', label: '银行卡', fn: 'cardNumber' },
    { id: 'uscc', label: '统一社会信用代码', fn: 'uscc' },
    { id: 'mac', label: 'MAC 与厂商', fn: 'macAddress' },
    { id: 'ipv4', label: 'IPv4', fn: 'ipv4' },
    { id: 'ipv6', label: 'IPv6', fn: 'ipv6' },
    { id: 'port', label: '端口', fn: 'port' },
    { id: 'ua', label: '浏览器 UA', fn: 'ua' },
    { id: 'email', label: '邮箱', fn: 'email' },
    { id: 'company', label: '公司名', fn: 'companyEn' },
    { id: 'address', label: '地址', fn: 'addressZh' }
  ];

  var COLUMN_LABEL = {
    idCard: '身份证', bankCard: '银行卡', uscc: '统一社会信用代码', mac: 'MAC',
    ipv4: 'IPv4', ipv6: 'IPv6', port: '端口', ua: 'UA', email: '邮箱',
    company: '公司名', address: '地址', vendor: '厂商', valid: '自校验'
  };

  function checkLuhn(digits) {
    if (!ui.h.callable('random.luhnCheck')) return null;
    try { return SHT.random.luhnCheck(digits) === true; } catch (e) { return null; }
  }

  function selfCheck(field, value) {
    if (!value) return '';
    if (field === 'bankCard') {
      var ok = checkLuhn(value.replace(/\s+/g, ''));
      return ok === null ? '未校验' : ok ? '通过' : '不通过';
    }
    if (field === 'idCard') {
      if (!ui.h.callable('random.idCardParse')) return '未校验';
      var res = SHT.random.idCardParse(value);
      if (!res || typeof res !== 'object') return '未校验';
      return res.valid ? '通过' : '不通过';
    }
    return '';
  }

  ui.pages.mock = {
    id: 'mock',
    title: '模拟数据',
    group: '生成',
    desc: '生成结构合法的测试用身份证、银行卡、统一社会信用代码、MAC、IP、UA 等数据，身份证与银行卡会附自校验结果，仅供本地联调。',
    render: function (host) {
      var stack = ui.h.openPage(host, this);
      var missing = [];
      FIELDS.forEach(function (f) { if (!ui.h.callable('random.' + f.fn)) missing.push('random.' + f.fn); });
      if (missing.length) stack.appendChild(ui.h.missingNotice(missing));

      var st = { picked: ['idCard', 'bankCard', 'email'], count: 10, emailVendor: 'mixed' };
      var slot = el('div');

      var picks = ui.comp.field.checkboxes({
        label: '生成字段', values: st.picked,
        options: FIELDS.map(function (f) { return { value: f.id, label: f.label }; }),
        onChange: function (list) { st.picked = list; }
      });
      var countIn = ui.comp.field.number({ label: '数量', value: 10, min: 1, max: 200, onChange: function (v) { st.count = v; } });

      function vendorOptions() {
        var opts = [{ value: 'mixed', label: '全部厂商混合' }];
        try {
          var list = ui.h.callable('random.emailDomains') ? SHT.random.emailDomains() : [];
          if (!list.length) return opts;
          opts.push({ value: '国内', label: '国内厂商（随机）' }, { value: '国际', label: '国际厂商（随机）' });
          list.forEach(function (d) {
            opts.push({ value: d.id, label: d.group + ' · ' + d.zh + '（@' + d.domain + '）' });
          });
        } catch (e) { /* 降级为仅混合 */ }
        return opts;
      }
      var emailVendorIn = ui.comp.field.select({
        label: '邮箱厂商', value: 'mixed', options: vendorOptions(),
        onChange: function (v) { st.emailVendor = v; }
      });

      function makeOne(field) {
        var args = {};
        if (field.id === 'email') args.vendor = st.emailVendor;
        var res = SHT.random[field.fn](args);
        if (!res || res.ok === false) return '';
        var check = ui.h.okText(res, 'value');
        return check.ok ? check.text : '';
      }

      function run() {
        ui.h.clear(slot);
        var picked = st.picked.filter(function (id) { return FIELDS.some(function (f) { return f.id === id; }); });
        if (!picked.length) { slot.appendChild(ui.h.note('请至少勾选一个字段', 'warn')); return; }
        var rows = [];
        for (var i = 0; i < st.count; i += 1) {
          var row = {};
          picked.forEach(function (id) {
            if (id === 'mac') {
              var m = SHT.random.macAddress({});
              row.mac = m && typeof m === 'object' ? String(m.value || '') : String(m || '');
              row.vendor = m && typeof m === 'object' ? String(m.vendor || '') : '';
              return;
            }
            row[id] = makeOne(FIELDS.filter(function (f) { return f.id === id; })[0]);
          });
          var checks = [];
          if (picked.indexOf('idCard') >= 0 && row.idCard) checks.push('身份证' + selfCheck('idCard', row.idCard));
          if (picked.indexOf('bankCard') >= 0 && row.bankCard) checks.push('银行卡' + selfCheck('bankCard', row.bankCard));
          row.check = checks.join(' · ');
          rows.push(row);
        }
        var cols = picked.map(function (id) { return { key: id, label: COLUMN_LABEL[id] || id }; });
        if (picked.indexOf('mac') >= 0) cols.push({ key: 'vendor', label: '厂商' });
        cols.push({ key: 'check', label: '校验' });
        slot.appendChild(ui.comp.table({ name: 'mock', columns: cols, rows: rows, exportName: true }));
        slot.appendChild(ui.h.note('生成值仅用于本地测试与联调，不对应任何真实个人或机构。'));
      }

      stack.appendChild(ui.h.section({
        title: '字段与数量',
        desc: '勾选需要的字段，一次生成多行。邮箱可按厂商选择域名（QQ / 163 / Gmail / Outlook 等），也支持混合。',
        actions: [ui.h.button('生成', run, 'primary')],
        body: [picks.el, el('div', { class: 'mt12' }, ui.h.grid([countIn.el, emailVendorIn.el]))]
      }));
      stack.appendChild(ui.h.section({ title: '结果', desc: '表格可复制或导出 CSV。', body: slot }));
      stack.appendChild(idParserCard());
      run();
      return stack;
    }
  };

  function idParserCard() {
    var slot = el('div');
    var input = ui.comp.field.text({ label: '身份证号', mono: true, placeholder: '输入 18 位身份证号' });

    function run() {
      ui.h.clear(slot);
      if (!ui.h.callable('random.idCardParse')) { slot.appendChild(ui.h.note('解析模块未加载', 'warn')); return; }
      var value = input.get().trim();
      if (!value) { slot.appendChild(ui.h.note('请先输入身份证号', 'warn')); return; }
      var res = SHT.random.idCardParse(value);
      if (!res || typeof res !== 'object') { slot.appendChild(ui.h.note(ui.reason('failed'), 'warn')); return; }
      if (res.ok === false) { slot.appendChild(ui.h.note(ui.reason(res.reason || res.error), 'warn')); return; }
      slot.appendChild(ui.h.kv([
        ['行政区划', res.region], ['出生日期', res.birth],
        ['性别', res.gender === 'male' ? '男' : res.gender === 'female' ? '女' : '未知'],
        ['顺序码', res.seq], ['校验位', res.valid ? '校验通过' : '校验不通过']
      ]));
      if (!res.valid) slot.appendChild(ui.h.note('校验位不匹配，该号码不符合编码规则。', 'danger'));
    }

    return ui.h.section({
      title: '身份证解析',
      desc: '解析行政区划、出生日期、性别并校验校验位。',
      actions: [ui.h.button('解析', run, 'primary')],
      body: [input.el, el('div', { class: 'mt12' }, slot)]
    });
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);

(function (root) {
  'use strict';

  var SHT = root.SHT = root.SHT || {};
  var ui = SHT.ui = SHT.ui || {};
  ui.pages = ui.pages || {};

  function el(tag, props, kids) { return ui.h.el(tag, props, kids); }

  ui.pages.netcalc = {
    id: 'netcalc',
    title: '网段计算',
    group: '查询',
    desc: 'CIDR 换算、按新前缀拆分、起止地址转网段、网段聚合、是否在网段内判断、IPv6 规范化与 UA 解析。',
    render: function (host) {
      var stack = ui.h.openPage(host, this);
      var missing = [];
      ['netcalc.parseCidr', 'netcalc.subnets', 'netcalc.aggregateCidrs', 'netcalc.ipInCidr', 'netcalc.parseUa']
        .forEach(function (n) { if (!ui.h.callable(n)) missing.push(n); });
      if (missing.length) stack.appendChild(ui.h.missingNotice(missing));

      stack.appendChild(ui.h.section({
        title: 'CIDR 计算、拆分与聚合',
        desc: '先算网段信息，再按新前缀拆分；也可以把起止地址转成 CIDR 列表，或把相邻网段合并。',
        body: [ui.comp.cidrBlock()]
      }));

      stack.appendChild(v6Card());
      stack.appendChild(uaCard());
      return stack;
    }
  };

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

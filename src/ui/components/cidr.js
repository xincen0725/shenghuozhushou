(function (root) {
  'use strict';

  var SHT = root.SHT = root.SHT || {};
  var ui = SHT.ui = SHT.ui || {};
  ui.comp = ui.comp || {};

  function el(tag, props, kids) { return ui.h.el(tag, props, kids); }

  function guard(target, okHint) {
    ui.h.clear(target);
    if (!ui.h.callable('netcalc.parseCidr')) {
      target.appendChild(ui.h.note('网段计算模块未加载，该区块暂不可用。', 'warn'));
      return false;
    }
    return true;
  }

  ui.comp.cidrBlock = function () {
    var calcSlot = el('div');
    var splitSlot = el('div');
    var rangeSlot = el('div');
    var aggSlot = el('div');
    var insideSlot = el('div');

    var addrIn = ui.comp.field.text({
      label: '网段或地址', mono: true, value: '192.168.1.0/24',
      placeholder: '例如 10.0.0.0/8 或 192.168.1.10/24'
    });
    var prefixIn = ui.comp.field.number({ label: '拆分为新前缀', value: 26, min: 1, max: 128 });
    var startIn = ui.comp.field.text({ label: '起始 IP', mono: true, value: '192.168.1.0' });
    var endIn = ui.comp.field.text({ label: '结束 IP', mono: true, value: '192.168.1.63' });
    var aggIn = ui.comp.field.textarea({ label: '待聚合网段（每行一个）', rows: 3, placeholder: '10.0.0.0/9' });
    var ipIn = ui.comp.field.text({ label: '判断这个 IP 是否在网段内', mono: true, value: '192.168.1.20' });

    function calc() {
      if (!guard(calcSlot)) return;
      var res = SHT.netcalc.parseCidr(addrIn.get().trim());
      var check = ui.h.okText(res, 'network');
      if (!check.ok) {
        calcSlot.appendChild(ui.h.note(ui.reason(check.reason === 'empty-result' ? 'bad-cidr' : check.reason), 'warn'));
        return;
      }
      var isV6 = String(res.family || '').indexOf('6') >= 0;
      var rows = [
        ['网络地址', res.network],
        ['前缀长度', '/' + res.prefix],
        ['可用范围', (res.first || '') + ' – ' + (res.last || '')],
        ['地址总数', res.total],
        ['地址族', isV6 ? 'IPv6' : 'IPv4']
      ];
      if (isV6) {
        var expand = '';
        if (ui.h.callable('netcalc.ipv6Expand')) {
          try { expand = SHT.netcalc.ipv6Expand(res.network) || ''; } catch (e) { expand = ''; }
        }
        rows.splice(1, 0, ['完整展开', expand || '—']);
      } else {
        rows.splice(1, 0, ['广播地址', res.broadcast], ['子网掩码', res.mask], ['可用主机数', res.usable]);
      }
      calcSlot.appendChild(ui.h.kv(rows));
    }

    function split() {
      if (!guard(splitSlot)) return;
      if (!ui.h.callable('netcalc.subnets')) { splitSlot.appendChild(ui.h.note('子网拆分模块未加载。', 'warn')); return; }
      var input = addrIn.get().trim();
      var np = Number(prefixIn.get());
      var info = ui.h.callable('netcalc.parseCidr') ? SHT.netcalc.parseCidr(input) : null;
      if (info && info.ok && Number.isInteger(np) && np >= info.prefix && np <= (info.family === 'ipv6' ? 128 : 32)) {
        var isV6 = String(info.family || '').indexOf('6') >= 0;
        var est = isV6 ? (1n << BigInt(np - info.prefix)) : Math.pow(2, np - info.prefix);
        if (est > 1024) {
          splitSlot.appendChild(ui.h.note('拆分结果超过 1024 个子网，请提高新前缀长度后重试。', 'warn'));
          return;
        }
      }
      var res = SHT.netcalc.subnets(input, prefixIn.get());
      var list = ui.h.okList(res);
      if (!list) { splitSlot.appendChild(ui.h.note(ui.reason(ui.h.failOf(res) || 'bad-prefix'), 'warn')); return; }
      if (list.length > 1024) {
        splitSlot.appendChild(ui.h.note('拆分结果超过 1024 个子网，请提高新前缀长度后重试。', 'warn'));
        return;
      }
      splitSlot.appendChild(ui.h.note('共拆出 ' + list.length + ' 个子网。'));
      splitSlot.appendChild(el('div', { class: 'mt12' }, ui.comp.table({
        name: 'subnets',
        columns: [{ key: 'cidr', label: '子网' }, { key: 'first', label: '起始' }, { key: 'last', label: '结束' }],
        rows: list.map(function (item) {
          if (typeof item === 'string') return { cidr: item, first: '', last: '' };
          var cidr = String(item.cidr || '');
          if (!cidr && item.network !== undefined) {
            cidr = String(item.network) + (item.prefix !== undefined ? '/' + item.prefix : '');
          }
          return {
            cidr: cidr,
            first: String(item.first || ''),
            last: String(item.last || '')
          };
        })
      })));
    }

    function range() {
      if (!guard(rangeSlot)) return;
      if (!ui.h.callable('netcalc.rangeToCidrs')) { rangeSlot.appendChild(ui.h.note('区间换算模块未加载。', 'warn')); return; }
      var res = SHT.netcalc.rangeToCidrs(startIn.get().trim(), endIn.get().trim());
      var list = ui.h.okList(res);
      if (!list) { rangeSlot.appendChild(ui.h.note(ui.reason(ui.h.failOf(res) || 'invalid-input'), 'warn')); return; }
      rangeSlot.appendChild(el('div', { class: 'mt12' }, ui.comp.table({
        name: 'range-cidrs',
        columns: [{ key: 'cidr', label: 'CIDR' }],
        rows: list.map(function (v) { return { cidr: typeof v === 'string' ? v : String(v.cidr || '') }; })
      })));
    }

    function aggregate() {
      if (!guard(aggSlot)) return;
      if (!ui.h.callable('netcalc.aggregateCidrs')) { aggSlot.appendChild(ui.h.note('聚合模块未加载。', 'warn')); return; }
      var list = ui.h.lines(aggIn.get()).map(function (l) { return l.trim(); }).filter(Boolean);
      if (!list.length) { aggSlot.appendChild(ui.h.note('请每行输入一个网段。', 'warn')); return; }
      var res = SHT.netcalc.aggregateCidrs(list);
      var out = ui.h.okList(res);
      if (!out) { aggSlot.appendChild(ui.h.note(ui.reason(ui.h.failOf(res) || 'bad-cidr'), 'warn')); return; }
      aggSlot.appendChild(el('div', { class: 'mt12' }, ui.comp.table({
        name: 'aggregate',
        columns: [{ key: 'cidr', label: '聚合后网段' }],
        rows: out.map(function (v) { return { cidr: typeof v === 'string' ? v : String(v.cidr || '') }; })
      })));
    }

    function inside() {
      if (!guard(insideSlot)) return;
      if (!ui.h.callable('netcalc.ipInCidr')) { insideSlot.appendChild(ui.h.note('网段判断模块未加载。', 'warn')); return; }
      var ip = ipIn.get().trim();
      var cidr = addrIn.get().trim();
      var res = SHT.netcalc.ipInCidr(ip, cidr);
      var fail = ui.h.failOf(res);
      if (fail) { insideSlot.appendChild(ui.h.note(ui.reason(fail), 'warn')); return; }
      var isInside = res.inside === true;
      insideSlot.appendChild(ui.h.note(ip + (isInside ? ' 在 ' : ' 不在 ') + cidr + ' 之内', isInside ? 'ok' : 'warn'));
    }

    return el('div', { class: 'stack' }, [
      ui.h.grid([addrIn.el, ipIn.el]),
      el('div', { class: 'row' }, [
        ui.h.button('计算网段', calc, 'primary'),
        ui.h.button('判断是否在网段内', inside)
      ]),
      calcSlot,
      insideSlot,
      el('div', { class: 'mt16' }, ui.h.grid([prefixIn.el])),
      el('div', { class: 'row' }, [ui.h.button('拆分子网', split)]),
      splitSlot,
      el('div', { class: 'mt16' }, ui.h.grid([startIn.el, endIn.el])),
      el('div', { class: 'row' }, [ui.h.button('起止地址转 CIDR', range)]),
      rangeSlot,
      el('div', { class: 'mt16' }, aggIn.el),
      el('div', { class: 'row' }, [ui.h.button('聚合网段', aggregate)]),
      aggSlot
    ]);
  };

  ui.comp.cidrBlock.calc = function () { return null; };
})(typeof globalThis !== 'undefined' ? globalThis : this);

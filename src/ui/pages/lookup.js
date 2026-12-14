(function (root) {
  'use strict';

  var SHT = root.SHT = root.SHT || {};
  var ui = SHT.ui = SHT.ui || {};
  ui.pages = ui.pages || {};

  function el(tag, props, kids) { return ui.h.el(tag, props, kids); }

  var KINDS = [
    { value: 'http', label: 'HTTP 状态码' },
    { value: 'mime', label: 'MIME 类型' },
    { value: 'port', label: '端口' },
    { value: 'dns', label: 'DNS 记录类型' },
    { value: 'plate', label: '车牌归属' },
    { value: 'area', label: '区号' },
    { value: 'carrier', label: '快递承运商' }
  ];

  function useHttp(q) {
    var list = [];
    var code = parseInt(q, 10);
    if (isFinite(code)) {
      var one = SHT.lookup.httpStatus(code);
      if (one && typeof one === 'object' && one.code) list.push(one);
    }
    if (!list.length) {
      for (var c = 100; c <= 599; c += 1) {
        var r = SHT.lookup.httpStatus(c);
        if (r && typeof r === 'object' && r.code) list.push(r);
      }
    }
    return {
      columns: [{ key: 'code', label: '状态码' }, { key: 'name', label: '名称' }, { key: 'desc', label: '说明' }],
      rows: list.map(function (r) { return { code: String(r.code), name: String(r.name || ''), desc: String(r.desc || '') }; })
    };
  }

  function useMime(q) {
    if (ui.h.callable('lookup.mimeLookup')) {
      var res = SHT.lookup.mimeLookup(q);
      var list = ui.h.okList(res);
      if (list && list.length) return mimeRows(list);
      if (res && typeof res === 'object' && (res.mime || res.type)) return mimeRows([res]);
    }
    if (ui.h.callable('lookup.mimeOf') && q) {
      var one = SHT.lookup.mimeOf(q);
      if (one && typeof one === 'object' && one.ok !== false && (one.mime || one.type)) return mimeRows([one]);
    }
    return mimeRows([]);
  }

  function mimeRows(list) {
    return {
      columns: [{ key: 'ext', label: '扩展名' }, { key: 'type', label: 'MIME' }, { key: 'desc', label: '类别' }],
      rows: list.map(function (r) {
        return {
          ext: String(r.ext || r.extension || ''),
          type: String(r.mime || r.type || ''),
          desc: String(r.desc || r.title || r.category || '')
        };
      }).filter(function (r) { return r.type; })
    };
  }

  function usePort(q) {
    var list = [];
    var port = parseInt(q, 10);
    if (isFinite(port)) {
      var one = SHT.lookup.portInfo(port);
      if (one && typeof one === 'object' && one.ok !== false && one.service) list.push(one);
    }
    if (!list.length) {
      [20, 21, 22, 23, 25, 53, 67, 68, 80, 110, 123, 143, 161, 389, 443, 445, 465, 514, 587, 636, 993, 995,
        1433, 1521, 2049, 2375, 2376, 3000, 3306, 3389, 5432, 5601, 5672, 6379, 8080, 8443, 9000, 9200, 11211, 27017]
        .forEach(function (p) {
          var r = SHT.lookup.portInfo(p);
          if (r && typeof r === 'object' && r.ok !== false && r.service) list.push(r);
        });
    }
    return {
      columns: [{ key: 'port', label: '端口' }, { key: 'service', label: '服务' }, { key: 'proto', label: '协议' }, { key: 'desc', label: '说明' }],
      rows: list.map(function (r) {
        return { port: String(r.port), service: String(r.service || ''), proto: String(r.proto || ''), desc: String(r.desc || '') };
      })
    };
  }

  function useDns(q) {
    var known = ['A', 'AAAA', 'CNAME', 'MX', 'NS', 'TXT', 'SOA', 'PTR', 'SRV', 'CAA', 'NAPTR', 'DS', 'DNSKEY'];
    var list = [];
    if (q) {
      var one = SHT.lookup.dnsType(q.toUpperCase());
      if (one && typeof one === 'object' && one.ok !== false && one.type) list.push(one);
    }
    if (!list.length) {
      known.forEach(function (t) {
        var r = SHT.lookup.dnsType(t);
        if (r && typeof r === 'object' && r.ok !== false && r.type) list.push(r);
      });
    }
    return {
      columns: [{ key: 'type', label: '类型' }, { key: 'code', label: '编号' }, { key: 'desc', label: '用途' }],
      rows: list.map(function (r) {
        return { type: String(r.type), code: String(r.code === undefined ? '' : r.code), desc: String(r.desc || '') };
      })
    };
  }

  function usePlate(q) {
    if (!ui.h.callable('lookup.plateRegion')) return { columns: [], rows: [] };
    if (!q) return { columns: [], rows: [] };
    var res = SHT.lookup.plateRegion(q);
    if (!res || res.ok === false) return { columns: [], rows: [], fail: res && res.reason };
    var rows = Array.isArray(res.list) ? res.list : [res];
    return {
      columns: [{ key: 'province', label: '省份' }, { key: 'city', label: '城市' }, { key: 'letter', label: '发牌机关代号' }],
      rows: rows.map(function (r) {
        return { province: String(r.province || ''), city: String(r.city || ''), letter: String(r.letter || '') };
      })
    };
  }

  function useArea(q) {
    if (!ui.h.callable('lookup.areaCode')) return { columns: [], rows: [] };
    var res = SHT.lookup.areaCode(q);
    if (!res || res.ok === false) return { columns: [], rows: [], fail: res && res.reason };
    var rows = Array.isArray(res.list) ? res.list : (ui.h.okList(res) || [res]);
    return {
      columns: [{ key: 'code', label: '区号' }, { key: 'area', label: '地区' }],
      rows: rows.map(function (r) {
        return {
          code: String(r.code || r.areaCode || ''),
          area: String(r.area || r.city || r.province || r.name || '')
        };
      })
    };
  }
  function useCarrier(q) {
    if (!ui.h.callable('lookup.carrierByTracking')) return { columns: [], rows: [] };
    var res = SHT.lookup.carrierByTracking(q);
    if (!res || res.ok === false) return { columns: [], rows: [], fail: res && res.reason };
    var list = Array.isArray(res.candidates) && res.candidates.length ? res.candidates : [res];
    return {
      columns: [{ key: 'carrier', label: '承运商' }, { key: 'rule', label: '识别依据' }],
      rows: list.map(function (r) {
        return { carrier: String(r.carrier || ''), rule: String(r.rule || '') };
      }).filter(function (r) { return r.carrier; })
    };
  }

  ui.pages.lookup = {
    id: 'lookup',
    title: '速查表',
    group: '查询',
    desc: 'HTTP 状态码、MIME 类型、常用端口、DNS 记录类型、车牌归属、区号与快递承运商识别，统一搜索框一次查完。',
    render: function (host) {
      var stack = ui.h.openPage(host, this);
      var missing = [];
      ['lookup.httpStatus', 'lookup.mimeOf', 'lookup.portInfo', 'lookup.dnsType', 'lookup.plateRegion', 'lookup.areaCode', 'lookup.carrierByTracking']
        .forEach(function (n) { if (!ui.h.callable(n)) missing.push(n); });
      if (missing.length) stack.appendChild(ui.h.missingNotice(missing));
      var st = { kind: 'http' };
      var slot = el('div');
      var qIn = ui.comp.field.text({ label: '搜索', placeholder: '状态码、扩展名、端口号、车牌或区号', onChange: function () { } });
      var kindIn = ui.comp.field.segmented({
        label: '查询类别', value: 'http', options: KINDS,
        onChange: function (v) { st.kind = v; run(); }
      });

      function run() {
        ui.h.clear(slot);
        var q = qIn.get().trim();
        var res;
        if (st.kind === 'http') res = useHttp(q);
        else if (st.kind === 'mime') res = useMime(q);
        else if (st.kind === 'port') res = usePort(q);
        else if (st.kind === 'dns') res = useDns(q);
        else if (st.kind === 'plate') res = usePlate(q);
        else if (st.kind === 'area') res = useArea(q);
        else res = useCarrier(q);
        if (res.fail) { slot.appendChild(ui.h.note(ui.reason(res.fail), 'warn')); return; }
        if (!res.rows || !res.rows.length) {
          slot.appendChild(ui.h.empty({
            title: '没有匹配记录',
            desc: st.kind === 'plate' ? '请输入完整车牌，例如 浙A12345。' : '换一个关键词试试，或切换到其他类别。'
          }));
          return;
        }
        slot.appendChild(ui.comp.table({ name: 'lookup-' + st.kind, columns: res.columns, rows: res.rows }));
      }

      stack.appendChild(ui.h.section({
        title: '查表',
        desc: '所有表格随包内置，查不到时给出空状态而不是猜测。',
        actions: [ui.h.button('查询', run, 'primary')],
        body: [qIn.el, el('div', { class: 'mt12' }, kindIn.el), el('div', { class: 'mt12' }, slot)]
      }));
      run();
      return stack;
    }
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);

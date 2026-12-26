(function (root) {
  'use strict';

  var SHT = root.SHT = root.SHT || {};
  var ui = SHT.ui = SHT.ui || {};
  ui.pages = ui.pages || {};

  function el(tag, props, kids) { return ui.h.el(tag, props, kids); }

  var UNITS = [
    { kind: 'length', label: '长度', tableKey: 'length', units: { mm: '毫米', cm: '厘米', m: '米', km: '公里', in: '英寸', ft: '英尺', yd: '码', mi: '英里', shi_cun: '市寸', shi_chi: '市尺', shi_zhang: '市丈', shi_li: '市里' }, def: 'm', to: 'km' },
    { kind: 'weight', label: '重量', tableKey: 'weight', units: { mg: '毫克', g: '克', kg: '公斤', t: '吨', oz: '盎司', lb: '磅', shi_liang: '市两', shi_jin: '市斤', shi_dan: '市担' }, def: 'kg', to: 'lb' },
    { kind: 'area', label: '面积', tableKey: 'area', units: { m2: '平方米', km2: '平方公里', cm2: '平方厘米', ha: '公顷', acre: '英亩', mu: '亩' }, def: 'm2', to: 'mu' },
    { kind: 'storage', label: '存储', tableKey: 'storage', units: { B: '字节', KB: 'KB（1024）', MB: 'MB（1024）', GB: 'GB（1024）', TB: 'TB（1024）', KiB: 'KiB', MiB: 'MiB', GiB: 'GiB', TiB: 'TiB', kB: 'kB（1000）', mB: 'mB（1000）', gB: 'gB（1000）', tB: 'tB（1000）' }, def: 'MB', to: 'GB' },
    { kind: 'temp', label: '温度', tableKey: 'temp', units: { c: '摄氏 °C', f: '华氏 °F', k: '开尔文 K' }, def: 'c', to: 'f' }
  ];

  function metaOf(kind) {
    return UNITS.filter(function (u) { return u.kind === kind; })[0];
  }

  /* 重建 select 的 <option> 列表并设值 */
  function fillOptions(sel, options, value) {
    ui.h.clear(sel);
    options.forEach(function (o) {
      sel.appendChild(el('option', { value: o.value, text: o.label }));
    });
    sel.value = value;
  }

  ui.pages.convert = {
    id: 'convert',
    title: '单位与进制',
    group: '生成',
    desc: '长度、重量、面积、存储（1000/1024 双口径）、温度换算，含中国市制单位，以及 2–36 进制互转。',
    render: function (host) {
      var stack = ui.h.openPage(host, this);
      var out = el('div');

      var kindIn = ui.comp.field.select({
        label: '类型', value: 'length',
        options: UNITS.map(function (u) { return { value: u.kind, label: u.label }; })
      });
      var valIn = ui.comp.field.text({ label: '数值', mono: true, value: '1' });
      var fromIn = ui.comp.field.select({ label: '从', value: 'm', options: [] });
      var toIn = ui.comp.field.select({ label: '到', value: 'km', options: [] });

      function currentMeta() { return metaOf(kindIn.get()); }

      function syncUnits() {
        var meta = currentMeta();
        var opts = Object.keys(meta.units).map(function (k) { return { value: k, label: meta.units[k] }; });
        fillOptions(fromIn.input, opts, meta.def);
        fillOptions(toIn.input, opts, meta.to);
      }

      function run() {
        ui.h.clear(out);
        var meta = currentMeta();
        var v = Number(valIn.get());
        if (!isFinite(v)) { out.appendChild(ui.h.note('数值无效，请输入数字', 'warn')); return; }
        var res;
        if (meta.kind === 'temp') {
          var chk = SHT.conv.tempCheck(v, fromIn.get());
          if (!chk.ok) {
            out.appendChild(ui.h.note(chk.reason === 'below-absolute-zero' ? ui.reason('below-absolute-zero') : '单位无效', 'warn'));
            return;
          }
          res = SHT.conv.tempConvert(v, fromIn.get(), toIn.get());
        } else {
          res = SHT.conv.convertUnit(v, fromIn.get(), toIn.get(), SHT.conv.unitTables[meta.tableKey]);
        }
        var text = SHT.conv.formatUnit(res);
        if (text === null) { out.appendChild(ui.h.note('单位无效', 'warn')); return; }
        out.appendChild(ui.h.kv([
          [v + ' ' + meta.units[fromIn.get()], text + ' ' + meta.units[toIn.get()]]
        ]));
        if (meta.kind === 'length') {
          var m = SHT.conv.convertUnit(v, fromIn.get(), 'm', SHT.conv.unitTables.length);
          if (m !== null && isFinite(m)) {
            out.appendChild(el('p', { class: 'field-hint mt12', text: '≈ ' + SHT.conv.formatUnit(m) + ' 米' }));
          }
        }
      }

      kindIn.input.addEventListener('change', function () {
        syncUnits();
        run();
      });
      fromIn.input.addEventListener('change', run);
      toIn.input.addEventListener('change', run);

      syncUnits();

      stack.appendChild(ui.h.section({
        title: '单位换算',
        desc: '换算按 IEEE 双精度计算，结果保留 12 位有效数字；极值以科学计数法显示。',
        actions: [ui.h.button('换算', run, 'primary')],
        body: [ui.h.grid([kindIn.el, valIn.el, fromIn.el, toIn.el]), el('div', { class: 'mt12' }, out)]
      }));

      /* ---------- 进制 ---------- */
      var baseVal = ui.comp.field.text({ label: '数值', mono: true, value: '255' });
      var baseFrom = ui.comp.field.select({
        label: '源进制', value: '10',
        options: [2, 8, 10, 16, 32, 36].map(function (b) { return { value: String(b), label: b + ' 进制' }; })
      });
      var baseTo = ui.comp.field.select({
        label: '目标进制', value: '16',
        options: [2, 8, 10, 16, 32, 36].map(function (b) { return { value: String(b), label: b + ' 进制' }; })
      });
      var baseOut = el('div');
      function baseRun() {
        ui.h.clear(baseOut);
        var res = SHT.conv.baseConvert(baseVal.get().trim(), baseFrom.get(), baseTo.get());
        if (res === null) { baseOut.appendChild(ui.h.note('数值与源进制不匹配', 'warn')); return; }
        baseOut.appendChild(el('pre', { class: 'out mono', text: res }));
      }

      stack.appendChild(ui.h.section({
        title: '进制转换',
        desc: '支持 2 到 36 进制，按 BigInt 逐位解析，任意大整数无精度损失；仅接受合法数字位与可选负号。',
        actions: [ui.h.button('转换', baseRun, 'primary')],
        body: [ui.h.grid([baseVal.el, baseFrom.el, baseTo.el]), el('div', { class: 'mt12' }, baseOut)]
      }));

      return stack;
    }
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
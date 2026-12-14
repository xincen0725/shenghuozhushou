(function (root) {
  'use strict';

  var SHT = root.SHT = root.SHT || {};
  var ui = SHT.ui = SHT.ui || {};
  ui.pages = ui.pages || {};

  function el(tag, props, kids) { return ui.h.el(tag, props, kids); }

  var GENDERS = [
    { value: 'any', label: '不限' },
    { value: 'male', label: '男' },
    { value: 'female', label: '女' }
  ];

  var STYLES = [
    { value: 'person', label: '完整人名' },
    { value: 'handle', label: '社交昵称' },
    { value: 'username', label: '账号名' }
  ];

  ui.pages['name-en'] = {
    id: 'name-en',
    title: '英文姓名',
    group: '生成',
    desc: '批量生成英文人名、社交昵称与账号名，可控制性别、中间名与数量，结果可导出为 CSV、JSON 或 TXT。',
    render: function (host) {
      var stack = ui.h.openPage(host, this);
      if (!ui.h.callable('names.nameEn')) stack.appendChild(ui.h.missingNotice(['names.nameEn']));

      var st = { count: 20, gender: 'any', style: 'person', middle: false };
      var slot = el('div');

      var countIn = ui.comp.field.number({ label: '数量', value: 20, min: 1, max: 500, onChange: function (v) { st.count = v; } });
      var genderIn = ui.comp.field.select({ label: '性别', value: 'any', options: GENDERS, onChange: function (v) { st.gender = v; } });
      var styleIn = ui.comp.field.select({ label: '风格', value: 'person', options: STYLES, onChange: function (v) { st.style = v; } });
      var middleIn = ui.comp.field.toggle({ label: '包含中间名', checked: false, onChange: function (v) { st.middle = v; } });

      function run() {
        ui.h.clear(slot);
        if (!ui.h.callable('names.nameEn')) { slot.appendChild(ui.h.note('姓名模块未加载', 'warn')); return; }
        var res = SHT.names.nameEn({ count: st.count, gender: st.gender, middle: st.middle, style: st.style });
        var list = ui.h.okList(res);
        if (!list) { slot.appendChild(ui.h.note(ui.reason(ui.h.failOf(res) || 'failed'), 'warn')); return; }
        var rows = list.map(function (v, i) {
          var name = typeof v === 'string' ? v : String(v && v.name !== undefined ? v.name : '');
          return { name: name, len: String(name.length) };
        });
        var table = ui.comp.table({
          name: 'name-en',
          columns: [{ key: 'name', label: '姓名' }, { key: 'len', label: '字符数' }],
          rows: rows
        });
        slot.appendChild(table);
        slot.appendChild(exportRow(rows, 'name-en'));
      }

      stack.appendChild(ui.h.section({
        title: '生成选项',
        desc: '设定数量与风格后生成，账号名风格更适合注册场景。',
        actions: [ui.h.button('生成', run, 'primary')],
        body: [ui.h.grid([countIn.el, genderIn.el, styleIn.el]), el('div', { class: 'mt12' }, middleIn.el)]
      }));
      stack.appendChild(ui.h.section({ title: '结果', desc: '可复制、可导出。', body: slot }));
      run();
      return stack;
    }
  };

  function exportRow(rows, base) {
    var box = el('div', { class: 'row mt12' });
    box.appendChild(ui.h.button('导出 CSV', function () {
      var lines = ['姓名'].concat(rows.map(function (r) { return csv(r.name); }));
      ui.download(base + '.csv', lines.join('\n'), 'text/csv;charset=utf-8');
    }, 'ghost sm'));
    box.appendChild(ui.h.button('导出 JSON', function () {
      ui.download(base + '.json', JSON.stringify(rows.map(function (r) { return r.name; }), null, 2), 'application/json');
    }, 'ghost sm'));
    box.appendChild(ui.h.button('导出 TXT', function () {
      ui.download(base + '.txt', rows.map(function (r) { return r.name; }).join('\n'));
    }, 'ghost sm'));
    return box;
  }

  function csv(v) {
    var s = String(v === null || v === undefined ? '' : v);
    return /[",\n]/.test(s) ? '"' + s.split('"').join('""') + '"' : s;
  }

  ui.comp.csvCell = csv;
})(typeof globalThis !== 'undefined' ? globalThis : this);

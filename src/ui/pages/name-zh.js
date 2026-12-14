(function (root) {
  'use strict';

  var SHT = root.SHT = root.SHT || {};
  var ui = SHT.ui = SHT.ui || {};
  ui.pages = ui.pages || {};

  function el(tag, props, kids) { return ui.h.el(tag, props, kids); }

  ui.pages['name-zh'] = {
    id: 'name-zh',
    title: '中文姓名',
    group: '生成',
    desc: '批量生成常见字中文姓名，可指定性别、字数、复姓、固定中间字与避讳字，并附带拼音。',
    render: function (host) {
      var stack = ui.h.openPage(host, this);
      if (!ui.h.callable('names.nameZh')) stack.appendChild(ui.h.missingNotice(['names.nameZh']));

      var st = { count: 20, gender: 'any', style: 'auto', doubleSurname: false, fixedMiddle: '', avoidChars: [], withPinyin: false };
      var slot = el('div');

      var countIn = ui.comp.field.number({ label: '数量', value: 20, min: 1, max: 500, onChange: function (v) { st.count = v; } });
      var genderIn = ui.comp.field.select({
        label: '性别', value: 'any',
        options: [{ value: 'any', label: '不限' }, { value: 'male', label: '男' }, { value: 'female', label: '女' }],
        onChange: function (v) { st.gender = v; }
      });
      var styleIn = ui.comp.field.select({
        label: '字数', value: 'auto',
        options: [{ value: 'auto', label: '自动' }, { value: 'two', label: '两字名' }, { value: 'three', label: '三字名' }],
        onChange: function (v) { st.style = v; }
      });
      var doubleIn = ui.comp.field.toggle({ label: '允许复姓', checked: false, onChange: function (v) { st.doubleSurname = v; } });
      var middleIn = ui.comp.field.text({ label: '固定中间字（可留空）', maxlength: 2, placeholder: '例如 子', onChange: function (v) { st.fixedMiddle = v.trim() || null; } });
      var pinyinIn = ui.comp.field.toggle({ label: '附带拼音', checked: false, onChange: function (v) { st.withPinyin = v; } });
      var avoidIn = ui.comp.field.tags({ label: '避讳字', value: [], placeholder: '输入避讳字后回车，可多个' , onChange: function (list) { st.avoidChars = list; } });

      function run() {
        ui.h.clear(slot);
        if (!ui.h.callable('names.nameZh')) { slot.appendChild(ui.h.note('姓名模块未加载', 'warn')); return; }
        var res = SHT.names.nameZh({
          count: st.count, gender: st.gender, style: st.style,
          doubleSurname: st.doubleSurname, fixedMiddle: st.fixedMiddle || null,
          avoidChars: st.avoidChars, withPinyin: st.withPinyin
        });
        var list = ui.h.okList(res);
        if (!list) { slot.appendChild(ui.h.note(ui.reason(ui.h.failOf(res) || 'failed'), 'warn')); return; }
        var rows = list.map(function (item) {
          if (typeof item === 'string') return { name: item, surname: '', given: '', pinyin: '', gender: '' };
          return {
            name: String(item.name || ''),
            surname: String(item.surname || ''),
            given: String(item.given || ''),
            pinyin: st.withPinyin ? String(item.pinyin || '') : '',
            gender: item.gender === 'male' ? '男' : item.gender === 'female' ? '女' : ''
          };
        });
        var cols = [{ key: 'name', label: '姓名' }, { key: 'surname', label: '姓' }, { key: 'given', label: '名' }, { key: 'gender', label: '性别' }];
        if (st.withPinyin) cols.push({ key: 'pinyin', label: '拼音' });
        slot.appendChild(ui.comp.table({ name: 'name-zh', columns: cols, rows: rows }));
        slot.appendChild(ui.exportRow(rows, 'name-zh', 'name', '姓名'));
      }

      stack.appendChild(ui.h.section({
        title: '生成选项',
        desc: '避讳字来自常见用字范围，生成时会自动回避。',
        actions: [ui.h.button('生成', run, 'primary')],
        body: [
          ui.h.grid([countIn.el, genderIn.el, styleIn.el]),
          el('div', { class: 'mt12' }, ui.h.grid([doubleIn.el, pinyinIn.el])),
          el('div', { class: 'mt12' }, ui.h.grid([middleIn.el, avoidIn.el]))
        ]
      }));
      stack.appendChild(ui.h.section({ title: '结果', desc: '姓氏与名字分列，便于二次组合。', body: slot }));
      run();
      return stack;
    }
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);

(function (root) {
  'use strict';

  var SHT = root.SHT = root.SHT || {};
  var ui = SHT.ui = SHT.ui || {};
  ui.pages = ui.pages || {};

  var el = function (tag, props, kids) { return ui.h.el(tag, props, kids); };
  var F = (ui.comp && ui.comp.field) || {};
  var btn = (ui.h && ui.h.button) || function () {};
  var note = (ui.h && ui.h.note) || function () {};
  var sec = (ui.h && ui.h.section) || function () {};
  var grid = (ui.h && ui.h.grid) || function () {};
  var clear = (ui.h && ui.h.clear) || function () {};

  /* ---------- 中文姓名 ---------- */

  function buildZhTab() {
    if (!ui.h.callable('names.nameZh')) return note('姓名模块未加载', 'warn');

    var st = { count: 20, gender: 'any', style: 'auto', doubleSurname: false, fixedMiddle: '', avoidChars: [], withPinyin: false };
    var slot = el('div');

    var countIn = F.number({ label: '数量', value: 20, min: 1, max: 500, onChange: function (v) { st.count = v; } });
    var genderIn = F.select({
      label: '性别', value: 'any',
      options: [{ value: 'any', label: '不限' }, { value: 'male', label: '男' }, { value: 'female', label: '女' }],
      onChange: function (v) { st.gender = v; }
    });
    var styleIn = F.select({
      label: '字数', value: 'auto',
      options: [{ value: 'auto', label: '自动' }, { value: 'two', label: '两字名' }, { value: 'three', label: '三字名' }],
      onChange: function (v) { st.style = v; }
    });
    var doubleIn = F.toggle({ label: '允许复姓', checked: false, onChange: function (v) { st.doubleSurname = v; } });
    var middleIn = F.text({ label: '固定中间字（可留空）', maxlength: 2, placeholder: '例如 子', onChange: function (v) { st.fixedMiddle = v.trim() || null; } });
    var pinyinIn = F.toggle({ label: '附带拼音', checked: false, onChange: function (v) { st.withPinyin = v; } });
    var avoidIn = F.tags({ label: '避讳字', value: [], placeholder: '输入避讳字后回车，可多个', onChange: function (list) { st.avoidChars = list; } });

    function run() {
      clear(slot);
      if (!ui.h.callable('names.nameZh')) { slot.appendChild(note('姓名模块未加载', 'warn')); return; }
      var res = SHT.names.nameZh({
        count: st.count, gender: st.gender, style: st.style,
        doubleSurname: st.doubleSurname, fixedMiddle: st.fixedMiddle || null,
        avoidChars: st.avoidChars, withPinyin: st.withPinyin
      });
      var list = ui.h.okList(res);
      if (!list) { slot.appendChild(note(ui.reason(ui.h.failOf(res) || 'failed'), 'warn')); return; }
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

    var wrap = el('div', { class: 'stack' }, [
      sec({
        title: '生成选项', desc: '避讳字来自常见用字范围，生成时会自动回避。',
        actions: [btn('生成', run, 'primary')],
        body: [
          grid([countIn.el, genderIn.el, styleIn.el]),
          el('div', { class: 'mt12' }, grid([doubleIn.el, pinyinIn.el])),
          el('div', { class: 'mt12' }, grid([middleIn.el, avoidIn.el]))
        ]
      }),
      sec({ title: '结果', desc: '姓氏与名字分列，便于二次组合。', body: slot })
    ]);
    run();
    return wrap;
  }

  /* ---------- 英文姓名 ---------- */

  var GENDERS = [
    { value: 'any', label: '不限' }, { value: 'male', label: '男' }, { value: 'female', label: '女' }
  ];

  var STYLES = [
    { value: 'person', label: '完整人名' }, { value: 'handle', label: '社交昵称' }, { value: 'username', label: '账号名' }
  ];

  function buildEnTab() {
    if (!ui.h.callable('names.nameEn')) return note('姓名模块未加载', 'warn');

    var st = { count: 20, gender: 'any', style: 'person', middle: false };
    var slot = el('div');

    var countIn = F.number({ label: '数量', value: 20, min: 1, max: 500, onChange: function (v) { st.count = v; } });
    var genderIn = F.select({ label: '性别', value: 'any', options: GENDERS, onChange: function (v) { st.gender = v; } });
    var styleIn = F.select({ label: '风格', value: 'person', options: STYLES, onChange: function (v) { st.style = v; } });
    var middleIn = F.toggle({ label: '包含中间名', checked: false, onChange: function (v) { st.middle = v; } });

    function run() {
      clear(slot);
      if (!ui.h.callable('names.nameEn')) { slot.appendChild(note('姓名模块未加载', 'warn')); return; }
      var res = SHT.names.nameEn({ count: st.count, gender: st.gender, middle: st.middle, style: st.style });
      var list = ui.h.okList(res);
      if (!list) { slot.appendChild(note(ui.reason(ui.h.failOf(res) || 'failed'), 'warn')); return; }
      var rows = list.map(function (v) {
        var name = typeof v === 'string' ? v : String(v && v.name !== undefined ? v.name : '');
        return { name: name, len: String(name.length) };
      });
      slot.appendChild(ui.comp.table({
        name: 'name-en',
        columns: [{ key: 'name', label: '姓名' }, { key: 'len', label: '字符数' }],
        rows: rows
      }));
      slot.appendChild(ui.exportRow(rows, 'name-en', 'name', '姓名'));
    }

    var wrap = el('div', { class: 'stack' }, [
      sec({
        title: '生成选项', desc: '设定数量与风格后生成，账号名风格更适合注册场景。',
        actions: [btn('生成', run, 'primary')],
        body: [grid([countIn.el, genderIn.el, styleIn.el]), el('div', { class: 'mt12' }, middleIn.el)]
      }),
      sec({ title: '结果', desc: '可复制、可导出。', body: slot })
    ]);
    run();
    return wrap;
  }

  ui.pages.name = {
    id: 'name',
    title: '姓名生成',
    group: '生成',
    desc: '中英文随机姓名',
    render: function (host) {
      var stack = ui.h.openPage(host, this);
      var missing = ui.h.missing(['names.nameZh', 'names.nameEn']);
      if (missing.length) stack.appendChild(ui.h.missingNotice(missing));

      var tabs = [
        { id: 'zh', label: '中文姓名', build: buildZhTab },
        { id: 'en', label: '英文姓名', build: buildEnTab }
      ];
      stack.appendChild(el('div', { class: 'card' }, el('div', { class: 'section-body' }, ui.h.tabs(tabs, { sync: true }))));
      return stack;
    }
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);

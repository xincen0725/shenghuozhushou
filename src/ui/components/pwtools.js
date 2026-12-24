(function (root) {
  'use strict';

  var SHT = root.SHT = root.SHT || {};
  var ui = SHT.ui = SHT.ui || {};
  ui.comp = ui.comp || {};

  function el(tag, props, kids) { return ui.h.el(tag, props, kids); }

  var WEAK_DEFAULT = [
    '123456', 'password', '12345678', 'qwerty', '111111', '123123', 'abc123',
    '123456789', 'admin', 'letmein', 'iloveyou', 'monkey', 'dragon', '000000',
    '666666', '888888', '88888888', '5201314', 'woaini1314', 'a123456', 'qwe123'
  ];

  ui.comp.pwTools = function (stack) {
    stack.appendChild(weakCard());
    stack.appendChild(maskCard());
    stack.appendChild(ruleCard());
  };

  function weakCard() {
    var slot = el('div');
    var input = ui.comp.field.text({ label: '待检查的密码', mono: true, placeholder: '输入一个密码，比对内置弱口令清单', onChange: function () { } });
    var dictIn = ui.comp.field.textarea({
      label: '自定义字典（可选，每行一条）', rows: 4,
      placeholder: '留空则使用内置的 ' + WEAK_DEFAULT.length + ' 条常见弱口令'
    });

    function run() {
      ui.h.clear(slot);
      var pw = input.get();
      if (!pw) { slot.appendChild(ui.h.note('请先输入密码', 'warn')); return; }
      var extra = ui.h.lines(dictIn.get()).map(function (l) { return l.trim(); }).filter(Boolean);
      var dict = WEAK_DEFAULT.concat(extra);
      if (!ui.h.callable('password.checkPwned')) { slot.appendChild(ui.h.note('弱口令比对模块未加载', 'warn')); return; }
      var res = SHT.password.checkPwned(pw, dict);
      if (!res || typeof res !== 'object') { slot.appendChild(ui.h.note(ui.reason('failed'), 'warn')); return; }
      if (res.hit) {
        slot.appendChild(ui.h.note('命中清单第 ' + (Number(res.index) + 1) + ' 条（内置 + 自定义共 ' + dict.length + ' 条），请立刻更换。', 'danger'));
      } else {
        slot.appendChild(ui.h.note('未命中本地 ' + dict.length + ' 条弱口令清单。未命中不代表安全，清单只覆盖常见口令。', 'ok'));
      }
    }

    return ui.h.section({
      title: '弱口令比对',
      desc: '仅在本地比对清单，不上传密码，也不联网校验。',
      actions: [ui.h.button('比对', run, 'primary')],
      body: [ui.h.grid([input.el]), el('div', { class: 'mt12' }, dictIn.el), el('div', { class: 'mt12' }, slot)]
    });
  }

  function maskCard() {
    var slot = el('div');
    var total = el('p', { class: 'field-hint' });
    var patternIn = ui.comp.field.text({
      label: '掩码', mono: true, value: '?u?l?l?l?d?d', placeholder: '?l 小写 ?u 大写 ?d 数字 ?s 符号 ?a 全部 ?b 字母数字',
      onChange: function () { }
    });
    var nIn = ui.comp.field.number({ label: '生成数量', value: 10, min: 1, max: 500 });

    function run() {
      ui.h.clear(slot);
      if (!ui.h.callable('password.generateMask')) { slot.appendChild(ui.h.note('掩码模块未加载', 'warn')); return; }
      var res = SHT.password.generateMask(patternIn.get(), {});
      var list = ui.h.okList(res);
      if (!list) { slot.appendChild(ui.h.note(ui.reason(ui.h.failOf(res) || 'failed'), 'warn')); return; }
      var want = Math.max(1, Math.min(500, nIn.get()));
      var rows = list.slice(0, want).map(function (v) { return { value: String(v) }; });
      total.textContent = '该掩码共 ' + (res && res.total !== undefined ? res.total : list.length) + ' 种组合，本次展示 ' + rows.length + ' 条。';
      slot.appendChild(ui.comp.table({ name: 'password-mask', columns: [{ key: 'value', label: '结果' }], rows: rows }));
    }

    return ui.h.section({
      title: '掩码生成',
      desc: '按位置规则批量生成候选，用于评估规则强度。',
      actions: [ui.h.button('生成', run, 'primary')],
      body: [ui.h.grid([patternIn.el, nIn.el]), total, el('div', { class: 'mt12' }, slot)]
    });
  }

  var RULES = [
    { value: 'l', label: 'l 全小写' }, { value: 'u', label: 'u 全大写' },
    { value: 'c', label: 'c 首字母大写' }, { value: 'C', label: 'C 首字母大写其余小写' },
    { value: 'r', label: 'r 反转' }, { value: 'd', label: 'd 末尾加数字' },
    { value: 's', label: 's 末尾加符号' }
  ];

  function ruleCard() {
    var slot = el('div');
    var wordIn = ui.comp.field.text({ label: '基础词', value: 'summer', onChange: function () { } });
    var ruleIn = ui.comp.field.checkboxes({ label: '规则（可多选）', options: RULES, values: ['c', 'd'] });

    function run() {
      ui.h.clear(slot);
      if (!ui.h.callable('password.mutateRule')) { slot.appendChild(ui.h.note('规则模块未加载', 'warn')); return; }
      var rules = ruleIn.get();
      if (!rules.length) { slot.appendChild(ui.h.note('请至少选择一条规则', 'warn')); return; }
      var list = SHT.password.mutateRule(wordIn.get(), rules);
      if (!Array.isArray(list) || !list.length) { slot.appendChild(ui.h.note('没有生成变体，请检查基础词', 'warn')); return; }
      slot.appendChild(ui.comp.table({
        name: 'password-rules',
        columns: [{ key: 'value', label: '变体' }],
        rows: list.map(function (v) { return { value: String(v) }; })
      }));
    }

    return ui.h.section({
      title: '规则变形',
      desc: '把常见变形规则展开，检查自己的密码是否容易被猜到。',
      actions: [ui.h.button('展开', run, 'primary')],
      body: [ui.h.grid([wordIn.el]), el('div', { class: 'mt12' }, ruleIn.el), el('div', { class: 'mt12' }, slot)]
    });
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);

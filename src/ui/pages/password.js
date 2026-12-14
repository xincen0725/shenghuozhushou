(function (root) {
  'use strict';

  var SHT = root.SHT = root.SHT || {};
  var ui = SHT.ui = SHT.ui || {};
  ui.pages = ui.pages || {};

  function el(tag, props, kids) { return ui.h.el(tag, props, kids); }

  function crackText(entropy) {
    if (!ui.h.callable('password.maskCrack')) return '';
    var keyspace = Math.pow(2, Math.max(0, Number(entropy) || 0));
    var res = SHT.password.maskCrack(keyspace, 1e10);
    if (!res || typeof res !== 'object') return '';
    return typeof res.human === 'string' ? res.human : '';
  }

  function strengthOf(pw) {
    if (!ui.h.callable('password.strength')) return null;
    var res = SHT.password.strength(pw);
    return res && typeof res === 'object' ? res : null;
  }

  function copyBtn(text, label) {
    return ui.h.button('复制', function () {
      ui.copy(text).then(function (ok) {
        ui.toast(ok ? '已复制' + (label || '') : '复制未完成，可选择后手动复制', ok ? '' : 'bad');
      });
    }, 'sm');
  }

  function valueRow(value, label) {
    return el('div', { class: 'result-block' }, [
      el('div', { class: 'result-value', text: value }),
      copyBtn(value, label)
    ]);
  }

  ui.pages.password = {
    id: 'password',
    title: '密码生成',
    group: '生成',
    desc: '生成强随机密码、口令短语、PIN 与恢复码，给出熵值、强度与破解耗时量级。生成只在本机内存完成。',
    render: function (host) {
      var stack = ui.h.openPage(host, this);
      var missing = [];
      ['password.generate', 'password.batch', 'password.passphrase', 'password.pin', 'password.recoveryCode', 'password.strength']
        .forEach(function (n) { if (!ui.h.callable(n)) missing.push(n); });
      if (missing.length) stack.appendChild(ui.h.missingNotice(missing));

      var st = {
        length: 16, upper: true, lower: true, digits: true, symbols: true,
        excludeAmbiguous: false, customSymbols: '', count: 5,
        words: 5, separator: '-', capitalize: false, addDigit: false,
        pinLen: 6, groups: 4, groupSize: 4
      };

      var singleSlot = el('div');
      var batchSlot = el('div');
      var phraseSlot = el('div');
      var pinSlot = el('div');
      var hint = el('p', { class: 'field-hint' });

      var lenIn = ui.comp.field.range({ label: '长度（8–128）', min: 8, max: 128, value: 16, onChange: function (v) { st.length = v; validate(); } });
      var upperIn = ui.comp.field.toggle({ label: '大写 A-Z', checked: true, onChange: function (v) { st.upper = v; validate(); } });
      var lowerIn = ui.comp.field.toggle({ label: '小写 a-z', checked: true, onChange: function (v) { st.lower = v; validate(); } });
      var digitIn = ui.comp.field.toggle({ label: '数字 0-9', checked: true, onChange: function (v) { st.digits = v; validate(); } });
      var symIn = ui.comp.field.toggle({ label: '符号', checked: true, onChange: function (v) { st.symbols = v; validate(); } });
      var ambIn = ui.comp.field.toggle({ label: '排除易混淆 0O1lI', checked: false, onChange: function (v) { st.excludeAmbiguous = v; } });
      var customIn = ui.comp.field.text({ label: '自定义符号（可留空）', mono: true, placeholder: '例如 ~^*', onChange: function (v) { st.customSymbols = v; validate(); } });
      var countIn = ui.comp.field.number({ label: '批量数量', value: 5, min: 1, max: 200, onChange: function (v) { st.count = v; } });

      var genBtn = ui.h.button('生成', function () { runSingle(); }, 'primary');
      var batchBtn = ui.h.button('批量生成', function () { runBatch(); });

      function opts() {
        return {
          length: st.length, upper: st.upper, lower: st.lower, digits: st.digits,
          symbols: st.symbols, excludeAmbiguous: st.excludeAmbiguous,
          customSymbols: st.customSymbols ? st.customSymbols : null
        };
      }

      function validate() {
        var enabled = [st.upper, st.lower, st.digits, st.symbols].filter(Boolean).length;
        var tooShort = st.length < 8;
        var noSet = !enabled && !st.customSymbols;
        genBtn.disabled = tooShort || noSet;
        batchBtn.disabled = tooShort || noSet;
        if (tooShort) hint.textContent = '长度至少 8 位，当前不足，生成按钮已停用。';
        else if (noSet) hint.textContent = '请至少启用一类字符集，或填写自定义符号。';
        else hint.textContent = '已启用 ' + enabled + ' 类字符集' + (st.customSymbols ? ' + 自定义符号' : '') + '，每个启用集合至少出现一次。';
      }

      function runSingle() {
        ui.h.clear(singleSlot);
        if (!ui.h.callable('password.generate')) { singleSlot.appendChild(ui.h.note('密码模块未加载', 'warn')); return; }
        var res = SHT.password.generate(opts());
        var check = ui.h.okText(res, 'value');
        if (!check.ok) { singleSlot.appendChild(ui.h.note(ui.reason(check.reason), 'warn')); return; }
        var value = check.text;
        var info = strengthOf(value);
        var score = info ? Math.max(0, Math.min(4, Number(info.score) || 0)) : 0;
        var ent = Number(info && info.entropy !== undefined ? info.entropy : res.entropy) || 0;
        singleSlot.appendChild(valueRow(value, '密码'));
        singleSlot.appendChild(el('div', { class: 'mt12' }, ui.h.kv([
          ['熵值', ent.toFixed(1) + ' bit'],
          ['强度', (info ? info.label || '—' : '—') + '（' + score + '/4）'],
          ['破解耗时', crackText(ent) || '未知']
        ])));
        singleSlot.appendChild(el('div', { class: 'mt12' }, ui.h.meter(score + 1)));
        singleSlot.appendChild(el('p', { class: 'field-hint mt12', text: '破解耗时按离线爆破 1e10 次/秒估算，仅表示量级。' }));
        if (info && Array.isArray(info.warnings) && info.warnings.length) {
          singleSlot.appendChild(el('div', { class: 'mt12' }, ui.h.note(info.warnings.map(String).join('；'), 'warn')));
        }
      }

      function runBatch() {
        ui.h.clear(batchSlot);
        if (!ui.h.callable('password.batch')) { batchSlot.appendChild(ui.h.note('批量模块未加载', 'warn')); return; }
        var res = SHT.password.batch(st.count, opts());
        var list = ui.h.okList(res);
        if (!list) { batchSlot.appendChild(ui.h.note(ui.reason(ui.h.failOf(res) || 'failed'), 'warn')); return; }
        var rows = list.map(function (item) {
          var value = typeof item === 'string' ? item : String(item.value || '');
          var info = strengthOf(value);
          var raw = typeof item === 'object' && item !== null && item.entropy !== undefined
            ? Number(item.entropy) : (info ? Number(info.entropy) : 0);
          var ent = isFinite(raw) ? raw : 0;
          return {
            value: value,
            entropy: ent.toFixed(1) + ' bit',
            score: info ? String(info.score) + '/4' : '—',
            crack: crackText(ent) || '未知'
          };
        });
        batchSlot.appendChild(ui.comp.table({
          name: 'password-batch',
          columns: [{ key: 'value', label: '密码' }, { key: 'entropy', label: '熵值' }, { key: 'score', label: '强度' }, { key: 'crack', label: '破解耗时' }],
          rows: rows
        }));
      }

      function runPhrase() {
        ui.h.clear(phraseSlot);
        if (!ui.h.callable('password.passphrase')) { phraseSlot.appendChild(ui.h.note('口令模块未加载', 'warn')); return; }
        var res = SHT.password.passphrase({ words: st.words, separator: st.separator, capitalize: st.capitalize, addDigit: st.addDigit });
        var check = ui.h.okText(res, 'value');
        if (!check.ok) { phraseSlot.appendChild(ui.h.note(ui.reason(check.reason), 'warn')); return; }
        var ent = Number(res.entropy) || 0;
        phraseSlot.appendChild(valueRow(check.text, '短语'));
        phraseSlot.appendChild(el('div', { class: 'mt12' }, ui.h.kv([['熵值', ent ? ent.toFixed(1) + ' bit' : '未知'], ['破解耗时', crackText(ent) || '未知']])));
      }

      function runPin() {
        ui.h.clear(pinSlot);
        if (!ui.h.callable('password.pin')) { pinSlot.appendChild(ui.h.note('PIN 模块未加载', 'warn')); return; }
        var res = SHT.password.pin(st.pinLen);
        var check = ui.h.okText(res, 'value');
        if (!check.ok) { pinSlot.appendChild(ui.h.note(ui.reason(check.reason), 'warn')); return; }
        pinSlot.appendChild(valueRow(check.text, ' PIN'));
      }

      function runRecovery() {
        ui.h.clear(pinSlot);
        if (!ui.h.callable('password.recoveryCode')) { pinSlot.appendChild(ui.h.note('恢复码模块未加载', 'warn')); return; }
        var res = SHT.password.recoveryCode(st.groups, st.groupSize);
        var check = ui.h.okText(res, 'value');
        if (!check.ok) { pinSlot.appendChild(ui.h.note(ui.reason(check.reason), 'warn')); return; }
        pinSlot.appendChild(valueRow(check.text, '恢复码'));
      }

      var mainCard = ui.h.section({
        title: '随机密码',
        desc: '拖动长度、勾选字符集后生成。数量大于 1 时用批量生成。',
        actions: [genBtn, batchBtn],
        body: [
          lenIn.el,
          el('div', { class: 'mt12' }, ui.h.grid([upperIn.el, lowerIn.el, digitIn.el, symIn.el])),
          el('div', { class: 'mt12' }, ui.h.grid([ambIn.el, customIn.el, countIn.el])),
          el('div', { class: 'mt12' }, hint),
          el('div', { class: 'mt16' }, singleSlot)
        ]
      });

      var phraseCard = ui.h.section({
        title: '口令短语',
        desc: '多个词用分隔符拼接，好记且熵值高。',
        actions: [ui.h.button('生成短语', runPhrase, 'primary')],
        body: [
          ui.h.grid([
            ui.comp.field.range({ label: '词数', min: 3, max: 12, value: 5, onChange: function (v) { st.words = v; } }).el,
            ui.comp.field.text({ label: '分隔符', value: '-', onChange: function (v) { st.separator = v; } }).el
          ]),
          el('div', { class: 'mt12' }, ui.h.grid([
            ui.comp.field.toggle({ label: '首字母大写', checked: false, onChange: function (v) { st.capitalize = v; } }).el,
            ui.comp.field.toggle({ label: '追加数字', checked: false, onChange: function (v) { st.addDigit = v; } }).el
          ])),
          el('div', { class: 'mt16' }, phraseSlot)
        ]
      });

      var pinCard = ui.h.section({
        title: 'PIN 与恢复码',
        desc: 'PIN 用于设备解锁，恢复码用于账号找回。',
        actions: [ui.h.button('生成 PIN', runPin), ui.h.button('生成恢复码', runRecovery)],
        body: [
          ui.h.grid([
            ui.comp.field.range({ label: 'PIN 位数', min: 4, max: 12, value: 6, onChange: function (v) { st.pinLen = v; } }).el,
            ui.comp.field.number({ label: '恢复码组数', value: 4, min: 2, max: 10, onChange: function (v) { st.groups = v; } }).el,
            ui.comp.field.number({ label: '每组字符数', value: 4, min: 2, max: 8, onChange: function (v) { st.groupSize = v; } }).el
          ]),
          el('div', { class: 'mt16' }, pinSlot)
        ]
      });

      stack.appendChild(mainCard);
      stack.appendChild(ui.h.section({ title: '批量结果', desc: '批量结果表，可导出 CSV。', body: batchSlot }));
      stack.appendChild(phraseCard);
      stack.appendChild(pinCard);
      ui.comp.pwTools(stack);

      validate();
      runSingle();
      runBatch();
      return stack;
    }
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);

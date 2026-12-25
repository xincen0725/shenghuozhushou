(function (root) {
  'use strict';

  var SHT = root.SHT = root.SHT || {};
  var ui = SHT.ui = SHT.ui || {};
  ui.comp = ui.comp || {};

  function el(tag, props, kids) { return ui.h.el(tag, props, kids); }

  ui.comp.textio = function (opts) {
    var o = opts || {};
    var out = el('div', { class: 'out', text: o.outValue || '', attrs: { tabindex: '0', role: 'textbox', 'aria-readonly': 'true', 'aria-label': o.outLabel || '输出' } });
    var input = el('textarea', {
      class: 'textarea mono',
      rows: o.rows || 5,
      placeholder: o.placeholder || '',
      spellcheck: 'false'
    });
    input.value = o.value || '';
    var msg = el('p', { class: 'field-hint', text: '' });
    var actions = el('div', { class: 'row' });

    function setOut(text, kind, note) {
      out.textContent = text === null || text === undefined ? '' : String(text);
      msg.className = 'field-hint';
      msg.textContent = note || '';
      out.dataset.kind = kind || '';
    }

    function run(fn) {
      var raw = input.value;
      var res;
      try {
        res = fn(raw);
      } catch (e) {
        setOut('', 'fail', '处理时出现异常，请检查输入格式。');
        return;
      }
      if (res && typeof res.then === 'function') {
        setOut('', 'wait', '处理中…');
        res.then(function (r) { apply(r); }, function () { setOut('', 'fail', '处理时出现异常，请检查输入格式。'); });
      } else {
        apply(res);
      }
    }

    function apply(res) {
      var checked = ui.h.okText(res);
      if (checked.ok) { setOut(checked.text, 'ok', ''); return; }
      setOut('', 'fail', ui.reason(checked.reason));
    }

    if (o.encode) actions.appendChild(ui.h.button(o.encodeLabel || '编码', function () { run(o.encode); }, 'primary'));
    if (o.decode) actions.appendChild(ui.h.button(o.decodeLabel || '解码', function () { run(o.decode); }));
    if (o.extra) o.extra.forEach(function (b) { actions.appendChild(b); });
    actions.appendChild(ui.h.button('复制输出', function () {
      if (!out.textContent) { ui.toast('没有可复制的内容', 'bad'); return; }
      ui.copy(out.textContent).then(function (ok) { ui.toast(ok ? '已复制输出' : '复制未完成，可选择后手动复制', ok ? '' : 'bad'); });
    }, 'ghost'));
    actions.appendChild(ui.h.button('用输出替换输入', function () {
      if (out.dataset.kind !== 'ok' || !out.textContent) { ui.toast('没有可替换的成功输出', 'bad'); return; }
      input.value = out.textContent;
      input.focus();
    }, 'ghost'));

    var node = el('div', { class: 'stack' }, [
      el('label', { class: 'field' }, [el('span', { class: 'field-label', text: o.inLabel || '输入' }), input]),
      actions,
      el('div', { class: 'field' }, [el('span', { class: 'field-label', text: o.outLabel || '输出' }), out, msg])
    ]);

    return {
      el: node,
      input: input,
      output: out,
      get: function () { return input.value; },
      set: function (v) { input.value = v; },
      setOut: setOut,
      run: run
    };
  };

  ui.comp.textio.arrow = function () {
    var ns = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 16 16');
    svg.setAttribute('width', '14');
    svg.setAttribute('height', '14');
    svg.setAttribute('aria-hidden', 'true');
    var p = document.createElementNS(ns, 'path');
    p.setAttribute('d', 'M3 8h9M8.5 4.5L12 8l-3.5 3.5');
    p.setAttribute('fill', 'none');
    p.setAttribute('stroke', 'currentColor');
    p.setAttribute('stroke-width', '1.4');
    p.setAttribute('stroke-linecap', 'round');
    p.setAttribute('stroke-linejoin', 'round');
    svg.appendChild(p);
    return svg;
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);

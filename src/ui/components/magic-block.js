(function (root) {
  'use strict';

  var SHT = root.SHT = root.SHT || {};
  var ui = SHT.ui = SHT.ui || {};
  ui.comp = ui.comp || {};

  function el(tag, props, kids) { return ui.h.el(tag, props, kids); }

  ui.comp.magicBlock = function () {
    var out = el('div');
    var input = ui.comp.field.textarea({ label: '粘入任意内容', rows: 5, placeholder: '比如 JWT、Base64、Hex、URL 编码、时间戳、JSON…' });

    function run() {
      ui.h.clear(out);
      var text = input.get();
      if (!text.trim()) { out.appendChild(ui.h.note('先粘入内容', 'warn')); return; }
      var res = SHT.codec.magic(text);
      if (!res || res.ok === false) { out.appendChild(ui.h.note(ui.reason(res && res.reason || 'failed'), 'warn')); return; }
      if (!res.candidates.length) {
        out.appendChild(ui.h.note('没有匹配到可判定的编码。可尝试哈希识别器或对应编码面板。', 'warn'));
        return;
      }
      res.candidates.forEach(function (c, i) {
        var box = el('div', { class: 'magic-item' }, [
          el('div', { class: 'row spread' }, [
            el('strong', { text: c.label }),
            el('span', { class: 'field-hint', text: c.raw })
          ]),
          el('div', { class: 'mono magic-out', text: c.decoded }),
          el('div', { class: 'row' }, [
            ui.h.button('复制', function () {
              ui.copy(c.decoded).then(function (ok) { ui.toast(ok ? '已复制' : '复制未完成', ok ? '' : 'bad'); });
            }, 'sm ghost'),
            i === 0 ? ui.h.badge('最可能', false) : null
          ])
        ]);
        out.appendChild(box);
      });
    }

    return ui.h.section({
      title: '自动识别（Magic）',
      desc: '按结构与可解码性排序给出候选，不猜测内容；识别不出就直说。',
      actions: [ui.h.button('识别', run, 'primary')],
      body: [input.el, el('div', { class: 'mt12 stack' }, out)]
    });
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
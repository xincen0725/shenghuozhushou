(function (root) {
  'use strict';

  var SHT = root.SHT = root.SHT || {};
  var ui = SHT.ui = SHT.ui || {};
  ui.pages = ui.pages || {};

  function el(tag, props, kids) { return ui.h.el(tag, props, kids); }

  ui.pages.color = {
    id: 'color',
    title: '颜色工具',
    group: '生成',
    desc: 'HEX / RGB / HSL 互转，附带明暗色带预览。',
    render: function (host) {
      var stack = ui.h.openPage(host, this);
      var out = el('div');

      var inBox = ui.comp.field.text({ label: '颜色值', mono: true, placeholder: '#ff7f50 或 rgb(255,127,80) 或 hsl(16,100%,66%)', value: '#ff7f50' });

      function swatch(hex) {
        return el('span', {
          class: 'color-swatch', style: { background: hex },
          attrs: { 'aria-hidden': 'true' }
        });
      }

      function paint() {
        ui.h.clear(out);
        var res = SHT.conv.colorParse(inBox.get().trim());
        if (!res || res.ok === false) {
          out.appendChild(ui.h.note(ui.reason(res && res.reason || 'failed'), 'warn'));
          return;
        }
        var row = el('div', { class: 'row' }, [swatch(res.hex), el('div', { class: 'grow' }, [
          el('div', { class: 'field-label', text: 'HEX ' + res.hex }),
          el('div', { class: 'mono', text: res.rgb }),
          el('div', { class: 'mono', text: res.hsl })
        ])]);
        out.appendChild(row);
        var ramp = el('div', { class: 'color-ramp mt12' });
        res.ramp.forEach(function (c) {
          ramp.appendChild(el('div', { class: 'ramp-cell', style: { background: c.hex }, text: c.pct + '%' }));
        });
        out.appendChild(ramp);
        out.appendChild(ui.h.kv([
          ['HEX', res.hex],
          ['RGB', res.rgb],
          ['HSL', res.hsl]
        ]));
      }

      var card = ui.h.section({
        title: '颜色互转',
        desc: '十六进制、rgb()、hsl() 三种写法任意输入，输出另外两种与明暗色带。',
        actions: [ui.h.button('转换', paint, 'primary')],
        body: [inBox.el, el('div', { class: 'mt12' }, out)]
      });

      stack.appendChild(card);
      paint();
      return stack;
    }
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
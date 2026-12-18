(function (root) {
  'use strict';

  var SHT = root.SHT = root.SHT || {};
  var ui = SHT.ui = SHT.ui || {};
  ui.pages = ui.pages || {};

  function el(tag, props, kids) { return ui.h.el(tag, props, kids); }

  ui.pages.timestamp = {
    id: 'timestamp',
    title: '时间戳换算',
    group: '编解码',
    desc: 'Unix / 毫秒时间戳与日期时间双向换算，并列出常见格式。',
    render: function (host) {
      var stack = ui.h.openPage(host, this);
      var out = el('div');

      var secIn = ui.comp.field.text({ label: 'Unix 秒时间戳', mono: true, placeholder: '例如 1737244800' });
      var msIn = ui.comp.field.text({ label: '毫秒时间戳', mono: true, placeholder: '例如 1737244800000' });
      var dateIn = ui.comp.field.text({ label: '日期', placeholder: 'YYYY-MM-DD', value: SHT.conv.tsNow().iso.slice(0, 10) });
      var timeIn = ui.comp.field.text({ label: '时刻', placeholder: 'HH:MM:SS', value: SHT.conv.tsNow().iso.slice(11, 19) });

      function paint(res) {
        ui.h.clear(out);
        if (!res || res.ok === false) {
          out.appendChild(ui.h.note(ui.reason(res && res.reason || 'failed'), 'warn'));
          return;
        }
        out.appendChild(ui.h.kv([
          ['Unix 秒', String(res.unixS)],
          ['毫秒', String(res.unixMs)],
          ['ISO 8601', res.iso],
          ['本地时间', res.local],
          ['RFC 1123 (UTC)', res.utc],
          ['星期', res.weekday],
          ['日期 / 时刻', res.date + ' ' + res.time]
        ]));
        var now = SHT.conv.tsNow();
        var diff = now.s - res.unixS;
        out.appendChild(el('p', { class: 'field-hint mt12', text: '与当前时间差 ' + String(Math.abs(diff)) + ' 秒（' + (diff >= 0 ? '早于' : '晚于') + '现在）' }));
      }

      function convSec() {
        var res = SHT.conv.tsFrom(secIn.get().trim(), 's');
        if (res.ok) msIn.set(String(res.unixMs));
        paint(res);
      }

      function convMs() {
        var res = SHT.conv.tsFrom(msIn.get().trim(), 'ms');
        if (res.ok) secIn.set(String(res.unixS));
        paint(res);
      }

      function convDateTime() {
        var res = SHT.conv.tsFromDate(dateIn.get().trim(), timeIn.get().trim());
        if (res.ok) {
          secIn.set(String(res.unixS));
          msIn.set(String(res.unixMs));
        }
        paint(res);
      }

      function touchNow() {
        var now = SHT.conv.tsNow();
        secIn.set(String(now.s));
        msIn.set(String(now.ms));
        paint(SHT.conv.tsFrom(String(now.s), 's'));
      }

      var card = ui.h.section({
        title: '双向换算',
        desc: '秒 / 毫秒 / 日期时间三路互转。输入秒或毫秒会自动同步另一路。',
        actions: [
          ui.h.button('换算秒', convSec, 'primary'),
          ui.h.button('换算毫秒', convMs),
          ui.h.button('换算日期时间', convDateTime),
          ui.h.button('现在', touchNow, 'ghost sm')
        ],
        body: [ui.h.grid([secIn.el, msIn.el, dateIn.el, timeIn.el]), el('div', { class: 'mt12' }, out)]
      });

      stack.appendChild(card);
      touchNow();
      return stack;
    }
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
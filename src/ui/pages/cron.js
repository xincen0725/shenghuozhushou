(function (root) {
  'use strict';

  var SHT = root.SHT = root.SHT || {};
  var ui = SHT.ui = SHT.ui || {};
  ui.pages = ui.pages || {};

  function el(tag, props, kids) { return ui.h.el(tag, props, kids); }

  ui.pages.cron = {
    id: 'cron',
    title: 'Cron 表达式',
    group: '编解码',
    desc: '解析五段式 cron 表达式，展示各字段含义并列出未来几次执行时间。',
    render: function (host) {
      var stack = ui.h.openPage(host, this);
      var out = el('div');

      var exprIn = ui.comp.field.text({ label: '表达式', mono: true, placeholder: '例如 */15 9-17 * * 1-5', value: '*/15 9-17 * * 1-5' });

      function run() {
        ui.h.clear(out);
        var res = SHT.conv.cronParse(exprIn.get().trim());
        if (!res || res.ok === false) {
          out.appendChild(ui.h.note(ui.reason(res && res.reason || 'failed') + (res && res.field ? '（' + res.field + '）' : ''), 'warn'));
          out.appendChild(el('p', { class: 'field-hint mt12', text: '五段式：分钟 小时 日 月 星期。支持 * 、, 列表、- 区间、/ 步进；月份与星期也支持英文缩写（jan、mon 等），7 与 0 都表示周日。' }));
          return;
        }
        out.appendChild(ui.comp.table({
          name: 'cron-total',
          exportName: false,
          columns: [{ key: 'name', label: '字段', mono: false }, { key: 'text', label: '取值' }],
          rows: res.rows.map(function (r) { return { name: r.name, text: r.text }; })
        }));
        out.appendChild(el('p', { class: 'field-hint mt12', text: '未来 ' + res.next.length + ' 次执行：' }));
        out.appendChild(ui.comp.table({
          name: 'cron-count',
          exportName: false,
          columns: [{ key: 'local', label: '时间' }, { key: 'weekday', label: '星期', mono: false }],
          rows: res.next.map(function (t) { return { local: t.local, weekday: t.weekday }; })
        }));
      }

      var card = ui.h.section({
        title: '解析与预览',
        desc: '本页使用本地时间计算，无网络请求。',
        actions: [ui.h.button('解析', run, 'primary')],
        body: [exprIn.el, el('div', { class: 'mt12' }, out)]
      });

      stack.appendChild(card);
      run();
      return stack;
    }
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
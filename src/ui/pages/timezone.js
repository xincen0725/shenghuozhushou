(function (root) {
  'use strict';

  var SHT = root.SHT = root.SHT || {};
  var ui = SHT.ui = SHT.ui || {};
  ui.pages = ui.pages || {};

  function el(tag, props, kids) { return ui.h.el(tag, props, kids); }

  var ST = { picks: ['Asia/Shanghai', 'Asia/Tokyo', 'Europe/London', 'America/New_York'], date: '', time: '', from: 'Asia/Shanghai', q: '' };

  function todayText() {
    var d = new Date();
    var p = function (n) { return (n < 10 ? '0' : '') + n; };
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
  }

  function nowText() {
    var d = new Date();
    var p = function (n) { return (n < 10 ? '0' : '') + n; };
    return p(d.getHours()) + ':' + p(d.getMinutes());
  }

  function zoneLabel(z) {
    return z.zh + ' · ' + z.id;
  }

  ui.pages.timezone = {
    id: 'timezone',
    title: '时区换算',
    group: '查询',
    desc: (SHT.tz ? SHT.tz.count : 0) + ' 个常用时区的实时时钟与跨时区时刻换算，内置夏令时规则，全程本机计算。',
    render: function (host) {
      var stack = ui.h.openPage(host, this);
      var missing = [];
      ['tz.zonesNow', 'tz.localToUtc', 'tz.convert'].forEach(function (n) { if (!ui.h.callable(n)) missing.push(n); });
      if (missing.length) { stack.appendChild(ui.h.missingNotice(missing)); return stack; }

      var clockSlot = el('div');
      var convSlot = el('div');
      var pickSlot = el('div');

      var allZones = SHT.tz.zones.map(function (z) { return { value: z.id, label: zoneLabel(z) }; });

      var dateIn = ui.comp.field.text({ label: '日期', value: ST.date || todayText(), placeholder: 'YYYY-MM-DD' });
      var timeIn = ui.comp.field.text({ label: '时刻', value: ST.time || nowText(), placeholder: 'HH:MM' });
      var fromIn = ui.comp.field.select({ label: '此时刻所属时区', value: ST.from, options: allZones });

      function renderClocks() {
        ui.h.clear(clockSlot);
        var rows = SHT.tz.zonesNow();
        var view = ui.comp.vlist({
          estimate: 46,
          maxHeight: '360px',
          renderRow: function (z) {
            var on = ST.picks.indexOf(z.id) >= 0;
            var row = el('div', { class: 'tz-row' + (on ? ' on' : '') }, [
              el('div', { class: 'grow' }, [
                el('strong', { text: z.zh }),
                el('span', { class: 'field-hint', text: ' ' + z.id })
              ]),
              el('span', { class: 'mono', text: z.date + ' ' + z.time }),
              el('span', { class: 'field-hint', text: z.weekday + ' ' + z.offsetText + (z.dst ? ' 夏令时' : '') }),
              ui.h.button(on ? '已选' : '对比', function () {
                var i = ST.picks.indexOf(z.id);
                if (i >= 0) ST.picks.splice(i, 1);
                else if (ST.picks.length < 8) ST.picks.push(z.id);
                else { ui.toast('最多同时对比 8 个时区', 'bad'); return; }
                renderClocks();
                renderPicks();
              }, 'sm ghost')
            ]);
            return row;
          }
        });
        clockSlot.appendChild(view);
        view.setItems(rows);
      }

      function renderPicks() {
        ui.h.clear(pickSlot);
        if (!ST.picks.length) {
          pickSlot.appendChild(ui.h.note('还没有选择对比时区，在上方列表点「对比」加入。'));
          return;
        }
        var rows = SHT.tz.convert(Date.now(), ST.picks);
        pickSlot.appendChild(ui.comp.table({
          name: 'tz-now',
          columns: [
            { key: 'zh', label: '时区', mono: false },
            { key: 'id', label: 'IANA' },
            { key: 'date', label: '日期' },
            { key: 'time', label: '时间' },
            { key: 'weekday', label: '星期', mono: false },
            { key: 'offsetText', label: '偏移' },
            { key: 'dst', label: '夏令时', mono: false }
          ],
          rows: rows.map(function (z) {
            return { zh: z.zh, id: z.id, date: z.date, time: z.time, weekday: z.weekday, offsetText: z.offsetText, dst: z.dst ? '是' : '否' };
          })
        }));
      }

      function convert() {
        ui.h.clear(convSlot);
        var res = SHT.tz.localToUtc(fromIn.get(), dateIn.get().trim(), timeIn.get().trim());
        if (!res || res.ok === false) {
          convSlot.appendChild(ui.h.note(ui.reason(res && res.reason || 'failed'), 'warn'));
          return;
        }
        var targets = ST.picks.length ? ST.picks : ['Asia/Shanghai', 'UTC', 'Europe/London', 'America/New_York'];
        var rows = SHT.tz.convert(res.utcMs, targets.filter(function (id) { return SHT.tz.info(id); }));
        convSlot.appendChild(el('p', { class: 'field-hint', text: 'UTC 时间戳：' + res.utcMs + '（' + new Date(res.utcMs).toISOString() + '）' }));
        convSlot.appendChild(ui.comp.table({
          name: 'tz-convert',
          columns: [
            { key: 'zh', label: '时区', mono: false },
            { key: 'id', label: 'IANA' },
            { key: 'date', label: '日期' },
            { key: 'time', label: '时间' },
            { key: 'weekday', label: '星期', mono: false },
            { key: 'offsetText', label: '偏移' },
            { key: 'dst', label: '夏令时', mono: false }
          ],
          rows: rows.map(function (z) {
            return { zh: z.zh, id: z.id, date: z.date, time: z.time, weekday: z.weekday, offsetText: z.offsetText, dst: z.dst ? '是' : '否' };
          })
        }));
      }

      var convCard = ui.h.section({
        title: '时刻换算',
        desc: '填一个时刻并指定它属于哪个时区，换算成已选对比时区的本地时间。',
        actions: [ui.h.button('换算', convert, 'primary')],
        body: [ui.h.grid([dateIn.el, timeIn.el, fromIn.el]), el('div', { class: 'mt12' }, convSlot)]
      });

      var pickCard = ui.h.section({
        title: '已选对比',
        desc: '实时显示所选时区的当前时间，最多 8 个。',
        body: [pickSlot]
      });

      var clockCard = ui.h.section({
        title: '世界时钟',
        desc: '常用时区的当前时间。夏令时按内置规则计算，不依赖系统时区数据库。',
        body: [clockSlot]
      });

      stack.appendChild(clockCard);
      stack.appendChild(pickCard);
      stack.appendChild(convCard);

      renderClocks();
      renderPicks();
      convert();
      return stack;
    }
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);

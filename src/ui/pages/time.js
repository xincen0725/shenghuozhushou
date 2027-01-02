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

  /* ---------- 时间戳 ---------- */

  function buildTimestampTab() {
    if (!ui.h.callable('conv.tsNow') || !ui.h.callable('conv.tsFrom') || !ui.h.callable('conv.tsFromDate')) {
      return note('时间换算模块未加载', 'warn');
    }
    var out = el('div');

    var secIn = F.text({ label: 'Unix 秒时间戳', mono: true, placeholder: '例如 1737244800' });
    var msIn = F.text({ label: '毫秒时间戳', mono: true, placeholder: '例如 1737244800000' });
    var dateIn = F.text({ label: '日期', placeholder: 'YYYY-MM-DD', value: SHT.conv.tsNow().iso.slice(0, 10) });
    var timeIn = F.text({ label: '时刻', placeholder: 'HH:MM:SS', value: SHT.conv.tsNow().iso.slice(11, 19) });

    function paint(res) {
      clear(out);
      if (!res || res.ok === false) {
        out.appendChild(note(ui.reason(res && res.reason || 'failed'), 'warn'));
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

    var card = sec({
      title: '双向换算',
      desc: '秒 / 毫秒 / 日期时间三路互转。输入秒或毫秒会自动同步另一路。',
      actions: [
        btn('换算秒', convSec, 'primary'),
        btn('换算毫秒', convMs),
        btn('换算日期时间', convDateTime),
        btn('现在', touchNow, 'ghost sm')
      ],
      body: [grid([secIn.el, msIn.el, dateIn.el, timeIn.el]), el('div', { class: 'mt12' }, out)]
    });

    touchNow();
    return card;
  }

  /* ---------- Cron ---------- */

  function buildCronTab() {
    if (!ui.h.callable('conv.cronParse')) return note('Cron 模块未加载', 'warn');
    var out = el('div');

    var exprIn = F.text({ label: '表达式', mono: true, placeholder: '例如 */15 9-17 * * 1-5', value: '*/15 9-17 * * 1-5' });

    function run() {
      clear(out);
      var res = SHT.conv.cronParse(exprIn.get().trim());
      if (!res || res.ok === false) {
        out.appendChild(note(ui.reason(res && res.reason || 'failed') + (res && res.field ? '（' + res.field + '）' : ''), 'warn'));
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
      if (!res.next.length) {
        out.appendChild(note('在可预见的范围内没有执行时刻——表达式合法但组合出的日期不存在（如 2 月 31 日），请检查「日」与「星期」是否同时受限或取值越界。', 'warn'));
      }
      out.appendChild(ui.comp.table({
        name: 'cron-count',
        exportName: false,
        columns: [{ key: 'local', label: '时间' }, { key: 'weekday', label: '星期', mono: false }],
        rows: res.next.map(function (t) { return { local: t.local, weekday: t.weekday }; })
      }));
    }

    var card = sec({
      title: '解析与预览',
      desc: '本页使用本地时间计算，无网络请求。',
      actions: [btn('解析', run, 'primary')],
      body: [exprIn.el, el('div', { class: 'mt12' }, out)]
    });

    run();
    return card;
  }

  /* ---------- 时区 ---------- */

  var ST = { picks: ['Asia/Shanghai', 'Asia/Tokyo', 'Europe/London', 'America/New_York'], date: '', time: '', from: 'Asia/Shanghai', q: '' };

  function pad2(n) { return (n < 10 ? '0' : '') + n; }

  function todayText() {
    var d = new Date();
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  }

  function nowText() {
    var d = new Date();
    return pad2(d.getHours()) + ':' + pad2(d.getMinutes());
  }

  function zoneLabel(z) { return z.zh + ' · ' + z.id; }

  function buildTimezoneTab() {
    if (!ui.h.callable('tz.zonesNow') || !ui.h.callable('tz.localToUtc') || !ui.h.callable('tz.convert')) {
      return note('以下模块尚未加载：tz.zonesNow、tz.localToUtc、tz.convert。相关功能暂不可用。', 'warn');
    }
    var zones = Array.isArray(SHT.tz.zones) ? SHT.tz.zones : [];
    var clockSlot = el('div');
    var convSlot = el('div');
    var pickSlot = el('div');

    var allZones = zones.map(function (z) { return { value: z.id, label: zoneLabel(z) }; });
    var dateIn = F.text({ label: '日期', value: ST.date || todayText(), placeholder: 'YYYY-MM-DD' });
    var timeIn = F.text({ label: '时刻', value: ST.time || nowText(), placeholder: 'HH:MM' });
    var fromIn = F.select({ label: '此时刻所属时区', value: ST.from, options: allZones });

    function renderClocks() {
      clear(clockSlot);
      var rows = SHT.tz.zonesNow();
      var view = ui.comp.vlist({
        estimate: 46,
        maxHeight: '360px',
        renderRow: function (z) {
          var on = ST.picks.indexOf(z.id) >= 0;
          return el('div', { class: 'tz-row' + (on ? ' on' : '') }, [
            el('div', { class: 'grow' }, [
              el('strong', { text: z.zh }),
              el('span', { class: 'field-hint', text: ' ' + z.id })
            ]),
            el('span', { class: 'mono', text: z.date + ' ' + z.time }),
            el('span', { class: 'field-hint', text: z.weekday + ' ' + z.offsetText + (z.dst ? ' 夏令时' : '') }),
            btn(on ? '已选' : '对比', function () {
              var i = ST.picks.indexOf(z.id);
              if (i >= 0) ST.picks.splice(i, 1);
              else if (ST.picks.length < 8) ST.picks.push(z.id);
              else { ui.toast('最多同时对比 8 个时区', 'bad'); return; }
              renderClocks();
              renderPicks();
            }, 'sm ghost')
          ]);
        }
      });
      clockSlot.appendChild(view);
      view.setItems(rows);
    }

    function renderPicks() {
      clear(pickSlot);
      if (!ST.picks.length) {
        pickSlot.appendChild(note('还没有选择对比时区，在上方列表点「对比」加入。'));
        return;
      }
      var rows = SHT.tz.convert(Date.now(), ST.picks);
      pickSlot.appendChild(ui.comp.table({
        name: 'tz-now',
        columns: [
          { key: 'zh', label: '时区', mono: false }, { key: 'id', label: 'IANA' },
          { key: 'date', label: '日期' }, { key: 'time', label: '时间' },
          { key: 'weekday', label: '星期', mono: false }, { key: 'offsetText', label: '偏移' },
          { key: 'dst', label: '夏令时', mono: false }
        ],
        rows: rows.map(function (z) {
          return { zh: z.zh, id: z.id, date: z.date, time: z.time, weekday: z.weekday, offsetText: z.offsetText, dst: z.dst ? '是' : '否' };
        })
      }));
    }

    function convert() {
      clear(convSlot);
      var res = SHT.tz.localToUtc(fromIn.get(), dateIn.get().trim(), timeIn.get().trim());
      if (!res || res.ok === false) {
        convSlot.appendChild(note(ui.reason(res && res.reason || 'failed'), 'warn'));
        return;
      }
      var targets = ST.picks.length ? ST.picks : ['Asia/Shanghai', 'UTC', 'Europe/London', 'America/New_York'];
      var rows = SHT.tz.convert(res.utcMs, targets.filter(function (id) { return SHT.tz.info(id); }));
      convSlot.appendChild(el('p', { class: 'field-hint', text: 'UTC 时间戳：' + res.utcMs + '（' + new Date(res.utcMs).toISOString() + '）' }));
      convSlot.appendChild(ui.comp.table({
        name: 'tz-convert',
        columns: [
          { key: 'zh', label: '时区', mono: false }, { key: 'id', label: 'IANA' },
          { key: 'date', label: '日期' }, { key: 'time', label: '时间' },
          { key: 'weekday', label: '星期', mono: false }, { key: 'offsetText', label: '偏移' },
          { key: 'dst', label: '夏令时', mono: false }
        ],
        rows: rows.map(function (z) {
          return { zh: z.zh, id: z.id, date: z.date, time: z.time, weekday: z.weekday, offsetText: z.offsetText, dst: z.dst ? '是' : '否' };
        })
      }));
    }

    var convCard = sec({
      title: '时刻换算',
      desc: '填一个时刻并指定它属于哪个时区，换算成已选对比时区的本地时间。',
      actions: [btn('换算', convert, 'primary')],
      body: [grid([dateIn.el, timeIn.el, fromIn.el]), el('div', { class: 'mt12' }, convSlot)]
    });
    var pickCard = sec({ title: '已选对比', desc: '实时显示所选时区的当前时间，最多 8 个。', body: [pickSlot] });
    var clockCard = sec({
      title: '世界时钟',
      desc: '常用时区的当前时间。夏令时按内置规则计算，不依赖系统时区数据库；历史日期按现行规则近似（土耳其 2016 年改永久 UTC+3、巴西 2019 年取消夏令时、智利与斐济 2020–2022 的临时调整等未逐条建模），2023 年及以后的偏移与官方时区库一致。',
      body: [clockSlot]
    });

    renderClocks();
    renderPicks();
    convert();
    return el('div', { class: 'stack' }, [
      el('p', { class: 'field-hint', text: '共 ' + (SHT.tz.count || zones.length) + ' 个常用时区的实时时钟与跨时区换算，全程本机计算。' }),
      clockCard, pickCard, convCard
    ]);
  }

  ui.pages.time = {
    id: 'time',
    title: '时间工具',
    group: '编解码',
    desc: '时间戳、Cron 与时区换算',
    render: function (host) {
      var stack = ui.h.openPage(host, this);
      var missing = ui.h.missing(['conv.tsNow', 'conv.tsFrom', 'conv.tsFromDate', 'conv.cronParse', 'tz.zonesNow', 'tz.localToUtc', 'tz.convert']);
      if (missing.length) stack.appendChild(ui.h.missingNotice(missing));

      var tabs = [
        { id: 'timestamp', label: '时间戳', build: buildTimestampTab },
        { id: 'cron', label: 'Cron', build: buildCronTab },
        { id: 'timezone', label: '时区', build: buildTimezoneTab }
      ];
      stack.appendChild(el('div', { class: 'card' }, el('div', { class: 'section-body' }, ui.h.tabs(tabs, { sync: true }))));
      return stack;
    }
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);

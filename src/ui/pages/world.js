(function (root) {
  'use strict';

  var SHT = root.SHT = root.SHT || {};
  var ui = SHT.ui = SHT.ui || {};
  ui.pages = ui.pages || {};

  function el(tag, props, kids) { return ui.h.el(tag, props, kids); }

  var ST = { q: '', region: '', dial: '', defaultIso: 'CN', phone: '', view: 'list' };

  function regionOptions() {
    var list = [{ value: '', label: '全部地区' }];
    (SHT.world ? SHT.world.regions() : []).forEach(function (r) { list.push({ value: r, label: r }); });
    return list;
  }

  function rowsOf(list) {
    return list.map(function (c) {
      return {
        iso2: c.iso2,
        iso3: c.iso3,
        numeric: c.numeric,
        name: c.zh,
        en: c.en,
        dial: '+' + c.dial,
        currency: c.currency,
        currencyName: SHT.world.currencyName(c.currency) || '',
        region: c.region
      };
    });
  }

  var COLUMNS = [
    { key: 'iso2', label: '代码' },
    { key: 'iso3', label: '三字码' },
    { key: 'numeric', label: '数字码' },
    { key: 'name', label: '国家/地区' },
    { key: 'en', label: '英文名', mono: false },
    { key: 'dial', label: '区号' },
    { key: 'currency', label: '货币' },
    { key: 'currencyName', label: '货币名称', mono: false },
    { key: 'region', label: '大洲', mono: false }
  ];

  ui.pages.world = {
    id: 'world',
    title: '国际区号',
    group: '查询',
    desc: (SHT.world ? SHT.world.count : 0) + ' 个国家和地区的中英文名、ISO 双字/三字/数字码、国际区号与货币，可解析 E.164 国际号码。',
    render: function (host) {
      var stack = ui.h.openPage(host, this);
      var missing = [];
      if (!ui.h.callable('world.search')) missing.push('world.search');
      if (missing.length) { stack.appendChild(ui.h.missingNotice(missing)); return stack; }

      var tableSlot = el('div');
      var out = el('div');

      var qIn = ui.comp.field.text({
        label: '搜索', placeholder: '国家名、英文名、ISO 代码、区号或货币',
        onChange: function () { ST.q = qIn.get(); }
      });
      var regionIn = ui.comp.field.select({ label: '大洲', value: '', options: regionOptions() });

      function run() {
        ST.q = qIn.get().trim();
        ST.region = regionIn.get() || '';
        ST.dial = '';
        paint();
      }

      function paint() {
        var list = SHT.world.search(ST.q);
        if (ST.region) list = list.filter(function (c) { return c.region === ST.region; });
        ui.h.clear(tableSlot);
        if (!list.length) {
          tableSlot.appendChild(ui.h.empty({ title: '没有匹配的国家或地区', desc: '换个关键词，或把大洲切回全部。' }));
          return;
        }
        tableSlot.appendChild(el('p', { class: 'table-count', text: '共 ' + list.length + ' 条' }));
        var view = ui.comp.vlist({
          estimate: 128,
          maxHeight: '420px',
          renderRow: function (c) {
            var box = el('div', { class: 'world-row' }, [
              el('div', { class: 'row spread' }, [
                el('div', {}, [
                  el('strong', { text: c.zh }),
                  el('span', { class: 'field-hint', text: ' ' + c.en })
                ]),
                ui.h.badge('+' + c.dial)
              ]),
              ui.h.kv([
                ['ISO', c.iso2 + ' / ' + c.iso3 + ' / ' + c.numeric],
                ['大洲', c.region],
                ['货币', c.currency + (SHT.world.currencyName(c.currency) ? ' · ' + SHT.world.currencyName(c.currency) : '')]
              ])
            ]);
            return box;
          }
        });
        tableSlot.appendChild(view);
        /* 数量不大时直接铺表，虚拟滚动负责大列表 */
        view.setItems(list);
        var plain = el('details', { class: 'mt12' }, [
          el('summary', { class: 'field-hint', text: '查看表格与导出（' + list.length + ' 条）' }),
          el('div', { class: 'mt12' }, ui.comp.table({ name: 'world', columns: COLUMNS, rows: rowsOf(list) }))
        ]);
        tableSlot.appendChild(plain);
      }

      function parse() {
        ui.h.clear(out);
        var raw = phoneIn.get().trim();
        if (!raw) { out.appendChild(ui.h.note('请先输入号码', 'warn')); return; }
        var res = SHT.world.parsePhone(raw, defaultIn.get());
        if (!res || res.ok === false) {
          out.appendChild(ui.h.note(ui.reason(res && res.reason || 'failed'), 'warn'));
          return;
        }
        var rows = [
          ['E.164', res.e164],
          ['国家/地区', res.countryName + ' (' + res.country + ')'],
          ['英文名', res.countryEn],
          ['国际区号', res.dial],
          ['国内号码', res.national],
          ['号码长度', String(res.nationalLen)],
          ['长度校验', res.lengthOk ? '符合该地区常见长度' : '与常见长度不符（' + (res.expectedLen || []).join('/') + ' 位）'],
          ['输入形式', res.international ? '国际格式' : '国内格式']
        ];
        out.appendChild(ui.h.kv(rows));
        if (!res.lengthOk) {
          out.appendChild(ui.h.note('号码长度不是该地区的常见长度，可能不是有效号码。工具只做格式校验，不判断号码是否真实存在。', 'warn'));
        }
        out.appendChild(el('p', { class: 'field-hint mt12', text: '仅按号段与长度规则解析，不查询任何在线数据。' }));
      }

      var phoneIn = ui.comp.field.text({ label: '号码', mono: true, placeholder: '例如 +8613800138000 或 008613800138000' });
      var defaultIn = ui.comp.field.select({
        label: '无国际前缀时按此地区解析', value: 'CN',
        options: (SHT.world ? SHT.world.list : []).map(function (c) { return { value: c.iso2, label: c.zh + ' +' + c.dial }; })
      });

      var parseCard = ui.h.section({
        title: '国际号码解析',
        desc: '支持 + 前缀、00 国际前缀与纯数字。区号按最长前缀匹配，再校验长度区间。',
        actions: [ui.h.button('解析', parse, 'primary')],
        body: [ui.h.grid([phoneIn.el, defaultIn.el]), el('div', { class: 'mt12' }, out)]
      });

      var listCard = ui.h.section({
        title: '国家与地区',
        desc: '按名称、ISO 代码或区号检索。表格可复制或导出 CSV。',
        actions: [
          ui.h.button('检索', run, 'primary'),
          ui.h.button('清空条件', function () { qIn.set(''); regionIn.set(''); ST.q = ''; ST.region = ''; paint(); })
        ],
        body: [ui.h.grid([qIn.el, regionIn.el]), el('div', { class: 'mt12' }, tableSlot)]
      });

      stack.appendChild(parseCard);
      stack.appendChild(listCard);
      paint();
      return stack;
    }
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);

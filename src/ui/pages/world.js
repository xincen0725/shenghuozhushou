(function (root) {
  'use strict';

  var SHT = root.SHT = root.SHT || {};
  var ui = SHT.ui = SHT.ui || {};
  ui.pages = ui.pages || {};

  function el(tag, props, kids) { return ui.h.el(tag, props, kids); }

  var TYPE_LABEL = {
    mobile: '手机号', virtual: '虚拟运营商', iot: '物联网号',
    landline: '固定电话', unknown: '未知类型'
  };

  function typeLabel(t) {
    if (!t) return '—';
    return TYPE_LABEL[String(t)] || String(t);
  }

  var PHONE_NOTE = '携号转网后归属可能已变更';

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

  /* ---------- 标签：号码解析（国际） ---------- */
  function parseTab() {
    var wrap = el('div');
    var out = el('div');

    var phoneIn = ui.comp.field.text({ label: '号码', mono: true, placeholder: '例如 +8613800138000 或 008613800138000' });
    var defaultIn = ui.comp.field.select({
      label: '无国际前缀时按此地区解析', value: 'CN',
      options: (SHT.world ? SHT.world.list : []).map(function (c) { return { value: c.iso2, label: c.zh + ' +' + c.dial }; })
    });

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
      if (res.sharedDial && res.sharedDial.length > 1) {
        out.appendChild(ui.h.note('国际区号 ' + res.dial + ' 由多个国家或地区共用（' + res.sharedDial.join('、') + '），此处按号码长度规则匹配为 ' + res.countryName + '。', 'warn'));
      }
      if (!res.lengthOk) {
        out.appendChild(ui.h.note('号码长度不是该地区的常见长度，可能不是有效号码。工具只做格式校验，不判断号码是否真实存在。', 'warn'));
      }
      out.appendChild(el('p', { class: 'field-hint mt12', text: '仅按号段与长度规则解析，不查询任何在线数据。' }));
    }

    wrap.appendChild(ui.h.section({
      title: '国际号码解析',
      desc: '支持 + 前缀、00 国际前缀与纯数字。区号按最长前缀匹配，再校验长度区间。',
      actions: [ui.h.button('解析', parse, 'primary')],
      body: [ui.h.grid([phoneIn.el, defaultIn.el]), el('div', { class: 'mt12' }, out)]
    }));
    return wrap;
  }

  /* ---------- 标签：手机归属（本地号段库） ---------- */
  function phoneTab() {
    var wrap = el('div');
    var card = queryCard();
    wrap.appendChild(card);
    wrap.appendChild(searchCard());
    card.probe();
    return wrap;
  }

  function queryCard() {
    var slot = el('div');
    var meta = el('div');
    var singleIn = ui.comp.field.text({ label: '号码', mono: true, placeholder: '例如 13800138000' });
    var batchIn = ui.comp.field.textarea({ label: '批量粘贴', rows: 4, placeholder: '换行、逗号或空格分隔' });
    var singlePane = el('div', {}, [singleIn.el]);
    var batchPane = el('div', { hidden: true }, [batchIn.el]);
    var modeIn = ui.comp.field.segmented({
      label: '查询方式', value: 'one',
      options: [{ value: 'one', label: '单条' }, { value: 'batch', label: '批量' }],
      onChange: function (v) { singlePane.hidden = v !== 'one'; batchPane.hidden = v !== 'batch'; }
    });

    function showMeta(m) {
      ui.h.clear(meta);
      var node = ui.comp.metaNote(m, '号段数');
      if (node) meta.appendChild(node);
    }

    function reasonToNode(reason) {
      if (reason === 'db-missing' || reason === 'no-source') return ui.comp.dbMissing();
      return ui.h.note(ui.reason(reason), 'warn');
    }

    function normRow(input, res) {
      var fail = ui.h.failOf(res);
      if (fail) {
        return {
          input: input, province: '—', city: '—', carrier: '—', areaCode: '—',
          type: ui.reason(fail), seg: '—',
          _missing: fail === 'db-missing' || fail === 'no-source'
        };
      }
      return {
        input: input,
        province: String(res.province || '—'),
        city: String(res.city || '—'),
        carrier: String(res.carrier || '—'),
        areaCode: String(res.areaCode || '—'),
        type: typeLabel(res.type),
        seg: String(res.seg || '—')
      };
    }

    function renderRows(list) {
      ui.h.clear(slot);
      if (!list.length) { slot.appendChild(ui.h.note('没有可显示的记录', 'warn')); return; }
      var missing = list.filter(function (r) { return r._missing; }).length;
      if (missing === list.length) { slot.appendChild(ui.comp.dbMissing()); return; }
      if (missing > 0) slot.appendChild(ui.h.note(missing + ' 个号码在本地库内没有记录，已标为未收录。', 'warn'));
      slot.appendChild(ui.comp.table({
        name: 'phone',
        columns: [
          { key: 'input', label: '号码' }, { key: 'province', label: '省' },
          { key: 'city', label: '市' }, { key: 'carrier', label: '运营商' },
          { key: 'areaCode', label: '区号' }, { key: 'type', label: '号码类型' },
          { key: 'seg', label: '号段' }
        ],
        rows: list.map(function (r) {
          return {
            input: r.input, province: r.province, city: r.city,
            carrier: r.carrier, areaCode: r.areaCode, type: r.type, seg: r.seg
          };
        })
      }));
      slot.appendChild(el('p', { class: 'field-hint mt12', text: '结果只表示原号段归属，' + PHONE_NOTE + '。' }));
    }

    function run() {
      ui.h.clear(slot);
      ui.h.clear(meta);
      if (!ui.h.callable('phoneloc.lookup')) { slot.appendChild(ui.h.note('号段库模块未加载', 'warn')); return; }
      if (modeIn.get() === 'one') {
        var one = singleIn.get().trim();
        if (!one) { slot.appendChild(ui.h.note('请先输入号码', 'warn')); return; }
        Promise.resolve(SHT.phoneloc.lookup(one)).then(function (res) {
          renderRows([normRow(one, res)]);
          if (!ui.h.failOf(res)) showMeta(res.meta);
        }, function () {
          ui.h.clear(slot);
          slot.appendChild(ui.h.note(ui.reason('failed'), 'warn'));
        });
        return;
      }
      var items = ui.h.splitInput(batchIn.get());
      if (!items.length) { slot.appendChild(ui.h.note('请粘贴要查询的号码', 'warn')); return; }
      if (ui.h.callable('phoneloc.batch')) {
        Promise.resolve(SHT.phoneloc.batch(items.join('\n'))).then(function (res) {
          var rows = ui.h.okList(res);
          if (!rows) { ui.h.clear(slot); slot.appendChild(reasonToNode(ui.h.failOf(res) || 'failed')); return; }
          showMeta(res.meta);
          renderRows(rows.map(function (r) { return normRow(String(r.input || r.msisdn || ''), r); }));
        }, function () {
          ui.h.clear(slot);
          slot.appendChild(ui.h.note(ui.reason('failed'), 'warn'));
        });
        return;
      }
      Promise.all(items.map(function (n) {
        return Promise.resolve(SHT.phoneloc.lookup(n)).then(function (r) { return normRow(n, r); },
          function () { return normRow(n, { ok: false, reason: 'failed' }); });
      })).then(renderRows);
    }

    function probe() {
      if (!ui.h.callable('phoneloc.lookup')) return;
      Promise.resolve(SHT.phoneloc.lookup('13800138000')).then(function (res) {
        var fail = ui.h.failOf(res);
        if (!fail) { showMeta(res.meta); return; }
        ui.h.clear(slot);
        slot.appendChild(reasonToNode(fail));
      }, function () { /* 探测失败不占据结果区 */ });
    }

    var card = ui.h.section({
      title: '号码归属',
      desc: '号码与归属库都在本机处理，不上传、不联网。',
      actions: [ui.h.button('查询', run, 'primary')],
      body: [modeIn.el, el('div', { class: 'mt12' }, singlePane), batchPane, meta, el('div', { class: 'mt12' }, slot)]
    });
    card.probe = probe;
    return card;
  }

  function searchCard() {
    var slot = el('div');
    var provIn = ui.comp.field.text({ label: '省份', placeholder: '例如 广东' });
    var cityIn = ui.comp.field.text({ label: '城市', placeholder: '例如 深圳' });
    var carrierIn = ui.comp.field.text({ label: '运营商', placeholder: '例如 移动' });

    function run() {
      ui.h.clear(slot);
      if (!ui.h.callable('phoneloc.search')) { slot.appendChild(ui.h.note('号段反查模块未加载', 'warn')); return; }
      Promise.resolve(SHT.phoneloc.search({
        province: provIn.get().trim(), city: cityIn.get().trim(),
        carrier: carrierIn.get().trim(), page: 1, size: 200
      })).then(function (res) {
        ui.h.clear(slot);
        var list = ui.h.okList(res);
        if (!list) {
          var fail = ui.h.failOf(res);
          if (fail === 'db-missing' || fail === 'no-source') { slot.appendChild(ui.comp.dbMissing()); return; }
          slot.appendChild(ui.h.note(ui.reason(fail || 'failed'), 'warn'));
          return;
        }
        if (!list.length) { slot.appendChild(ui.h.note('库内没有匹配的号段。')); return; }
        slot.appendChild(ui.h.note('共 ' + (res.total !== undefined ? res.total : list.length) + ' 条，最多展示 200 条。'));
        slot.appendChild(ui.comp.table({
          name: 'phone-search',
          columns: [
            { key: 'seg', label: '号段' }, { key: 'province', label: '省' },
            { key: 'city', label: '市' }, { key: 'carrier', label: '运营商' },
            { key: 'areaCode', label: '区号' }, { key: 'type', label: '类型' }
          ],
          rows: list.map(function (r) {
            return {
              seg: String(r.seg || ''), province: String(r.province || ''),
              city: String(r.city || ''), carrier: String(r.carrier || ''),
              areaCode: String(r.areaCode || ''), type: typeLabel(r.type)
            };
          })
        }));
      }, function () {
        ui.h.clear(slot);
        slot.appendChild(ui.h.note(ui.reason('failed'), 'warn'));
      });
    }

    return ui.h.section({
      title: '号段反查',
      desc: '按省市与运营商反查库内号段。',
      actions: [ui.h.button('反查', run, 'primary')],
      body: [ui.h.grid([provIn.el, cityIn.el, carrierIn.el]), el('div', { class: 'mt12' }, slot)]
    });
  }

  /* ---------- 标签：国家地区 ---------- */
  function countryTab() {
    var wrap = el('div');
    var st = { q: '', region: '' };
    var tableSlot = el('div');

    var qIn = ui.comp.field.text({
      label: '搜索', placeholder: '国家名、英文名、ISO 代码、区号或货币',
      onChange: function () { st.q = qIn.get(); }
    });
    var regionIn = ui.comp.field.select({ label: '大洲', value: '', options: regionOptions() });

    function run() {
      st.q = qIn.get().trim();
      st.region = regionIn.get() || '';
      paint();
    }

    function paint() {
      var list = SHT.world.search(st.q);
      if (st.region) list = list.filter(function (c) { return c.region === st.region; });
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
      view.setItems(list);
      var plain = el('details', { class: 'mt12' }, [
        el('summary', { class: 'field-hint', text: '查看表格与导出（' + list.length + ' 条）' }),
        el('div', { class: 'mt12' }, ui.comp.table({ name: 'world', columns: COLUMNS, rows: rowsOf(list) }))
      ]);
      tableSlot.appendChild(plain);
    }

    wrap.appendChild(ui.h.section({
      title: '国家与地区',
      desc: '按名称、ISO 代码或区号检索。表格可复制或导出 CSV。',
      actions: [
        ui.h.button('检索', run, 'primary'),
        ui.h.button('清空条件', function () { qIn.set(''); regionIn.set(''); st.q = ''; st.region = ''; paint(); })
      ],
      body: [ui.h.grid([qIn.el, regionIn.el]), el('div', { class: 'mt12' }, tableSlot)]
    }));
    paint();
    return wrap;
  }

  /* ---------- 标签：货币与金银换算（手动输入汇率） ---------- */
  function currencyTab() {
    var wrap = el('div');
    var out = el('div');
    var metalOut = el('div');
    var weightOut = el('div');
    var baseOut = el('div');

    function options(kindList) {
      var all = SHT.currency ? SHT.currency.list() : [];
      var groups = { fiat: '法币', crypto: '加密货币', metal: '贵金属' };
      var outList = [];
      kindList.forEach(function (k) {
        all.filter(function (c) { return c.kind === k; }).forEach(function (c) {
          outList.push({ value: c.code, label: c.code + ' · ' + c.zh });
        });
      });
      return outList;
    }

    var fiatOpts = options(['fiat', 'crypto']);

    var amountIn = ui.comp.field.text({ label: '金额', mono: true, value: '100', placeholder: '例如 100' });
    var fromIn = ui.comp.field.select({ label: '从（法币 / 加密货币）', value: 'CNY', options: fiatOpts });
    var toIn = ui.comp.field.select({ label: '到（法币 / 加密货币）', value: 'USD', options: fiatOpts });
    var rateIn = ui.comp.field.text({ label: '手动汇率（1 从 = ? 到）', mono: true, value: '0.14', placeholder: '例如 0.14' });

    function runConvert() {
      ui.h.clear(out);
      if (!ui.h.callable('currency.convert')) { out.appendChild(ui.h.note('货币模块未加载', 'warn')); return; }
      var from = fromIn.get(), to = toIn.get();
      var res = SHT.currency.convert(amountIn.get(), from, to, rateIn.get());
      if (!res || res.ok === false) { out.appendChild(ui.h.note(ui.reason(res && res.reason || 'failed'), 'warn')); return; }
      out.appendChild(ui.h.kv([
        ['原始金额', SHT.currency.formatMoney(res.amount, res.from)],
        ['汇率', '1 ' + res.from + ' = ' + res.rate + ' ' + res.to],
        ['换算结果', res.valueText],
        ['说明', res.fromName + ' → ' + res.toName + '（按你填写的汇率计算，不含任何实时行情）']
      ]));
    }

    var cryptoIn = ui.comp.field.select({
      label: '加密货币', value: 'BTC',
      options: (SHT.currency ? SHT.currency.list('crypto') : []).map(function (c) { return { value: c.code, label: c.code + ' · ' + c.zh }; })
    });
    var cAmountIn = ui.comp.field.text({ label: '数量', mono: true, value: '1', placeholder: '例如 1' });
    var baseCryptoIn = ui.comp.field.select({
      label: '币种', value: 'BTC',
      options: (SHT.currency ? SHT.currency.list('crypto') : []).map(function (c) { return { value: c.code, label: c.code + ' · ' + c.zh }; })
    });
    var baseAmountIn = ui.comp.field.text({ label: '最小单位数量', mono: true, value: '100000000', placeholder: '例如 100000000' });

    function runToBase() {
      ui.h.clear(baseOut);
      if (!ui.h.callable('currency.toBase')) { baseOut.appendChild(ui.h.note('加密货币模块未加载', 'warn')); return; }
      var res = SHT.currency.toBase(cAmountIn.get(), cryptoIn.get());
      if (!res || res.ok === false) { baseOut.appendChild(ui.h.note(ui.reason(res && res.reason || 'failed'), 'warn')); return; }
      baseOut.appendChild(ui.h.kv([
        ['币种', res.code], ['最小单位', res.baseZh + '（' + res.base + '）'],
        ['换算结果', res.text], ['说明', '1 ' + res.code + ' = 10^' + res.exp + ' ' + res.baseZh]
      ]));
    }

    function runFromBase() {
      ui.h.clear(baseOut);
      if (!ui.h.callable('currency.fromBase')) { baseOut.appendChild(ui.h.note('加密货币模块未加载', 'warn')); return; }
      var res = SHT.currency.fromBase(baseAmountIn.get(), baseCryptoIn.get());
      if (!res || res.ok === false) { baseOut.appendChild(ui.h.note(ui.reason(res && res.reason || 'failed'), 'warn')); return; }
      baseOut.appendChild(ui.h.kv([
        ['币种', res.code], ['最小单位', res.baseZh + '（' + res.base + '）'], ['换算结果', res.text]
      ]));
    }

    var metalSel = ui.comp.field.select({
      label: '贵金属', value: 'XAU',
      options: (SHT.currency ? SHT.currency.list('metal') : []).map(function (m) { return { value: m.code, label: m.code + ' · ' + m.zh }; })
    });
    var puritySel = ui.comp.field.select({
      label: '成色', value: '999',
      options: [{ value: '999', label: '999 / 足金' }, { value: '925', label: '925 银' }, { value: '18K', label: '18K' }, { value: '24K', label: '24K' }, { value: '950', label: '950 铂/钯' }]
    });
    var gramsIn = ui.comp.field.text({ label: '重量（克）', mono: true, value: '10', placeholder: '例如 10' });
    var priceIn = ui.comp.field.text({ label: '每金衡盎司价格', mono: true, value: '2000', placeholder: '例如 2000（手输）' });

    function runMetal() {
      ui.h.clear(metalOut);
      if (!ui.h.callable('currency.metalValue')) { metalOut.appendChild(ui.h.note('金银换算模块未加载', 'warn')); return; }
      var res = SHT.currency.metalValue(gramsIn.get(), priceIn.get(), puritySel.get());
      if (!res || res.ok === false) { metalOut.appendChild(ui.h.note(ui.reason(res && res.reason || 'failed'), 'warn')); return; }
      metalOut.appendChild(ui.h.kv([
        ['金属', metalSel.get()],
        ['成色', (res.purity * 1000).toFixed(0) + '‰'],
        ['纯金属重', SHT.currency.formatNumber(res.pureGrams, 4) + ' g'],
        ['折合金衡盎司', SHT.currency.formatNumber(res.ounces, 6) + ' ozt'],
        ['估值', SHT.currency.formatNumber(res.value, 2)]
      ]));
    }

    var wValIn = ui.comp.field.text({ label: '重量数值', mono: true, value: '1', placeholder: '例如 1' });
    var wFromIn = ui.comp.field.select({
      label: '原单位', value: 'ozt',
      options: (SHT.currency ? SHT.currency.weightUnits() : []).map(function (u) { return { value: u.id, label: u.id + ' · ' + u.zh }; })
    });
    var wToIn = ui.comp.field.select({
      label: '目标单位', value: 'g',
      options: (SHT.currency ? SHT.currency.weightUnits() : []).map(function (u) { return { value: u.id, label: u.id + ' · ' + u.zh }; })
    });

    function runWeight() {
      ui.h.clear(weightOut);
      if (!ui.h.callable('currency.weightConvert')) { weightOut.appendChild(ui.h.note('重量换算模块未加载', 'warn')); return; }
      var res = SHT.currency.weightConvert(wValIn.get(), wFromIn.get(), wToIn.get());
      if (!res || res.ok === false) { weightOut.appendChild(ui.h.note(ui.reason(res && res.reason || 'failed'), 'warn')); return; }
      weightOut.appendChild(ui.h.kv([['换算结果', res.text], ['折合克', SHT.currency.formatNumber(res.grams, 6) + ' g']]));
    }

    wrap.appendChild(ui.h.section({
      title: '货币换算（法币 / 加密货币）',
      desc: '下拉中「法币」「加密货币」可任意互选，含加密货币对加密货币；汇率由你手动填写，不内置也不获取任何实时行情。',
      actions: [ui.h.button('换算', runConvert, 'primary')],
      body: [ui.h.grid([amountIn.el, fromIn.el, toIn.el]), el('div', { class: 'mt12' }, ui.h.grid([rateIn.el])), el('div', { class: 'mt12' }, out)]
    }));
    wrap.appendChild(ui.h.section({
      title: '加密货币最小单位',
      desc: 'BTC ↔ 聪、ETH ↔ Wei、SOL ↔ Lamport 等主单位与最小单位的换算。',
      actions: [ui.h.button('转最小单位', runToBase, 'primary'), ui.h.button('转主单位', runFromBase)],
      body: [ui.h.grid([cryptoIn.el, cAmountIn.el]), el('div', { class: 'mt12' }, ui.h.grid([baseCryptoIn.el, baseAmountIn.el])), el('div', { class: 'mt12' }, baseOut)]
    }));
    wrap.appendChild(ui.h.section({
      title: '贵金属估值',
      desc: '按每金衡盎司报价与成色折算克重金属的价值，报价需手动填写。',
      actions: [ui.h.button('估值', runMetal, 'primary')],
      body: [ui.h.grid([metalSel.el, puritySel.el, gramsIn.el, priceIn.el]), el('div', { class: 'mt12' }, metalOut)]
    }));
    wrap.appendChild(ui.h.section({
      title: '重量单位换算',
      desc: '克、千克、吨、常衡盎司、金衡盎司、磅、克拉之间互转。',
      actions: [ui.h.button('换算重量', runWeight, 'primary')],
      body: [ui.h.grid([wValIn.el, wFromIn.el, wToIn.el]), el('div', { class: 'mt12' }, weightOut)]
    }));
    return wrap;
  }

  ui.pages.world = {
    id: 'world',
    title: '号码与地区',
    group: '查询',
    desc: '国际号码解析、本地号段归属、国家地区区号检索与货币金银换算，同页标签切换。数据未导入时不做推测。',
    render: function (host) {
      var stack = ui.h.openPage(host, this);
      var missing = [];
      if (!ui.h.callable('world.search')) missing.push('world.search');
      if (!ui.h.callable('phoneloc.lookup')) missing.push('phoneloc.lookup');
      if (!ui.h.callable('currency.convert')) missing.push('currency.convert');
      if (missing.length) stack.appendChild(ui.h.missingNotice(missing));

      var tabs = [
        { id: 'parse', label: '号码解析', build: parseTab },
        { id: 'phone', label: '手机归属', build: phoneTab },
        { id: 'country', label: '国家地区', build: countryTab },
        { id: 'currency', label: '货币换算', build: currencyTab }
      ];
      stack.appendChild(el('div', { class: 'card' }, el('div', { class: 'section-body' }, ui.h.tabs(tabs, { sync: true }))));
      return stack;
    }
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);

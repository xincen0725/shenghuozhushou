(function (root) {
  'use strict';

  var SHT = root.SHT = root.SHT || {};
  var ui = SHT.ui = SHT.ui || {};
  ui.pages = ui.pages || {};

  function el(tag, props, kids) { return ui.h.el(tag, props, kids); }

  var ST = { kind: 'biz', q: '', category: '', city: '', tag: '', page: 1, size: 5000, rowHeight: 118 };
  var META = { meta: null };

  function isSample(meta) {
    if (!meta) return true;
    return String(meta.source || '').indexOf('示例') >= 0;
  }

  ui.pages.yellow = {
    id: 'yellow',
    title: '本地黄页',
    group: '查询',
    desc: '商家名录与站点导航的离线检索，可按分类、区域、城市、标签筛选，支持导入 CSV / JSON。导入内容仅保存在本次会话内存中，刷新页面后需重新导入。',
    render: function (host) {
      var stack = ui.h.openPage(host, this);
      var missing = [];
      ['yellow.search', 'yellow.categories', 'yellow.load'].forEach(function (n) { if (!ui.h.callable(n)) missing.push(n); });
      if (missing.length) stack.appendChild(ui.h.missingNotice(missing));

      var sampleBar = el('div', { class: 'row' });
      var kindIn = ui.comp.field.segmented({
        label: '视图', value: ST.kind,
        options: [{ value: 'biz', label: '商家名录' }, { value: 'site', label: '站点导航' }],
        onChange: function (v) { ST.kind = v; ST.category = ''; ST.page = 1; refreshAll(); }
      });
      var qIn = ui.comp.field.text({ label: '关键词', placeholder: '名称、描述或标签' });
      var regionIn = ui.comp.field.select({ label: '区域', value: '', options: [{ value: '', label: '全部区域' }] });
      var cityIn = ui.comp.field.text({ label: '城市', placeholder: '例如 杭州' });
      var tagIn = ui.comp.field.text({ label: '标签', placeholder: '例如 维修' });
      var catSlot = el('div');
      var listSlot = el('div');

      function refreshAll() {
        loadMeta();
        loadCats();
        loadRegions();
        search();
      }

      function loadRegions() {
        if (!ui.h.callable('yellow.regions')) return;
        Promise.resolve(SHT.yellow.regions(ST.kind)).then(function (res) {
          var list = ui.h.okList(res);
          if (!list) return;
          var cur = regionIn.get();
          var opts = [{ value: '', label: '全部区域' }].concat(list.map(function (r) {
            return { value: r.name, label: r.name + '（' + r.count + '）' };
          }));
          /* 就地替换 old select：不能清空 label 包装，否则标签文字会一起丢失 */
          var oldSel = regionIn.input;
          var fresh = el('select', { class: 'select' });
          opts.forEach(function (o) { fresh.appendChild(el('option', { value: o.value, text: o.label, selected: o.value === cur })); });
          fresh.value = cur || '';
          fresh.addEventListener('change', function () { ST.page = 1; search(); });
          if (oldSel && oldSel.parentNode) oldSel.parentNode.replaceChild(fresh, oldSel);
          regionIn.input = fresh;
          regionIn.get = function () { return fresh.value; };
          regionIn.set = function (v) { fresh.value = v || ''; };
        }, function () { /* 区域列表失败时保留“全部区域” */ });
      }

      function loadMeta() {
        ui.h.clear(sampleBar);
        if (!ui.h.callable('yellow.load')) return;
        Promise.resolve(SHT.yellow.load(ST.kind)).then(function (res) {
          ui.h.clear(sampleBar);
          var fail = ui.h.failOf(res);
          if (fail) {
            META.meta = null;
            sampleBar.appendChild(ui.h.badge('数据未加载', true));
            return;
          }
          META.meta = res.meta || null;
          if (META.meta && isSample(META.meta)) sampleBar.appendChild(ui.h.badge('示例数据'));
          else if (!META.meta) sampleBar.appendChild(ui.h.badge('数据未加载', true));
          var parts = [];
          if (META.meta && META.meta.source) parts.push('来源：' + META.meta.source);
          if (META.meta && META.meta.updatedAt) parts.push('更新：' + META.meta.updatedAt);
          if (META.meta && META.meta.count !== undefined) parts.push('条数：' + META.meta.count);
          if (!parts.length) parts.push('还没有导入任何条目，可到页面底部导入 CSV 或 JSON。');
          sampleBar.appendChild(el('span', { class: 'field-hint', text: parts.join(' · ') }));
        }, function () {
          ui.h.clear(sampleBar);
          sampleBar.appendChild(ui.h.badge('数据未加载', true));
        });
      }

      function loadCats() {
        ui.h.clear(catSlot);
        if (!ui.h.callable('yellow.categories')) return;
        Promise.resolve(SHT.yellow.categories(ST.kind)).then(function (res) {
          ui.h.clear(catSlot);
          var list = ui.h.okList(res);
          if (!list) { catSlot.appendChild(ui.h.note(ui.reason(ui.h.failOf(res) || 'no-data'), 'warn')); return; }
          var total = list.reduce(function (sum, c) { return sum + (Number(c.count) || 0); }, 0);
          var box = el('div', { class: 'cat-list' });
          box.appendChild(catButton('全部', total, ''));
          list.forEach(function (c) { box.appendChild(catButton(c.name, c.count, c.name)); });
          catSlot.appendChild(box);
        }, function () { catSlot.appendChild(ui.h.note(ui.reason('failed'), 'warn')); });
      }

      function catButton(label, count, value) {
        var b = el('button', {
          type: 'button', class: 'cat-item', attrs: { 'aria-pressed': ST.category === value ? 'true' : 'false' },
          onClick: function () { ST.category = value; ST.page = 1; loadCats(); search(); }
        }, [el('span', { text: label }), el('span', { class: 'n', text: String(count === undefined ? '' : count) })]);
        return b;
      }

      function search() {
        ui.h.clear(listSlot);
        if (!ui.h.callable('yellow.search')) { listSlot.appendChild(ui.h.note('黄页模块未加载', 'warn')); return; }
        var q = { q: qIn.get().trim(), category: ST.category || '', region: regionIn.get().trim(), city: cityIn.get().trim(), tag: tagIn.get().trim() };
        /* 一次性取满上限，交给虚拟滚动渲染，避免分页来回切换 */
        q.page = 1;
        q.size = ST.size;
        Promise.resolve(SHT.yellow.search(ST.kind, q)).then(function (res) {
          ui.h.clear(listSlot);
          var list = ui.h.okList(res);
          if (!list) { listSlot.appendChild(ui.h.note(ui.reason(ui.h.failOf(res) || 'no-data'), 'warn')); return; }
          if (!list.length) {
            listSlot.appendChild(ui.h.empty({
              title: '没有匹配的条目',
              desc: '试试清空关键词或分类，或到数据管理导入更多数据。'
            }));
            return;
          }
          var total = Number(res.total !== undefined ? res.total : list.length) || list.length;
          listSlot.appendChild(el('p', { class: 'table-count', text: '共 ' + total + ' 条' + (list.length < total ? ' · 当前显示前 ' + list.length + ' 条' : '') }));
          var view = ui.comp.vlist({
            estimate: ST.rowHeight,
            renderRow: function (item) { return detailCard(item); }
          });
          listSlot.appendChild(view);
          view.setItems(list);
        }, function () { listSlot.appendChild(ui.h.note(ui.reason('failed'), 'warn')); });
      }

      function detailCard(item) {
        var rows = [['区域', item.region || '']];
        if (ST.kind === 'biz') {
          if (item.city) rows.push(['城市', item.city]);
          if (item.phone) rows.push(['电话', item.phone]);
          if (item.address) rows.push(['地址', item.address]);
        } else if (item.url) {
          rows.push(['网址', item.url]);
        }
        var tags = Array.isArray(item.tags) ? item.tags : [];
        var box = el('div', { class: 'detail mt12' });
        var head = el('div', { class: 'row spread' }, [
          el('h3', { text: String(item.name || '未命名条目') }),
          item.category ? ui.h.badge(item.category, true) : null
        ]);
        box.appendChild(head);
        if (rows.length) box.appendChild(ui.h.kv(rows));
        if (tags.length) {
          var chips = el('div', { class: 'chips mt12' });
          tags.forEach(function (t) { chips.appendChild(el('span', { class: 'chip', text: String(t) })); });
          box.appendChild(chips);
        }
        if (item.desc) box.appendChild(el('p', { class: 'desc', text: String(item.desc) }));
        return box;
      }

      function refresh() {
        ST.page = 1;
        refreshAll();
      }

      var filterCard = ui.h.section({
        title: '检索',
        desc: '分类在左侧切换，关键词、区域、城市与标签可以同时生效。',
        body: [
          kindIn.el,
          el('div', { class: 'mt12' }, sampleBar),
          el('div', { class: 'mt12' }, ui.h.grid([qIn.el, regionIn.el, cityIn.el, tagIn.el])),
          el('div', { class: 'row mt12' }, [
            ui.h.button('检索', refresh, 'primary'),
            ui.h.button('清空条件', function () {
              qIn.set(''); regionIn.set(''); cityIn.set(''); tagIn.set('');
              ST.category = ''; ST.page = 1; refreshAll();
            })
          ])
        ]
      });

      var body = el('div', { class: 'yellow-layout' }, [
        el('div', {}, [catSlot]),
        el('div', {}, [listSlot])
      ]);

      stack.appendChild(filterCard);
      stack.appendChild(ui.h.section({ title: '条目', desc: '每条展示归属分类、联系信息与标签。', body: body }));
      stack.appendChild(adminCard(refreshAll));
      refreshAll();
      return stack;
    }
  };

  function adminCard(after) {
    var slot = el('div');
    var kindIn = ui.comp.field.select({
      label: '目标数据集', value: 'biz',
      options: [{ value: 'biz', label: '商家名录' }, { value: 'site', label: '站点导航' }]
    });

    function doImport(kind) {
      var fn = kind === 'json' ? 'importJson' : 'importCsv';
      if (!ui.h.callable('yellow.' + fn)) { ui.h.clear(slot); slot.appendChild(ui.h.note('导入模块未加载', 'warn')); return; }
      var target = kindIn.get();
      ui.pickFile(kind === 'json' ? '.json,application/json' : '.csv,text/csv', function (file, text) {
        ui.h.clear(slot);
        slot.appendChild(ui.h.note('正在导入 ' + file.name + '…'));
        Promise.resolve(SHT.yellow[fn](target, text)).then(function (res) {
          ui.h.clear(slot);
          var fail = ui.h.failOf(res);
          if (fail) { slot.appendChild(ui.h.note(ui.reason(fail), 'danger')); return; }
          var msg = '导入完成：新增 ' + (res.added || 0) + ' 条，跳过 ' + (res.skipped || 0) + ' 条。';
          slot.appendChild(ui.h.note(msg, 'ok'));
          if (Array.isArray(res.errors) && res.errors.length) {
            slot.appendChild(ui.comp.table({
              name: 'yellow-errors',
              columns: [{ key: 'line', label: '行号' }, { key: 'msg', label: '问题' }],
              rows: res.errors.slice(0, 50).map(function (e) { return { line: String(e.line), msg: String(e.msg) }; })
            }));
          }
          if (after) after();
        }, function () { ui.h.clear(slot); slot.appendChild(ui.h.note(ui.reason('failed'), 'danger')); });
      });
    }

    function doDrop() {
      if (!ui.h.callable('yellow.drop')) { ui.h.clear(slot); slot.appendChild(ui.h.note('清空模块未加载', 'warn')); return; }
      Promise.resolve(SHT.yellow.drop(kindIn.get())).then(function () {
        ui.h.clear(slot);
        slot.appendChild(ui.h.note('已清空 ' + (kindIn.get() === 'biz' ? '商家名录' : '站点导航') + '。', 'ok'));
        if (after) after();
      }, function () { ui.h.clear(slot); slot.appendChild(ui.h.note(ui.reason('failed'), 'danger')); });
    }

    function doExport() {
      var kind = kindIn.get();
      if (!ui.h.callable('yellow.exportDoc')) { ui.h.clear(slot); slot.appendChild(ui.h.note('导出模块未加载', 'warn')); return; }
      Promise.resolve(SHT.yellow.exportDoc(kind)).then(function (res) {
        if (!res || res.ok === false) { slot.appendChild(ui.h.note(ui.reason((res && res.reason) || 'failed'), 'danger')); return; }
        /* exportDoc 直接返回 {meta, items} 文档本身，不含 .doc 包装 */
        ui.download('yellow-' + kind + '.json', JSON.stringify(res, null, 2), 'application/json');
        ui.h.clear(slot);
        slot.appendChild(ui.h.note('已导出 ' + (res && res.items ? res.items.length : 0) + ' 条到 yellow-' + kind + '.json。', 'ok'));
      }, function () { ui.h.clear(slot); slot.appendChild(ui.h.note(ui.reason('failed'), 'danger')); });
    }

    return ui.h.section({
      title: '导入与维护',
      desc: 'CSV 首行需为表头；JSON 可为数组或带 items 字段的对象。导入内容仅保存在本次会话内存中，刷新页面后需重新导入；如需留存，请用「导出备份」按钮另存为文件。',
      actions: [
        ui.h.button('导入 CSV', function () { doImport('csv'); }, 'primary'),
        ui.h.button('导入 JSON', function () { doImport('json'); }),
        ui.h.button('导出备份', doExport),
        ui.h.button('清空该数据集', doDrop, 'danger')
      ],
      body: [ui.h.grid([kindIn.el]), slot]
    });
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);

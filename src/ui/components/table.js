(function (root) {
  'use strict';

  var SHT = root.SHT = root.SHT || {};
  var ui = SHT.ui = SHT.ui || {};
  ui.comp = ui.comp || {};

  function el(tag, props, kids) { return ui.h.el(tag, props, kids); }

  function valueOf(row, col) {
    if (row === null || row === undefined) return '';
    if (Array.isArray(row)) return row[col.index || 0];
    var v = row[col.key];
    return v === null || v === undefined ? '' : v;
  }

  function asText(v) {
    if (v === null || v === undefined) return '';
    if (typeof v === 'object') {
      try { return JSON.stringify(v); } catch (e) { return String(v); }
    }
    return String(v);
  }

  function csvCell(v) {
    var s = asText(v);
    if (/[",\n\r]/.test(s)) return '"' + s.split('"').join('""') + '"';
    return s;
  }

  function sqlCell(v) {
    if (v === null || v === undefined || v === '') return 'NULL';
    return "'" + asText(v).split("'").join("''") + "'";
  }

  function tableId() { return 't' + Math.random().toString(36).slice(2, 8); }

  ui.comp.table = function (opts) {
    var options = opts || {};
    var columns = options.columns || [];
    var rows = (options.rows || []).slice();
    var sortKey = null;
    var sortDir = 1;
    var name = options.name || 'result';

    var bar = el('div', { class: 'table-bar' });
    var count = el('span', { class: 'table-count' });
    var actions = el('div', { class: 'table-actions' });
    var scroll = el('div', { class: 'table-scroll' });
    var table = el('table', { class: 'data-table' });
    var thead = el('thead');
    var tbody = el('tbody');
    table.appendChild(thead);
    table.appendChild(tbody);
    scroll.appendChild(table);

    var wrapNode = el('div', {}, [bar, scroll]);
    if (rows.length) bar.appendChild(count);
    bar.appendChild(actions);

    function visibleRows() {
      if (!sortKey) return rows.slice();
      var col = columns.filter(function (c) { return c.key === sortKey; })[0];
      if (!col) return rows.slice();
      return rows.slice().sort(function (a, b) {
        var av = valueOf(a, col);
        var bv = valueOf(b, col);
        if (typeof av === 'number' && typeof bv === 'number') return (av - bv) * sortDir;
        return asText(av).localeCompare(asText(bv), 'zh-Hans-CN', { numeric: true }) * sortDir;
      });
    }

    var heads = [];

    function buildHead() {
      ui.h.clear(thead);
      heads = [];
      var tr = el('tr');
      tr.appendChild(el('th', { class: 'num', text: '#' }));
      columns.forEach(function (col) {
        var th = el('th', { class: 'sortable', text: col.label, attrs: { scope: 'col', tabindex: '0' } });
        th.addEventListener('click', function () { applySort(col); });
        th.addEventListener('keydown', function (ev) {
          if (ev.key !== 'Enter' && ev.key !== ' ') return;
          ev.preventDefault();
          applySort(col);
        });
        heads.push({ col: col, th: th });
        tr.appendChild(th);
      });
      thead.appendChild(tr);
      paintSortState();
    }

    function applySort(col) {
      if (sortKey === col.key) sortDir = -sortDir;
      else { sortKey = col.key; sortDir = 1; }
      paintSortState();
      buildBody();
    }

    function paintSortState() {
      heads.forEach(function (h) {
        if (sortKey === h.col.key) {
          h.th.setAttribute('aria-sort', sortDir === 1 ? 'ascending' : 'descending');
          h.th.dataset.arrow = sortDir === 1 ? '↑' : '↓';
        } else {
          h.th.removeAttribute('aria-sort');
          delete h.th.dataset.arrow;
        }
      });
    }

    function buildBody() {
      ui.h.clear(tbody);
      var list = visibleRows();
      if (!list.length) {
        tbody.appendChild(el('tr', {}, el('td', { colspan: columns.length + 1, class: 'table-empty', text: options.empty || '暂无结果' })));
        count.textContent = '';
        return;
      }
      list.forEach(function (row, i) {
        var tr = el('tr');
        tr.appendChild(el('td', { class: 'num', text: String(i + 1) }));
        columns.forEach(function (col) {
          var v = valueOf(row, col);
          var td = el('td', {
            class: (col.mono === false ? '' : 'mono') + ' cell-pick',
            text: asText(v),
            title: asText(v)
          });
          tr.appendChild(td);
        });
        tbody.appendChild(tr);
      });
      count.textContent = list.length + ' 条' + (rows.length !== list.length ? ' / 共 ' + rows.length : '');
    }

    function matrix() {
      return visibleRows().map(function (row) {
        return columns.map(function (col) { return valueOf(row, col); });
      });
    }

    function textBlock(kind) {
      var m = matrix();
      if (kind === 'csv') {
        return [columns.map(function (c) { return csvCell(c.label); }).join(',')].concat(
          m.map(function (r) { return r.map(csvCell).join(','); })
        ).join('\n');
      }
      if (kind === 'json') {
        return JSON.stringify(visibleRows().map(function (row) {
          var o = {};
          columns.forEach(function (col) { o[col.key || col.label] = valueOf(row, col); });
          return o;
        }), null, 2);
      }
      if (kind === 'sql') {
        var id = tableId();
        var cols = columns.map(function (c) { return c.key || c.label; }).join(', ');
        return m.map(function (r) {
          return 'INSERT INTO ' + id + ' (' + cols + ') VALUES (' + r.map(sqlCell).join(', ') + ');';
        }).join('\n');
      }
      return m.map(function (r) { return r.map(asText).join('\t'); }).join('\n');
    }

    function addBtn(label, kind, title) {
      if (!rows.length) return;
      var b = ui.h.button(label, function () {
        var text = textBlock(kind);
        ui.copy(text).then(function (ok) {
          if (ok && ui.toast) ui.toast('已复制 ' + label.replace('复制 ', ''));
          else if (ui.toast) ui.toast('复制未完成，请手动选择表格内容', 'bad');
        });
      }, 'sm ghost');
      if (title) b.title = title;
      actions.appendChild(b);
    }

    function renderActions() {
      ui.h.clear(actions);
      if (!rows.length) return;
      addBtn('复制 CSV', 'csv');
      addBtn('复制 JSON', 'json');
      addBtn('复制 SQL', 'sql');
      addBtn('复制行文本', 'tsv');
      if (options.exportName !== false) {
        actions.appendChild(ui.h.button('导出 CSV', function () {
          ui.download(name + '.csv', textBlock('csv'), 'text/csv;charset=utf-8');
        }, 'sm ghost'));
      }
      actions.appendChild(ui.h.button('全选', function () {
        ui.selectNodeText(tbody);
        if (ui.toast) ui.toast('已选中全部结果，Ctrl+C 复制');
      }, 'sm ghost'));
    }

    buildHead();
    buildBody();
    renderActions();

    wrapNode.setRows = function (next) {
      rows = (next || []).slice();
      ui.h.clear(bar);
      if (rows.length) bar.appendChild(count);
      bar.appendChild(actions);
      buildBody();
      renderActions();
    };
    wrapNode.getRows = function () { return rows.slice(); };
    wrapNode.textBlock = textBlock;
    return wrapNode;
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);

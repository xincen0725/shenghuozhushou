(function (root) {
  'use strict';

  var SHT = root.SHT = root.SHT || {};
  var ui = SHT.ui = SHT.ui || {};
  ui.comp = ui.comp || {};

  function el(tag, props, kids) { return ui.h.el(tag, props, kids); }

  var OVERSCAN = 6;

  /*
    变高虚拟滚动。结构：容器 > 占位层(撑开总高度) > 列表层(absolute + translateY)。

    行高先用 estimate 占位，渲染后实测并写回 offsets，后续滚动按实测值定位。
    这样详情卡这类内容高度不一致的列表也不会错位；节点只保留可视区附近的行，
    数量与数据总量无关。
  */
  ui.comp.vlist = function (opts) {
    var options = opts || {};
    var estimate = Math.max(16, Number(options.estimate) || 80);
    var build = options.renderRow;
    var maxHeight = options.maxHeight || '62vh';

    var items = [];
    var heights = [];
    var offsets = [];

    var spacer = el('div', { class: 'vlist-spacer', style: { height: '0px' } });
    var layer = el('div', { class: 'vlist-layer' });
    var box = el('div', { class: 'vlist', style: { maxHeight: maxHeight } }, [spacer, layer]);

    var pool = [];
    var rendered = [];
    var lastStart = -1;
    var lastEnd = -1;

    function rebuildOffsets() {
      offsets = new Array(items.length + 1);
      offsets[0] = 0;
      for (var i = 0; i < items.length; i += 1) {
        offsets[i + 1] = offsets[i] + (heights[i] || estimate);
      }
      spacer.style.height = offsets[items.length] + 'px';
    }

    /* 二分查找 scrollTop 对应的首个可见行 */
    function indexAt(y) {
      var lo = 0;
      var hi = items.length;
      while (lo < hi) {
        var mid = (lo + hi) >> 1;
        if (offsets[mid + 1] <= y) lo = mid + 1;
        else hi = mid;
      }
      return Math.min(lo, Math.max(0, items.length - 1));
    }

    function ensurePool(n) {
      while (pool.length < n) {
        var node = el('div', { class: 'vlist-row' });
        pool.push(node);
        layer.appendChild(node);
      }
      while (pool.length > n) layer.removeChild(pool.pop());
    }

    function paint(force) {
      if (!items.length) {
        spacer.style.height = '0px';
        ensurePool(0);
        lastStart = 0;
        lastEnd = 0;
        return;
      }
      var viewH = box.clientHeight || 480;
      var top = box.scrollTop || 0;
      var start = Math.max(0, indexAt(top) - OVERSCAN);
      var end = Math.min(items.length, indexAt(top + viewH) + OVERSCAN + 1);
      if (!force && start === lastStart && end === lastEnd) return;
      lastStart = start;
      lastEnd = end;

      layer.style.transform = 'translateY(' + offsets[start] + 'px)';
      var n = Math.max(0, end - start);
      ensurePool(n);
      rendered = [];
      for (var i = 0; i < n; i += 1) {
        var idx = start + i;
        var slot = pool[i];
        ui.h.clear(slot);
        var next = build(items[idx], idx);
        if (next) ui.h.add(slot, next);
        rendered.push({ idx: idx, node: slot });
      }
      measure();
    }

    /* 实测行高，与占位值不同时更新 offsets 并校正滚动位置 */
    function measure() {
      var changed = false;
      for (var i = 0; i < rendered.length; i += 1) {
        var cur = rendered[i];
        var h = cur.node.offsetHeight;
        if (h > 0 && Math.abs((heights[cur.idx] || estimate) - h) > 1) {
          heights[cur.idx] = h;
          changed = true;
        }
        if (cur.idx === 0 && h > 0) {
          var probe = cur.node.getBoundingClientRect().height;
          if (probe > 0) heights[0] = probe;
        }
      }
      if (!changed) return;
      var anchor = lastStart;
      var beforeTop = offsets[anchor] || 0;
      rebuildOffsets();
      var afterTop = offsets[anchor] || 0;
      if (afterTop !== beforeTop) box.scrollTop = Math.max(0, box.scrollTop + (afterTop - beforeTop));
    }

    var ticking = false;
    function onScroll() {
      if (ticking) return;
      ticking = true;
      var raf = root.requestAnimationFrame || function (fn) { return setTimeout(fn, 16); };
      raf(function () { ticking = false; paint(false); });
    }

    box.addEventListener('scroll', onScroll, { passive: true });

    /* 视口尺寸变化（窗口缩放、侧栏开合）后可视行数改变，必须重绘，
       否则在新视口底部留下未渲染的空白，直到下一次滚动才补上 */
    var ResizeObs = root.ResizeObserver;
    if (ResizeObs) {
      var ro = new ResizeObs(function () { paint(false); });
      ro.observe(box);
    } else {
      root.addEventListener('resize', function () { paint(false); });
    }

    box.setItems = function (next, keepScroll) {
      items = Array.isArray(next) ? next : [];
      heights = new Array(items.length);
      for (var i = 0; i < items.length; i += 1) heights[i] = estimate;
      rebuildOffsets();
      lastStart = -1;
      lastEnd = -1;
      if (!keepScroll) box.scrollTop = 0;
      paint(true);
    };
    box.getItems = function () { return items; };
    box.refresh = function () { rebuildOffsets(); paint(true); };
    box.scrollToIndex = function (idx) {
      var i = Math.max(0, Math.min(items.length - 1, Number(idx) || 0));
      box.scrollTop = offsets[i] || 0;
      paint(true);
    };

    var raf = root.requestAnimationFrame || function (fn) { return setTimeout(fn, 16); };
    raf(function () { paint(true); });

    return box;
  };

  /*
    分段解析输入，不使用正则跨分隔符匹配。
    正则在 "12580138000 12012345678" 这类输入上会把相邻两段的尾部/头部拼成一个假号码。
  */
  ui.h.splitSegments = function (s) {
    var text = String(s === null || s === undefined ? '' : s);
    var out = [];
    var buf = '';
    for (var i = 0; i < text.length; i += 1) {
      var ch = text.charAt(i);
      var isSep = ch === ' ' || ch === '\t' || ch === '\n' || ch === '\r' ||
        ch === ',' || ch === ';' || ch === '|' || ch === '/' ||
        ch === '，' || ch === '；' || ch === '、' || ch === '　';
      if (isSep) {
        if (buf) { out.push(buf); buf = ''; }
        continue;
      }
      buf += ch;
    }
    if (buf) out.push(buf);
    return out;
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);

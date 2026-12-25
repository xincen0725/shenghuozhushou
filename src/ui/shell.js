(function (root) {
  'use strict';

  var SHT = root.SHT = root.SHT || {};
  var ui = SHT.ui = SHT.ui || {};
  ui.pages = ui.pages || {};

  var el = function (t, p, k) { return ui.h.el(t, p, k); };

  var GROUPS = [
    { name: '生成', ids: ['id', 'name', 'mock', 'color', 'convert', 'text'] },
    { name: '查询', ids: ['ip', 'world', 'addr', 'yellow', 'lookup'] },
    { name: '编解码', ids: ['codec', 'time'] },
    { name: '数据', ids: ['data'] }
  ];

  var FALLBACK = {
    id: ['ID 生成', 'UUID、密码与加密工具'],
    name: ['姓名生成', '中英文姓名批量生成'],
    time: ['时间工具', '时间戳换算、Cron 与时区'],
    mock: ['模拟数据', '身份证、银行卡等合规测试数据'],
    color: ['颜色工具', 'HEX/RGB/HSL 互转与明暗色带'],
    convert: ['单位与进制', '长度、重量、存储、温度换算与进制互转'],
    text: ['文本工具', '大小写、Slug、排序去重、统计与占位文本'],
    ip: ['IP 归属查询', 'IP 归属、IPv6、UA 与网段计算'],
    world: ['号码与地区', '国际号码解析、手机归属、国家地区与货币换算'],
    addr: ['地址邮编', '各国地址结构、邮编校验与示例'],
    yellow: ['本地黄页', '商家名录与站点导航的离线检索'],
    lookup: ['速查表', '状态码、MIME、端口、区号等速查'],
    codec: ['编码转换', 'Base64、URL、JSON、哈希、正则与文本比对'],
    data: ['数据管理', '本地数据导入导出与环境自检'] };

  var REDIRECT = {
    uuid: { id: 'id', tab: 'uuid' },
    password: { id: 'id', tab: 'password' },
    crypt: { id: 'id', tab: 'crypt' },
    'name-en': { id: 'name', tab: 'en' },
    'name-zh': { id: 'name', tab: 'zh' },
    timestamp: { id: 'time', tab: 'timestamp' },
    cron: { id: 'time', tab: 'cron' },
    timezone: { id: 'time', tab: 'timezone' },
    netcalc: { id: 'ip', tab: 'calc' },
    hash: { id: 'codec', tab: 'hash' },
    phone: { id: 'world', tab: 'phone' }
  };

  function THEME_KEY() { return 'sht-theme'; }

  function readTheme() {
    try { return root.localStorage.getItem(THEME_KEY()) || 'auto'; } catch (e) { return 'auto'; }
  }

  function applyTheme(mode) {
    var html = document.documentElement;
    if (mode === 'auto') html.removeAttribute('data-theme');
    else html.setAttribute('data-theme', mode);
    try { root.localStorage.setItem(THEME_KEY(), mode); } catch (e) { /* 存储不可写时仅本次生效 */ }
  }

  var svgIcon = function (d, title) {
    var ns = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 16 16');
    svg.setAttribute('width', '14');
    svg.setAttribute('height', '14');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '1.4');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    svg.setAttribute('aria-hidden', 'true');
    if (title) svg.setAttribute('data-label', title);
    var path = document.createElementNS(ns, 'path');
    path.setAttribute('d', d);
    svg.appendChild(path);
    return svg;
  };

  var ICON = {
    sun: 'M8 2.2v1.2M8 12.6v1.2M2.2 8h1.2M12.6 8h1.2M3.9 3.9l.9.9M11.2 11.2l.9.9M12.1 3.9l-.9.9M4.8 11.2l-.9.9',
    moon: 'M12.6 9.4A5.2 5.2 0 0 1 6.6 3.4 5.4 5.4 0 1 0 12.6 9.4z',
    auto: 'M8 1.8a6.2 6.2 0 1 0 0 12.4V1.8z',
    menu: 'M2.5 4.5h11M2.5 8h11M2.5 11.5h11',
    search: 'M7.2 12.2a5 5 0 1 0 0-10 5 5 0 0 0 0 10zM10.8 10.8l2.7 2.7',
    dot: 'M8 3.2l3.4 6.4H4.6z'
  };

  var state = { route: '', paletteOpen: false };

  function getPages() {
    var list = [];
    GROUPS.forEach(function (g) {
      g.ids.forEach(function (id) {
        var p = ui.pages[id];
        list.push({
          id: id,
          group: g.name,
          title: (p && p.title) || (FALLBACK[id] ? FALLBACK[id][0] : id),
          desc: (p && p.desc) || (FALLBACK[id] ? FALLBACK[id][1] : ''),
          page: p
        });
      });
    });
    return list;
  }

  function currentRoute() {
    var raw = String(location.hash || '').replace(/^#\/?/, '').trim();
    if (!raw) return 'uuid';
    return raw.split('?')[0];
  }

  function toast(message, kind) {
    var box = document.getElementById('sht-toast');
    if (!box) {
      box = el('div', { id: 'sht-toast', class: 'toast', attrs: { role: 'status', 'aria-live': 'polite' } });
      document.body.appendChild(box);
    }
    box.className = 'toast' + (kind === 'bad' ? ' bad' : '');
    box.textContent = String(message || '');
    void box.offsetWidth;
    box.classList.add('show');
    clearTimeout(box._timer);
    box._timer = setTimeout(function () { box.classList.remove('show'); }, 2200);
  }

  ui.toast = toast;

  function buildSidebar(pages) {
    var nav = el('nav', { class: 'nav', attrs: { 'aria-label': '工具导航' } });
    GROUPS.forEach(function (g) {
      var group = el('div', { class: 'nav-group' });
      group.appendChild(el('div', { class: 'nav-group-title', text: g.name }));
      g.ids.forEach(function (id) {
        var meta = pages.filter(function (p) { return p.id === id; })[0];
        var link = el('a', { class: 'nav-link', href: '#/' + id, dataset: { route: id } });
        var icon = svgIcon(ICON.dot);
        icon.setAttribute('class', 'nav-dot');
        link.appendChild(icon);
        link.appendChild(el('span', { text: meta ? meta.title : id }));
        group.appendChild(link);
      });
      nav.appendChild(group);
    });
    return nav;
  }

  function buildTopbar(pages, onMenu, onPalette, search) {
    var shell = el('div', { class: 'search-shell' }, [
      svgIcon(ICON.search),
      el('input', { class: 'search-input', type: 'search', placeholder: '搜索工具…', id: 'sht-search', attrs: { 'aria-label': '搜索工具' } })
    ]);
    var input = shell.querySelector('input');
    search.input = input;
    input.addEventListener('input', function () {
      if (!state.paletteOpen) openPalette(pages, input.value);
      else mirrorSearch(input.value);
    });
    input.addEventListener('focus', function () {
      if (suppressSearchFocus) return;
      if (!state.paletteOpen) openPalette(pages, input.value);
    });
    var kbdBtn = el('button', { type: 'button', class: 'kbd-btn', onClick: function () { openPalette(pages, ''); } },
      [el('span', { text: '命令面板' }), el('kbd', { text: 'Ctrl K' })]);
    var themeBtn = el('button', { type: 'button', class: 'btn ghost sm sht-theme-btn', onClick: function () { cycleTheme(); } });
    themeBtn.setAttribute('aria-label', '切换主题');
    return { bar: el('header', { class: 'topbar' }, [
      el('button', { type: 'button', class: 'menu-btn', onClick: onMenu, attrs: { 'aria-label': '打开导航' } }, svgIcon(ICON.menu)),
      shell,
      kbdBtn,
      themeBtn
    ]), themeBtn: themeBtn };
  }

  function cycleTheme() {
    var order = ['auto', 'light', 'dark'];
    var next = order[(order.indexOf(readTheme()) + 1) % order.length];
    applyTheme(next);
    paintThemeBtn();
    toast(next === 'auto' ? '主题：跟随系统' : next === 'light' ? '主题：浅色' : '主题：深色');
  }

  var themeLabels = { auto: '跟随系统', light: '浅色', dark: '深色' };
  var themeIcons = { auto: ICON.auto, light: ICON.sun, dark: ICON.moon };

  function paintThemeBtn() {
    var btns = document.querySelectorAll('.sht-theme-btn, .theme-btn');
    var mode = readTheme();
    Array.prototype.forEach.call(btns, function (btn) {
      ui.h.clear(btn);
      btn.appendChild(svgIcon(themeIcons[mode]));
      btn.appendChild(el('span', { text: themeLabels[mode] }));
    });
  }

  var palette = { root: null, input: null, list: null, items: [], cursor: 0, pages: [], restore: null, recent: [] };
  var RECENT_KEY = 'sht-palette-recent';
  var RECENT_MAX = 5;

  function readRecent() {
    if (palette.recent.length) return palette.recent;
    try {
      var raw = root.localStorage.getItem(RECENT_KEY);
      var arr = raw ? JSON.parse(raw) : [];
      palette.recent = Array.isArray(arr) ? arr.filter(function (id) { return typeof id === 'string'; }).slice(0, RECENT_MAX) : [];
    } catch (e) { palette.recent = []; }
    return palette.recent;
  }

  function pushRecent(id) {
    var list = readRecent().filter(function (x) { return x !== id; });
    list.unshift(id);
    palette.recent = list.slice(0, RECENT_MAX);
    try { root.localStorage.setItem(RECENT_KEY, JSON.stringify(palette.recent)); } catch (e) { /* 存储不可写时仅本次生效 */ }
  }

  function mirrorSearch(value) {
    if (!palette.input) return;
    palette.input.value = value;
    filterPalette(value);
  }

  /* 关闭后焦点归还触发元素；期间抑制搜索框 focus 自动重开面板（一次性） */
  var suppressSearchFocus = false;

  function openPalette(pages, query) {
    if (palette.root) return;
    closeDrawer();
    palette.pages = pages;
    palette.restore = document.activeElement && document.activeElement !== document.body ? document.activeElement : null;
    var list = el('ul', { attrs: { role: 'listbox', id: 'sht-palette-list' } });
    var input = el('input', {
      type: 'text', placeholder: '输入工具名或关键字', value: query || '',
      attrs: { 'aria-label': '命令面板搜索', role: 'combobox', 'aria-expanded': 'true', 'aria-controls': 'sht-palette-list' }
    });
    var box = el('div', { class: 'palette', attrs: { role: 'dialog', 'aria-modal': 'true', 'aria-label': '命令面板' } }, [
      input, list, el('div', { class: 'palette-foot', text: '↑ ↓ 选择 · Enter 打开 · Esc 关闭' })
    ]);
    var overlay = el('div', { class: 'overlay', onClick: function (ev) { if (ev.target === overlay) closePalette(); } }, box);
    document.body.appendChild(overlay);
    palette.root = overlay;
    palette.input = input;
    palette.list = list;
    palette.cursor = 0;
    state.paletteOpen = true;
    input.addEventListener('input', function () { filterPalette(input.value); });
    input.addEventListener('keydown', onPaletteKey);
    /* Tab 圈闭：模态对话框内 Tab 只在面板第一个/最后一个可聚焦元素间循环 */
    overlay.addEventListener('keydown', function (ev) {
      if (ev.key !== 'Tab') return;
      var focusables = [input].concat(Array.prototype.slice.call(list.querySelectorAll('button'))).filter(function (n) { return !n.disabled; });
      if (!focusables.length) return;
      var first = focusables[0];
      var last = focusables[focusables.length - 1];
      if (ev.shiftKey && document.activeElement === first) {
        ev.preventDefault();
        last.focus();
      } else if (!ev.shiftKey && document.activeElement === last) {
        ev.preventDefault();
        first.focus();
      }
    });
    filterPalette(query || '');
    input.focus();
    input.select();
  }

  function closePalette() {
    if (!palette.root) return;
    var restore = palette.restore;
    palette.root.remove();
    palette.root = null;
    palette.input = null;
    palette.list = null;
    palette.items = [];
    palette.restore = null;
    state.paletteOpen = false;
    var s = document.getElementById('sht-search');
    if (s) s.value = '';
    if (restore && typeof restore.focus === 'function') {
      suppressSearchFocus = true;
      try { restore.focus(); } catch (e) { /* 焦点目标已移除时忽略 */ }
      suppressSearchFocus = false;
    }
  }

  /* 空查询时优先展示最近使用的工具，其余按原顺序 */
  function recentFirst(items) {
    var recent = readRecent();
    if (!recent.length) return items;
    var recentItems = [];
    var rest = [];
    items.forEach(function (p) {
      if (recent.indexOf(p.id) >= 0) recentItems.push(p);
      else rest.push(p);
    });
    recentItems.sort(function (a, b) { return recent.indexOf(a.id) - recent.indexOf(b.id); });
    return recentItems.concat(rest);
  }

  function filterPalette(q) {
    if (!palette.list) return;
    var query = String(q || '').trim().toLowerCase();
    var items = palette.pages.filter(function (p) {
      if (!query) return true;
      return (p.title + ' ' + p.id + ' ' + p.desc + ' ' + p.group).toLowerCase().indexOf(query) >= 0;
    }).slice(0, 40);
    if (!query) items = recentFirst(items);
    palette.items = items;
    palette.cursor = 0;
    ui.h.clear(palette.list);
    if (!items.length) {
      palette.list.appendChild(el('li', {}, el('div', { class: 'table-empty', text: '没有匹配的工具' })));
      return;
    }
    items.forEach(function (p, i) {
      var btn = el('button', { type: 'button', attrs: { role: 'option' }, onClick: function () { pushRecent(p.id); go(p.id); } }, [
        el('span', { text: p.title }),
        el('span', { class: 'hit', text: p.desc }),
        el('span', { class: 'grp', text: p.group })
      ]);
      var li = el('li', {}, btn);
      li.dataset.i = String(i);
      palette.list.appendChild(li);
    });
    paintCursor();
  }

  function paintCursor() {
    if (!palette.list) return;
    Array.prototype.forEach.call(palette.list.querySelectorAll('li'), function (li, i) {
      var btn = li.querySelector('button');
      if (!btn) return;
      btn.setAttribute('aria-selected', i === palette.cursor ? 'true' : 'false');
      btn.id = 'sht-palette-opt-' + i;
      if (i === palette.cursor) {
        palette.input.setAttribute('aria-activedescendant', btn.id);
        btn.scrollIntoView({ block: 'nearest' });
      }
    });
  }

  function onPaletteKey(ev) {
    var n = palette.items.length;
    if (ev.key === 'ArrowDown' && n) {
      ev.preventDefault();
      palette.cursor = (palette.cursor + 1) % n;
      paintCursor();
    } else if (ev.key === 'ArrowUp' && n) {
      ev.preventDefault();
      palette.cursor = (palette.cursor - 1 + n) % n;
      paintCursor();
    } else if (ev.key === 'Enter' && n) {
      ev.preventDefault();
      pushRecent(palette.items[palette.cursor].id);
      go(palette.items[palette.cursor].id);
    } else if (ev.key === 'Escape') {
      ev.preventDefault();
      ev.stopPropagation();
      closePalette();
    }
  }

  function go(id) {
    closePalette();
    if (state.route === id) { render(); return; }
    location.hash = '#/' + id;
  }

  function renderPage(host, meta) {
    if (!meta.page || typeof meta.page.render !== 'function') {
      host.appendChild(ui.h.empty({
        title: '页面模块未加载',
        desc: '该页面的脚本尚未加载，请确认构建产物完整后刷新。'
      }));
      return;
    }
    try {
      meta.page.render(host);
    } catch (e) {
      host.appendChild(ui.h.note('页面渲染时出现问题，已拦截以免影响其他功能。请刷新重试；若持续出现，请回报该页名称。', 'danger'));
    }
  }

  var refs = {};

  function render() {
    var route = currentRoute();
    var pages = refs.pages;
    var meta = pages.filter(function (p) { return p.id === route; })[0];
    if (!meta) {
      var rd = REDIRECT[route];
      if (rd && pages.some(function (p) { return p.id === rd.id; })) {
        location.hash = '#/' + rd.id + (rd.tab ? '?tab=' + rd.tab : '');
        return;
      }
      var first = pages[0];
      location.hash = '#/' + first.id;
      return;
    }
    state.route = route;
    Array.prototype.forEach.call(document.querySelectorAll('.nav-link'), function (a) {
      if (a.dataset.route === route) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });
    document.title = (meta.title || '') + ' · 生活助手工具箱';
    if (ui.life) ui.life.clear();
    ui.h.clear(refs.main);
    var page = el('div', { class: 'page' });
    refs.main.appendChild(page);
    renderPage(page, meta);
    closeDrawer();
    if (refs.main.scrollIntoView) root.scrollTo({ top: 0, behavior: 'auto' });
  }

  function closeDrawer() {
    if (!refs.sidebar) return;
    refs.sidebar.classList.remove('open');
    if (refs.scrim) refs.scrim.hidden = true;
  }

  function toggleDrawer() {
    if (!refs.sidebar) return;
    var open = refs.sidebar.classList.toggle('open');
    if (refs.scrim) refs.scrim.hidden = !open;
  }

  function mount() {
    var host = document.getElementById('app');
    if (!host) return;
    var pages = getPages();
    applyTheme(readTheme());
    ui.h.clear(host);
    var search = {};
    var sidebar = el('aside', { class: 'sidebar', id: 'sht-sidebar' }, [
      el('div', { class: 'brand' }, [
        el('div', { class: 'brand-mark', text: '生', attrs: { 'aria-hidden': 'true' } }),
        el('div', {}, [
          el('div', { class: 'brand-name', text: '生活助手工具箱' }),
          el('div', { class: 'brand-sub', text: '离线可用 · 零外部请求' })
        ])
      ]),
      buildSidebar(pages),
      el('div', { class: 'sidebar-foot' }, [
        el('button', { type: 'button', class: 'theme-btn', id: 'sht-theme-btn', onClick: function () { cycleTheme(); } })
      ])
    ]);
    var scrim = el('div', { class: 'scrim', hidden: true, onClick: closeDrawer });
    var topbar = buildTopbar(pages, toggleDrawer, openPalette, search);
    var main = el('main', { id: 'sht-main', attrs: { tabindex: '-1' } });
    host.appendChild(el('div', { class: 'app' }, [sidebar, el('div', { class: 'main-col' }, [topbar.bar, main])]));
    document.body.appendChild(scrim);
    refs = { pages: pages, sidebar: sidebar, scrim: scrim, main: main, topbar: topbar };
    paintThemeBtn();
    sidebar.addEventListener('click', function (ev) {
      var a = ev.target.closest ? ev.target.closest('a.nav-link') : null;
      if (a) setTimeout(closeDrawer, 0);
    });
    document.addEventListener('keydown', function (ev) {
      if ((ev.ctrlKey || ev.metaKey) && String(ev.key).toLowerCase() === 'k') {
        ev.preventDefault();
        if (state.paletteOpen) closePalette(); else openPalette(pages, '');
      } else if (ev.key === 'Escape' && state.paletteOpen) {
        closePalette();
      } else if (ev.key === 'Escape') {
        closeDrawer();
      }
    });
    root.addEventListener('hashchange', render);
    render();
  }

  ui.shell = { mount: mount, toast: toast, groups: GROUPS, render: render };
  ui.start = mount;

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount);
  else mount();
})(typeof globalThis !== 'undefined' ? globalThis : this);

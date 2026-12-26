(function (root) {
  'use strict';

  var SHT = root.SHT = root.SHT || {};
  var ui = SHT.ui = SHT.ui || {};
  ui.pages = ui.pages || {};
  ui.comp = ui.comp || {};

  var STR_KEYS = ['text', 'value', 'hex', 'base64', 'base64url', 'result', 'output', 'code', 'str', 'token', 'url', 'data'];

  function el(tag, props, kids) {
    var node = document.createElement(tag);
    if (props) {
      if (props.type) node.type = props.type;
      Object.keys(props).forEach(function (key) {
        if (key === 'type') return;
        var val = props[key];
        if (val === null || val === undefined || val === false) return;
        if (key === 'class') node.className = val;
        else if (key === 'text') node.textContent = String(val);
        else if (key === 'style' && typeof val === 'object') Object.assign(node.style, val);
        else if (key.slice(0, 2) === 'on' && typeof val === 'function') node.addEventListener(key.slice(2).toLowerCase(), val);
        else if (key === 'dataset') Object.keys(val).forEach(function (d) { node.dataset[d] = val[d]; });
        else if (key === 'attrs') Object.keys(val).forEach(function (a) { node.setAttribute(a, String(val[a])); });
        else if (key in node) node[key] = val;
        else node.setAttribute(key, val === true ? '' : String(val));
      });
    }
    add(node, kids);
    return node;
  }

  function add(node, kids) {
    if (kids === null || kids === undefined || kids === false) return node;
    if (Array.isArray(kids)) { kids.forEach(function (k) { add(node, k); }); return node; }
    if (kids instanceof Node) { node.appendChild(kids); return node; }
    node.appendChild(document.createTextNode(String(kids)));
    return node;
  }

  function clear(node) {
    while (node && node.firstChild) node.removeChild(node.firstChild);
    return node;
  }

  function watch(mount, kids) {
    clear(mount);
    add(mount, kids);
    return mount;
  }

  ui.h = {
    el: el,
    add: add,
    clear: clear,
    watch: watch,
    str: function (v) { return v === null || v === undefined ? '' : String(v); },
    callable: callable,
    missing: function (names) {
      var out = [];
      names.forEach(function (n) { if (!callable(n)) out.push(n); });
      return out;
    },
    okText: okText,
    okList: okList,
    failOf: failOf,
    reason: reasonText,
    num: function (v, def) { var n = Number(v); return isFinite(n) ? n : def; },
    lines: function (s) { return String(s || '').split(/\r?\n/); },
    splitInput: function (s) {
      if (typeof ui.h.splitSegments === 'function') return ui.h.splitSegments(s);
      return String(s || '').split(/[\s,，;；]+/).filter(function (x) { return x.length > 0; });
    }
  };

  function callable(path) {
    var parts = String(path).split('.');
    var cur = SHT;
    for (var i = 0; i < parts.length; i += 1) {
      if (!cur) return false;
      cur = cur[parts[i]];
    }
    return typeof cur === 'function';
  }

  function failOf(res) {
    if (res === false) return 'failed';
    if (typeof res === 'string') return null;
    if (res && typeof res === 'object' && res.ok === false) return String(res.reason || res.error || 'failed');
    if (res === null || res === undefined) return 'empty-result';
    return null;
  }

  function okText(res, prefer) {
    var fail = failOf(res);
    if (fail) return { ok: false, text: '', reason: fail };
    if (typeof res === 'string' || typeof res === 'number') return { ok: true, text: String(res) };
    if (prefer) {
      var pv = res[prefer];
      if (pv !== null && pv !== undefined && typeof pv !== 'object') return { ok: true, text: String(pv) };
    }
    for (var i = 0; i < STR_KEYS.length; i += 1) {
      var v = res[STR_KEYS[i]];
      if (typeof v === 'string' && v !== '') return { ok: true, text: v };
    }
    return { ok: false, text: '', reason: 'empty-result' };
  }

  function okList(res) {
    if (Array.isArray(res)) return res;
    var fail = failOf(res);
    if (fail) return null;
    if (!res || typeof res !== 'object') return null;
    var keys = ['list', 'rows', 'items', 'candidates', 'results', 'matches', 'lines', 'data'];
    for (var i = 0; i < keys.length; i += 1) {
      if (Array.isArray(res[keys[i]])) return res[keys[i]];
    }
    return null;
  }

  var REASONS = {
    'db-missing': '库内无记录，请到数据管理导入',
    'not-found': '库内无匹配记录',
    'no-source': '还没有导入数据源，请到数据管理导入',
    'no-postcode-data': '内置末级邮编库未收录该国家或地区（覆盖 40 国，中国到区县；其余有邮编的国家仅做格式校验）',
    'invalid-ip': 'IP 地址格式不正确',
    'invalid-phone': '号码格式不正确，需 11 位手机号或带区号固话',
    'invalid-type': '号码类型取值不正确',
    'invalid-kind': '数据集名称不正确',
    'invalid-input': '输入格式不正确',
    'below-absolute-zero': '温度低于绝对零度（-273.15 °C / -459.67 °F / 0 K），无法换算',
    'bad-unit': '单位取值不正确',
    'invalid-format': '数据格式不符合要求',
    'unknown-country-code': '识别不出国家区号，请用 + 开头填写完整国际号码',
    'too-long-e164': '国际号码超过 E.164 标准的 15 位数字上限',
    'no-country': '缺少默认地区，无法判断号码归属',
    'no-national-number': '号码缺少国内号码部分',
    'no-digits': '号码里没有数字',
    'bad-date': '日期格式不正确，应为 YYYY-MM-DD 且日期真实存在',
    'bad-input': '日期或时刻格式不正确，应为 YYYY-MM-DD 与 HH:MM:SS',
    'bad-time': '时刻格式不正确，应为 HH:MM',
    'unknown-zone': '时区名称不正确',
    'nonexistent-local-time': '该本地时刻处于夏令时跳变空洞，不存在，请换一个时刻',
    'invalid-json': 'JSON 解析失败，请检查括号与引号',
    'invalid-name': '名称不能为空',
    'invalid-bytes': '二进制内容长度不足或已损坏',
    'empty': '输入为空',
    'empty-result': '没有可输出的结果',
    'too-short': '长度不足，至少需要 8 位',
    'no-charset': '请至少启用一类字符集',
    'too-long': '内容超出可处理的最大长度',
    'subtle-unavailable': '当前环境不提供网页加密接口，该功能在此打开方式下不可用',
    'unsupported': '当前环境不支持该操作',
    'bad-json': 'JSON 解析失败，请检查括号与引号',
    'bad-base64': 'Base64 内容不合法',
    'bad-base32': 'Base32 内容不合法',
    'bad-base58': 'Base58 内容不合法',
    'bad-hex': '十六进制内容不合法',
    'bad-token': '令牌格式不正确',
    'bad-signature': '签名校验不通过',
    'bad-key': '密钥不正确',
    'bad-secret': '密钥格式不正确，需 Base32',
    'bad-cidr': '网段写法不正确，应形如 192.168.1.0/24',
    'bad-regex': '正则表达式有语法错误',
    'bad-mask': '掩码不合法',
    'bad-prefix': '前缀长度超出范围',
    'bad-csv': 'CSV 内容无法解析',
    'missing-header': 'CSV 表头缺少 name 列',
    'checksum': '校验位不匹配',
    'no-data': '尚无数据',
    'not-loaded': '所需模块未加载',
    'cancelled': '操作已取消',
    'not-serializable': '内容无法序列化保存',
    'no-indexeddb': '当前环境没有本地数据库，数据无法长期保存',
    'gbk-decoder-unavailable': '当前环境不支持 GBK 解码，无法读取该文件',
    'gbk-decode-failed': 'GBK 解码失败，文件可能不是该编码',
    'binary-format-unsupported': '二进制数据格式不受支持',
    'op-failed': '保存时出错，未能写入本地存储',
    'tx-failed': '读写本地存储失败，请重试',
    'tx-abort': '本地存储操作被中断',
    'tx-error': '本地存储报错，请重试',
    'invalid-prefix': '前缀长度超出范围',
    'invalid-cidr': '网段写法不正确',
    'no-data': '尚无数据',
    'family-mismatch': 'IPv4 与 IPv6 地址不能混在同一个计算里',
    'invalid-name': '名称不能为空',
    'invalid-code': '状态码格式不正确',
    'invalid-port': '端口须为 1–65535',
    'unknown-province': '车牌省份简称不识别',
    'missing-city-letter': '新能源车牌缺城市字母',
    'unknown-city-letter': '城市字母不识别',
    'invalid-oui': 'OUI 前缀格式不正确',
    'empty-spec': '生成规格为空',
    'no-valid-rows': '没有可用的数据行',
    'unsupported-algo': '不支持该算法',
    'unsupported-source': '不支持的数据源格式',
    'enc-failed': '解密失败',
    'bad-color': '颜色值格式不正确',
    'bad-algo': '算法标识不正确',
    'bad-digits': '位数设置不正确',
    'bad-period': '周期设置不正确',
    'bad-cost': '迭代次数不正确',
    'bad-bits': '密钥长度不正确',
    'bad-iterations': '迭代次数不正确',
    'hash-core-missing': '哈希基础模块未加载',
    'bad-hash': '哈希计算失败',
    'derive-failed': '密钥派生失败',
    'random-unavailable': '当前环境没有可用的安全随机源',
    'encrypt-failed': '加密失败',
    'sign-failed': '签名失败',
    'verify-failed': '验签失败',
    'generate-failed': '生成失败',
    'empty-charset': '请至少启用一类字符集',
    'invalid-charset': '字符集选择不正确',
    'risky-pattern': '该模式过于简单，容易被猜中',
    'data-missing': '缺少数据文件',
    'invalid-oui': 'OUI 前缀格式不正确',
    'unknown-brand': '未能识别的品牌',
    'invalid-region': '地区编码不正确',
    'unknown-region': '未知区域',
    'invalid-birth': '出生日期不合法',
    'invalid-dept': '部门编码不合法',
    'invalid-category': '分类不正确',
    'invalid-domain': '域名格式不正确',
    'unknown-city': '未知城市',
    'empty-spec': '生成规格为空',
    'unknown-algo': '未知算法',
    'no-hmac': '当前算法不支持 HMAC',
    'no-occasion': '未命中常见节日',
    'unknown-currency': '未知货币代码',
    'unknown-unit': '未知单位',
    'bad-amount': '金额格式不正确',
    'bad-rate': '汇率需为大于 0 的数字',
    'bad-weight': '重量格式不正确',
    'bad-price': '价格格式不正确',
    'overflow': '结果超出可表示范围，请减小数量或汇率',
    'unknown-country': '未知国家或地区代码',
    'bad-postcode': '邮编不符合该国家格式',
    'bad-fields': 'Cron 表达式应为空格分隔的五段式',
    'bad-field': 'Cron 表达式某一段写法不正确',
    'addr-empty-fields': '地址字段全部为空，至少填写一项后再格式化',
    'too-many': '数量超出可处理上限',
    'too-large': '内容超出可处理的最大长度',
    'invalid-list': '列表内容不合法',
    'failed': '操作未完成，请检查输入后重试'
  };

  function reasonText(reason) {
    var key = String(reason || '');
    if (REASONS[key]) return REASONS[key];
    if (key.slice(0, 14) === 'subtle-unavail') return REASONS['subtle-unavailable'];
    return REASONS.failed;
  }

  ui.reason = reasonText;

  var disposers = [];
  ui.life = {
    add: function (fn) { if (typeof fn === 'function') disposers.push(fn); },
    clear: function () {
      var list = disposers.splice(0, disposers.length);
      list.forEach(function (fn) { try { fn(); } catch (e) { /* 单条清理失败不影响其他清理 */ } });
    }
  };

  ui.h.note = function (text, kind) {
    return el('p', { class: 'note' + (kind ? ' ' + kind : ''), text: text, attrs: { role: kind === 'danger' ? 'alert' : 'status' } });
  };

  ui.h.empty = function (opts) {
    var box = el('div', { class: 'empty' });
    box.appendChild(el('strong', { text: opts.title }));
    if (opts.desc) box.appendChild(el('p', { text: opts.desc }));
    if (opts.action) box.appendChild(opts.action);
    return box;
  };

  ui.h.missingNotice = function (names) {
    return ui.h.note('以下模块尚未加载：' + names.join('、') + '。相关功能暂不可用，页面其他区块仍可使用。', 'warn');
  };

  ui.h.openPage = function (host, page) {
    clear(host);
    var head = el('header', { class: 'page-head' }, [
      el('h1', { text: page.title }),
      page.desc ? el('p', { text: page.desc }) : null
    ]);
    var stack = el('div', { class: 'stack' });
    add(host, [head, stack]);
    return stack;
  };

  ui.h.section = function (opts) {
    var head = null;
    if (opts.title || opts.actions) {
      var titles = el('div', { class: 'section-titles' }, [
        opts.title ? el('div', { class: 'section-title', text: opts.title }) : null,
        opts.desc ? el('div', { class: 'section-desc', text: opts.desc }) : null
      ]);
      head = el('div', { class: 'section-head' }, [
        titles,
        opts.actions ? el('div', { class: 'section-actions' }, opts.actions) : null
      ]);
    }
    var body = el('div', { class: 'section-body' }, opts.body || null);
    var card = el('section', { class: 'card' }, [head, body]);
    card.body = body;
    return card;
  };

  ui.h.grid = function (items, wide) {
    return el('div', { class: 'field-grid' + (wide ? ' wide' : '') }, items);
  };

  ui.h.row = function (items, spread) {
    return el('div', { class: 'row' + (spread ? ' spread' : '') }, items);
  };

  ui.h.button = function (label, onClick, kind) {
    return el('button', { type: 'button', class: 'btn' + (kind ? ' ' + kind : ''), text: label, onClick: onClick });
  };

  ui.h.badge = function (label, plain) {
    return el('span', { class: 'badge' + (plain ? ' plain' : ''), text: label });
  };

  ui.h.kv = function (pairs) {
    var dl = el('dl', { class: 'kv' });
    pairs.forEach(function (p) {
      if (!p) return;
      dl.appendChild(el('dt', { text: p[0] }));
      dl.appendChild(el('dd', { text: p[1] === null || p[1] === undefined || p[1] === '' ? '—' : String(p[1]) }));
    });
    return dl;
  };

  ui.h.meter = function (score) {
    var box = el('div', { class: 'meter', attrs: { 'aria-hidden': 'true' } });
    for (var i = 1; i <= 5; i += 1) box.appendChild(el('span', { class: i <= score ? 'on-' + Math.min(i, 5) : '' }));
    return box;
  };

  ui.h.tabs = function (items, opts) {
    var onChange = typeof opts === 'function' ? opts : (opts && opts.onChange);
    var sync = !!(opts && typeof opts === 'object' && opts.sync);
    var bar = el('div', { class: 'tabs', attrs: { role: 'tablist' } });
    var panel = el('div', { class: 'tab-panel' });
    var panels = [];
    var buttons = [];
    function hashBase() { return String(location.hash || '').split('?')[0]; }
    function tabParam() {
      var q = String(location.hash || '').split('?')[1] || '';
      var pairs = q.split('&');
      for (var i = 0; i < pairs.length; i += 1) {
        var kv = pairs[i].split('=');
        if (kv[0] === 'tab') return decodeURIComponent(kv.slice(1).join('=') || '');
      }
      return '';
    }
    function select(i, focus) {
      buttons.forEach(function (b, bi) {
        b.setAttribute('aria-selected', bi === i ? 'true' : 'false');
        b.tabIndex = bi === i ? 0 : -1;
      });
      panels.forEach(function (p, pi) { p.hidden = pi !== i; });
      if (focus) buttons[i].focus();
      if (sync && items[i] && items[i].id) {
        var base = hashBase();
        if (base) {
          try { history.replaceState(null, '', base + '?tab=' + encodeURIComponent(items[i].id)); } catch (e) { /* 地址栏写入失败不影响切换 */ }
        }
      }
      if (onChange) onChange(i, items[i]);
    }
    items.forEach(function (it, i) {
      var b = el('button', {
        type: 'button', class: 'tab', text: it.label, attrs: { role: 'tab' },
        onClick: function () { select(i); }
      });
      b.addEventListener('keydown', function (ev) {
        if (ev.key !== 'ArrowRight' && ev.key !== 'ArrowLeft') return;
        ev.preventDefault();
        var next = (i + (ev.key === 'ArrowRight' ? 1 : items.length - 1)) % items.length;
        select(next, true);
      });
      buttons.push(b);
      bar.appendChild(b);
      var p = el('div', { attrs: { role: 'tabpanel' } }, it.build());
      panels.push(p);
      panel.appendChild(p);
    });
    var wrap = el('div', {}, [bar, panel]);
    wrap.selectTab = select;
    var init = 0;
    if (sync) {
      var want = tabParam();
      for (var w = 0; w < items.length; w += 1) {
        if (items[w] && items[w].id === want) { init = w; break; }
      }
    }
    select(init);
    return wrap;
  };

  ui.copy = function (text) {
    var value = String(text === null || text === undefined ? '' : text);
    if (!value) return Promise.resolve(false);
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(value).then(function () { return true; }, function () { return legacyCopy(value); });
    }
    return Promise.resolve(legacyCopy(value));
  };

  function legacyCopy(value) {
    var ta = el('textarea', { style: { position: 'fixed', top: '-1000px' }, value: value });
    document.body.appendChild(ta);
    ta.select();
    var ok = false;
    try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
    document.body.removeChild(ta);
    return ok;
  }

  ui.download = function (filename, text, mime) {
    var blob = new Blob([text], { type: mime || 'text/plain;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = el('a', { href: url, download: filename, style: { display: 'none' } });
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(url); a.remove(); }, 1000);
  };

  ui.selectNodeText = function (node) {
    if (!node) return;
    var range = document.createRange();
    range.selectNodeContents(node);
    var sel = window.getSelection();
    sel.removeAllRanges();
    sel.addRange(range);
  };

  ui.pickFile = function (accept, cb) {
    var input = el('input', { type: 'file', style: { display: 'none' } });
    if (accept) input.accept = accept;
    input.addEventListener('change', function () {
      var file = input.files && input.files[0];
      if (!file) return;
      var reader = new FileReader();
      reader.onload = function () { cb(file, reader.result); };
      reader.readAsText(file);
    });
    document.body.appendChild(input);
    input.click();
    setTimeout(function () { input.remove(); }, 60000);
  };

  ui.csvCell = function (v) {
    var s = v === null || v === undefined ? '' : String(v);
    return /[",\n\r]/.test(s) ? '"' + s.split('"').join('""') + '"' : s;
  };

  ui.exportRow = function (rows, base, key, label) {
    var field = key || 'value';
    var head = label || '结果';
    var box = el('div', { class: 'row mt12' });
    function values() { return rows.map(function (r) { return r[field]; }); }
    box.appendChild(ui.h.button('导出 CSV', function () {
      var lines = [ui.csvCell(head)].concat(values().map(ui.csvCell));
      ui.download(base + '.csv', lines.join('\n'), 'text/csv;charset=utf-8');
    }, 'ghost sm'));
    box.appendChild(ui.h.button('导出 JSON', function () {
      ui.download(base + '.json', JSON.stringify(values(), null, 2), 'application/json');
    }, 'ghost sm'));
    box.appendChild(ui.h.button('导出 TXT', function () {
      ui.download(base + '.txt', values().join('\n'));
    }, 'ghost sm'));
    return box;
  };

  var MISSING_TITLE = '库内无记录，请到数据管理导入';
  var MISSING_DESC = '本地归属库还没有数据，导入数据文件后这里才会显示真实归属。缺失时不显示任何推测结果。';

  ui.comp.dbMissing = function () {
    return ui.h.empty({
      title: MISSING_TITLE,
      desc: MISSING_DESC,
      action: ui.h.button('前往数据管理', function () { location.hash = '#/data'; }, 'primary')
    });
  };

  ui.comp.metaNote = function (meta, unit) {
    if (!meta) return null;
    var parts = [];
    if (meta.source) parts.push('数据来源：' + meta.source);
    if (meta.updatedAt) parts.push('更新：' + meta.updatedAt);
    if (meta.count !== undefined) parts.push((unit || '记录数') + '：' + meta.count);
    if (!parts.length) return null;
    return ui.h.note(parts.join(' · '));
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);

(function (root) {
  'use strict';

  var SHT = root.SHT = root.SHT || {};
  var ui = SHT.ui = SHT.ui || {};
  ui.comp = ui.comp || {};

  function el(tag, props, kids) { return ui.h.el(tag, props, kids); }

  function card(title, desc, body, actions) {
    return ui.h.section({ title: title, desc: desc, body: body, actions: actions });
  }

  function tokenField(label, placeholder) {
    return ui.comp.field.textarea({ label: label, rows: 5, placeholder: placeholder });
  }

  ui.comp.jwtBlock = function () {
    var out = el('div');
    var tokenIn = tokenField('JWT 令牌', '粘贴形如 xxx.yyy.zzz 的令牌');
    var payloadIn = ui.comp.field.textarea({ label: '待签发载荷（JSON）', rows: 4, placeholder: '{"sub":"1001","name":"测试"}' });
    var secretIn = ui.comp.field.text({ label: '密钥', mono: true, value: 'local-secret', placeholder: 'HMAC 密钥' });
    var algoIn = ui.comp.field.select({
      label: '签名算法', value: 'HS256',
      options: [{ value: 'HS256', label: 'HS256' }, { value: 'HS384', label: 'HS384' }, { value: 'HS512', label: 'HS512' }]
    });

    function decode() {
      ui.h.clear(out);
      if (!ui.h.callable('codec.jwtDecode')) { out.appendChild(ui.h.note('令牌解析模块未加载', 'warn')); return; }
      var res = SHT.codec.jwtDecode(tokenIn.get().trim());
      if (!res || res.ok === false) {
        out.appendChild(ui.h.note(ui.reason(res && (res.reason || res.error) || 'bad-token'), 'warn'));
        return;
      }
      out.appendChild(ui.h.note(res.expired ? '令牌已过期' : '令牌未过期', res.expired ? 'warn' : 'ok'));
      out.appendChild(el('div', { class: 'mt12' }, ui.h.kv([
        ['签发算法', res.header && res.header.alg],
        ['类型', res.header && res.header.typ]
      ])));
      out.appendChild(el('div', { class: 'mt12' }, el('div', { class: 'field-label', text: '头部' }),
        el('pre', { class: 'out', text: safeJson(res.header) })));
      out.appendChild(el('div', { class: 'mt12' }, el('div', { class: 'field-label', text: '载荷' }),
        el('pre', { class: 'out', text: safeJson(res.payload) })));
      out.appendChild(el('div', { class: 'mt12' }, el('div', { class: 'field-label', text: '签名' }),
        el('pre', { class: 'out', text: String(res.signature || '') })));
    }

    function sign() {
      ui.h.clear(out);
      if (!ui.h.callable('codec.jwtSign')) { out.appendChild(ui.h.note('令牌签发模块未加载', 'warn')); return; }
      var payload = payloadIn.get().trim() || '{}';
      var res = SHT.codec.jwtSign(payload, secretIn.get(), algoIn.get());
      var check = ui.h.okText(res, 'token');
      if (!check.ok) { out.appendChild(ui.h.note(ui.reason(check.reason), 'warn')); return; }
      out.appendChild(el('div', { class: 'result-block' }, [
        el('div', { class: 'result-value', text: check.text }),
        ui.h.button('复制', function () { ui.copy(check.text).then(function () { ui.toast('已复制令牌'); }); }, 'sm')
      ]));
      out.appendChild(el('p', { class: 'field-hint mt12', text: '签名仅用于本地调试，密钥不会离开本机。' }));
    }

    return card('JWT 解析与签发', '解析头部载荷与过期时间，或用 HMAC 密钥在本地签发调试令牌。', [
      ui.h.grid([tokenIn.el], true),
      el('div', { class: 'row mt12' }, [ui.h.button('解析令牌', decode, 'primary')]),
      el('div', { class: 'mt16' }, ui.h.grid([payloadIn.el], true)),
      el('div', { class: 'mt12' }, ui.h.grid([secretIn.el, algoIn.el])),
      el('div', { class: 'row mt12' }, [ui.h.button('签发令牌', sign)]),
      el('div', { class: 'mt12' }, out)
    ]);
  };

  function safeJson(v) {
    if (v === null || v === undefined) return '';
    if (typeof v === 'string') return v;
    try { return JSON.stringify(v, null, 2); } catch (e) { return String(v); }
  }

  ui.comp.jsonBlock = function () {
    var out = el('div');
    var input = ui.comp.field.textarea({ label: 'JSON 文本', rows: 8, placeholder: '{"a":1,"b":[2,3]}' });

    function run(kind) {
      ui.h.clear(out);
      var codec = SHT.codec || {};
      var fn = kind === 'pretty' ? 'jsonPretty' : kind === 'min' ? 'jsonMinify' : 'jsonToYaml';
      if (!ui.h.callable('codec.' + fn)) { out.appendChild(ui.h.note('JSON 处理模块未加载', 'warn')); return; }
      var res = codec[fn](input.get());
      var check = ui.h.okText(res);
      if (!check.ok) { out.appendChild(ui.h.note(ui.reason(check.reason), 'warn')); return; }
      out.appendChild(el('pre', { class: 'out', text: check.text }));
      out.appendChild(el('div', { class: 'row mt12' }, [
        ui.h.button('复制结果', function () { ui.copy(check.text).then(function (ok) { ui.toast(ok ? '已复制' : '复制未完成', ok ? '' : 'bad'); }); }, 'sm')
      ]));
    }

    return card('JSON 格式化', '格式化、压缩或转成基础 YAML，仅支持对象、数组与标量。', [
      input.el,
      el('div', { class: 'row mt12' }, [
        ui.h.button('格式化', function () { run('pretty'); }, 'primary'),
        ui.h.button('压缩', function () { run('min'); }),
        ui.h.button('转 YAML', function () { run('yaml'); })
      ]),
      el('div', { class: 'mt12' }, out)
    ]);
  };

  ui.comp.regexBlock = function () {
    var out = el('div');
    var patternIn = ui.comp.field.text({ label: '正则表达式', mono: true, value: '\\b(\\w+)@(\\w+)\\.com\\b', placeholder: '不含首尾斜杠' });
    var flagsIn = ui.comp.field.text({ label: '标志', mono: true, value: 'g', placeholder: 'g i m s' });
    var textIn = ui.comp.field.textarea({ label: '测试文本', rows: 5, placeholder: '粘贴待匹配文本' });

    function run() {
      ui.h.clear(out);
      if (!ui.h.callable('codec.regexTest')) { out.appendChild(ui.h.note('正则测试模块未加载', 'warn')); return; }
      var text = textIn.get();
      var res = SHT.codec.regexTest(patternIn.get(), flagsIn.get().trim(), text);
      if (!res || res.ok === false) {
        var rmsg = res && res.reason === 'risky-pattern'
          ? '该模式可能引发灾难性回溯（嵌套量词叠加），已拦截以保护页面响应。'
          : ui.reason(res && (res.reason || res.error) ? 'bad-regex' : 'failed');
        out.appendChild(ui.h.note(rmsg, 'warn'));
        return;
      }
      var matches = Array.isArray(res.matches) ? res.matches : [];
      out.appendChild(ui.h.note('共 ' + matches.length + ' 处匹配', matches.length ? 'ok' : ''));
      out.appendChild(el('div', { class: 'mt12' }, highlight(text, matches)));
      if (matches.length) {
        var rows = [];
        matches.forEach(function (m, mi) {
          rows.push({ idx: String(mi + 1), at: String(m.index), text: String(m.value), group: '整个匹配' });
          if (Array.isArray(m.groups)) {
            m.groups.forEach(function (g, gi) {
              rows.push({ idx: String(mi + 1), at: String(m.index), text: String(g), group: '分组 ' + (gi + 1) });
            });
          }
        });
        out.appendChild(el('div', { class: 'mt12' }, ui.comp.table({
          name: 'regex-matches',
          columns: [{ key: 'idx', label: '匹配' }, { key: 'at', label: '位置' }, { key: 'group', label: '分组' }, { key: 'text', label: '内容' }],
          rows: rows
        })));
      }
    }

    return card('正则测试器', '高亮匹配位置并列出每个分组内容，正则语法错误会给出提示。', [
      ui.h.grid([patternIn.el, flagsIn.el]),
      el('div', { class: 'mt12' }, textIn.el),
      el('div', { class: 'row mt12' }, [ui.h.button('测试', run, 'primary')]),
      el('div', { class: 'mt12' }, out)
    ]);
  };

  function highlight(text, matches) {
    var box = el('div', { class: 'hl' });
    var cursor = 0;
    matches.forEach(function (m) {
      var start = Number(m.index);
      var value = String(m.value);
      if (!isFinite(start) || start < cursor || start > text.length || !value.length) return;
      if (start > cursor) box.appendChild(document.createTextNode(text.slice(cursor, start)));
      box.appendChild(el('mark', { text: value }));
      cursor = start + value.length;
    });
    if (cursor < text.length) box.appendChild(document.createTextNode(text.slice(cursor)));
    if (!box.childNodes.length && !text) box.appendChild(document.createTextNode('（无内容）'));
    return box;
  }

  ui.comp.diffBlock = function () {
    var out = el('div');
    var leftIn = ui.comp.field.textarea({ label: '原文本', rows: 6, placeholder: '第一份文本' });
    var rightIn = ui.comp.field.textarea({ label: '新文本', rows: 6, placeholder: '第二份文本' });

    function run() {
      ui.h.clear(out);
      if (!ui.h.callable('codec.textDiff')) { out.appendChild(ui.h.note('文本比对模块未加载', 'warn')); return; }
      var res = SHT.codec.textDiff(leftIn.get(), rightIn.get());
      var list = ui.h.okList(res);
      if (!list) { out.appendChild(ui.h.note(ui.reason(ui.h.failOf(res) || 'failed'), 'warn')); return; }
      var changed = list.filter(function (l) { return l.type !== 'same'; }).length;
      out.appendChild(ui.h.note('共 ' + list.length + ' 行，' + changed + ' 行有差异', changed ? 'warn' : 'ok'));
      var body = el('div', { class: 'diff mt12' });
      body.appendChild(el('div', { class: 'diff-head', text: '原文本 / 新文本，逐行对照' }));
      list.forEach(function (line) {
        var type = line.type || 'same';
        body.appendChild(el('div', { class: 'diff-row ' + type }, [
          el('div', { class: 'diff-mark', text: type === 'add' ? '+' : type === 'del' ? '-' : ' ' }),
          el('div', { class: 'diff-cell', text: line.left === undefined ? '' : String(line.left) }),
          el('div', { class: 'diff-cell', text: line.right === undefined ? '' : String(line.right) })
        ]));
      });
      out.appendChild(body);
    }

    return card('文本 Diff', '左右对照逐行比较，新增行与删除行分别标色；两份文本合计超过 2000 行时提示改小后比对。', [
      ui.h.grid([leftIn.el, rightIn.el], true),
      el('div', { class: 'row mt12' }, [ui.h.button('比对', run, 'primary')]),
      el('div', { class: 'mt12' }, out)
    ]);
  };

  ui.comp.translitBlock = function () {
    var slot = el('div');
    var input = ui.comp.field.textarea({ label: '文本', rows: 4, placeholder: '输入简体或繁体文本' });

    function run(kind) {
      ui.h.clear(slot);
      var fn = kind === 'simp' ? 'toSimplified' : kind === 'trad' ? 'toTraditional' : 'pinyinOf';
      if (!ui.h.callable('names.' + fn)) { slot.appendChild(ui.h.note('转换模块未加载', 'warn')); return; }
      var text = input.get();
      if (!text) { slot.appendChild(ui.h.note('请先输入文本', 'warn')); return; }
      var out = kind === 'pinyin'
        ? Array.prototype.map.call(text, function (ch) { return SHT.names.pinyinOf(ch); }).join(' ')
        : SHT.names[fn](text);
      var check = ui.h.okText(out);
      if (!check.ok) { slot.appendChild(ui.h.note(ui.reason(check.reason), 'warn')); return; }
      slot.appendChild(el('pre', { class: 'out', text: check.text }));
      slot.appendChild(el('div', { class: 'row mt12' }, [
        ui.h.button('复制', function () { ui.copy(check.text).then(function (ok) { ui.toast(ok ? '已复制' : '复制未完成', ok ? '' : 'bad'); }); }, 'sm')
      ]));
    }

    return card('繁简与拼音', '简体转繁体、繁体转简体，以及汉字转拼音。', [
      input.el,
      el('div', { class: 'row mt12' }, [
        ui.h.button('转繁体', function () { run('trad'); }, 'primary'),
        ui.h.button('转简体', function () { run('simp'); }),
        ui.h.button('转拼音', function () { run('pinyin'); })
      ]),
      el('div', { class: 'mt12' }, slot)
    ]);
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);

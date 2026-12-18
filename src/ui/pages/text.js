(function (root) {
  'use strict';

  var SHT = root.SHT = root.SHT || {};
  var ui = SHT.ui = SHT.ui || {};
  ui.pages = ui.pages || {};

  function el(tag, props, kids) { return ui.h.el(tag, props, kids); }

  ui.pages.text = {
    id: 'text',
    title: '文本工具',
    group: '生成',
    desc: '大小写转换、Slug 化、行排序与去重、字数统计、Lorem 占位文本。',
    render: function (host) {
      var stack = ui.h.openPage(host, this);

      var inBox = ui.comp.field.textarea({ label: '输入文本', rows: 6, placeholder: '粘贴要处理的文本' });
      var out = el('div');

      function paint(text) {
        ui.h.clear(out);
        ui.h.add(out, el('pre', { class: 'out', text: text }));
        ui.h.add(out, ui.h.button('复制结果', function () {
          ui.copy(text).then(function (ok) { ui.toast(ok ? '已复制' : '复制未完成', ok ? '' : 'bad'); });
        }, 'sm ghost'));
      }

      function take() {
        var v = inBox.get();
        var r = SHT.conv.textStats(v);
        return { v: v, r: r };
      }

      var caseIn = ui.comp.field.select({
        label: '目标格式', value: 'camel',
        options: [
          { value: 'camel', label: 'camelCase' }, { value: 'pascal', label: 'PascalCase' },
          { value: 'snake', label: 'snake_case' }, { value: 'kebab', label: 'kebab-case' },
          { value: 'constant', label: 'CONSTANT_CASE' }, { value: 'title', label: 'Title Case' },
          { value: 'upper', label: '全大写' }, { value: 'lower', label: '全小写' }
        ]
      });
      var slugSepIn = ui.comp.field.text({ label: 'Slug 分隔符', value: '-', mono: true });

      var body = el('div', {}, [
        inBox.el,
        el('div', { class: 'row mt12' }, [
          ui.h.button('大小写转换', function () { paint(SHT.conv.caseConvert(inBox.get(), caseIn.get())); }, 'primary'),
          caseIn.el
        ]),
        el('div', { class: 'row mt12' }, [
          ui.h.button('Slug 化', function () { paint(SHT.conv.slugify(inBox.get(), slugSepIn.get())); }),
          slugSepIn.el
        ]),
        el('div', { class: 'row mt12' }, [
          ui.h.button('行升序', function () { paint(SHT.conv.sortLines(inBox.get(), 'asc')); }, 'sm'),
          ui.h.button('行降序', function () { paint(SHT.conv.sortLines(inBox.get(), 'desc')); }, 'sm'),
          ui.h.button('自然排序', function () { paint(SHT.conv.sortLines(inBox.get(), 'natural')); }, 'sm'),
          ui.h.button('行去重', function () { paint(SHT.conv.dedupeLines(inBox.get())); }, 'sm')
        ]),
        el('div', { class: 'mt12' }, out),
        el('div', { class: 'mt12' }, statsBar())
      ]);

      function statsBar() {
        var slot = el('div');
        var refresh = function () {
          ui.h.clear(slot);
          var r = SHT.conv.textStats(inBox.get());
          slot.appendChild(ui.h.kv([
            ['字符数（不含空白）', String(r.chars)],
            ['词数（中文按字）', String(r.words)],
            ['中文字', String(r.chinese)],
            ['字节数', String(r.bytes)],
            ['行数', String(r.lines)],
            ['段落数', String(r.paras)],
            ['阅读约', r.readMin + ' 分钟']
          ]));
        };
        refresh();
        return slot;
      }

      var loremIn = ui.comp.field.text({ label: '数量', value: '1', mono: true });
      var loremKind = ui.comp.field.select({
        label: '类型', value: 'paragraphs',
        options: [{ value: 'paragraphs', label: '段落' }, { value: 'sentences', label: '句子' }, { value: 'words', label: '词' }]
      });
      var loremOut = el('pre', { class: 'out' });
      function genLorem() {
        loremOut.textContent = SHT.conv.lorem(loremKind.get(), loremIn.get().trim());
      }

      stack.appendChild(ui.h.section({
        title: '文本处理',
        desc: '转换与统计都在本机完成。',
        body: body
      }));
      stack.appendChild(ui.h.section({
        title: 'Lorem Ipsum',
        desc: '生成占位文本，用于排版与接口联调。',
        actions: [ui.h.button('生成', genLorem, 'primary')],
        body: [ui.h.grid([loremKind.el, loremIn.el]), el('div', { class: 'mt12' }, loremOut)]
      }));
      return stack;
    }
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
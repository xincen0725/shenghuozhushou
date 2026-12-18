(function (root) {
  'use strict';

  var SHT = root.SHT = root.SHT || {};
  var ui = SHT.ui = SHT.ui || {};
  ui.pages = ui.pages || {};
  ui.comp = ui.comp || {};

  function el(tag, props, kids) { return ui.h.el(tag, props, kids); }

  var CODECS = [
    { id: 'b64', label: 'Base64', enc: 'b64Encode', dec: 'b64Decode' },
    { id: 'b64url', label: 'Base64URL', enc: 'b64UrlEncode', dec: 'b64UrlDecode' },
    { id: 'b32', label: 'Base32', enc: 'base32Encode', dec: 'base32Decode' },
    { id: 'b58', label: 'Base58', enc: 'base58Encode', dec: 'base58Decode' },
    { id: 'hex', label: 'Hex', enc: 'hexEncode', dec: 'hexDecode' },
    { id: 'url', label: 'URL', enc: 'urlEncode', dec: 'urlDecode' },
    { id: 'html', label: 'HTML 实体', enc: 'htmlEncode', dec: 'htmlDecode' },
    { id: 'uni', label: 'Unicode 转义', enc: 'unicodeEscape', dec: 'unicodeUnescape' }
  ];

  function codecTab(cfg) {
    return ui.comp.textio({
      inLabel: '输入文本', outLabel: cfg.label + ' 输出',
      placeholder: cfg.placeholder || '输入要转换的内容',
      encodeLabel: '编码', decodeLabel: '解码',
      encode: function (text) {
        if (!ui.h.callable('codec.' + cfg.enc)) return { ok: false, reason: 'not-loaded' };
        return SHT.codec[cfg.enc](text, { component: true });
      },
      decode: function (text) {
        if (!ui.h.callable('codec.' + cfg.dec)) return { ok: false, reason: 'not-loaded' };
        return SHT.codec[cfg.dec](text);
      }
    });
  }

  ui.pages.codec = {
    id: 'codec',
    title: '编码转换',
    group: '编码',
    desc: 'Base64、Base32、Base58、Hex、URL、HTML 实体与 Unicode 转义的互转，以及 JWT、JSON、正则、Diff 与繁简转换工具。',
    render: function (host) {
      var stack = ui.h.openPage(host, this);
      var missing = [];
      var seen = {};
      CODECS.forEach(function (c) {
        ['codec.' + c.enc, 'codec.' + c.dec].forEach(function (n) {
          if (seen[n]) return;
          seen[n] = true;
          if (!ui.h.callable(n)) missing.push(n);
        });
      });
      ['jwtDecode', 'jwtSign', 'jsonPretty', 'jsonMinify', 'jsonToYaml', 'regexTest', 'textDiff'].forEach(function (n) {
        if (!ui.h.callable('codec.' + n)) missing.push('codec.' + n);
      });
      if (missing.length) stack.appendChild(ui.h.missingNotice(missing));

      var tabs = CODECS.map(function (c) { return { label: c.label, build: function () { return codecTab(c).el; } }; });
      tabs.push({ label: 'Magic', build: function () { return ui.comp.magicBlock(); } });
      tabs.push({ label: 'JWT', build: function () { return ui.comp.jwtBlock(); } });
      tabs.push({ label: 'JSON', build: function () { return ui.comp.jsonBlock(); } });
      tabs.push({ label: '正则', build: function () { return ui.comp.regexBlock(); } });
      tabs.push({ label: 'Diff', build: function () { return ui.comp.diffBlock(); } });
      tabs.push({ label: '繁简拼音', build: function () { return ui.comp.translitBlock(); } });

      stack.appendChild(el('div', { class: 'card' }, el('div', { class: 'section-body' }, ui.h.tabs(tabs))));
      return stack;
    }
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);

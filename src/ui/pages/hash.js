(function (root) {
  'use strict';

  var SHT = root.SHT = root.SHT || {};
  var ui = SHT.ui = SHT.ui || {};
  ui.pages = ui.pages || {};

  function el(tag, props, kids) { return ui.h.el(tag, props, kids); }

  var ALGOS = ['md5', 'sha1', 'sha224', 'sha256', 'sha384', 'sha512', 'sha3-256', 'sha3-512', 'ripemd160', 'crc32', 'blake2s'];

  function algoOptions() {
    if (SHT.hash && Array.isArray(SHT.hash.ALGOS) && SHT.hash.ALGOS.length) return SHT.hash.ALGOS.slice();
    return ALGOS.slice();
  }

  function hexToBase64(hex) {
    if (typeof hex !== 'string' || !/^[0-9a-f]+$/i.test(hex) || hex.length % 2 !== 0) return '';
    var bytes = [];
    for (var i = 0; i < hex.length; i += 2) bytes.push(parseInt(hex.substr(i, 2), 16));
    return b64FromBytes(bytes);
  }

  function b64FromBytes(bytes) {
    if (ui.h.callable('codec.b64Encode')) {
      var r = SHT.codec.b64Encode(new Uint8Array(bytes));
      if (r && typeof r === 'object' && typeof r.text === 'string') return r.text;
      if (typeof r === 'string') return r;
    }
    var bin = '';
    bytes.forEach(function (b) { bin += String.fromCharCode(b); });
    try { return root.btoa(bin); } catch (e) { return ''; }
  }

  function digestOne(text, algo, key) {
    var res;
    if (key) {
      if (!ui.h.callable('hash.hmac')) return { ok: false, reason: 'not-loaded' };
      res = SHT.hash.hmac(text, key, algo);
    } else {
      if (!ui.h.callable('hash.digest')) return { ok: false, reason: 'not-loaded' };
      res = SHT.hash.digest(text, algo);
    }
    var check = ui.h.okText(res, 'hex');
    if (!check.ok) return check;
    var hex = check.text;
    var b64 = res && typeof res.base64 === 'string' ? res.base64 : hexToBase64(hex);
    return { ok: true, hex: hex, base64: b64 };
  }

  ui.pages.hash = {
    id: 'hash',
    title: '哈希摘要',
    group: '编码',
    desc: '对文本或文件计算多种摘要，支持 HMAC 密钥与哈希识别器。全部在本地完成，不上传任何内容。',
    render: function (host) {
      var stack = ui.h.openPage(host, this);
      var missing = [];
      ['hash.digest', 'hash.hmac', 'hash.identify'].forEach(function (n) { if (!ui.h.callable(n)) missing.push(n); });
      if (missing.length) stack.appendChild(ui.h.missingNotice(missing));

      var st = { text: '', algs: ['md5', 'sha256'], key: '', mode: 'text', fileBytes: null, fileName: '' };
      var resultSlot = el('div');
      var fileNote = el('p', { class: 'field-hint' });

      var textIn = ui.comp.field.textarea({ label: '文本输入', rows: 4, placeholder: '输入要计算摘要的文本', onChange: function (v) { st.text = v; } });
      var batchIn = ui.comp.field.textarea({ label: '批量输入（每行一条）', rows: 5, placeholder: '每行一条，逐行计算', onChange: function (v) { st.batch = v; } });
      var keyIn = ui.comp.field.text({ label: 'HMAC 密钥（可留空）', mono: true, placeholder: '填写后改用 HMAC 计算', onChange: function (v) { st.key = v; } });
      var algoIn = ui.comp.field.checkboxes({
        label: '算法多选', options: algoOptions().map(function (a) { return { value: a, label: a }; }), values: st.algs,
        onChange: function (list) { st.algs = list; }
      });

      var textBlock = el('div', {}, [textIn.el]);
      var batchBlock = el('div', { hidden: true }, [batchIn.el]);
      var fileBlock = el('div', { hidden: true }, [
        el('div', { class: 'row' }, [
          ui.h.button('选择文件', function () { pickFile(); }),
          ui.h.button('清空文件', function () { st.fileBytes = null; st.fileName = ''; fileNote.textContent = ''; })
        ]),
        fileNote
      ]);

      var modeIn = ui.comp.field.segmented({
        label: '计算方式', value: 'text',
        options: [{ value: 'text', label: '文本' }, { value: 'batch', label: '批量' }, { value: 'file', label: '文件' }],
        onChange: function (v) {
          st.mode = v;
          textBlock.hidden = v !== 'text';
          batchBlock.hidden = v !== 'batch';
          fileBlock.hidden = v !== 'file';
        }
      });

      function pickFile() {
        ui.pickFile('', function (file, text) {
          st.fileName = file.name;
          st.fileBytes = text;
          fileNote.textContent = '已载入 ' + file.name + '（' + file.size + ' 字节，按文本读取）';
        });
      }

      function buildHashRows(inputs) {
        var rows = [];
        var algs = st.algs.length ? st.algs : ['md5'];
        var error = null;
        inputs.forEach(function (item) {
          algs.forEach(function (algo) {
            var r = digestOne(item.text, algo, st.key);
            if (!r.ok) { error = r.reason; return; }
            rows.push({ input: item.label, algo: algo, hex: r.hex, base64: r.base64 });
          });
        });
        if (!rows.length && error) return { ok: false, reason: error };
        return { ok: true, rows: rows };
      }

      function run() {
        ui.h.clear(resultSlot);
        var inputs = [];
        if (st.mode === 'text') {
          if (!st.text) { resultSlot.appendChild(ui.h.note('请先输入文本', 'warn')); return; }
          inputs.push({ text: st.text, label: st.text.length > 40 ? st.text.slice(0, 40) + '…' : st.text });
        } else if (st.mode === 'batch') {
          var lines = ui.h.lines(st.batch || '').filter(function (l) { return l.length > 0; });
          if (!lines.length) { resultSlot.appendChild(ui.h.note('请每行输入一条内容', 'warn')); return; }
          if (lines.length > 500) lines = lines.slice(0, 500);
          lines.forEach(function (l) { inputs.push({ text: l, label: l.length > 40 ? l.slice(0, 40) + '…' : l }); });
        } else {
          if (!st.fileBytes) { resultSlot.appendChild(ui.h.note('请先选择文件', 'warn')); return; }
          inputs.push({ text: st.fileBytes, label: st.fileName });
        }
        var res = buildHashRows(inputs);
        if (!res.ok) { resultSlot.appendChild(ui.h.note(ui.reason(res.reason), 'warn')); return; }
        resultSlot.appendChild(ui.comp.table({
          name: 'hash',
          columns: [{ key: 'input', label: '输入' }, { key: 'algo', label: '算法' }, { key: 'hex', label: 'hex' }, { key: 'base64', label: 'base64' }],
          rows: res.rows,
          empty: '暂无结果'
        }));
      }

      stack.appendChild(ui.h.section({
        title: '输入与选项',
        desc: '文本 / 批量 / 文件三种来源任选其一；填写密钥则改用 HMAC。',
        actions: [ui.h.button('计算', run, 'primary')],
        body: [modeIn.el, el('div', { class: 'mt12' }, textBlock), batchBlock, fileBlock,
          el('div', { class: 'mt16' }, keyIn.el),
          el('div', { class: 'mt16' }, algoIn.el)]
      }));

      stack.appendChild(ui.h.section({ title: '结果', desc: '多算法结果并列展示，可直接复制或导出。', body: resultSlot }));

      stack.appendChild(buildIdentifer());
      return stack;
    }
  };

  function buildIdentifer() {
    var slot = el('div');
    var input = ui.comp.field.text({
      label: '粘贴一段摘要值', mono: true, placeholder: '例如 5d41402abc4b2a76b9719d911017c592',
      onChange: function () { }
    });

    function run() {
      ui.h.clear(slot);
      var value = input.get().trim();
      if (!value) { slot.appendChild(ui.h.note('请先粘贴摘要值', 'warn')); return; }
      if (!ui.h.callable('hash.identify')) { slot.appendChild(ui.h.note('哈希识别模块未加载', 'warn')); return; }
      var res = SHT.hash.identify(value);
      if (!res || typeof res !== 'object') { slot.appendChild(ui.h.note(ui.reason('failed'), 'warn')); return; }
      var cands = Array.isArray(res.candidates) ? res.candidates : [];
      slot.appendChild(ui.h.kv([
        ['字符长度', res.length === undefined ? value.length : res.length],
        ['字符集', res.charset || '未知']
      ]));
      if (!cands.length) { slot.appendChild(el('div', { class: 'mt12' }, ui.h.note('没有匹配到已知摘要长度，可能不是摘要值或长度被裁剪。'))); return; }
      var rows = cands.map(function (c) {
        return { algo: c.algo, confidence: typeof c.confidence === 'number' ? Math.round(c.confidence * 100) + '%' : String(c.confidence || ''), why: c.reason || '' };
      });
      slot.appendChild(el('div', { class: 'mt12' }, ui.comp.table({
        name: 'hash-identify',
        columns: [{ key: 'algo', label: '可能算法' }, { key: 'confidence', label: '可能性' }, { key: 'why', label: '依据' }],
        rows: rows
      })));
    }

    return ui.h.section({
      title: '哈希识别器',
      desc: '按长度与字符集推断可能使用的算法，结果仅供参考。',
      actions: [ui.h.button('识别', run, 'primary')],
      body: [input.el, el('div', { class: 'mt12' }, slot)]
    });
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);

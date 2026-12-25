(function (root) {
  'use strict';
  var SHT = root.SHT = root.SHT || {};
  var ui = SHT.ui = SHT.ui || {};
  ui.pages = ui.pages || {};
  ui.comp = ui.comp || {};
  var el = function (tag, props, kids) { return ui.h.el(tag, props, kids); };
  var F = (ui.comp && ui.comp.field) || {};
  var btn = (ui.h && ui.h.button) || function () {};
  var note = (ui.h && ui.h.note) || function () {};
  var sec = (ui.h && ui.h.section) || function () {};
  var grid = (ui.h && ui.h.grid) || function () {};
  var clear = (ui.h && ui.h.clear) || function () {};
  function need(slot, path, label) {
    if (ui.h.callable(path)) return true;
    clear(slot);
    slot.appendChild(note(label || '所需模块未加载', 'warn'));
    return false;
  }
  /* ---------- UUID ---------- */
  var KINDS = [
    { value: 'v4', label: 'UUID v4' }, { value: 'v7', label: 'UUID v7' },
    { value: 'v1', label: 'UUID v1' }, { value: 'v3', label: 'UUID v3' },
    { value: 'v5', label: 'UUID v5' }, { value: 'ulid', label: 'ULID' },
    { value: 'nanoid', label: 'NanoID' }, { value: 'objectId', label: 'ObjectId' }
  ];
  var NS = [
    { value: 'dns', label: 'DNS 命名空间' }, { value: 'url', label: 'URL 命名空间' },
    { value: 'oid', label: 'OID 命名空间' }, { value: 'x500', label: 'X.500 命名空间' }
  ];
  var FN = { v4: 'id.v4', v7: 'id.v7', v1: 'id.v1', ulid: 'id.ulid', nanoid: 'id.nanoid', objectId: 'id.objectId' };
  function fmtOne(raw, kind, format) {
    if (kind === 'ulid' || kind === 'nanoid' || kind === 'objectId') return raw;
    if (!ui.h.callable('id.format')) return raw;
    try {
      var out = SHT.id.format(raw, format);
      return typeof out === 'string' && out ? out : raw;
    } catch (e) {
      return raw;
    }
  }
  function uuidMissing() {
    var names = [];
    if (!ui.h.callable('id.format')) names.push('id.format');
    KINDS.forEach(function (k) {
      var path = FN[k.value];
      if (path && k.value !== 'v3' && k.value !== 'v5' && !ui.h.callable(path)) names.push(path);
    });
    if (!ui.h.callable('id.v3')) names.push('id.v3');
    if (!ui.h.callable('id.v5')) names.push('id.v5');
    return names;
  }
  function buildUuidTab() {
    var st = { kind: 'v4', count: 10, upper: false, hyphen: true, braces: false, ns: 'dns', name: 'example.com', naSize: 21 };
    var tableSlot = el('div');
    var info = el('div', { class: 'mt12' });
    function gen() {
      var list = [];
      var want = Math.max(1, Math.min(1000, Math.round(st.count)));
      var format = { upper: st.upper, hyphen: st.hyphen, braces: st.braces };
      if (st.kind === 'v3' || st.kind === 'v5') {
        var fn = st.kind === 'v3' ? 'id.v3' : 'id.v5';
        if (!ui.h.callable(fn)) return { ok: false, reason: 'not-loaded' };
        if (!st.name) return { ok: false, reason: 'invalid-input' };
        var one = st.kind === 'v3' ? SHT.id.v3(st.ns, st.name) : SHT.id.v5(st.ns, st.name);
        if (!one) return { ok: false, reason: 'failed' };
        for (var n = 0; n < want; n += 1) list.push({ value: fmtOne(one, st.kind, format) });
        return { ok: true, rows: list, note: '同名同命名空间的结果恒定不变' };
      }
      if (!ui.h.callable(FN[st.kind])) return { ok: false, reason: 'not-loaded' };
      for (var i = 0; i < want; i += 1) {
        var raw = st.kind === 'nanoid' ? SHT.id.nanoid(Math.max(1, Math.min(64, Math.round(st.naSize)))) : SHT.id[st.kind]();
        if (!raw) return { ok: false, reason: 'failed' };
        list.push({ value: fmtOne(String(raw), st.kind, format) });
      }
      return { ok: true, rows: list };
    }
    var countIn = F.number({ label: '数量', value: 10, min: 1, max: 1000, onChange: function (v) { st.count = v; } });
    var kindIn = F.select({ label: '类型', value: 'v4', options: KINDS, onChange: function (v) { st.kind = v; sync(); } });
    var upIn = F.toggle({ label: '大写字母', checked: false, onChange: function (v) { st.upper = v; } });
    var hyIn = F.toggle({ label: '保留横线', checked: true, onChange: function (v) { st.hyphen = v; } });
    var brIn = F.toggle({ label: '加花括号', checked: false, onChange: function (v) { st.braces = v; } });
    var nsIn = F.select({ label: '命名空间', value: 'dns', options: NS, onChange: function (v) { st.ns = v; } });
    var nameIn = F.text({ label: '名称', value: 'example.com', placeholder: '用于 v3 / v5 的固定名称', onChange: function (v) { st.name = v; } });
    var naIn = F.number({ label: 'NanoID 长度', value: 21, min: 1, max: 64, onChange: function (v) { st.naSize = v; } });
    var nsBlock = grid([nsIn.el, nameIn.el]);
    var naBlock = grid([naIn.el]);
    var formatBlock = ui.h.row([upIn.el, hyIn.el, brIn.el]);
    function sync() {
      nsBlock.hidden = !(st.kind === 'v3' || st.kind === 'v5');
      naBlock.hidden = st.kind !== 'nanoid';
      formatBlock.hidden = st.kind === 'ulid' || st.kind === 'nanoid' || st.kind === 'objectId';
    }
    function run() {
      clear(info);
      var res = gen();
      if (!res.ok) { clear(tableSlot); info.appendChild(note(ui.reason(res.reason), 'warn')); return; }
      clear(tableSlot);
      tableSlot.appendChild(ui.comp.table({ name: 'uuid', columns: [{ key: 'value', label: '结果' }], rows: res.rows, empty: '还没有生成结果' }));
      if (res.note) info.appendChild(note(res.note));
    }
    var wrap = el('div', { class: 'stack' }, [
      sec({
        title: '生成选项', desc: '选择类型后设置数量与格式，点击生成。',
        actions: [btn('生成', run, 'primary'), btn('清空结果', function () { clear(tableSlot); clear(info); })],
        body: [grid([kindIn.el, countIn.el]), nsBlock, naBlock, el('div', { class: 'mt16' }, formatBlock)]
      }),
      sec({ title: '结果', desc: '点击任意单元格可全选该行文本。', body: tableSlot })
    ]);
    sync();
    run();
    return wrap;
  }
  /* ---------- 密码 ---------- */
  function crackText(entropy) {
    if (!ui.h.callable('password.maskCrack')) return '';
    var res = SHT.password.maskCrack(Math.pow(2, Math.max(0, Number(entropy) || 0)), 1e10);
    return res && typeof res === 'object' && typeof res.human === 'string' ? res.human : '';
  }
  function strengthOf(pw) {
    if (!ui.h.callable('password.strength')) return null;
    var res = SHT.password.strength(pw);
    return res && typeof res === 'object' ? res : null;
  }
  function copyBtn(text, label) {
    return btn('复制', function () {
      ui.copy(text).then(function (ok) { ui.toast(ok ? '已复制' + (label || '') : '复制未完成，可选择后手动复制', ok ? '' : 'bad'); });
    }, 'sm');
  }
  function valueRow(value, label) {
    return el('div', { class: 'result-block' }, [el('div', { class: 'result-value', text: value }), copyBtn(value, label)]);
  }
  function buildPasswordTab() {
    var st = {
      length: 16, upper: true, lower: true, digits: true, symbols: true, excludeAmbiguous: false,
      customSymbols: '', count: 5, words: 5, separator: '-', capitalize: false, addDigit: false,
      pinLen: 6, groups: 4, groupSize: 4
    };
    var singleSlot = el('div');
    var batchSlot = el('div');
    var phraseSlot = el('div');
    var pinSlot = el('div');
    var hint = el('p', { class: 'field-hint' });
    var lenIn = F.range({ label: '长度（8–128）', min: 8, max: 128, value: 16, onChange: function (v) { st.length = v; validate(); } });
    var upperIn = F.toggle({ label: '大写 A-Z', checked: true, onChange: function (v) { st.upper = v; validate(); } });
    var lowerIn = F.toggle({ label: '小写 a-z', checked: true, onChange: function (v) { st.lower = v; validate(); } });
    var digitIn = F.toggle({ label: '数字 0-9', checked: true, onChange: function (v) { st.digits = v; validate(); } });
    var symIn = F.toggle({ label: '符号', checked: true, onChange: function (v) { st.symbols = v; validate(); } });
    var ambIn = F.toggle({ label: '排除易混淆 0O1lI', checked: false, onChange: function (v) { st.excludeAmbiguous = v; } });
    var customIn = F.text({ label: '自定义符号（可留空）', mono: true, placeholder: '例如 ~^*', onChange: function (v) { st.customSymbols = v; validate(); } });
    var countIn = F.number({ label: '批量数量', value: 5, min: 1, max: 200, onChange: function (v) { st.count = v; } });
    var genBtn = btn('生成', function () { runSingle(); }, 'primary');
    var batchBtn = btn('批量生成', function () { runBatch(); });
    function opts() {
      return {
        length: st.length, upper: st.upper, lower: st.lower, digits: st.digits, symbols: st.symbols,
        excludeAmbiguous: st.excludeAmbiguous, customSymbols: st.customSymbols ? st.customSymbols : null
      };
    }
    function validate() {
      var enabled = [st.upper, st.lower, st.digits, st.symbols].filter(Boolean).length;
      var tooShort = st.length < 8;
      var noSet = !enabled && !st.customSymbols;
      genBtn.disabled = tooShort || noSet;
      batchBtn.disabled = tooShort || noSet;
      if (tooShort) hint.textContent = '长度至少 8 位，当前不足，生成按钮已停用。';
      else if (noSet) hint.textContent = '请至少启用一类字符集，或填写自定义符号。';
      else hint.textContent = '已启用 ' + enabled + ' 类字符集' + (st.customSymbols ? ' + 自定义符号' : '') + '，每个启用集合至少出现一次。';
    }
    function runSingle() {
      clear(singleSlot);
      if (!need(singleSlot, 'password.generate', '密码模块未加载')) return;
      var res = SHT.password.generate(opts());
      var check = ui.h.okText(res, 'value');
      if (!check.ok) { singleSlot.appendChild(note(ui.reason(check.reason), 'warn')); return; }
      var value = check.text;
      var info = strengthOf(value);
      var score = info ? Math.max(0, Math.min(4, Number(info.score) || 0)) : 0;
      var ent = Number(info && info.entropy !== undefined ? info.entropy : res.entropy) || 0;
      singleSlot.appendChild(valueRow(value, '密码'));
      singleSlot.appendChild(el('div', { class: 'mt12' }, ui.h.kv([
        ['熵值', ent.toFixed(1) + ' bit'], ['强度', (info ? info.label || '—' : '—') + '（' + score + '/4）'],
        ['破解耗时', crackText(ent) || '未知']
      ])));
      singleSlot.appendChild(el('div', { class: 'mt12' }, ui.h.meter(score + 1)));
      singleSlot.appendChild(el('p', { class: 'field-hint mt12', text: '破解耗时按离线爆破 1e10 次/秒估算，仅表示量级。' }));
      if (info && Array.isArray(info.warnings) && info.warnings.length) {
        singleSlot.appendChild(el('div', { class: 'mt12' }, note(info.warnings.map(String).join('；'), 'warn')));
      }
    }
    function runBatch() {
      clear(batchSlot);
      if (!need(batchSlot, 'password.batch', '批量模块未加载')) return;
      var res = SHT.password.batch(st.count, opts());
      var list = ui.h.okList(res);
      if (!list) { batchSlot.appendChild(note(ui.reason(ui.h.failOf(res) || 'failed'), 'warn')); return; }
      var rows = list.map(function (item) {
        var value = typeof item === 'string' ? item : String(item.value || '');
        var info = strengthOf(value);
        var raw = typeof item === 'object' && item !== null && item.entropy !== undefined
          ? Number(item.entropy) : (info ? Number(info.entropy) : 0);
        var ent = isFinite(raw) ? raw : 0;
        return { value: value, entropy: ent.toFixed(1) + ' bit', score: info ? String(info.score) + '/4' : '—', crack: crackText(ent) || '未知' };
      });
      batchSlot.appendChild(ui.comp.table({
        name: 'password-batch',
        columns: [{ key: 'value', label: '密码' }, { key: 'entropy', label: '熵值' }, { key: 'score', label: '强度' }, { key: 'crack', label: '破解耗时' }],
        rows: rows
      }));
    }
    function runPhrase() {
      clear(phraseSlot);
      if (!need(phraseSlot, 'password.passphrase', '口令模块未加载')) return;
      var res = SHT.password.passphrase({ words: st.words, separator: st.separator, capitalize: st.capitalize, addDigit: st.addDigit });
      var check = ui.h.okText(res, 'value');
      if (!check.ok) { phraseSlot.appendChild(note(ui.reason(check.reason), 'warn')); return; }
      var ent = Number(res.entropy) || 0;
      phraseSlot.appendChild(valueRow(check.text, '短语'));
      phraseSlot.appendChild(el('div', { class: 'mt12' }, ui.h.kv([['熵值', ent ? ent.toFixed(1) + ' bit' : '未知'], ['破解耗时', crackText(ent) || '未知']])));
    }
    function runPin() {
      clear(pinSlot);
      if (!need(pinSlot, 'password.pin', 'PIN 模块未加载')) return;
      var check = ui.h.okText(SHT.password.pin(st.pinLen), 'value');
      if (!check.ok) { pinSlot.appendChild(note(ui.reason(check.reason), 'warn')); return; }
      pinSlot.appendChild(valueRow(check.text, ' PIN'));
    }
    function runRecovery() {
      clear(pinSlot);
      if (!need(pinSlot, 'password.recoveryCode', '恢复码模块未加载')) return;
      var check = ui.h.okText(SHT.password.recoveryCode(st.groups, st.groupSize), 'value');
      if (!check.ok) { pinSlot.appendChild(note(ui.reason(check.reason), 'warn')); return; }
      pinSlot.appendChild(valueRow(check.text, '恢复码'));
    }
    var mainCard = sec({
      title: '随机密码', desc: '拖动长度、勾选字符集后生成。数量大于 1 时用批量生成。',
      actions: [genBtn, batchBtn],
      body: [
        lenIn.el,
        el('div', { class: 'mt12' }, grid([upperIn.el, lowerIn.el, digitIn.el, symIn.el])),
        el('div', { class: 'mt12' }, grid([ambIn.el, customIn.el, countIn.el])),
        el('div', { class: 'mt12' }, hint),
        el('div', { class: 'mt16' }, singleSlot)
      ]
    });
    var phraseCard = sec({
      title: '口令短语', desc: '多个词用分隔符拼接，好记且熵值高。',
      actions: [btn('生成短语', runPhrase, 'primary')],
      body: [
        grid([
          F.range({ label: '词数', min: 3, max: 12, value: 5, onChange: function (v) { st.words = v; } }).el,
          F.text({ label: '分隔符', value: '-', onChange: function (v) { st.separator = v; } }).el
        ]),
        el('div', { class: 'mt12' }, grid([
          F.toggle({ label: '首字母大写', checked: false, onChange: function (v) { st.capitalize = v; } }).el,
          F.toggle({ label: '追加数字', checked: false, onChange: function (v) { st.addDigit = v; } }).el
        ])),
        el('div', { class: 'mt16' }, phraseSlot)
      ]
    });
    var pinCard = sec({
      title: 'PIN 与恢复码', desc: 'PIN 用于设备解锁，恢复码用于账号找回。',
      actions: [btn('生成 PIN', runPin), btn('生成恢复码', runRecovery)],
      body: [
        grid([
          F.range({ label: 'PIN 位数', min: 4, max: 12, value: 6, onChange: function (v) { st.pinLen = v; } }).el,
          F.number({ label: '恢复码组数', value: 4, min: 2, max: 10, onChange: function (v) { st.groups = v; } }).el,
          F.number({ label: '每组字符数', value: 4, min: 2, max: 8, onChange: function (v) { st.groupSize = v; } }).el
        ]),
        el('div', { class: 'mt16' }, pinSlot)
      ]
    });
    var wrap = el('div', { class: 'stack' });
    wrap.appendChild(mainCard);
    wrap.appendChild(sec({ title: '批量结果', desc: '批量结果表，可导出 CSV。', body: batchSlot }));
    wrap.appendChild(phraseCard);
    wrap.appendChild(pinCard);
    ui.comp.pwTools(wrap);
    validate();
    runSingle();
    runBatch();
    return wrap;
  }
  /* ---------- 加密 ---------- */
  function outArea(label) {
    var node = el('div', { class: 'out', text: '', attrs: { tabindex: '0', 'aria-readonly': 'true', 'aria-label': label || '输出' } });
    node.show = function (text) { node.textContent = text === null || text === undefined ? '' : String(text); };
    return node;
  }
  function copyLine(text, label) {
    return el('div', { class: 'result-block' }, [
      el('div', { class: 'result-value', text: text }),
      btn('复制', function () {
        ui.copy(text).then(function (ok) { ui.toast(ok ? '已复制' + (label || '') : '复制未完成，可选择后手动复制', ok ? '' : 'bad'); });
      }, 'sm')
    ]);
  }
  function aesCard() {
    var out = el('div');
    var textIn = F.textarea({ label: '明文或密文（Base64）', rows: 4, placeholder: '要加密的文本，或要解密的 Base64 密文' });
    var passIn = F.text({ label: '口令', type: 'password', value: '', placeholder: '用于派生密钥的口令' });
    var tip = el('p', { class: 'field-hint', text: '口令通过 PBKDF2 派生密钥，密钥不会离开本机。' });
    function run(kind) {
      clear(out);
      var fn = kind === 'enc' ? 'aesGcmEncrypt' : 'aesGcmDecrypt';
      if (!need(out, 'crypt.' + fn, '加密模块未加载')) return;
      var text = textIn.get();
      var pass = passIn.get();
      if (!text || !pass) { out.appendChild(note('请填写内容与口令', 'warn')); return; }
      out.appendChild(note('处理中…'));
      var task = kind === 'enc' ? SHT.crypt.aesGcmEncrypt(text, pass, {}) : SHT.crypt.aesGcmDecrypt(text, pass);
      Promise.resolve(task).then(function (res) {
        clear(out);
        var fail = ui.h.failOf(res);
        if (fail) { out.appendChild(note(ui.reason(fail), fail === 'subtle-unavailable' ? 'warn' : 'danger')); return; }
        var check = ui.h.okText(res, kind === 'enc' ? 'payload' : 'text');
        if (!check.ok) { out.appendChild(note(ui.reason(check.reason), 'warn')); return; }
        out.appendChild(copyLine(check.text, kind === 'enc' ? '密文' : '明文'));
      }, function () { clear(out); out.appendChild(note(ui.reason('failed'), 'danger')); });
    }
    return sec({
      title: 'AES-GCM 加解密', desc: '口令派生密钥后加密或解密文本，密文以 Base64 输出。',
      actions: [btn('加密', function () { run('enc'); }, 'primary'), btn('解密', function () { run('dec'); })],
      body: [textIn.el, el('div', { class: 'mt12' }, passIn.el), tip, el('div', { class: 'mt12' }, out)]
    });
  }
  function pemOk(text) {
    return typeof text === 'string' && text.indexOf('-----BEGIN') === 0 && text.indexOf('\n') > 0 && text.length > 200;
  }
  function rsaCard() {
    var out = el('div');
    var bitsIn = F.select({
      label: '密钥长度', value: '2048',
      options: [{ value: '2048', label: '2048 位' }, { value: '3072', label: '3072 位' }, { value: '4096', label: '4096 位' }]
    });
    var pubOut = outArea('公钥');
    var privOut = outArea('私钥');
    var msgIn = F.textarea({ label: '待签名文本', rows: 3, placeholder: '要签名的文本' });
    var sigOut = outArea('签名结果');
    var verifyIn = F.textarea({ label: '待验签的签名（Base64）', rows: 3, placeholder: '粘贴签名值' });
    var verifyOut = el('div');
    function gen() {
      clear(out);
      if (!need(out, 'crypt.rsaGenerate', 'RSA 模块未加载')) return;
      out.appendChild(note('正在生成密钥对，位数越大耗时越久…'));
      Promise.resolve(SHT.crypt.rsaGenerate({ bits: Number(bitsIn.get()) })).then(function (res) {
        clear(out);
        var fail = ui.h.failOf(res);
        if (fail) { out.appendChild(note(ui.reason(fail), fail === 'subtle-unavailable' ? 'warn' : 'danger')); return; }
        pubOut.show(res.publicPem);
        privOut.show(res.privatePem);
        if (!pemOk(res.publicPem) || !pemOk(res.privatePem)) {
          out.appendChild(note('密钥生成没有返回完整的 PEM 文本，签名与验签暂不可用。', 'warn'));
          return;
        }
        out.appendChild(ui.h.kv([['公钥格式', 'SPKI PEM'], ['私钥格式', 'PKCS8 PEM']]));
        out.appendChild(el('div', { class: 'mt12' }, copyLine(res.publicPem, '公钥')));
        ui.toast('密钥对已生成');
      }, function () { clear(out); out.appendChild(note(ui.reason('failed'), 'danger')); });
    }
    function sign() {
      clear(sigOut);
      clear(verifyOut);
      if (!ui.h.callable('crypt.rsaSign')) { sigOut.textContent = ui.reason('not-loaded'); return; }
      if (!pemOk(privOut.textContent)) { sigOut.textContent = '请先生成可用的密钥对'; return; }
      Promise.resolve(SHT.crypt.rsaSign(msgIn.get(), privOut.textContent, { hash: 'SHA-256' })).then(function (res) {
        var check = ui.h.okText(res, 'sigBase64');
        sigOut.textContent = check.ok ? check.text : ui.reason(check.reason);
      }, function () { sigOut.textContent = ui.reason('failed'); });
    }
    function verify() {
      clear(verifyOut);
      if (!need(verifyOut, 'crypt.rsaVerify', '验签模块未加载')) return;
      if (!pemOk(pubOut.textContent)) { verifyOut.appendChild(note('请先生成可用的密钥对', 'warn')); return; }
      Promise.resolve(SHT.crypt.rsaVerify(msgIn.get(), verifyIn.get().trim(), pubOut.textContent, { hash: 'SHA-256' })).then(function (res) {
        var fail = ui.h.failOf(res);
        if (fail) { verifyOut.appendChild(note(ui.reason(fail), 'warn')); return; }
        verifyOut.appendChild(note(res.valid ? '签名有效' : '签名不匹配', res.valid ? 'ok' : 'danger'));
      }, function () { verifyOut.appendChild(note(ui.reason('failed'), 'danger')); });
    }
    return sec({
      title: 'RSA 密钥对与签名', desc: '生成 SPKI / PKCS8 密钥对，对文本做 SHA-256 签名与验签。',
      actions: [btn('生成密钥对', gen, 'primary')],
      body: [
        grid([bitsIn.el]), el('div', { class: 'mt12' }, out),
        el('div', { class: 'mt16' }, grid([pubOut, privOut], true)), el('div', { class: 'mt16' }, msgIn.el),
        el('div', { class: 'row mt12' }, [btn('签名', sign, 'primary'), btn('验签', verify)]),
        el('div', { class: 'mt12' }, grid([sigOut, verifyIn.el], true)), verifyOut
      ]
    });
  }
  function totpCard() {
    var slot = el('div');
    var ring = el('div', { class: 'totp-ring' });
    var codeBox = el('div', { class: 'result-value totp-code', text: '------' });
    var remainText = el('p', { class: 'field-hint', text: '' });
    var secretIn = F.text({ label: '密钥（Base32）', mono: true, value: 'JBSWY3DPEHPK3PXP', placeholder: '例如 JBSWY3DPEHPK3PXP' });
    var digitIn = F.select({ label: '位数', value: '6', options: [{ value: '6', label: '6 位' }, { value: '8', label: '8 位' }] });
    var periodIn = F.number({ label: '周期（秒）', value: 30, min: 10, max: 120 });
    var algoIn = F.select({ label: '算法', value: 'SHA-1', options: [{ value: 'SHA-1', label: 'SHA-1' }, { value: 'SHA-256', label: 'SHA-256' }, { value: 'SHA-512', label: 'SHA-512' }] });
    var issuerIn = F.text({ label: '签发方', value: 'local-toolbox' });
    var accountIn = F.text({ label: '账号', value: 'demo@example.com' });
    var uriOut = outArea('otpauth 链接');
    var timer = null;
    var alive = false;
    var metaBox = el('div', { class: 'mt12' });
    slot.appendChild(metaBox);
    function tick() {
      if (!ui.h.callable('crypt.totp')) { metaBox.textContent = ''; metaBox.appendChild(note('TOTP 模块未加载', 'warn')); return; }
      var res = SHT.crypt.totp(secretIn.get().trim(), { digits: Number(digitIn.get()), period: periodIn.get(), algo: algoIn.get() });
      if (!res || res.ok === false) {
        codeBox.textContent = '------';
        remainText.textContent = ui.reason(res && res.reason || 'bad-secret');
        metaBox.textContent = '';
        metaBox.appendChild(note(ui.reason(res && res.reason || 'bad-secret'), 'warn'));
        uriOut.show('');
        return;
      }
      codeBox.textContent = String(res.code || '').replace(/(.{3})(?=.)/g, '$1 ');
      var period = periodIn.get();
      var left = Number(res.remaining);
      if (!isFinite(left)) left = period;
      remainText.textContent = '剩余 ' + Math.max(0, Math.ceil(left)) + ' 秒 / 周期 ' + period + ' 秒';
      var pct = Math.max(0, Math.min(1, left / period));
      ring.style.setProperty('--pct', String(pct));
      ring.dataset.pct = pct.toFixed(2);
      ring.dataset.alive = '1';
      metaBox.textContent = '';
      metaBox.appendChild(ui.h.kv([['计数器', res.counter], ['算法', algoIn.get()]]));
      /* 静态链接只在内容变化时更新，避免 500ms 定时刷新重建 DOM 打断选择与复制 */
      var uriText = ui.h.callable('crypt.otpauthUri') ? SHT.crypt.otpauthUri(secretIn.get().trim(), issuerIn.get(), accountIn.get(), { algo: algoIn.get(), digits: Number(digitIn.get()), period: periodIn.get() }) : '';
      if (uriOut.textContent !== uriText) uriOut.show(uriText);
    }
    function stopLoop() { if (timer) clearInterval(timer); timer = null; ring.dataset.alive = '0'; }
    function startLoop() {
      if (!alive) return;
      stopLoop();
      alive = true;
      tick();
      timer = setInterval(tick, 500);
      ui.life.add(stopLoop);
    }
    var card = sec({
      title: 'TOTP 动态口令', desc: '按 Base32 密钥实时计算动态口令，并给出 otpauth 链接。',
      actions: [btn('立即刷新', tick, 'primary')],
      body: el('div', { class: 'stack' }, [
        el('div', { class: 'row' }, [ring, el('div', { class: 'grow' }, [codeBox, remainText])]),
        grid([secretIn.el, digitIn.el, periodIn.el, algoIn.el]),
        el('div', { class: 'mt12' }, grid([issuerIn.el, accountIn.el])),
        el('div', { class: 'mt12' }, uriOut), slot
      ])
    });
    alive = true;
    setTimeout(startLoop, 0);
    return card;
  }
  function qrCard() {
    var slot = el('div');
    var input = F.textarea({ label: '二维码内容', rows: 3, value: 'https://example.com', placeholder: '任意文本或链接' });
    function run() {
      clear(slot);
      if (!ui.comp.qr) { slot.appendChild(note('二维码组件未加载', 'warn')); return; }
      var text = input.get();
      if (!text) { slot.appendChild(note('请先输入内容', 'warn')); return; }
      var built = ui.comp.qr.svg(text);
      if (!built.ok) { slot.appendChild(note('内容过长，超出当前可生成范围（最多 ' + ui.comp.qr.maxBytes + ' 字节）', 'warn')); return; }
      slot.appendChild(el('div', { class: 'qr-box' }, [ui.comp.qr(text)]));
      slot.appendChild(el('p', { class: 'field-hint mt12', text: '图形由本地绘制，可直接用手机摄像头识别。' }));
    }
    return sec({
      title: '二维码生成', desc: '把文本或链接画成矢量二维码，不依赖任何外部服务。',
      actions: [btn('生成', run, 'primary')],
      body: [input.el, el('div', { class: 'mt12' }, slot)]
    });
  }
  function buildCryptTab() {
    return el('div', { class: 'stack' }, [aesCard(), totpCard(), rsaCard(), qrCard()]);
  }
  /* ---------- 宿主页 ---------- */
  function pageMissing() {
    var out = [];
    var seen = {};
    [
      uuidMissing(),
      ui.h.missing(['password.generate', 'password.batch', 'password.passphrase', 'password.pin', 'password.recoveryCode', 'password.strength']),
      ui.h.missing(['crypt.aesGcmEncrypt', 'crypt.aesGcmDecrypt', 'crypt.rsaGenerate', 'crypt.totp'])
    ].forEach(function (list) {
      list.forEach(function (n) { if (!seen[n]) { seen[n] = true; out.push(n); } });
    });
    return out;
  }
  ui.pages.id = {
    id: 'id',
    title: 'ID 生成',
    group: '生成',
    desc: 'UUID、密码与加密工具',
    render: function (host) {
      var stack = ui.h.openPage(host, this);
      var missing = pageMissing();
      if (missing.length) stack.appendChild(ui.h.missingNotice(missing));
      var tabs = [{ id: 'uuid', label: 'UUID', build: buildUuidTab }, { id: 'password', label: '密码', build: buildPasswordTab }, { id: 'crypt', label: '加密', build: buildCryptTab }];
      stack.appendChild(el('div', { class: 'card' }, el('div', { class: 'section-body' }, ui.h.tabs(tabs, { sync: true }))));
      return stack;
    }
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);

(function (root) {
  'use strict';

  var SHT = root.SHT = root.SHT || {};
  var ui = SHT.ui = SHT.ui || {};
  ui.pages = ui.pages || {};

  function el(tag, props, kids) { return ui.h.el(tag, props, kids); }

  function outArea(label) {
    var node = el('div', { class: 'out', text: '', attrs: { tabindex: '0', 'aria-readonly': 'true', 'aria-label': label || '输出' } });
    node.show = function (text) { node.textContent = text === null || text === undefined ? '' : String(text); };
    return node;
  }

  function copyLine(text, label) {
    return el('div', { class: 'result-block' }, [
      el('div', { class: 'result-value', text: text }),
      ui.h.button('复制', function () {
        ui.copy(text).then(function (ok) { ui.toast(ok ? '已复制' + (label || '') : '复制未完成，可选择后手动复制', ok ? '' : 'bad'); });
      }, 'sm')
    ]);
  }

  function aesCard() {
    var out = el('div');
    var textIn = ui.comp.field.textarea({ label: '明文或密文（Base64）', rows: 4, placeholder: '要加密的文本，或要解密的 Base64 密文' });
    var passIn = ui.comp.field.text({ label: '口令', type: 'password', value: '', placeholder: '用于派生密钥的口令' });
    var note = el('p', { class: 'field-hint', text: '口令通过 PBKDF2 派生密钥，密钥不会离开本机。' });

    function run(kind) {
      ui.h.clear(out);
      var fn = kind === 'enc' ? 'aesGcmEncrypt' : 'aesGcmDecrypt';
      if (!ui.h.callable('crypt.' + fn)) { out.appendChild(ui.h.note('加密模块未加载', 'warn')); return; }
      var text = textIn.get();
      var pass = passIn.get();
      if (!text || !pass) { out.appendChild(ui.h.note('请填写内容与口令', 'warn')); return; }
      out.appendChild(ui.h.note('处理中…'));
      var task = kind === 'enc' ? SHT.crypt.aesGcmEncrypt(text, pass, {}) : SHT.crypt.aesGcmDecrypt(text, pass);
      Promise.resolve(task).then(function (res) {
        ui.h.clear(out);
        var fail = ui.h.failOf(res);
        if (fail) {
          out.appendChild(ui.h.note(ui.reason(fail), fail === 'subtle-unavailable' ? 'warn' : 'danger'));
          return;
        }
        var check = ui.h.okText(res, kind === 'enc' ? 'payload' : 'text');
        if (!check.ok) { out.appendChild(ui.h.note(ui.reason(check.reason), 'warn')); return; }
        out.appendChild(copyLine(check.text, kind === 'enc' ? '密文' : '明文'));
      }, function () {
        ui.h.clear(out);
        out.appendChild(ui.h.note(ui.reason('failed'), 'danger'));
      });
    }

    return ui.h.section({
      title: 'AES-GCM 加解密',
      desc: '口令派生密钥后加密或解密文本，密文以 Base64 输出。',
      actions: [ui.h.button('加密', function () { run('enc'); }, 'primary'), ui.h.button('解密', function () { run('dec'); })],
      body: [textIn.el, el('div', { class: 'mt12' }, passIn.el), note, el('div', { class: 'mt12' }, out)]
    });
  }

  function rsaCard() {
    var out = el('div');
    var bitsIn = ui.comp.field.select({
      label: '密钥长度', value: '2048',
      options: [{ value: '2048', label: '2048 位' }, { value: '3072', label: '3072 位' }, { value: '4096', label: '4096 位' }]
    });
    var pubOut = outArea('公钥');
    var privOut = outArea('私钥');
    var msgIn = ui.comp.field.textarea({ label: '待签名文本', rows: 3, placeholder: '要签名的文本' });
    var sigOut = outArea('签名结果');
    var verifyIn = ui.comp.field.textarea({ label: '待验签的签名（Base64）', rows: 3, placeholder: '粘贴签名值' });
    var verifyOut = el('div');

    function gen() {
      ui.h.clear(out);
      if (!ui.h.callable('crypt.rsaGenerate')) { out.appendChild(ui.h.note('RSA 模块未加载', 'warn')); return; }
      out.appendChild(ui.h.note('正在生成密钥对，位数越大耗时越久…'));
      Promise.resolve(SHT.crypt.rsaGenerate({ bits: Number(bitsIn.get()) })).then(function (res) {
        ui.h.clear(out);
        var fail = ui.h.failOf(res);
        if (fail) { out.appendChild(ui.h.note(ui.reason(fail), fail === 'subtle-unavailable' ? 'warn' : 'danger')); return; }
        pubOut.show(res.publicPem);
        privOut.show(res.privatePem);
        if (!looksLikePem(res.publicPem) || !looksLikePem(res.privatePem)) {
          out.appendChild(ui.h.note('密钥生成没有返回完整的 PEM 文本，签名与验签暂不可用。', 'warn'));
          return;
        }
        out.appendChild(ui.h.kv([['公钥格式', 'SPKI PEM'], ['私钥格式', 'PKCS8 PEM']]));
        out.appendChild(el('div', { class: 'mt12' }, copyLine(res.publicPem, '公钥')));
        ui.toast('密钥对已生成');
      }, function () { ui.h.clear(out); out.appendChild(ui.h.note(ui.reason('failed'), 'danger')); });
    }

    function looksLikePem(text) {
      return typeof text === 'string' && text.indexOf('-----BEGIN') === 0 && text.indexOf('\n') > 0 && text.length > 200;
    }

    function sign() {
      ui.h.clear(sigOut);
      ui.h.clear(verifyOut);
      if (!ui.h.callable('crypt.rsaSign')) { sigOut.textContent = ui.reason('not-loaded'); return; }
      var priv = privOut.textContent;
      if (!looksLikePem(priv)) { sigOut.textContent = '请先生成可用的密钥对'; return; }
      Promise.resolve(SHT.crypt.rsaSign(msgIn.get(), priv, { hash: 'SHA-256' })).then(function (res) {
        var check = ui.h.okText(res, 'sigBase64');
        sigOut.textContent = check.ok ? check.text : ui.reason(check.reason);
      }, function () { sigOut.textContent = ui.reason('failed'); });
    }

    function verify() {
      ui.h.clear(verifyOut);
      if (!ui.h.callable('crypt.rsaVerify')) { verifyOut.appendChild(ui.h.note('验签模块未加载', 'warn')); return; }
      var pub = pubOut.textContent;
      if (!looksLikePem(pub)) { verifyOut.appendChild(ui.h.note('请先生成可用的密钥对', 'warn')); return; }
      Promise.resolve(SHT.crypt.rsaVerify(msgIn.get(), verifyIn.get().trim(), pub, { hash: 'SHA-256' })).then(function (res) {
        var fail = ui.h.failOf(res);
        if (fail) { verifyOut.appendChild(ui.h.note(ui.reason(fail), 'warn')); return; }
        verifyOut.appendChild(ui.h.note(res.valid ? '签名有效' : '签名不匹配', res.valid ? 'ok' : 'danger'));
      }, function () { verifyOut.appendChild(ui.h.note(ui.reason('failed'), 'danger')); });
    }

    return ui.h.section({
      title: 'RSA 密钥对与签名',
      desc: '生成 SPKI / PKCS8 密钥对，对文本做 SHA-256 签名与验签。',
      actions: [ui.h.button('生成密钥对', gen, 'primary')],
      body: [
        ui.h.grid([bitsIn.el]),
        el('div', { class: 'mt12' }, out),
        el('div', { class: 'mt16' }, ui.h.grid([pubOut, privOut], true)),
        el('div', { class: 'mt16' }, msgIn.el),
        el('div', { class: 'row mt12' }, [ui.h.button('签名', sign, 'primary'), ui.h.button('验签', verify)]),
        el('div', { class: 'mt12' }, ui.h.grid([sigOut, verifyIn.el], true)),
        verifyOut
      ]
    });
  }

  function totpCard() {
    var slot = el('div');
    var ring = el('div', { class: 'totp-ring' });
    var codeBox = el('div', { class: 'result-value totp-code', text: '------' });
    var remainText = el('p', { class: 'field-hint', text: '' });
    var secretIn = ui.comp.field.text({ label: '密钥（Base32）', mono: true, value: 'JBSWY3DPEHPK3PXP', placeholder: '例如 JBSWY3DPEHPK3PXP' });
    var digitIn = ui.comp.field.select({ label: '位数', value: '6', options: [{ value: '6', label: '6 位' }, { value: '8', label: '8 位' }] });
    var periodIn = ui.comp.field.number({ label: '周期（秒）', value: 30, min: 10, max: 120 });
    var algoIn = ui.comp.field.select({ label: '算法', value: 'SHA-1', options: [{ value: 'SHA-1', label: 'SHA-1' }, { value: 'SHA-256', label: 'SHA-256' }, { value: 'SHA-512', label: 'SHA-512' }] });
    var issuerIn = ui.comp.field.text({ label: '签发方', value: 'local-toolbox' });
    var accountIn = ui.comp.field.text({ label: '账号', value: 'demo@example.com' });
    var uriOut = outArea('otpauth 链接');
    var timer = null;

    function tick() {
      ui.h.clear(slot);
      if (!ui.h.callable('crypt.totp')) { slot.appendChild(ui.h.note('TOTP 模块未加载', 'warn')); return; }
      var res = SHT.crypt.totp(secretIn.get().trim(), { digits: Number(digitIn.get()), period: periodIn.get(), algo: algoIn.get() });
      if (!res || res.ok === false) {
        codeBox.textContent = '------';
        remainText.textContent = ui.reason(res && res.reason || 'bad-secret');
        slot.appendChild(ui.h.note(ui.reason(res && res.reason || 'bad-secret'), 'warn'));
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
      slot.appendChild(el('div', { class: 'mt12' }, ui.h.kv([['计数器', res.counter], ['算法', algoIn.get()]])));
      var uri = ui.h.callable('crypt.otpauthUri')
        ? SHT.crypt.otpauthUri(secretIn.get().trim(), issuerIn.get(), accountIn.get())
        : '';
      uriOut.show(uri);
    }

    function startLoop() {
      if (timer) clearInterval(timer);
      tick();
      timer = setInterval(tick, 500);
      ui.life.add(function () { clearInterval(timer); timer = null; });
    }

    var body = el('div', { class: 'stack' }, [
      el('div', { class: 'row' }, [ring, el('div', { class: 'grow' }, [codeBox, remainText])]),
      ui.h.grid([secretIn.el, digitIn.el, periodIn.el, algoIn.el]),
      el('div', { class: 'mt12' }, ui.h.grid([issuerIn.el, accountIn.el])),
      el('div', { class: 'mt12' }, uriOut),
      slot
    ]);

    var card = ui.h.section({
      title: 'TOTP 动态口令',
      desc: '按 Base32 密钥实时计算动态口令，并给出 otpauth 链接。',
      actions: [ui.h.button('立即刷新', tick, 'primary')],
      body: body
    });

    setTimeout(startLoop, 0);
    return card;
  }

  function qrCard() {
    var slot = el('div');
    var input = ui.comp.field.textarea({ label: '二维码内容', rows: 3, value: 'https://example.com', placeholder: '任意文本或链接' });

    function run() {
      ui.h.clear(slot);
      if (!ui.comp.qr) { slot.appendChild(ui.h.note('二维码组件未加载', 'warn')); return; }
      var text = input.get();
      if (!text) { slot.appendChild(ui.h.note('请先输入内容', 'warn')); return; }
      var built = ui.comp.qr.svg(text);
      if (!built.ok) {
        slot.appendChild(ui.h.note('内容过长，超出当前可生成范围（最多 ' + ui.comp.qr.maxBytes + ' 字节）', 'warn'));
        return;
      }
      var fig = ui.comp.qr(text);
      slot.appendChild(el('div', { class: 'qr-box' }, [fig]));
      slot.appendChild(el('p', { class: 'field-hint mt12', text: '图形由本地绘制，可直接用手机摄像头识别。' }));
    }

    return ui.h.section({
      title: '二维码生成',
      desc: '把文本或链接画成矢量二维码，不依赖任何外部服务。',
      actions: [ui.h.button('生成', run, 'primary')],
      body: [input.el, el('div', { class: 'mt12' }, slot)]
    });
  }

  ui.pages.crypt = {
    id: 'crypt',
    title: '加密工具',
    group: '编码',
    desc: 'AES-GCM 口令加解密、RSA 密钥对与签名验签、TOTP 动态口令，以及离线二维码绘制。需要网页加密接口的功能会在不可用时明确标注。',
    render: function (host) {
      var stack = ui.h.openPage(host, this);
      var missing = [];
      ['crypt.aesGcmEncrypt', 'crypt.aesGcmDecrypt', 'crypt.rsaGenerate', 'crypt.totp'].forEach(function (n) {
        if (!ui.h.callable(n)) missing.push(n);
      });
      if (missing.length) stack.appendChild(ui.h.missingNotice(missing));
      stack.appendChild(aesCard());
      stack.appendChild(totpCard());
      stack.appendChild(rsaCard());
      stack.appendChild(qrCard());
      return stack;
    }
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);

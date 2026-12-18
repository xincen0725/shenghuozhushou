(function (root) {
  'use strict';

  var SHT = root.SHT = root.SHT || {};
  var VERSION = '1.3.0';
  var started = false;
  var bar = null;

  function ready() {
    return root.SHT && root.SHT.ui && root.SHT.ui.shell;
  }

  function startFn() {
    if (ready() && typeof root.SHT.ui.shell.start === 'function') return root.SHT.ui.shell.start;
    if (ready() && typeof root.SHT.ui.shell.mount === 'function') return root.SHT.ui.shell.mount;
    if (SHT.ui && typeof SHT.ui.start === 'function') return SHT.ui.start;
    return null;
  }

  function banner(text) {
    try {
      if (!bar) {
        bar = document.createElement('div');
        bar.id = 'sht-boot-error';
        bar.setAttribute('role', 'alert');
        bar.style.cssText = 'position:fixed;left:0;right:0;top:0;z-index:2147483647;'
          + 'padding:10px 14px;font:13px/1.5 ui-monospace,Consolas,monospace;'
          + 'background:#7f1d1d;color:#fff;white-space:pre-wrap;word-break:break-word;'
          + 'box-shadow:0 2px 8px rgba(0,0,0,.35)';
        var close = document.createElement('button');
        close.type = 'button';
        close.textContent = '×';
        close.setAttribute('aria-label', '关闭错误提示');
        close.style.cssText = 'float:right;margin-left:12px;border:0;background:transparent;'
          + 'color:#fff;font-size:18px;line-height:1;cursor:pointer';
        close.addEventListener('click', function () { if (bar && bar.parentNode) bar.parentNode.removeChild(bar); bar = null; });
        bar.appendChild(close);
        var body = document.createElement('span');
        body.id = 'sht-boot-error-text';
        bar.appendChild(body);
        (document.body || document.documentElement).appendChild(bar);
      }
      var text = String(text == null ? '' : text);
      var body = bar.querySelector('#sht-boot-error-text');
      if (!body) return;
      body.textContent = body.textContent ? body.textContent + '\n' + text : text;
    } catch (e) {
      /* 错误条自身失败时保持静默，不能拖垮启动 */
    }
  }

  function describe(err) {
    if (!err) return '未知错误';
    if (typeof err === 'string') return err;
    var msg = err.message || String(err);
    var where = err.filename ? ' @ ' + err.filename + ':' + (err.lineno || 0) : '';
    return msg + where;
  }

  function boot() {
    if (started) return;
    if (!root.SHT || !root.SHT.ui || !root.SHT.ui.shell) {
      banner('启动失败：界面模块未加载（SHT.ui.shell 缺失）。请重新运行构建。');
      return;
    }
    started = true;
    var start = startFn();
    if (!start) {
      banner('启动失败：未找到界面启动函数（SHT.ui.shell.mount）。');
      return;
    }
    var host = document.getElementById('app');
    /* shell 自己在 DOMContentLoaded 上挂载；本脚本排在它之后，已挂载就不再重复执行 */
    if (host && host.firstChild) {
      console.log('[SHT] shell 已自动挂载，跳过重复启动');
    } else {
      try {
        start();
      } catch (e) {
        banner('界面启动异常：' + describe(e));
      }
    }
    try {
      var caps = [];
      if (root.crypto && typeof root.crypto.getRandomValues === 'function') caps.push('crypto');
      if (root.crypto && root.crypto.subtle) caps.push('subtle');
      if (root.indexedDB) caps.push('indexedDB');
      console.log('[SHT] 生活助手工具箱 v' + VERSION
        + ' · 页面 ' + document.querySelectorAll('.nav-link').length
        + ' · 离线模式 · ' + caps.join('/'));
    } catch (e) {
      /* 日志失败不影响功能 */
    }
  }

  root.addEventListener('error', function (ev) {
    banner('脚本错误：' + describe(ev.error || ev.message));
  });

  root.addEventListener('unhandledrejection', function (ev) {
    banner('未处理的异步错误：' + describe(ev.reason));
  });

  SHT.boot = { version: VERSION, boot: boot, banner: banner };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})(typeof globalThis !== 'undefined' ? globalThis : this);

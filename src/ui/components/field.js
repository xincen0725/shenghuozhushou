(function (root) {
  'use strict';

  var SHT = root.SHT = root.SHT || {};
  var ui = SHT.ui = SHT.ui || {};
  ui.comp = ui.comp || {};

  function el(tag, props, kids) { return ui.h.el(tag, props, kids); }

  function wrap(label, control, hint) {
    var field = el('label', { class: 'field' }, [
      el('span', { class: 'field-label', text: label }),
      control,
      hint ? el('span', { class: 'field-hint', text: hint }) : null
    ]);
    return field;
  }

  function bind(input, opts, read) {
    if (opts.onChange) {
      input.addEventListener('input', function () { opts.onChange(read(), opts); });
    }
    return input;
  }

  var field = {
    text: function (opts) {
      var input = el('input', {
        class: 'input' + (opts.mono ? ' mono' : ''),
        type: opts.type || 'text',
        value: opts.value === null || opts.value === undefined ? '' : String(opts.value),
        placeholder: opts.placeholder || '',
        attrs: opts.inputAttrs || {},
        spellcheck: 'false'
      });
      if (opts.maxlength) input.maxLength = opts.maxlength;
      bind(input, opts, function () { return input.value; });
      var node = opts.label ? wrap(opts.label, input, opts.hint) : input;
      return { el: node, input: input, get: function () { return input.value; }, set: function (v) { input.value = v === null || v === undefined ? '' : String(v); } };
    },

    textarea: function (opts) {
      var input = el('textarea', {
        class: 'textarea' + (opts.mono === false ? '' : ' mono'),
        placeholder: opts.placeholder || '',
        rows: opts.rows || 5,
        spellcheck: 'false'
      });
      input.value = opts.value === null || opts.value === undefined ? '' : String(opts.value);
      bind(input, opts, function () { return input.value; });
      var node = opts.label ? wrap(opts.label, input, opts.hint) : input;
      return {
        el: node, input: input,
        get: function () { return input.value; },
        set: function (v) { input.value = v === null || v === undefined ? '' : String(v); }
      };
    },

    number: function (opts) {
      var input = el('input', {
        class: 'input',
        type: 'number',
        value: opts.value,
        min: opts.min,
        max: opts.max,
        step: opts.step || 1,
        inputmode: 'numeric'
      });
      function clamped() {
        var n = Number(input.value);
        if (!isFinite(n)) return opts.min;
        if (opts.min !== undefined && n < opts.min) return opts.min;
        if (opts.max !== undefined && n > opts.max) return opts.max;
        return n;
      }
      bind(input, opts, clamped);
      input.addEventListener('change', function () {
        var v = clamped();
        if (Number(input.value) !== v) input.value = v;
        if (opts.onChange) opts.onChange(v, opts);
      });
      var node = opts.label ? wrap(opts.label, input, opts.hint) : input;
      return {
        el: node, input: input,
        get: clamped,
        set: function (v) { input.value = v; }
      };
    },

    select: function (opts) {
      var input = el('select', { class: 'select' });
      (opts.options || []).forEach(function (o) {
        input.appendChild(el('option', { value: o.value, text: o.label, selected: o.value === opts.value }));
      });
      input.value = opts.value;
      if (opts.onChange) input.addEventListener('change', function () { opts.onChange(input.value, opts); });
      var node = opts.label ? wrap(opts.label, input, opts.hint) : input;
      return { el: node, input: input, get: function () { return input.value; }, set: function (v) { input.value = v; } };
    },

    toggle: function (opts) {
      var input = el('input', { type: 'checkbox', checked: !!opts.checked });
      if (opts.onChange) input.addEventListener('change', function () { opts.onChange(input.checked, opts); });
      var node = el('label', { class: 'switch' }, [
        input,
        el('span', { class: 'track', attrs: { 'aria-hidden': 'true' } }),
        opts.label ? el('span', { class: 'switch-text', text: opts.label }) : null
      ]);
      return {
        el: node, input: input,
        get: function () { return input.checked; },
        set: function (v) { input.checked = !!v; }
      };
    },

    checkboxes: function (opts) {
      var box = el('div', { class: 'checks' });
      var entries = [];
      (opts.options || []).forEach(function (o) {
        var cb = el('input', { type: 'checkbox', checked: (opts.values || []).indexOf(o.value) >= 0 });
        cb.addEventListener('change', function () {
          if (opts.onChange) opts.onChange(field.getValues(entries), opts);
        });
        entries.push({ value: o.value, input: cb });
        box.appendChild(el('label', { class: 'check' }, [cb, el('span', { text: o.label })]));
      });
      var node = opts.label ? wrap(opts.label, box, opts.hint) : box;
      return {
        el: node, entries: entries,
        get: function () { return field.getValues(entries); },
        set: function (list) {
          entries.forEach(function (e) { e.input.checked = (list || []).indexOf(e.value) >= 0; });
        }
      };
    },

    tags: function (opts) {
      var values = (opts.value || []).slice();
      var box = el('div', { class: 'tags' });
      var input = el('input', { type: 'text', placeholder: opts.placeholder || '输入后回车添加' });
      function commit() {
        var raw = input.value.trim();
        if (!raw) return;
        raw.split(/[\s,，;；]+/).forEach(function (v) {
          if (v && values.indexOf(v) < 0) values.push(v);
        });
        input.value = '';
        paint();
        if (opts.onChange) opts.onChange(values.slice(), opts);
      }
      function paint() {
        ui.h.clear(box);
        values.forEach(function (v, i) {
          var rm = el('button', { type: 'button', text: '×', attrs: { 'aria-label': '移除 ' + v }, onClick: function () {
            values.splice(i, 1);
            paint();
            if (opts.onChange) opts.onChange(values.slice(), opts);
          } });
          box.appendChild(el('span', { class: 'tag' }, [el('span', { text: v }), rm]));
        });
        box.appendChild(input);
      }
      input.addEventListener('keydown', function (ev) {
        if (ev.key === 'Enter' || ev.key === ',') { ev.preventDefault(); commit(); }
        if (ev.key === 'Backspace' && !input.value && values.length) {
          values.pop();
          paint();
          input.focus();
          if (opts.onChange) opts.onChange(values.slice(), opts);
        }
      });
      input.addEventListener('blur', commit);
      paint();
      var node = opts.label ? wrap(opts.label, box, opts.hint) : box;
      return { el: node, get: function () { return values.slice(); }, set: function (v) { values = (v || []).slice(); paint(); } };
    },

    range: function (opts) {
      var input = el('input', {
        type: 'range',
        min: opts.min, max: opts.max, step: opts.step || 1, value: opts.value
      });
      var out = el('span', { class: 'range-val', text: String(opts.value) });
      input.addEventListener('input', function () {
        out.textContent = input.value;
        if (opts.onChange) opts.onChange(Number(input.value), opts);
      });
      var row = el('div', { class: 'range-row' }, [input, out]);
      var node = opts.label ? wrap(opts.label, row, opts.hint) : row;
      return {
        el: node, input: input,
        get: function () { return Number(input.value); },
        set: function (v) { input.value = v; out.textContent = String(v); }
      };
    },

    segmented: function (opts) {
      var bar = el('div', { class: 'tabs', attrs: { role: 'group' } });
      var buttons = [];
      var current = opts.value;
      (opts.options || []).forEach(function (o) {
        var b = el('button', {
          type: 'button', class: 'tab', text: o.label,
          onClick: function () {
            current = o.value;
            buttons.forEach(function (x) { x.setAttribute('aria-selected', x.dataset.v === String(o.value) ? 'true' : 'false'); });
            if (opts.onChange) opts.onChange(o.value, opts);
          }
        });
        b.dataset.v = String(o.value);
        b.setAttribute('aria-selected', o.value === current ? 'true' : 'false');
        buttons.push(b);
        bar.appendChild(b);
      });
      var node = opts.label ? wrap(opts.label, bar, opts.hint) : bar;
      return {
        el: node,
        get: function () { return current; },
        set: function (v) {
          current = v;
          buttons.forEach(function (x) { x.setAttribute('aria-selected', x.dataset.v === String(v) ? 'true' : 'false'); });
        }
      };
    }
  };

  field.getValues = function (entries) {
    return entries.filter(function (e) { return e.input.checked; }).map(function (e) { return e.value; });
  };

  ui.comp.field = field;
})(typeof globalThis !== 'undefined' ? globalThis : this);

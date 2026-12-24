(function (root) {
  'use strict';

  var SHT = root.SHT = root.SHT || {};
  var ui = SHT.ui = SHT.ui || {};
  ui.comp = ui.comp || {};

  var TOTAL = [0, 26, 44, 70, 100, 134, 172];
  var DATA_CODEWORDS = [0, 19, 34, 55, 80, 108, 136];
  var ECC_PER_BLOCK = [0, 7, 10, 15, 20, 26, 18];
  var BLOCKS = [0, 1, 1, 1, 1, 1, 2];
  var ALIGN = { 1: [], 2: [6, 18], 3: [6, 22], 4: [6, 26], 5: [6, 30], 6: [6, 34] };
  var MAX_BYTES = DATA_CODEWORDS[6] - 2;

  var EXP = new Array(512);
  var LOG = new Array(256);
  (function initGalois() {
    var x = 1;
    for (var i = 0; i < 255; i += 1) {
      EXP[i] = x;
      LOG[x] = i;
      x <<= 1;
      if (x & 0x100) x ^= 0x11d;
    }
    for (var j = 255; j < 512; j += 1) EXP[j] = EXP[j - 255];
  })();

  function mul(a, b) { return (a === 0 || b === 0) ? 0 : EXP[LOG[a] + LOG[b]]; }

  function generator(degree) {
    var poly = [1];
    for (var i = 0; i < degree; i += 1) {
      var next = new Array(poly.length + 1).fill(0);
      for (var j = 0; j < poly.length; j += 1) {
        next[j] ^= poly[j];
        next[j + 1] ^= mul(poly[j], EXP[i]);
      }
      poly = next;
    }
    return poly;
  }

  function ecCodewords(block, count) {
    var gen = generator(count);
    var buf = block.concat(new Array(count).fill(0));
    for (var i = 0; i < block.length; i += 1) {
      var coef = buf[i];
      if (!coef) continue;
      for (var j = 1; j < gen.length; j += 1) buf[i + j] ^= mul(gen[j], coef);
    }
    return buf.slice(block.length);
  }

  function pickVersion(byteLen) {
    for (var v = 1; v <= 6; v += 1) if (byteLen <= DATA_CODEWORDS[v] - 2) return v;
    return 0;
  }

  function payloadBytes(text, version) {
    var bytes = Array.from(new TextEncoder().encode(String(text)));
    var out = [];
    var countBits = version <= 9 ? 8 : 16;
    pushBits(out, 0x4, 4);
    pushBits(out, bytes.length, countBits);
    bytes.forEach(function (b) { pushBits(out, b, 8); });
    var capBits = DATA_CODEWORDS[version] * 8;
    var term = Math.min(4, capBits - out.length);
    pushBits(out, 0, term);
    while (out.length % 8 !== 0) out.push(0);
    var words = [];
    for (var i = 0; i < out.length; i += 8) {
      var v = 0;
      for (var j = 0; j < 8; j += 1) v = (v << 1) | out[i + j];
      words.push(v);
    }
    var padSeq = [0xec, 0x11];
    var k = 0;
    while (words.length < DATA_CODEWORDS[version]) { words.push(padSeq[k % 2]); k += 1; }
    return words;
  }

  function pushBits(arr, value, len) {
    for (var i = len - 1; i >= 0; i -= 1) arr.push((value >> i) & 1);
  }

  function interleave(version, data) {
    var n = BLOCKS[version];
    var eccLen = ECC_PER_BLOCK[version];
    var groups = [];
    for (var b = 0; b < n; b += 1) {
      var chunk = data.slice(b * (data.length / n), (b + 1) * (data.length / n));
      groups.push({ data: chunk, ec: ecCodewords(chunk, eccLen) });
    }
    var out = [];
    for (var i = 0; i < groups[0].data.length; i += 1) {
      for (var g = 0; g < n; g += 1) out.push(groups[g].data[i]);
    }
    for (var e = 0; e < eccLen; e += 1) {
      for (var h = 0; h < n; h += 1) out.push(groups[h].ec[e]);
    }
    return out;
  }

  function bch15(data) {
    var v = data << 10;
    while (bits15(v) - bits15(0x537) >= 0) v ^= 0x537 << (bits15(v) - bits15(0x537));
    return ((data << 10) | v) ^ 0x5412;
  }

  function bits15(n) {
    var d = 0;
    while (n !== 0) { d += 1; n >>>= 1; }
    return d;
  }

  var MASKS = [
    function (r, c) { return (r + c) % 2 === 0; },
    function (r) { return r % 2 === 0; },
    function (r, c) { return c % 3 === 0; },
    function (r, c) { return (r + c) % 3 === 0; },
    function (r, c) { return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0; },
    function (r, c) { return ((r * c) % 2) + ((r * c) % 3) === 0; },
    function (r, c) { return (((r * c) % 2) + ((r * c) % 3)) % 2 === 0; },
    function (r, c) { return (((r + c) % 2) + ((r * c) % 3)) % 2 === 0; }
  ];

  function blank(size) {
    var grid = [];
    for (var r = 0; r < size; r += 1) {
      grid.push({ v: new Array(size).fill(0), f: new Array(size).fill(false) });
    }
    return grid;
  }

  function setFn(grid, r, c, v) {
    if (r < 0 || c < 0 || r >= grid.length || c >= grid.length) return;
    grid[r].v[c] = v ? 1 : 0;
    grid[r].f[c] = true;
  }

  function drawPatterns(grid, version) {
    var size = grid.length;
    for (var i = 0; i < 8; i += 1) {
      setFn(grid, 6, i, i % 2 === 0 ? 0 : 1);
      setFn(grid, i, 6, i % 2 === 0 ? 0 : 1);
      setFn(grid, 6, size - 1 - i, i % 2 === 0 ? 0 : 1);
      setFn(grid, size - 1 - i, 6, i % 2 === 0 ? 0 : 1);
    }
    /* 时序线必须贯通到两端探测区之间：只画贴边的 8 格会让中段被数据位覆盖，扫码端读不到定位基准 */
    for (var t = 8; t <= size - 9; t += 1) {
      var tv = t % 2 === 0 ? 1 : 0;
      setFn(grid, 6, t, tv);
      setFn(grid, t, 6, tv);
    }
    [[0, 0], [0, size - 7], [size - 7, 0]].forEach(function (p) {
      for (var dr = -1; dr <= 7; dr += 1) {
        for (var dc = -1; dc <= 7; dc += 1) {
          var ring = Math.max(Math.abs(dr - 3), Math.abs(dc - 3));
          setFn(grid, p[0] + dr, p[1] + dc, ring !== 2 && ring !== 4);
        }
      }
    });
    var centers = ALIGN[version];
    for (var a = 0; a < centers.length; a += 1) {
      for (var b = 0; b < centers.length; b += 1) {
        var ar = centers[a];
        var ac = centers[b];
        if (grid[ar] && grid[ar].f[ac]) continue;
        for (var r2 = -2; r2 <= 2; r2 += 1) {
          for (var c2 = -2; c2 <= 2; c2 += 1) {
            setFn(grid, ar + r2, ac + c2, Math.max(Math.abs(r2), Math.abs(c2)) !== 1);
          }
        }
      }
    }
    setFn(grid, size - 8, 8, 1);
  }

  function drawFormat(grid, mask) {
    var size = grid.length;
    var fmt = bch15((0x1 << 3) | mask);
    for (var i = 0; i < 15; i += 1) {
      var bit = (fmt >> i) & 1;
      if (i < 6) setFn(grid, i, 8, bit);
      else if (i < 8) setFn(grid, i + 1, 8, bit);
      else setFn(grid, size - 15 + i, 8, bit);
      if (i < 8) setFn(grid, 8, size - 1 - i, bit);
      else if (i === 8) setFn(grid, 8, 7, bit);
      else setFn(grid, 8, 14 - i, bit);
    }
    setFn(grid, size - 8, 8, 1);
  }

  function placeData(grid, codewords, mask) {
    var size = grid.length;
    var total = codewords.length * 8;
    var idx = 0;
    var up = true;
    for (var col = size - 1; col > 0; col -= 2) {
      if (col === 6) col -= 1;
      for (var step = 0; step < size; step += 1) {
        var row = up ? size - 1 - step : step;
        for (var c = col; c > col - 2; c -= 1) {
          if (grid[row].f[c]) continue;
          var bit = 0;
          if (idx < total) bit = (codewords[idx >> 3] >> (7 - (idx & 7))) & 1;
          grid[row].v[c] = bit ^ (MASKS[mask](row, c) ? 1 : 0);
          idx += 1;
        }
      }
      up = !up;
    }
  }

  function penalty(grid) {
    var size = grid.length;
    var score = 0;
    for (var r = 0; r < size; r += 1) {
      var run = 1;
      for (var c = 1; c < size; c += 1) {
        if (grid[r].v[c] === grid[r].v[c - 1]) run += 1;
        else { if (run >= 5) score += run - 2; run = 1; }
      }
      if (run >= 5) score += run - 2;
    }
    for (var c2 = 0; c2 < size; c2 += 1) {
      var run2 = 1;
      for (var r2 = 1; r2 < size; r2 += 1) {
        if (grid[r2].v[c2] === grid[r2 - 1].v[c2]) run2 += 1;
        else { if (run2 >= 5) score += run2 - 2; run2 = 1; }
      }
      if (run2 >= 5) score += run2 - 2;
    }
    for (var y = 0; y < size - 1; y += 1) {
      for (var x = 0; x < size - 1; x += 1) {
        var a = grid[y].v[x];
        if (a === grid[y].v[x + 1] && a === grid[y + 1].v[x] && a === grid[y + 1].v[x + 1]) score += 3;
      }
    }
    var dark = 0;
    for (var yy = 0; yy < size; yy += 1) {
      for (var xx = 0; xx < size; xx += 1) dark += grid[yy].v[xx];
    }
    var ratio = (dark * 100) / (size * size);
    score += Math.floor(Math.abs(ratio - 50) / 5) * 10;
    return score;
  }

  function build(text) {
    var bytes = Array.from(new TextEncoder().encode(String(text)));
    if (bytes.length > MAX_BYTES) return { ok: false, reason: 'too-long' };
    var version = pickVersion(bytes.length);
    var data = payloadBytes(text, version);
    var codewords = interleave(version, data);
    var size = version * 4 + 17;
    var best = null;
    for (var mask = 0; mask < 8; mask += 1) {
      var grid = blank(size);
      drawPatterns(grid, version);
      drawFormat(grid, mask);
      placeData(grid, codewords, mask);
      var p = penalty(grid);
      if (!best || p < best.p) best = { grid: grid, p: p, mask: mask };
    }
    return { ok: true, grid: best.grid, size: size, version: version, mask: best.mask };
  }

  function svgOf(grid, size, scale) {
    var unit = scale || 6;
    var ns = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 ' + (size + 2) * unit + ' ' + (size + 2) * unit);
    svg.setAttribute('width', String(180));
    svg.setAttribute('height', String(180));
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', '二维码图形');
    var bg = document.createElementNS(ns, 'rect');
    bg.setAttribute('x', '0');
    bg.setAttribute('y', '0');
    bg.setAttribute('width', String((size + 2) * unit));
    bg.setAttribute('height', String((size + 2) * unit));
    bg.setAttribute('fill', '#ffffff');
    svg.appendChild(bg);
    var path = document.createElementNS(ns, 'path');
    var parts = [];
    for (var r = 0; r < size; r += 1) {
      for (var c = 0; c < size; c += 1) {
        if (grid[r].v[c]) parts.push('M' + ((c + 1) * unit) + ' ' + ((r + 1) * unit) + 'h' + unit + 'v' + unit + 'h-' + unit + 'z');
      }
    }
    path.setAttribute('d', parts.join(''));
    path.setAttribute('fill', '#000000');
    path.setAttribute('shape-rendering', 'crispEdges');
    svg.appendChild(path);
    return svg;
  }

  ui.comp.qr = function (text) {
    var built = build(text);
    if (!built.ok) return null;
    return svgOf(built.grid, built.size, 6);
  };

  ui.comp.qr.maxBytes = MAX_BYTES;
  ui.comp.qr.svg = function (text) {
    var built = build(text);
    if (!built.ok) return { ok: false, reason: built.reason };
    return { ok: true, svg: svgOf(built.grid, built.size, 6), size: built.size, version: built.version };
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);

(function (root) {
  'use strict';

  /* Keccak-f[1600] 与 SHA-3（FIPS 202）。域分隔字节 0x06，状态按 64 位小端 lane 吸收与输出。 */

  var RC = [
    0x0000000000000001n, 0x0000000000008082n, 0x800000000000808an, 0x8000000080008000n,
    0x000000000000808bn, 0x0000000080000001n, 0x8000000080008081n, 0x8000000000008009n,
    0x000000000000008an, 0x0000000000000088n, 0x0000000080008009n, 0x000000008000000an,
    0x000000008000808bn, 0x800000000000008bn, 0x8000000000008089n, 0x8000000000008003n,
    0x8000000000008002n, 0x8000000000000080n, 0x000000000000800an, 0x800000008000000an,
    0x8000000080008081n, 0x8000000000008080n, 0x0000000080000001n, 0x8000000080008008n
  ];

  var ROT = [
    0, 1, 62, 28, 27,
    36, 44, 6, 55, 20,
    3, 10, 43, 25, 39,
    41, 45, 15, 21, 8,
    18, 2, 61, 56, 14
  ];

  var M64 = (1n << 64n) - 1n;

  function rotl(x, n) {
    if (n === 0) return x;
    var b = BigInt(n);
    return ((x << b) | (x >> (64n - b))) & M64;
  }

  function keccakF(A) {
    var C = new Array(5), D = new Array(5), B = new Array(25), i, x, y, r;
    for (r = 0; r < 24; r++) {
      for (x = 0; x < 5; x++) C[x] = A[x] ^ A[x + 5] ^ A[x + 10] ^ A[x + 15] ^ A[x + 20];
      for (x = 0; x < 5; x++) D[x] = C[(x + 4) % 5] ^ rotl(C[(x + 1) % 5], 1);
      for (i = 0; i < 25; i++) A[i] = A[i] ^ D[i % 5];
      for (x = 0; x < 5; x++) {
        for (y = 0; y < 5; y++) B[y + 5 * ((2 * x + 3 * y) % 5)] = rotl(A[x + 5 * y], ROT[x + 5 * y]);
      }
      for (x = 0; x < 5; x++) {
        for (y = 0; y < 5; y++) {
          A[x + 5 * y] = B[x + 5 * y] ^ (~B[(x + 1) % 5 + 5 * y] & M64 & B[(x + 2) % 5 + 5 * y]);
        }
      }
      A[0] = A[0] ^ RC[r];
    }
    return A;
  }

  function absorbBlock(A, data, off, rate) {
    var lanes = rate / 8, i, k;
    for (i = 0; i < lanes; i++) {
      var v = 0n;
      for (k = 0; k < 8; k++) v |= BigInt(data[off + i * 8 + k]) << BigInt(8 * k);
      A[i] = A[i] ^ v;
    }
    return keccakF(A);
  }

  /* 尾部拼成整块：末尾字节同时叠加 0x06 与 0x80，rem = rate-1 时两者落在同一字节 */
  function padBlock(tailBytes, rate) {
    var block = new Uint8Array(rate);
    var rem = tailBytes.length;
    block.set(tailBytes, 0);
    block[rem] = block[rem] ^ 0x06;
    block[rate - 1] = block[rate - 1] ^ 0x80;
    return block;
  }

  function keccakHash(input, bits) {
    var bytes = toBytes(input);
    var rate = (1600 - 2 * bits) / 8;
    var A = new Array(25), i;
    for (i = 0; i < 25; i++) A[i] = 0n;
    var full = Math.floor(bytes.length / rate);
    for (i = 0; i < full; i++) A = absorbBlock(A, bytes, i * rate, rate);
    A = absorbBlock(A, padBlock(bytes.subarray(full * rate), rate), 0, rate);
    var outLen = bits / 8;
    var out = new Uint8Array(outLen), got = 0;
    while (got < outLen) {
      var take = Math.min(rate, outLen - got), k, j;
      for (k = 0; k < take; k += 8) {
        var lane = A[k / 8];
        for (j = 0; j < 8 && k + j < take; j++) out[got + k + j] = Number((lane >> BigInt(8 * j)) & 0xffn);
      }
      got += take;
      if (got < outLen) A = keccakF(A);
    }
    return out;
  }

  function toBytes(v) {
    if (v instanceof Uint8Array) return v;
    if (v instanceof ArrayBuffer) return new Uint8Array(v);
    if (v && v.buffer instanceof ArrayBuffer) {
      return new Uint8Array(v.buffer, v.byteOffset || 0, v.length != null ? v.length : v.byteLength);
    }
    if (typeof v === 'string') return new TextEncoder().encode(v);
    if (Array.isArray(v)) return new Uint8Array(v);
    return new Uint8Array(0);
  }

  function sha3_256(input) { return keccakHash(input, 256); }
  function sha3_512(input) { return keccakHash(input, 512); }

  function keccakState() {
    var A = new Array(25), i;
    for (i = 0; i < 25; i++) A[i] = 0n;
    return A;
  }

  var api = {
    keccakF: keccakF,
    keccakState: keccakState,
    absorbBlock: absorbBlock,
    padBlock: padBlock,
    keccakHash: keccakHash,
    sha3_256: sha3_256,
    sha3_512: sha3_512
  };

  root.SHT = root.SHT || {};
  root.SHT.keccak = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);

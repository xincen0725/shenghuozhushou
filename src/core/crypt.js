/* crypt.js — 密钥派生 / 口令哈希 / 对称与公钥加解密 / 一次性口令
   标准：RFC 8018 (PBKDF2)、EksBlowfish 口令哈希、NIST SP 800-38D (AES-GCM)、
        RFC 8017 (RSA PKCS#1 v1.5)、RFC 6238 (TOTP)、RFC 4648 §6 (Base32)、RFC 2104 (HMAC) */
(function (root) {
  'use strict';

  var PI_HEX =

    '243f6a8885a308d313198a2e03707344a4093822299f31d0082efa98ec4e6c89452821e638d01377be5466cf34e90c6cc0ac29b7c97c50dd3f84d5b5b54709179216d5d98979fb1bd1310ba698dfb5ac2ffd72dbd01adfb7b8e1afed6a267e96ba7c9045f12c7f9924a19947b3916cf70801f2e2858efc16636920d871574e69a458fea3f4933d7e0d95748f728eb658718bcd5882154aee7b54a41dc25a59b59c30d5392af26013c5d1b023286085f0ca417918b8db38ef8e79dcb0603a180e6c9e0e8bb01e8a3ed71577c1bd314b2778af2fda55605c60e65525f3aa55ab945748986263e81440' +
    '55ca396a2aab10b6b4cc5c341141e8cea15486af7c72e993b3ee1411636fbc2a2ba9c55d741831f6ce5c3e169b87931eafd6ba336c24cf5c7a325381289586773b8f48986b4bb9afc4bfe81b6628219361d809ccfb21a991487cac605dec8032ef845d5de98575b1dc262302eb651b8823893e81d396acc50f6d6ff383f442392e0b4482a484200469c8f04a9e1f9b5e21c66842f6e96c9a670c9c61abd388f06a51a0d2d8542f68960fa728ab5133a36eef0b6c137a3be4ba3bf0507efb2a98a1f1651d39af017666ca593e82430e888cee8619456f9fb47d84a5c33b8b5ebee06f75d885c12073' +
    '401a449f56c16aa64ed3aa62363f77061bfedf72429b023d37d0d724d00a1248db0fead349f1c09b075372c980991b7b25d479d8f6e8def7e3fe501ab6794c3b976ce0bd04c006bac1a94fb6409f60c45e5c9ec2196a246368fb6faf3e6c53b51339b2eb3b52ec6f6dfc511f9b30952ccc814544af5ebd09bee3d004de334afd660f2807192e4bb3c0cba85745c8740fd20b5f39b9d3fbdb5579c0bd1a60320ad6a100c6402c7279679f25fefb1fa3cc8ea5e9f8db3222f83c7516dffd616b152f501ec8ad0552ab323db5fafd23876053317b483e00df829e5c57bbca6f8ca01a87562edf1769db' +
    'd542a8f6287effc3ac6732c68c4f5573695b27b0bbca58c8e1ffa35db8f011a010fa3d98fd2183b84afcb56c2dd1d35b9a53e479b6f84565d28e49bc4bfb9790e1ddf2daa4cb7e3362fb1341cee4c6e8ef20cada36774c01d07e9efe2bf11fb495dbda4dae909198eaad8e716b93d5a0d08ed1d0afc725e08e3c5b2f8e7594b78ff6e2fbf2122b648888b812900df01c4fad5ea0688fc31cd1cff191b3a8c1ad2f2f2218be0e1777ea752dfe8b021fa1e5a0cc0fb56f74e818acf3d6ce89e299b4a84fe0fd13e0b77cc43b81d2ada8d9165fa2668095770593cc7314211a1477e6ad206577b5fa86' +
    'c75442f5fb9d35cfebcdaf0c7b3e89a0d6411bd3ae1e7e4900250e2d2071b35e226800bb57b8e0af2464369bf009b91e5563911d59dfa6aa78c14389d95a537f207d5ba202e5b9c5832603766295cfa911c819684e734a41b3472dca7b14a94a1b5100529a532915d60f573fbc9bc6e42b60a47681e6740008ba6fb5571be91ff296ec6b2a0dd915b6636521e7b9f9b6ff34052ec585566453b02d5da99f8fa108ba47996e85076a4b7a70e9b5b32944db75092ec4192623ad6ea6b049a7df7d9cee60b88fedb266ecaa8c71699a17ff5664526cc2b19ee1193602a575094c29a0591340e4183a3e' +
    '3f54989a5b429d656b8fe4d699f73fd6a1d29c07efe830f54d2d38e6f0255dc14cdd20868470eb266382e9c6021ecc5e09686b3f3ebaefc93c9718146b6a70a1687f358452a0e286b79c5305aa5007373e07841c7fdeae5c8e7d44ec5716f2b8b03ada37f0500c0df01c1f040200b3ffae0cf51a3cb574b225837a58dc0921bdd19113f97ca92ff69432477322f547013ae5e58137c2dadcc8b576349af3dda7a94461460fd0030eecc8c73ea4751e41e238cd993bea0e2f3280bba1183eb3314e548b384f6db9086f420d03f60a04bf2cb8129024977c795679b072bcaf89afde9a771fd9930810' +
    'b38bae12dccf3f2e5512721f2e6b7124501adde69f84cd877a5847187408da17bc9f9abce94b7d8cec7aec3adb851dfa63094366c464c3d2ef1c18473215d908dd433b3724c2ba1612a14d432a65c45150940002133ae4dd71dff89e10314e5581ac77d65f11199b043556f1d7a3c76b3c11183b5924a509f28fe6ed97f1fbfa9ebabf2c1e153c6e86e34570eae96fb1860e5e0a5a3e2ab3771fe71c4e3d06fa2965dcb999e71d0f803e89d65266c8252e4cc9789c10b36ac6150eba94e2ea78a5fc3c531e0a2df4f2f74ea7361d2b3d1939260f19c279605223a708f71312b6ebadfe6eeac31f66' +
    'e3bc4595a67bc883b17f37d1018cff28c332ddefbe6c5aa56558218568ab9802eecea50fdb2f953b2aef7dad5b6e2f841521b62829076170ecdd4775619f151013cca830eb61bd960334fe1eaa0363cfb5735c904c70a239d59e9e0bcbaade14eecc86bc60622ca79cab5cabb2f3846e648b1eaf19bdf0caa02369b9655abb5040685a323c2ab4b3319ee9d5c021b8f79b540b19875fa09995f7997e623d7da8f837889a97e32d7711ed935f166812810e358829c7e61fd696dedfa17858ba9957f584a51b2272639b83c3ff1ac24696cdb30aeb532e30548fd948e46dbc312858ebf2ef34c6ffea' +
    'fe28ed61ee7c3c735d4a14d9e864b7e342105d14203e13e045eee2b6a3aaabeadb6c4f15facb4fd0c742f442ef6abbb5654f3b1d41cd2105d81e799e86854dc7e44b476a3d816250cf62a1f25b8d2646fc8883a0c1c7b6a37f1524c369cb749247848a0b5692b285095bbf00ad19489d1462b17423820e0058428d2a0c55f5ea1dadf43e233f70613372f0928d937e41d65fecf16c223bdb7cde3759cbee74604085f2a7ce77326ea607808419f8509ee8efd85561d99735a969a7aac50c06c25a04abfc800bcadc9e447a2ec3453484fdd567050e1e9ec9db73dbd3105588cd675fda79e3674340' +
    'c5c43465713e38d83d28f89ef16dff20153e21e78fb03d4ae6e39f2bdb83adf7e93d5a68948140f7f64c261c94692934411520f77602d4f7bcf46b2ed4a20068d40824713320f46a43b7d4b7500061af1e39f62e9724454614214f74bf8b88404d95fc1d96b591af70f4ddd366a02f45bfbc09ec03bd97857fac6dd031cb850496eb27b355fd3941da2547e6abca0a9a28507825530429f40a2c86dae9b66dfb68dc1462d7486900680ec0a427a18dee4f3ffea2e887ad8cb58ce0067af4d6b6aace1e7cd3375fecce78a399406b2a4220fe9e35d9f385b9ee39d7ab3b124e8b1dc9faf74b6d1856' +
    '26a36631eae397b23a6efa74dd5b43326841e7f7ca7820fbfb0af54ed8feb397454056acba48952755533a3a20838d87fe6ba9b7d096954b55a867bca1159a58cca9296399e1db33a62a4a563f3125f95ef47e1c9029317cfdf8e80204272f7080bb155c05282ce395c11548e4c66d2248c1133fc70f86dc07f9c9ee41041f0f404779a45d886e17325f51ebd59bc0d1f2bcc18f41113564257b7834602a9c60dff8e8a31f636c1b0e12b4c202e1329eaf664fd1cad181156b2395e0333e92e13b240b62eebeb92285b2a20ee6ba0d99de720c8c2da2f728d012784595b794fd647d0862e7ccf5f0' +
    '5449a36f877d48fac39dfd27f33e8d1e0a476341992eff743a6f6eabf4f8fd37a812dc60a1ebddf8991be14cdb6e6b0dc67b55106d672c372765d43bdcd0e804f1290dc7cc00ffa3b5390f92690fed0b667b9ffbcedb7d9ca091cf0bd9155ea3bb132f88515bad247b9479bf763bd6eb37392eb3cc1159798026e297f42e312d6842ada7c66a2b3b12754ccc782ef11c6a124237b79251e706a1bbe64bfb63501a6b101811caedfa3d25bdd8e2e1c3c9444216590a121386d90cec6ed5abea2a64af674eda86a85fbebfe98864e4c3fe9dbc8057f0f7c08660787bf86003604dd1fd8346f6381fb0' +
    '7745ae04d736fccc83426b33f01eab71b08041873c005e5f77a057bebde8ae2455464299bf582e614e58f48ff2ddfda2f474ef388789bdc25366f9c3c8b38e74b475f25546fcd9b97aeb26618b1ddf84846a0e79915f95e2466e598e20b457708cd55591c902de4cb90bace1bb8205d011a862487574a99eb77f19b6e0a9dc09662d09a1c4324633e85a1f0209f0be8c4a99a0251d6efe101ab93d1d0ba5a4dfa186f20f2868f169dcb7da83573906fea1e2ce9b4fcd7f5250115e01a70683faa002b5c40de6d0279af88c27773f8641c3604c0661a806b5f0177a28c0f586e0006058aa30dc7d62' +
    '11e69ed72338ea6353c2dd94c2c21634bbcbee5690bcb6deebfc7da1ce591d766f05e4094b7c018839720a3d7c927c2486e3725f724d9db91ac15bb4d39eb8fced54557808fca5b5d83d7cd34dad0fc41e50ef5eb161e6f8a28514d96c51133c6fd5c7e756e14ec4362abfceddc6c837d79a323492638212670efa8e406000e03a39ce37d3faf5cfabc277375ac52d1b5cb0679e4fa33742d382274099bc9bbed5118e9dbf0f7315d62d1c7ec700c47bb78c1b6b21a19045b26eb1be6a366eb45748ab2fbc946e79c6a376d26549c2c8530ff8ee468dde7dd5730a1d4cd04dc62939bbdba9ba4650' +
    'ac9526e8be5ee304a1fad5f06a2d519a63ef8ce29a86ee22c089c2b843242ef6a51e03aa9cf2d0a483c061ba9be96a4d8fe51550ba645bd62826a2f9a73a3ae14ba99586ef5562e9c72fefd3f752f7da3f046f6977fa0a5980e4a91587b086019b09e6ad3b3ee593e990fd5a9e34d7972cf0b7d9022b8b5196d5ac3a017da67dd1cf3ed67c7d2d281f9f25cfadf2b89b5ad6b4725a88f54ce029ac71e019a5e647b0acfded93fa9be8d3c48d283b57ccf8d5662979132e28785f0191ed756055f7960e44e3d35e8c15056dd488f46dba03a161250564f0bdc3eb9e153c9057a297271aeca93a072a' +
    '1b3f6d9b1e6321f5f59c66fb26dcf3197533d928b155fdf5035634828aba3cbb28517711c20ad9f8abcc5167ccad925f4de817513830dc8e379d58629320f991ea7a90c2fb3e7bce5121ce64774fbe32a8b6e37ec3293d4648de53696413e680a2ae0810dd6db22469852dfd09072166b39a460a6445c0dd586cdecf1c20c8ae5bbef7dd1b588d40ccd2017f6bb4e3bbdda26a7e3a59ff453e350a44bcb4cdd572eacea8fa6484bb8d6612aebf3c6f47d29be463542f5d9eaec2771bf64e6370740e0d8de75b1357f8721671af537d5d4040cb084eb4e2cc34d2466a0115af84e1b0042895983a1d' +
    '06b89fb4ce6ea0486f3f3b823520ab82011a1d4b277227f8611560b1e7933fdcbb3a792b344525bda08839e151ce794b2f32c9b7a01fbac9e01cc87ebcc7d1f6cf0111c3a1e8aac71a908749d44fbd9ad0dadecbd50ada380339c32ac69136678df9317ce0b12b4ff79e59b743f5bb3af2d519ff27d9459cbf97222c15e6fc2a0f91fc719b941525fae59361ceb69cebc2a8645912baa8d1b6c1075ee3056a0c10d25065cb03a442e0ec6e0e1698db3b4c98a0be3278e9649f1f9532e0d392dfd3a0342b8971f21e1b0a74414ba3348cc5be7120c37632d8df359f8d9b992f2ee60b6f470fe3f11d' +
    'e54cda541edad891ce6279cfcd3e7e6f1618b166fd2c1d05848fd2c5f6fb2299f523f357a632762393a8353156cccd02acf081625a75ebb56e16369788d273ccde96629281b949d04c50901b71c65614e6c6c7bd327a140a45e1d006c3f27b9ac9aa53fd62a80f00bb25bfe235bdd2f671126905b2040222b6cbcf7ccd769c2b53113ec01640e3d338abbd602547adf0ba38209cf746ce7677afa1c52075606085cbfe4e8ae88dd87aaaf9b04cf9aa7e1948c25c02fb8a8c01c36ae4d6ebe1f990d4f869a65cdea03f09252dc208e69fb74e6132ce77e25b578fdfe33ac372e6';

  var B32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  var BC_B64 = './ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  var MAGIC_TEXT = 'OrpheanBeholderScryDoubt';
  var BC_MAX_KEY = 72;

  var B32_REV = (function () {
    var r = {}, i;
    for (i = 0; i < B32_ALPHABET.length; i++) r[B32_ALPHABET.charAt(i)] = i;
    return r;
  })();

  var BC_REV = (function () {
    var r = {}, i;
    for (i = 0; i < BC_B64.length; i++) r[BC_B64.charAt(i)] = i;
    return r;
  })();

  /* ---------- 字节工具 ---------- */

  function toU8(x) {
    if (x instanceof Uint8Array) return x;
    if (typeof x === 'string') return utf8Encode(x);
    if (x instanceof ArrayBuffer) return new Uint8Array(x);
    if (x && x.buffer instanceof ArrayBuffer) return new Uint8Array(x.buffer, x.byteOffset || 0, x.byteLength);
    if (x && typeof x.length === 'number') return new Uint8Array(x);
    return new Uint8Array(0);
  }

  function utf8Encode(input) {
    var s = String(input == null ? '' : input), out = [], i = 0, n = s.length;
    while (i < n) {
      var c = s.charCodeAt(i++);
      if (c >= 0xd800 && c <= 0xdbff && i < n) {
        var c2 = s.charCodeAt(i);
        if (c2 >= 0xdc00 && c2 <= 0xdfff) { c = 0x10000 + ((c - 0xd800) << 10) + (c2 - 0xdc00); i++; }
      }
      if (c < 0x80) out.push(c);
      else if (c < 0x800) out.push(0xc0 | (c >> 6), 0x80 | (c & 63));
      else if (c < 0x10000) out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
      else out.push(0xf0 | (c >> 18), 0x80 | ((c >> 12) & 63), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
    }
    return new Uint8Array(out);
  }

  function utf8Decode(bytes) {
    var b = toU8(bytes), out = [], i = 0, n = b.length;
    while (i < n) {
      var c = b[i++];
      if (c < 0x80) { out.push(c); continue; }
      var need = c >= 0xf0 ? 3 : c >= 0xe0 ? 2 : c >= 0xc0 ? 1 : -1;
      if (need < 0) { out.push(0xfffd); continue; }
      var cp = c & (need === 3 ? 7 : need === 2 ? 15 : need === 1 ? 31 : 0);
      if (i + need > n) { out.push(0xfffd); break; }
      for (var k = 0; k < need; k++) cp = (cp << 6) | (b[i + k] & 63);
      i += need;
      out.push(cp);
    }
    var s = '', chunk = [];
    for (i = 0; i < out.length; i++) {
      var cp2 = out[i];
      if (cp2 > 0xffff) {
        cp2 -= 0x10000;
        chunk.push(0xd800 + (cp2 >> 10), 0xdc00 + (cp2 & 0x3ff));
      } else chunk.push(cp2);
      if (chunk.length > 2048) { s += String.fromCharCode.apply(null, chunk); chunk = []; }
    }
    return s + String.fromCharCode.apply(null, chunk);
  }

  var B64_STD = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

  function bytesToB64(bytes) {
    var b = toU8(bytes), out = '', i, c1, c2, c3;
    for (i = 0; i < b.length; i += 3) {
      c1 = b[i];
      c2 = i + 1 < b.length ? b[i + 1] : 0;
      c3 = i + 2 < b.length ? b[i + 2] : 0;
      out += B64_STD.charAt(c1 >> 2) + B64_STD.charAt(((c1 & 3) << 4) | (c2 >> 4));
      out += i + 1 < b.length ? B64_STD.charAt(((c2 & 15) << 2) | (c3 >> 6)) : '=';
      out += i + 2 < b.length ? B64_STD.charAt(c3 & 63) : '=';
    }
    return out;
  }

  function b64ToBytes(str) {
    var s = String(str == null ? '' : str).replace(/[\s]/g, '').replace(/-/g, '+').replace(/_/g, '/');
    if (s.length % 4 === 1) return null;
    var pad = (4 - (s.length % 4)) % 4, i;
    s += new Array(pad + 1).join('=');
    if (!/^[A-Za-z0-9+/]*={0,2}$/.test(s)) return null;
    var out = [], acc = 0, bits = 0;
    for (i = 0; i < s.length; i++) {
      var ch = s.charAt(i);
      if (ch === '=') break;
      var v = B64_STD.indexOf(ch);
      if (v < 0) return null;
      acc = (acc << 6) | v;
      bits += 6;
      if (bits >= 8) { bits -= 8; out.push((acc >> bits) & 0xff); }
    }
    return new Uint8Array(out);
  }

  function concatBytes(a, b) {
    var x = toU8(a), y = toU8(b), out = new Uint8Array(x.length + y.length);
    out.set(x, 0);
    out.set(y, x.length);
    return out;
  }

  function hexOf(bytes) {
    var b = toU8(bytes), s = '', i;
    for (i = 0; i < b.length; i++) s += (b[i] < 16 ? '0' : '') + b[i].toString(16);
    return s;
  }

  function getCrypto() {
    if (typeof globalThis !== 'undefined' && globalThis.crypto && globalThis.crypto.getRandomValues) return globalThis.crypto;
    try {
      if (typeof require === 'function') {
        var n = require('node:crypto');
        if (n && n.webcrypto && n.webcrypto.getRandomValues) return n.webcrypto;
      }
    } catch (e) { /* 无 node 内置模块 */ }
    return null;
  }

  function randomBytes(n) {
    var c = getCrypto(), out = new Uint8Array(n);
    if (c && c.getRandomValues) { c.getRandomValues(out); return out; }
    return null;
  }

  function getSubtle() {
    var c = getCrypto();
    return c && c.subtle ? c.subtle : null;
  }

  /* ---------- Base32 (RFC 4648) ---------- */

  function base32Encode(input) {
    var b = toU8(input), out = '', acc = 0, bits = 0, i;
    for (i = 0; i < b.length; i++) {
      acc = (acc << 8) | b[i];
      bits += 8;
      while (bits >= 5) { bits -= 5; out += B32_ALPHABET.charAt((acc >> bits) & 31); }
    }
    if (bits > 0) out += B32_ALPHABET.charAt((acc << (5 - bits)) & 31);
    while (out.length % 8 !== 0) out += '=';
    return out;
  }

  function base32Decode(s) {
    var t = String(s == null ? '' : s).replace(/[\s=]/g, '').toUpperCase();
    if (!t.length) return null;
    var out = [], acc = 0, bits = 0, i;
    for (i = 0; i < t.length; i++) {
      var v = B32_REV[t.charAt(i)];
      if (v === undefined) return null;
      acc = (acc << 5) | v;
      bits += 5;
      if (bits >= 8) { bits -= 8; out.push((acc >> bits) & 0xff); }
    }
    return new Uint8Array(out);
  }

  /* ---------- HMAC (RFC 2104) / TOTP (RFC 6238) ---------- */

  function hashCoreApi() {
    if (root.SHT && root.SHT.hashCore) return root.SHT.hashCore;
    try {
      if (typeof require === 'function') return require('./hash-core.js');
    } catch (e) { /* 忽略：调用方降级 */ }
    return null;
  }

  var HMAC_ALGO = { 'SHA-1': { fn: 'sha1', block: 64 }, 'SHA-256': { fn: 'sha256', block: 64 }, 'SHA-512': { fn: 'sha512', block: 128 } };

  function normHmacAlgo(algo) {
    var a = String(algo || 'SHA-256').toUpperCase().replace(/[^0-9A-Z]/g, '');
    if (a === 'SHA1') return 'SHA-1';
    if (a === 'SHA256') return 'SHA-256';
    if (a === 'SHA512') return 'SHA-512';
    return null;
  }

  function hmacBytes(key, msg, algo) {
    var spec = HMAC_ALGO[algo], hc = hashCoreApi();
    if (!spec || !hc) return null;
    var hashFn = hc[spec.fn];
    if (typeof hashFn !== 'function') return null;
    var k = toU8(key), bs = spec.block, i;
    if (k.length > bs) k = toU8(hashFn(k));
    var ipad = new Uint8Array(bs), opad = new Uint8Array(bs);
    for (i = 0; i < bs; i++) {
      var kb = i < k.length ? k[i] : 0;
      ipad[i] = kb ^ 0x36;
      opad[i] = kb ^ 0x5c;
    }
    var inner = toU8(hashFn(concatBytes(ipad, msg)));
    return toU8(hashFn(concatBytes(opad, inner)));
  }

  function counterBytes(counter) {
    var out = new Uint8Array(8), c = Math.floor(counter), i;
    for (i = 7; i >= 0; i--) { out[i] = c % 256; c = Math.floor(c / 256); }
    return out;
  }

  function totp(secretBase32, opts) {
    var o = opts || {};
    var key = base32Decode(secretBase32);
    if (!key) return { ok: false, reason: 'bad-secret' };
    if (!key.length) return { ok: false, reason: 'bad-secret' };
    var algo = normHmacAlgo(o.algo || 'SHA-1');
    if (!algo) return { ok: false, reason: 'bad-algo' };
    var digits = o.digits === undefined ? 6 : Math.floor(o.digits);
    if (!(digits >= 1 && digits <= 10)) return { ok: false, reason: 'bad-digits' };
    var period = o.period === undefined ? 30 : Math.floor(o.period);
    if (!(period > 0)) return { ok: false, reason: 'bad-period' };
    var t = typeof o.t === 'number' && isFinite(o.t) ? o.t : Date.now();
    var secs = Math.floor(t / 1000);
    var counter = Math.floor(secs / period);
    var mac = hmacBytes(key, counterBytes(counter), algo);
    if (!mac || mac.length < 20) return { ok: false, reason: 'hash-core-missing' };
    var off = mac[mac.length - 1] & 0x0f;
    var bin = ((mac[off] & 0x7f) * 0x1000000) + (mac[off + 1] << 16) + (mac[off + 2] << 8) + mac[off + 3];
    var mod = Math.pow(10, digits);
    var code = String(bin % mod);
    while (code.length < digits) code = '0' + code;
    return { ok: true, code: code, remaining: period - (secs % period), counter: counter };
  }

  var OTPAUTH_ALGO = { 'SHA-1': 'SHA1', 'SHA-256': 'SHA256', 'SHA-512': 'SHA512' };

  function otpauthUri(secret, issuer, account, opts) {
    var sec = String(secret == null ? '' : secret).replace(/[\s=]/g, '').toUpperCase();
    var iss = String(issuer == null ? '' : issuer).trim();
    var acc = String(account == null ? '' : account).trim();
    var o = opts || {};
    var algo = OTPAUTH_ALGO[normHmacAlgo(o.algo || 'SHA-1')] || 'SHA1';
    var digits = o.digits === undefined ? 6 : Math.floor(o.digits);
    if (!(digits >= 1 && digits <= 10)) digits = 6;
    var period = o.period === undefined ? 30 : Math.floor(o.period);
    if (!(period > 0)) period = 30;
    var label = (iss ? encodeURIComponent(iss) + ':' : '') + encodeURIComponent(acc || 'account');
    var q = ['secret=' + encodeURIComponent(sec), 'algorithm=' + algo, 'digits=' + digits, 'period=' + period];
    if (iss) q.push('issuer=' + encodeURIComponent(iss));
    return 'otpauth://totp/' + label + '?' + q.join('&');
  }

  /* ---------- PBKDF2 (RFC 8018) via SubtleCrypto ---------- */

  function subtleFail(reason) {
    return { ok: false, reason: reason || 'subtle-unavailable' };
  }

  async function pbkdf2(pass, salt, iterations, hash, bits) {
    var subtle = getSubtle();
    if (!subtle) return subtleFail();
    var name = normHmacAlgo(hash || 'SHA-256');
    if (!name) return { ok: false, reason: 'bad-hash' };
    var iter = iterations === undefined ? 200000 : Number(iterations);
    if (!Number.isInteger(iter) || !(iter >= 1)) return { ok: false, reason: 'bad-iterations' };
    var len = bits === undefined ? 256 : Math.floor(bits);
    if (!(len >= 8 && len <= 4096 && len % 8 === 0)) return { ok: false, reason: 'bad-bits' };
    try {
      var base = await subtle.importKey('raw', toU8(utf8Encode(pass)), 'PBKDF2', false, ['deriveBits']);
      var outBuf = await subtle.deriveBits({ name: 'PBKDF2', salt: toU8(typeof salt === 'string' ? utf8Encode(salt) : salt), iterations: iter, hash: name }, base, len);
      var out = new Uint8Array(outBuf);
      return { ok: true, hex: hexOf(out), base64: bytesToB64(out) };
    } catch (e) {
      return { ok: false, reason: 'derive-failed' };
    }
  }

  async function deriveKey(pass, salt, opts) {
    var o = opts || {};
    var res = await pbkdf2(pass, salt, o.iterations, o.hash || 'SHA-256', o.bits || 256);
    if (!res.ok) return null;
    var out = new Uint8Array(res.hex.length / 2), i;
    for (i = 0; i < out.length; i++) out[i] = parseInt(res.hex.substr(i * 2, 2), 16);
    return out;
  }

  /* ---------- AES-GCM (NIST SP 800-38D) ---------- */

  var SALT_LEN = 16, IV_LEN = 12;
  /* 负载格式：salt(16) + iv(12) + [标记 1B 0x1A + 迭代数 4B 大端] + 密文
     旧格式无标记段，按默认 200000 解。标记值避开 salt/iv 首字节不可控性：放在固定偏移。 */
  var ITER_MARK = 0x1a, ITER_LEN = 5;

  async function aesGcmEncrypt(text, pass, opts) {
    var subtle = getSubtle();
    if (!subtle) return subtleFail();
    var o = opts || {};
    var iter = o.iterations === undefined ? 200000 : Number(o.iterations);
    if (!Number.isInteger(iter) || !(iter >= 1 && iter <= 0xffffffff)) return { ok: false, reason: 'bad-iterations' };
    var salt = randomBytes(SALT_LEN);
    if (!salt) return { ok: false, reason: 'random-unavailable' };
    var keyBytes = await deriveKey(pass, salt, { iterations: iter });
    if (!keyBytes) return subtleFail();
    try {
      var iv = randomBytes(IV_LEN);
      var key = await subtle.importKey('raw', keyBytes, 'AES-GCM', false, ['encrypt']);
      var ct = new Uint8Array(await subtle.encrypt({ name: 'AES-GCM', iv: iv, tagLength: 128 }, key, toU8(utf8Encode(text))));
      var iterBytes = new Uint8Array(ITER_LEN);
      iterBytes[0] = ITER_MARK;
      iterBytes[1] = (iter >>> 24) & 0xff;
      iterBytes[2] = (iter >>> 16) & 0xff;
      iterBytes[3] = (iter >>> 8) & 0xff;
      iterBytes[4] = iter & 0xff;
      return { ok: true, payload: bytesToB64(concatBytes(concatBytes(concatBytes(salt, iv), iterBytes), ct)) };
    } catch (e) {
      return { ok: false, reason: 'encrypt-failed' };
    }
  }

  async function aesGcmDecrypt(payload, pass) {
    var subtle = getSubtle();
    if (!subtle) return subtleFail();
    var raw = b64ToBytes(payload);
    if (!raw || raw.length < SALT_LEN + IV_LEN + 16) return { ok: false, text: '', error: 'bad-payload' };
    var salt = raw.subarray(0, SALT_LEN);
    var iv = raw.subarray(SALT_LEN, SALT_LEN + IV_LEN);
    var head = SALT_LEN + IV_LEN;
    var attempts = [{ iterations: 200000, offset: head }];
    /* 新格式：固定偏移处有标记 0x1A + 4B 迭代数。旧格式该偏移是密文首字节，
       约 1/256 概率同为 0x1A，后 4 字节也可能是任意整数，所以不能仅凭标记直接派生：
       合理迭代数先试新格式、再回退旧格式；异常大数则先试旧格式，避免误判导致超长派生。 */
    var markedIter = null;
    if (raw.length > head + ITER_LEN && raw[head] === ITER_MARK) {
      var n = ((raw[head + 1] << 24) | (raw[head + 2] << 16) | (raw[head + 3] << 8) | raw[head + 4]) >>> 0;
      if (n >= 1 && n <= 0xffffffff) markedIter = n;
    }
    if (markedIter !== null) {
      var marked = { iterations: markedIter, offset: head + ITER_LEN };
      if (markedIter <= 1000000) attempts.unshift(marked);
      else attempts.push(marked);
    }
    for (var ai = 0; ai < attempts.length; ai += 1) {
      var attempt = attempts[ai];
      var ct = raw.subarray(attempt.offset);
      if (ct.length < 16) continue;
      var keyBytes = await deriveKey(pass, salt, { iterations: attempt.iterations });
      if (!keyBytes) return subtleFail();
      try {
        var key = await subtle.importKey('raw', keyBytes, 'AES-GCM', false, ['decrypt']);
        var pt = new Uint8Array(await subtle.decrypt({ name: 'AES-GCM', iv: iv, tagLength: 128 }, key, ct));
        return { ok: true, text: utf8Decode(pt) };
      } catch (e) { /* 尝试下一种负载格式 */ }
    }
    return { ok: false, text: '', error: 'auth-failed' };
  }

  /* ---------- Blowfish / EksBlowfish 核心 ---------- */

  function piWords() {
    var out = new Uint32Array(1042), i;
    for (i = 0; i < 1042; i++) out[i] = parseInt(PI_HEX.substr(i * 8, 8), 16) >>> 0;
    return out;
  }

  var PI_WORDS = piWords();

  function freshState() {
    var st = { P: new Uint32Array(18), S: new Uint32Array(1024) };
    st.P.set(PI_WORDS.subarray(0, 18));
    st.S.set(PI_WORDS.subarray(18, 1042));
    return st;
  }

  function fx(S, x) {
    var t = (S[x >>> 24] + S[256 + ((x >>> 16) & 0xff)]) >>> 0;
    t = (t ^ S[512 + ((x >>> 8) & 0xff)]) >>> 0;
    return (t + S[768 + (x & 0xff)]) >>> 0;
  }

  /* 16 轮 Feistel：每轮先 xL ^= P[i]，再 xR ^= F(xL)，然后交换两半；
     轮末撤销最后一次交换，再分别与 P[16]、P[17] 异或作输出白化 */
  function encipher(st, buf) {
    var P = st.P, S = st.S, l = buf[0] >>> 0, r = buf[1] >>> 0, t, i;
    for (i = 0; i < 16; i++) {
      l = (l ^ P[i]) >>> 0;
      r = (r ^ fx(S, l)) >>> 0;
      t = l;
      l = r;
      r = t;
    }
    t = l;
    l = r;
    r = t;
    r = (r ^ P[16]) >>> 0;
    l = (l ^ P[17]) >>> 0;
    buf[0] = l;
    buf[1] = r;
  }

  function streamWord(bytes, cursor) {
    var i = cursor[0], temp = 0, j, n = bytes.length;
    for (j = 0; j < 4; j++) {
      temp = ((temp << 8) | bytes[i]) >>> 0;
      i++;
      if (i >= n) i = 0;
    }
    cursor[0] = i;
    return temp;
  }

  function xorP(st, keyBytes) {
    var cursor = [0], i;
    for (i = 0; i < 18; i++) st.P[i] = (st.P[i] ^ streamWord(keyBytes, cursor)) >>> 0;
  }

  /* 迭代密钥扩展：P/S 全量重写，数据源为给定字节串（口令或盐） */
  function expand0(st, dataBytes) {
    var buf = new Uint32Array(2), i, k;
    if (!dataBytes.length) return;
    xorP(st, dataBytes);
    buf[0] = 0;
    buf[1] = 0;
    for (i = 0; i < 18; i += 2) {
      encipher(st, buf);
      st.P[i] = buf[0];
      st.P[i + 1] = buf[1];
    }
    for (k = 0; k < 1024; k += 2) {
      encipher(st, buf);
      st.S[k] = buf[0];
      st.S[k + 1] = buf[1];
    }
  }

  /* 带盐扩展（EksBlowfish 盐化调度）：P 先与口令字节流异或，盐流与 encipher 输入异或
     （bcryptjs _ekskey 语义：lr ^= 盐词后过 Feistel，输出直接写 P/S），buf 跨步携带 */
  function expandS(st, saltBytes, keyBytes) {
    var cursor = [0], buf = new Uint32Array(2), i, k;
    xorP(st, keyBytes);
    cursor[0] = 0;
    for (i = 0; i < 18; i += 2) {
      buf[0] = (buf[0] ^ streamWord(saltBytes, cursor)) >>> 0;
      buf[1] = (buf[1] ^ streamWord(saltBytes, cursor)) >>> 0;
      encipher(st, buf);
      st.P[i] = buf[0];
      st.P[i + 1] = buf[1];
    }
    for (k = 0; k < 1024; k += 2) {
      buf[0] = (buf[0] ^ streamWord(saltBytes, cursor)) >>> 0;
      buf[1] = (buf[1] ^ streamWord(saltBytes, cursor)) >>> 0;
      encipher(st, buf);
      st.S[k] = buf[0];
      st.S[k + 1] = buf[1];
    }
  }

  /* ---------- 口令哈希（EksBlowfish，$2b$ 格式） ---------- */

  function bcB64Encode(bytes, len) {
    var out = '', i = 0, c1, c2;
    while (i < len) {
      c1 = bytes[i++];
      out += BC_B64.charAt(c1 >> 2);
      c1 = (c1 & 0x03) << 4;
      if (i >= len) { out += BC_B64.charAt(c1); break; }
      c2 = bytes[i++];
      out += BC_B64.charAt(c1 | ((c2 & 0xf0) >> 4));
      c1 = (c2 & 0x0f) << 2;
      if (i >= len) { out += BC_B64.charAt(c1); break; }
      c2 = bytes[i++];
      out += BC_B64.charAt(c1 | ((c2 & 0xc0) >> 6));
      out += BC_B64.charAt(c2 & 0x3f);
    }
    return out;
  }

  function bcB64Decode(str, maxLen) {
    var out = new Uint8Array(maxLen), off = 0, c = 0, n = str.length, v1, v2, v3, v4;
    while (off < n && c < maxLen) {
      v1 = BC_REV[str.charAt(off++)];
      v2 = BC_REV[str.charAt(off++)];
      if (v1 === undefined || v2 === undefined) return null;
      out[c++] = ((v1 << 2) | ((v2 & 0x30) >> 4)) & 0xff;
      if (c >= maxLen || off >= n) break;
      v3 = BC_REV[str.charAt(off++)];
      if (v3 === undefined) return null;
      out[c++] = (((v2 & 0x0f) << 4) | ((v3 & 0x3c) >> 2)) & 0xff;
      if (c >= maxLen || off >= n) break;
      v4 = BC_REV[str.charAt(off++)];
      if (v4 === undefined) return null;
      out[c++] = (((v3 & 0x03) << 6) | v4) & 0xff;
    }
    return c === maxLen ? out : null;
  }

  function magicBlock() {
    var m = utf8Encode(MAGIC_TEXT), out = new Uint8Array(24);
    out.set(m.subarray(0, 24));
    return out;
  }

  function bcryptCompute(pwBytes, saltBytes, cost) {
    /* 口令按 72 字节截断：不足 72B 补 NUL；≥72B 时前 72B 即全部有效输入（标准丢弃 NUL） */
    var key = pwBytes.length < BC_MAX_KEY
      ? new Uint8Array(pwBytes.length + 1)
      : new Uint8Array(BC_MAX_KEY);
    key.set(pwBytes.subarray(0, key.length));
    var st = freshState();
    /* EksBlowfish：先一次盐化调度，随后 2^cost 轮 [普通调度(key), 普通调度(salt)]；
       盐化只发生在首步 _ekskey，循环内两次都是无盐调度（bcryptjs _key 语义） */
    expandS(st, saltBytes, key);
    var rounds = Math.pow(2, cost), i, buf = new Uint32Array(2), out = new Uint8Array(24);
    for (i = 0; i < rounds; i++) {
      expand0(st, key);
      expand0(st, saltBytes);
    }
    var ct = magicBlock();
    for (i = 0; i < 24; i += 8) {
      buf[0] = ((ct[i] << 24) | (ct[i + 1] << 16) | (ct[i + 2] << 8) | ct[i + 3]) >>> 0;
      buf[1] = ((ct[i + 4] << 24) | (ct[i + 5] << 16) | (ct[i + 6] << 8) | ct[i + 7]) >>> 0;
      for (var r = 0; r < 64; r++) encipher(st, buf);
      out[i] = buf[0] >>> 24;
      out[i + 1] = (buf[0] >>> 16) & 0xff;
      out[i + 2] = (buf[0] >>> 8) & 0xff;
      out[i + 3] = buf[0] & 0xff;
      out[i + 4] = buf[1] >>> 24;
      out[i + 5] = (buf[1] >>> 16) & 0xff;
      out[i + 6] = (buf[1] >>> 8) & 0xff;
      out[i + 7] = buf[1] & 0xff;
    }
    return out;
  }

  var BC_MIN_COST = 4, BC_MAX_COST = 16;

  function normCost(cost) {
    if (cost === undefined || cost === null || cost === '') return 10;
    var c = Math.floor(Number(cost));
    if (!isFinite(c) || c < BC_MIN_COST || c > BC_MAX_COST) return -1;
    return c;
  }

  async function bcryptHash(pass, cost) {
    var c = normCost(cost);
    if (c < 0) return { ok: false, reason: 'bad-cost' };
    var salt = randomBytes(16);
    if (!salt) return { ok: false, reason: 'random-unavailable' };
    var raw = bcryptCompute(utf8Encode(pass), salt, c);
    return { ok: true, hash: '$2b$' + ('0' + c).slice(-2) + '$' + bcB64Encode(salt, 16) + bcB64Encode(raw, 23) };
  }

  async function bcryptVerify(pass, hash) {
    var m = /^\$2([abxy])\$(\d\d)\$([./A-Za-z0-9]{22})([./A-Za-z0-9]{31})$/.exec(String(hash == null ? '' : hash).trim());
    if (!m) return { ok: false, reason: 'bad-hash' };
    var c = normCost(parseInt(m[2], 10));
    if (c < 0) return { ok: false, reason: 'bad-cost' };
    var salt = bcB64Decode(m[3], 16);
    var expect = bcB64Decode(m[4], 23);
    if (!salt || !expect) return { ok: false, reason: 'bad-hash' };
    var raw = bcryptCompute(utf8Encode(pass), salt, c);
    var diff = 0, i;
    for (i = 0; i < 23; i++) diff |= raw[i] ^ expect[i];
    return { ok: true, match: diff === 0 };
  }

  /* ---------- RSA PKCS#1 v1.5 (RFC 8017) via SubtleCrypto ---------- */

  var RSA_PARAMS = { name: 'RSASSA-PKCS1-v1_5' };

  function derToPem(der, label) {
    var b64 = bytesToB64(toU8(der)), lines = [], i;
    for (i = 0; i < b64.length; i += 64) lines.push(b64.substr(i, 64));
    return '-----BEGIN ' + label + '-----\n' + lines.join('\n') + '\n-----END ' + label + '-----';
  }

  function pemToDer(pem) {
    var t = String(pem == null ? '' : pem).replace(/-----(BEGIN|END)[^-]*-----/g, '').replace(/[^A-Za-z0-9+/=]/g, '');
    return b64ToBytes(t);
  }

  async function rsaGenerate(opts) {
    var subtle = getSubtle();
    if (!subtle) return subtleFail();
    var o = opts || {};
    var bits = Math.floor(o.bits || 2048);
    if (bits < 1024 || bits > 8192) return { ok: false, reason: 'bad-bits' };
    try {
      var kp = await subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: bits, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify']);
      var spki = await subtle.exportKey('spki', kp.publicKey);
      var pkcs8 = await subtle.exportKey('pkcs8', kp.privateKey);
      return { ok: true, bits: bits, publicPem: derToPem(spki, 'PUBLIC KEY'), privatePem: derToPem(pkcs8, 'PRIVATE KEY') };
    } catch (e) {
      return { ok: false, reason: 'generate-failed' };
    }
  }

  async function rsaSign(text, privatePem, opts) {
    var subtle = getSubtle();
    if (!subtle) return subtleFail();
    var o = opts || {};
    var name = normHmacAlgo(o.hash || 'SHA-256');
    if (!name) return { ok: false, reason: 'bad-hash' };
    var der = pemToDer(privatePem);
    if (!der || !der.length) return { ok: false, reason: 'bad-key' };
    try {
      var key = await subtle.importKey('pkcs8', der, { name: RSA_PARAMS.name, hash: name }, false, ['sign']);
      var sig = new Uint8Array(await subtle.sign({ name: RSA_PARAMS.name }, key, toU8(utf8Encode(text))));
      return { ok: true, sigBase64: bytesToB64(sig) };
    } catch (e) {
      return { ok: false, reason: 'sign-failed' };
    }
  }

  async function rsaVerify(text, sigBase64, publicPem, opts) {
    var subtle = getSubtle();
    if (!subtle) return subtleFail();
    var o = opts || {};
    var name = normHmacAlgo(o.hash || 'SHA-256');
    if (!name) return { ok: false, reason: 'bad-hash' };
    var der = pemToDer(publicPem);
    var sig = b64ToBytes(sigBase64);
    if (!der || !der.length) return { ok: false, reason: 'bad-key' };
    if (!sig || !sig.length) return { ok: false, reason: 'bad-signature' };
    try {
      var key = await subtle.importKey('spki', der, { name: RSA_PARAMS.name, hash: name }, false, ['verify']);
      var ok = await subtle.verify(RSA_PARAMS, key, sig, toU8(utf8Encode(text)));
      return { ok: true, valid: !!ok };
    } catch (e) {
      return { ok: false, reason: 'verify-failed' };
    }
  }

  var api = {
    deriveKey: deriveKey,
    pbkdf2: pbkdf2,
    bcryptHash: bcryptHash,
    bcryptVerify: bcryptVerify,
    aesGcmEncrypt: aesGcmEncrypt,
    aesGcmDecrypt: aesGcmDecrypt,
    rsaGenerate: rsaGenerate,
    rsaSign: rsaSign,
    rsaVerify: rsaVerify,
    totp: totp,
    base32Decode: base32Decode,
    base32Encode: base32Encode,
    otpauthUri: otpauthUri
  };

  root.SHT = root.SHT || {};
  root.SHT.crypt = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);

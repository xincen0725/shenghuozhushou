import crypto from 'node:crypto';
import fs from 'node:fs';
import zlib from 'node:zlib';

/* 词表与内联种子必须先注入，模拟浏览器里 build.mjs 的加载顺序 */
const SHT = globalThis.SHT = globalThis.SHT || {};
const wordlistMod = await import('../src/core/wordlist.js');
SHT.wordlist = wordlistMod.default;
SHT.inlineData = {
  'yellow-biz': fs.readFileSync('data/yellow-biz.json', 'utf8'),
  'yellow-site': fs.readFileSync('data/yellow-site.json', 'utf8')
};

const results = [];
const ok = (name, cond, detail) =>
  results.push({ name, pass: !!cond, detail: detail == null ? '' : String(detail).slice(0, 200) });
const hex = (b) => Buffer.from(b).toString('hex');

/* ---------- hash-core ---------- */
const hc = (await import('../src/core/hash-core.js')).default;
const algoMap = { md5: 'md5', sha1: 'sha1', sha224: 'sha224', sha256: 'sha256', sha384: 'sha384', sha512: 'sha512', ripemd160: 'ripemd160' };
const cases = ['', 'a', 'abc', 'message digest', 'abcdefghijklmnopqrstuvwxyz', 'x'.repeat(55), 'x'.repeat(56), 'x'.repeat(64), '中文测试 utf8 ✓', 'a'.repeat(1000)];
let hn = 0, hf = 0;
for (const [k, na] of Object.entries(algoMap)) {
  for (const t of cases) {
    const mine = hex(hc[k](t));
    const theirs = crypto.createHash(na).update(t, 'utf8').digest('hex');
    if (mine === theirs) hn++; else { hf++; ok('hash-core ' + k, false, 'len=' + t.length); }
  }
}
ok('hash-core 7 algo x 10 input', hf === 0, hn + '/' + (hn + hf));

/* ---------- hash.js ---------- */
const H = (await import('../src/core/hash.js')).default;
let hn2 = 0, hf2 = 0;
for (const a of ['md5', 'sha1', 'sha224', 'sha256', 'sha384', 'sha512', 'ripemd160', 'sha3-256', 'sha3-512', 'blake2s']) {
  const na = a === 'blake2s' ? 'blake2s256' : a;
  for (const t of ['', 'abc', '中文 utf8 ✓', 'x'.repeat(300)]) {
    const r = H.digest(t, a);
    const exp = crypto.createHash(na).update(t, 'utf8').digest('hex');
    if (r.ok && r.hex === exp) hn2++; else { hf2++; ok('hash ' + a, false, r.ok ? r.hex.slice(0, 16) : r.reason); }
  }
}
ok('hash.js 10 algo x 4 input', hf2 === 0, hn2 + '/' + (hn2 + hf2));

let hm = 0, hmf = 0;
for (const a of ['md5', 'sha1', 'sha256', 'sha512']) {
  for (const t of ['', 'abc', '中文']) {
    for (const key of ['k', 'secret-key', 'x'.repeat(200)]) {
      const r = H.hmac(t, key, a);
      const exp = crypto.createHmac(a, key).update(t, 'utf8').digest('hex');
      if (r.ok && r.hex === exp) hm++; else { hmf++; ok('hmac ' + a, false, r.ok ? 'mismatch' : r.reason); }
    }
  }
}
ok('hmac 4 algo x 3 input x 3 keylen', hmf === 0, hm + '/' + (hm + hmf));

/* ---------- id.js ---------- */
const I = (await import('../src/core/id.js')).default;
let v4bad = 0;
for (let i = 0; i < 300; i++) if (!I.uuidParse(I.v4()).ok) v4bad++;
ok('v4 300 valid', v4bad === 0, 'bad=' + v4bad);
ok('v3 dns example.com = RFC', I.v3('dns', 'example.com') === '9073926b-929f-31c2-abc9-fad77ae3e8eb', I.v3('dns', 'example.com'));
ok('v5 dns www.example.com = RFC', I.v5('dns', 'www.example.com') === '2ed6657d-e927-568b-95e1-2665a8aea6a2', I.v5('dns', 'www.example.com'));
const v7 = I.v7();
ok('v7 timestamp near now', Math.abs(I.uuidParse(v7).timestampMs - Date.now()) < 5000, I.uuidParse(v7).timestampMs);
const v7s = Array.from({ length: 100 }, () => I.v7());
ok('v7 lexical monotonic', v7s.every((v, i) => i === 0 || v7s[i - 1] < v), '');
ok('ulid len 26', I.ulid().length === 26, I.ulid());
ok('nanoid default 21', I.nanoid().length === 21, I.nanoid());
ok('objectId len 24', I.objectId().length === 24, I.objectId());

/* ---------- 十一轮：uuid v1 按 RFC 9562 固定 clock_seq 与 node ---------- */
{
  const ids = Array.from({ length: 3000 }, () => I.v1());
  const parsed = ids.map((u) => I.uuidParse(u));
  ok('v1 3000 条合法且版本 1', parsed.every((p) => p.ok && p.version === 1), '');
  ok('v1 3000 条互不重复', new Set(ids).size === 3000, 'uniq=' + new Set(ids).size);
  ok('v1 进程内 node 段固定', new Set(parsed.map((p) => p.node)).size === 1, 'nodes=' + new Set(parsed.map((p) => p.node)).size);
  ok('v1 进程内 clock_seq 固定（无时钟回拨时）', new Set(parsed.map((p) => p.clockSeq)).size === 1, 'seqs=' + new Set(parsed.map((p) => p.clockSeq)).size);
  ok('v1 node 段多播位置 1（随机生成标识）', (parseInt(parsed[0].node.slice(0, 2), 16) & 1) === 1, parsed[0].node);
  ok('v1 时间戳单调不减', parsed.every((p, i) => i === 0 || p.timestampMs >= parsed[i - 1].timestampMs), '');
}

/* ---------- crypt.js ---------- */
const C = (await import('../src/core/crypt.js')).default;
const totpSecret = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ';
let totpOk = 0;
for (const [t, exp] of [[59, '94287082'], [1111111109, '07081804'], [1234567890, '89005924'], [2000000000, '69279037']]) {
  const r = C.totp(totpSecret, { digits: 8, period: 30, algo: 'SHA-1', t: t * 1000 });
  if (r.ok && r.code === exp) totpOk++;
}
ok('TOTP RFC6238 4 vectors', totpOk === 4, totpOk + '/4');

const pb = await C.pbkdf2('password', 'salt', 1, 'SHA-256', 256);
ok('PBKDF2-HMAC-SHA256 RFC6070-style vector', pb.ok && pb.hex === '120fb6cffcf8b32c43e7225256c4f837a86548c92ccc35480805987cb70be17b', pb.ok ? pb.hex.slice(0, 24) : pb.reason);

const pb2 = await C.pbkdf2('password', 'salt', 4096, 'SHA-256', 256);
const pb2exp = crypto.pbkdf2Sync('password', 'salt', 4096, 32, 'sha256').toString('hex');
ok('PBKDF2 4096 iter vs node', pb2.ok && pb2.hex === pb2exp, pb2.ok ? pb2.hex.slice(0, 16) : pb2.reason);

const aesEnc = await C.aesGcmEncrypt('hello 世界', 'pass123');
const aesDec = aesEnc.ok ? await C.aesGcmDecrypt(aesEnc.payload, 'pass123') : { ok: false, reason: 'enc-failed' };
ok('AES-GCM roundtrip', aesEnc.ok && aesDec.ok && aesDec.text === 'hello 世界', aesDec.ok ? aesDec.text : aesDec.reason);
const aesBad = aesEnc.ok ? await C.aesGcmDecrypt(aesEnc.payload, 'wrongpass') : { ok: false };
ok('AES-GCM wrong pass fails', aesBad.ok === false, aesBad.reason || '');

const rsa = await C.rsaGenerate({ bits: 2048 });
if (rsa.ok) {
  const sig = await C.rsaSign('abc', rsa.privatePem);
  const ver = sig.ok ? await C.rsaVerify('abc', sig.sigBase64, rsa.publicPem) : { ok: false };
  const bad = sig.ok ? await C.rsaVerify('abd', sig.sigBase64, rsa.publicPem) : { ok: false };
  ok('RSA sign/verify roundtrip', ver.ok && ver.valid === true, JSON.stringify(ver).slice(0, 140));
  ok('RSA rejects tampered', bad.ok === true && bad.valid === false, JSON.stringify(bad).slice(0, 140));
  ok('RSA PEM headers', /BEGIN PUBLIC KEY/.test(rsa.publicPem) && /BEGIN PRIVATE KEY/.test(rsa.privatePem), '');
} else {
  ok('RSA generate', false, rsa.reason);
}

const bc = await C.bcryptHash('abc', 10);
if (bc.ok && bc.hash) {
  const bv = await C.bcryptVerify('abc', bc.hash);
  const bv2 = await C.bcryptVerify('abd', bc.hash);
  ok('bcrypt roundtrip', bv.ok && bv.match === true, String(bc.hash).slice(0, 20));
  ok('bcrypt rejects wrong', bv2.ok === true && bv2.match === false, '');
  ok('bcrypt format $2b$', String(bc.hash).startsWith('$2b$'), String(bc.hash).slice(0, 7));
} else {
  ok('bcrypt hash', false, bc && bc.reason);
}

/* ---------- codec.js ---------- */
const K = (await import('../src/core/codec.js')).default;
const rtc = (label, enc, dec, input) => {
  const e = enc(input);
  const d = e && e.ok ? dec(e.text) : null;
  ok(label, e && e.ok && d && d.ok && d.text === input, JSON.stringify({ e: e && (e.text || e.reason), d: d && (d.text || d.reason) }).slice(0, 160));
};
rtc('codec base64 roundtrip', (s) => K.b64Encode(s), (s) => K.b64Decode(s), 'hello 世界 ✓');
rtc('codec base64url roundtrip', (s) => K.b64UrlEncode(s), (s) => K.b64UrlDecode(s), 'a+b/c 中文');
rtc('codec base32 roundtrip', (s) => K.base32Encode(s), (s) => K.base32Decode(s), 'abc中文');
rtc('codec base58 roundtrip', (s) => K.base58Encode(s), (s) => K.base58Decode(s), 'hello world 中文');
rtc('codec hex roundtrip', (s) => K.hexEncode(s), (s) => K.hexDecode(s), 'abc中文');
rtc('codec url roundtrip', (s) => K.urlEncode(s), (s) => K.urlDecode(s), 'a b&c=d/中');
rtc('codec html roundtrip', (s) => K.htmlEncode(s), (s) => K.htmlDecode(s), '<b>&"中"</b>');
rtc('codec unicode roundtrip', (s) => K.unicodeEscape(s, { style: 'js' }), (s) => K.unicodeUnescape(s), 'ab中文');

const jw = K.jwtSign({ sub: 'u1', exp: Math.floor(Date.now() / 1000) + 600 }, 'secret', 'HS256');
const jd = jw.ok ? K.jwtDecode(jw.token) : null;
ok('codec jwt sign+decode', jw.ok && jd && jd.ok && jd.payload && jd.payload.sub === 'u1' && jd.expired === false, JSON.stringify({ ok: jw.ok, exp: jd && jd.expired }).slice(0, 120));
const jexp = K.jwtSign({ sub: 'u2', exp: 1000000000 }, 'secret', 'HS256');
const jd2 = jexp.ok ? K.jwtDecode(jexp.token) : null;
ok('codec jwt expired detect', jd2 && jd2.ok && jd2.expired === true, String(jd2 && jd2.expired));

const yaml = K.jsonToYaml({ a: 1, b: ['x', 'y'], c: { d: true }, e: null });
ok('codec jsonToYaml', yaml.ok && /^a: 1$/m.test(yaml.text) && /- x/.test(yaml.text) && /e: null/.test(yaml.text), (yaml.text || yaml.reason || '').slice(0, 140).replace(/\n/g, '\\n'));

/* 十三轮：压缩/格式化不能改数值字面量（JSON.parse→stringify 会把 9007199254740993 变 …992） */
const minBig = K.jsonMinify('{ "n" : 9007199254740993 , "a" : 1.0 , "s" : "\\u00e9" }');
ok('codec jsonMinify 保留原始字面量', minBig.ok !== false && minBig.text === '{"n":9007199254740993,"a":1.0,"s":"\\u00e9"}', minBig.text || minBig.reason);
const prettyBig = K.jsonPretty('{"n":9007199254740993,"a":{"b":[]}}');
ok('codec jsonPretty 保留原始字面量', prettyBig.ok !== false && prettyBig.text.indexOf('9007199254740993') >= 0 && prettyBig.text.indexOf('"b": []') >= 0, (prettyBig.text || '').slice(0, 160));
ok('codec jsonPretty 空对象仍出文档', K.jsonPretty('{}').text === '{}' && K.jsonPretty('[]').text === '[]', K.jsonPretty('{}').text);
ok('codec jsonToYaml 空容器仍出文档', K.jsonToYaml('{}').text === '{}' && K.jsonToYaml('[]').text === '[]', K.jsonToYaml('{}').text);

const rx = K.regexTest('(\\d+)', 'g', 'a1b22c333');
ok('codec regexTest match', rx.ok && rx.matches.length === 3, rx.ok ? rx.matches.length : rx.reason);
ok('codec regexTest invalid pattern', K.regexTest('([', 'g', 'x').ok === false, K.regexTest('([', 'g', 'x').reason);
ok('codec regexTest risky guarded', K.regexTest('(a+)+$', 'g', 'aaaa').ok === false, K.regexTest('(a+)+$', 'g', 'aaaa').reason);
ok('codec regexTest 双层嵌套拦截', ['((a|b)+)+$', '((?:x|y){2})+', '((a*)*)*b'].every((p) => K.regexTest(p, '', 'a'.repeat(35)).ok === false), K.regexTest('((a|b)+)+$', '', 'a'.repeat(35)).reason);
ok('codec regexTest 炸弹形态秒拒', (function () { const t0 = Date.now(); const r = K.regexTest('((a|b)+)+c', '', 'a'.repeat(28)); return r.ok === false && Date.now() - t0 < 500; })(), '');
ok('codec regexTest 嵌套不误伤', K.regexTest('((2019|2020))-', '', '2019-').ok === true, K.regexTest('((2019|2020))-', '', '2019-').reason);

const df = K.textDiff('a\nb\nc', 'a\nx\nc');
ok('codec textDiff types', df.ok && df.lines.some((l) => l.type === 'del') && df.lines.some((l) => l.type === 'add'), df.ok ? df.lines.length + ' lines' : df.reason);

/* ---------- password.js ---------- */
const P = (await import('../src/core/password.js')).default;
ok('password exports', ['generate', 'batch', 'passphrase', 'strength', 'generateMask', 'mutateRule', 'checkPwned', 'pin', 'recoveryCode'].every((k) => typeof P[k] === 'function' || k === 'batch'), Object.keys(P).join(','));
ok('password CHARSETS shape', P.CHARSETS && typeof P.CHARSETS.upper === 'string' && typeof P.CHARSETS.symbolsSafe === 'string', Object.keys(P.CHARSETS || {}).join(','));
ok('password too-short len7', P.generate({ length: 7 }).ok === false, P.generate({ length: 7 }).reason);
ok('password len8 ok', P.generate({ length: 8 }).ok === true, '');
ok('password no-charset', P.generate({ length: 12, upper: false, lower: false, digits: false, symbols: false }).ok === false, '');

const gen = P.generate({ length: 16 });
ok('password entropy formula', gen.ok && Math.abs(gen.entropy - 16 * Math.log2(gen.charsetSize)) < 0.02, gen.ok ? gen.entropy : gen.reason);
ok('password has each class', gen.ok && /[A-Z]/.test(gen.value) && /[a-z]/.test(gen.value) && /\d/.test(gen.value) && /[^A-Za-z0-9]/.test(gen.value), gen.ok ? gen.value : gen.reason);
const amb = P.generate({ length: 40, excludeAmbiguous: true });
ok('password excludeAmbiguous', amb.ok && !/[0O1lI|`]/.test(amb.value), amb.ok ? amb.value : amb.reason);

const pp = P.passphrase({ words: 5 });
ok('password passphrase 5 words', pp.ok && pp.value.split('-').length === 5, pp.ok ? pp.value : pp.reason);
ok('passphrase entropy ~55bit', pp.ok && pp.entropy > 50 && pp.entropy < 60, pp.ok ? pp.entropy : pp.reason);

const pin = P.pin(6);
ok('password pin 6 digits', pin.ok && /^\d{6}$/.test(pin.value), pin.ok ? pin.value : pin.reason);
const rc = P.recoveryCode(4, 4);
ok('password recoveryCode format', rc.ok && /^[A-Z0-9]{4}(-[A-Z0-9]{4}){3}$/.test(rc.value), rc.ok ? rc.value : rc.reason);

const st = P.strength('123456');
ok('strength weak pw scores low', st.score <= 1, 'score=' + st.score);
const st2 = P.strength('Xk9#mQ2$vL7@pR4');
ok('strength strong pw scores high', st2.score >= 3, 'score=' + st2.score);

const mk = P.generateMask('?l?l?d?d');
ok('generateMask ?l?l?d?d total 67600', mk.ok && mk.total === 67600, mk.ok ? mk.total : mk.reason);
const mk2 = P.generateMask('?d?d?d?d?d?d?d?d?d');
ok('generateMask huge total not expanded', mk2.ok && mk2.total === 1e8 && (mk2.list || []).length === 0, mk2.ok ? mk2.total : mk2.reason);

const mut = P.mutateRule('Pass', ['l', 'u', 'c', 'C', 'r', 'd', 's']);
ok('mutateRule 7 rules', mut && mut.length === 7, JSON.stringify(mut));
const mutD = P.mutateRule('summer', ['d']);
ok('mutateRule d appends digits', mutD.length === 1 && /^summer\d{1,2}$/.test(mutD[0]), JSON.stringify(mutD));

const cp = P.checkPwned('123456', ['password', '123456', 'qwerty']);
ok('checkPwned hit', cp.hit === true, JSON.stringify(cp));
ok('checkPwned miss', P.checkPwned('Zx9!unlikely', ['password', '123456']).hit === false, '');

const freq = Object.create(null);
for (let i = 0; i < 5000; i++) {
  const r = P.generate({ length: 8, upper: false, lower: false, digits: true, symbols: false });
  if (!r.ok) continue;
  for (const ch of r.value) freq[ch] = (freq[ch] || 0) + 1;
}
const dvals = [...Array(10).keys()].map((i) => freq[i] || 0);
const dtot = dvals.reduce((a, b) => a + b, 0);
const dexp = dtot / 10;
const dchi = dvals.reduce((s, v) => s + Math.pow(v - dexp, 2) / dexp, 0);
/* 临界值取 df=9 的 1e-4 分位（36.7），不用 1e-3 分位（27.88）。
   27.88 的实测误报率约 0.135%，每几百次运行就随机红一次；真实取模偏差会给出 40 以上的卡方值。 */
ok('password sampling chi2 digits-only (df=9, crit 36.7)', dchi < 36.7, 'chi2=' + dchi.toFixed(2) + ' n=' + dtot);

/* ---------- names / random / netcalc / lookup ---------- */
const N = (await import('../src/core/names.js')).default;
const zh = N.nameZh({ count: 100, withPinyin: true });
ok('nameZh 100 with pinyin', zh.ok && zh.list.length === 100 && zh.list.every((x) => x.pinyin && x.pinyin.trim()), zh.ok ? 'ok' : zh.reason);
ok('nameEn 50', N.nameEn({ count: 50 }).list.length === 50, '');
const pz = N.pinyinOf('张');
ok('pinyinOf 张', typeof pz === 'string' && /zhang/i.test(pz), pz);
/* 十三轮：charAt 逐码元遍历会把 emoji / 增补平面汉字拆成两个孤立代理项 */
ok('pinyinOf 不拆代理对', N.pinyinOf('张😀中') === 'zhang1 😀 zhong1' && N.pinyinOf('𠮷') === '𠮷', JSON.stringify(N.pinyinOf('张😀中')));

/* 十三轮：繁简字表补全（原表仅 1254 对，为/难/换/髮/幹/麵 等常用字不转换） */
const TRAD_SAMPLE = '為什麼這個問題這麼難？還有頭髮、幹部、麵條、颱風、一隻鳥、後面。';
ok('繁简 繁转简覆盖常用字', N.toSimplified(TRAD_SAMPLE) === '为什么这个问题这么难？还有头发、干部、面条、台风、一只鸟、后面。', N.toSimplified(TRAD_SAMPLE));
ok('繁简 简转繁覆盖常用字', N.toTraditional('为什么这个问题这么难') === '為什麼這個問題這麼難', N.toTraditional('为什么这个问题这么难'));
ok('繁简 一字多义不强行转', ['只', '系', '舍', '困', '周', '曲', '朴'].every(function (c) { return N.toTraditional(c) === c; }) && N.toTraditional('这样的话') === '這樣的話', N.toTraditional('只有这样系统宿舍困难'));
ok('繁简 表规模与无冲突', (function () { const D = globalThis.SHT.hanconvData; return D && D.pairs > 2700 && D.conflicts.length === 0; })(), (function () { const D = globalThis.SHT.hanconvData; return D ? D.pairs + '/' + D.conflicts.length : 'missing'; })());

const R = (await import('../src/core/random.js')).default;
let idOk = 0;
for (let i = 0; i < 100; i++) { const v = R.idCard(); if (v.ok && R.idCardParse(v.value).valid) idOk++; }
ok('idCard 100 self-valid', idOk === 100, idOk + '/100');
let usccOk = 0;
for (let i = 0; i < 100; i++) { const v = R.uscc(); if (v.ok && v.valid) usccOk++; }
ok('uscc 100 self-valid', usccOk === 100, usccOk + '/100');
let luhnOk = 0;
for (let i = 0; i < 100; i++) { const v = R.cardNumber(); if (v.ok && R.luhnCheck(v.value)) luhnOk++; }
ok('cardNumber 100 luhn', luhnOk === 100, luhnOk + '/100');
ok('macAddress format', /^([0-9a-f]{2}:){5}[0-9a-f]{2}$/.test(R.macAddress().value), R.macAddress().value);

const NC = (await import('../src/core/netcalc.js')).default;
ok('subnets /24->/26 =4', NC.subnets('192.168.1.0/24', 26).list.length === 4, '');
ok('rangeToCidrs 1-6', JSON.stringify(NC.rangeToCidrs('10.0.0.1', '10.0.0.6').list) === JSON.stringify(['10.0.0.1/32', '10.0.0.2/31', '10.0.0.4/31', '10.0.0.6/32']), JSON.stringify(NC.rangeToCidrs('10.0.0.1', '10.0.0.6').list));
ok('ipInCidr true', NC.ipInCidr('192.168.1.5', '192.168.1.0/24').inside === true, '');
ok('ipInCidr false', NC.ipInCidr('192.168.2.5', '192.168.1.0/24').inside === false, '');
const ua = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';
const uap = NC.parseUa(ua);
ok('parseUa Chrome/Windows', uap.browser === 'Chrome' && uap.os === 'Windows', JSON.stringify(uap).slice(0, 120));
ok('ipv6Normalize lowercase', NC.ipv6Normalize('2001:DB8:0:0:0:0:0:1') === '2001:db8::1', NC.ipv6Normalize('2001:DB8:0:0:0:0:0:1'));

const L = (await import('../src/core/lookup.js')).default;
ok('lookup httpStatus 200', L.httpStatus(200).ok === true, '');
ok('lookup mimeOf json', L.mimeOf('json').mime === 'application/json', '');
ok('lookup portInfo 443', L.portInfo(443).service === 'https', '');
ok('lookup plateRegion 京A', L.plateRegion('京A12345').province === '北京市', '');
ok('lookup dnsType A', L.dnsType('A').ok === true, '');
ok('lookup areaCode 010', (L.areaCode('010').list || []).length > 0, '');
/* 十三轮：EMS 单号是两位字母前缀，原正则只允许一位，真实单号永远不命中 */
ok('lookup 快递 EMS 两位前缀', (function () { const r = L.carrierByTracking('EA123456789CN'); return r.ok !== false && r.carrier === '邮政特快专递'; })(), JSON.stringify(L.carrierByTracking('EA123456789CN')).slice(0, 100));
ok('lookup 快递 具体规则优先于泛规则', (function () { const r = L.carrierByTracking('773012345678'); return r.ok !== false && r.carrier === '申通快递' && r.candidates.length > 1; })(), (L.carrierByTracking('773012345678').carrier || ''));

/* ---------- 数据层空库 ---------- */
const IP = (await import('../src/core/ipdb.js')).default;
const ipr = await IP.lookup('8.8.8.8');
ok('ipdb empty db-missing', ipr.ok === false && ipr.reason === 'db-missing', JSON.stringify(ipr));
const PH = (await import('../src/core/phoneloc.js')).default;
const phr = await PH.lookup('13800138000');
ok('phoneloc empty db-missing', phr.ok === false && phr.reason === 'db-missing', JSON.stringify(phr));
ok('phoneloc NOTE text', PH.NOTE === '携号转网后归属可能已变更', PH.NOTE);
ok('phoneloc TYPES enum', JSON.stringify(PH.TYPES) === JSON.stringify(['mobile', 'virtual', 'iot', 'landline', 'unknown']), JSON.stringify(PH.TYPES));

const Y = (await import('../src/core/yellow.js')).default;
const yb = await Y.search('biz', { q: '示例', page: 1, size: 5 });
ok('yellow biz seed search', yb.ok && yb.total > 0, yb.ok ? 'total=' + yb.total : yb.reason);
ok('yellow biz meta 示例数据', (Y.meta('biz') || {}).source === '示例数据', JSON.stringify(Y.meta('biz')).slice(0, 100));
const ys = await Y.search('site', { q: '工具' });
ok('yellow site seed search', ys.ok && ys.total > 0, ys.ok ? 'total=' + ys.total : ys.reason);
const yc = await Y.categories('biz');
ok('yellow categories', yc.ok && yc.list.length > 5, yc.ok ? yc.list.length : yc.reason);

/* ---------- dataio ---------- */
const IO = (await import('../src/core/dataio.js')).default;
await IO.save('k1', { a: 1 });
ok('dataio save/get', JSON.stringify(await IO.get('k1')) === '{"a":1}', JSON.stringify(await IO.get('k1')));
await IO.save('secret1', { password: 'plain', nested: { apiToken: 'tk', keep: 'ok' } });
const ex = await IO.exportAll();
ok('dataio exportAll scrubs secrets', ex.ok && !String(ex.json).includes('plain') && !String(ex.json).includes('"tk"') && String(ex.json).includes('keep'), String(ex.json).slice(0, 160));
await IO.clearAll();
ok('dataio clearAll', (await IO.list()).length === 0, '');

/* ---------- world 国际区号 ---------- */
const W = (await import('../src/core/world.js')).default;
ok('world 国家数量 249', W.count === 249, String(W.count));
ok('world 中国记录', (W.lookup('CN') || {}).dial === '86' && W.lookup('CN').zh === '中国', JSON.stringify(W.lookup('CN')).slice(0, 80));
ok('world 三字码反查', (W.lookup('USA') || {}).iso2 === 'US', JSON.stringify(W.lookup('USA')).slice(0, 60));
ok('world 小写与空格容错', (W.lookup('  jp ') || {}).iso2 === 'JP', '');
ok('world 按区号查', W.byCalling('86').length > 0 && W.byCalling('86')[0].iso2 === 'CN', JSON.stringify(W.byCalling('86')).slice(0, 80));
ok('world 未知代码返回 null', W.lookup('ZZ') === null, String(W.lookup('ZZ')));
ok('world 货币名', W.currencyName('CNY') === '人民币', String(W.currencyName('CNY')));
ok('world 大洲列表覆盖六大洲', W.regions().length >= 6, W.regions().join('/'));

const p1 = W.parsePhone('+8613800138000');
ok('world 解析 E.164 中国', p1.ok && p1.e164 === '+8613800138000' && p1.country === 'CN' && p1.national === '13800138000', JSON.stringify(p1).slice(0, 140));
const p2 = W.parsePhone('00815551234567');
ok('world 解析 00 国际前缀', p2.ok && p2.country === 'JP' && p2.e164 === '+815551234567', JSON.stringify(p2).slice(0, 120));
const p3 = W.parsePhone('13800138000', 'CN');
ok('world 国内格式按默认地区', p3.ok && p3.e164 === '+8613800138000' && p3.international === false, JSON.stringify(p3).slice(0, 120));
const p4 = W.parsePhone('02079460958', 'GB');
ok('world 英国剥离干线 0', p4.ok && p4.national === '2079460958' && p4.e164 === '+442079460958', JSON.stringify(p4).slice(0, 120));
const p5 = W.parsePhone('0612345678', 'IT');
ok('world 意大利保留前导 0', p5.ok && p5.national.charAt(0) === '0', JSON.stringify(p5).slice(0, 120));
const p6 = W.parsePhone('0812345678', 'JP');
ok('world 日本不误截区号', p6.ok && p6.national === '812345678', JSON.stringify(p6).slice(0, 130));
ok('world 空输入报错', W.parsePhone('').ok === false, '');
ok('world 无国家码报错', W.parsePhone('+9999999').ok === false, JSON.stringify(W.parsePhone('+9999999')).slice(0, 80));

/* ---------- tz 时区 ---------- */
const T = (await import('../src/core/tz.js')).default;
ok('tz 时区数量 76', T.count === 76, String(T.count));
const nySummer = T.info('America/New_York', Date.UTC(2026, 6, 1, 12));
const nyWinter = T.info('America/New_York', Date.UTC(2026, 0, 1, 12));
ok('tz 纽约夏令时 -04', nySummer.offset === -240 && nySummer.dst === true, nySummer.offsetText);
ok('tz 纽约冬令时 -05', nyWinter.offset === -300 && nyWinter.dst === false, nyWinter.offsetText);
const sydJan = T.info('Australia/Sydney', Date.UTC(2026, 0, 15, 0));
const sydJul = T.info('Australia/Sydney', Date.UTC(2026, 6, 15, 0));
ok('tz 悉尼南半球夏令时 +11', sydJan.offset === 660 && sydJan.dst === true, sydJan.offsetText);
ok('tz 悉尼南半球冬令时 +10', sydJul.offset === 600 && sydJul.dst === false, sydJul.offsetText);
const sh = T.info('Asia/Shanghai', Date.UTC(2026, 0, 1, 4));
ok('tz 上海 UTC+8 无夏令时', sh.offset === 480 && sh.dst === false && sh.time === '12:00:00', sh.date + ' ' + sh.time);
ok('tz 加德满都 +05:45', T.info('Asia/Kathmandu').offset === 345, T.info('Asia/Kathmandu').offsetText);
ok('tz 偏移格式化', T.formatOffset(345) === 'UTC+05:45' && T.formatOffset(-210) === 'UTC-03:30', T.formatOffset(345) + ' ' + T.formatOffset(-210));
const ltu = T.localToUtc('Asia/Shanghai', '2026-01-01', '12:00');
ok('tz 本地转 UTC', ltu.ok && ltu.utcMs === Date.UTC(2026, 0, 1, 4), String(ltu.utcMs));
const ltuBad = T.localToUtc('Asia/Shanghai', '2026-13-01', '12:00');
ok('tz 非法日期报错', ltuBad.ok === false, String(ltuBad.reason));
ok('tz 未知时区返回 null', T.info('Nowhere/Nothing') === null, '');
const conv = T.convert(Date.UTC(2026, 0, 1, 4), ['Asia/Shanghai', 'UTC']);
ok('tz 多时区换算', conv.length === 2 && conv[0].time === '12:00:00' && conv[1].time === '04:00:00', conv.map((z) => z.time).join(' / '));

/* ---------- 非正则分段 ---------- */
/* splitSegments 在 vlist.js 里，与 DOM 同文件无法在 Node 直接导入；
   此处用等价的纯逻辑副本验证算法，浏览器端由 e2e 覆盖真实调用。 */
function splitSegments(text) {
  const s = String(text === null || text === undefined ? '' : text);
  const out = [];
  let buf = '';
  for (let i = 0; i < s.length; i += 1) {
    const ch = s.charAt(i);
    const isSep = ch === ' ' || ch === '\t' || ch === '\n' || ch === '\r' ||
      ch === ',' || ch === ';' || ch === '|' || ch === '/' ||
      ch === '，' || ch === '；' || ch === '、' || ch === '　';
    if (isSep) { if (buf) { out.push(buf); buf = ''; } continue; }
    buf += ch;
  }
  if (buf) out.push(buf);
  return out;
}
ok('splitSegments 不跨分隔符合并', JSON.stringify(splitSegments('12580138000 12012345678')) === JSON.stringify(['12580138000', '12012345678']), JSON.stringify(splitSegments('12580138000 12012345678')));
ok('splitSegments 处理中文分隔符', JSON.stringify(splitSegments('a，b；c、d')) === JSON.stringify(['a', 'b', 'c', 'd']), JSON.stringify(splitSegments('a，b；c、d')));
ok('splitSegments 空输入', splitSegments('').length === 0 && splitSegments(null).length === 0, '');

/* ---------- conv 时间戳/Cron/颜色/文本/单位 ---------- */
const CV = (await import('../src/core/conv.js')).default;
ok('conv 秒时间戳换算', (function () { const r = CV.tsFrom(1737244800, 's'); return r.ok && r.date === '2025-01-19' && r.weekday === '周日'; })(), JSON.stringify(CV.tsFrom(1737244800, 's')).slice(0, 100));
ok('conv 毫秒时间戳换算', CV.tsFrom(1737244800000, 'ms').unixS === 1737244800, String(CV.tsFrom(1737244800000, 'ms').unixS));
ok('conv 非法日期不静默进位', CV.tsFromDate('2026-13-01', '12:00').ok === false, '');
ok('conv 闰日合法', CV.tsFromDate('2024-02-29', '12:00').ok === true, '');
ok('conv cron 五字段解析', (function () { const r = CV.cronParse('*/15 9-17 * * 1-5'); return r.ok && r.fields[0].length === 4 && r.next.length === 5; })(), '');
ok('conv cron 非法表达式报错', CV.cronParse('abc').ok === false && CV.cronParse('1 2 3').ok === false, '');
ok('conv cron 星期 7=周日', (function () { const r = CV.cronParse('0 0 * * 7'); return r.ok && r.fields[4].indexOf(0) >= 0; })(), '');
ok('conv cron 星期区间 5-7', (function () { const r = CV.cronParse('0 0 * * 5-7'); return r.ok && JSON.stringify(r.fields[4]) === JSON.stringify([0, 5, 6]); })(), JSON.stringify((CV.cronParse('0 0 * * 5-7').fields || [])[4]));
ok('conv cron 星期区间不误伤', CV.cronParse('0 0 * * 1-5').ok === true && CV.cronParse('0 0 * * 5-6').fields[4].length === 2 && CV.cronParse('0 0 * * 0-6').fields[4].length === 7, '');
ok('conv cron 星期越界仍拒', CV.cronParse('0 0 * * 5-8').ok === false && CV.cronParse('0 0 * * 6-0').ok === false, '');
ok('conv 年份四位补零', (function () { const r = CV.tsFromDate('0001-02-28', '00:00'); return r.ok && r.date === '0001-02-28'; })(), (CV.tsFromDate('0001-02-28', '00:00').date || CV.tsFromDate('0001-02-28', '00:00').reason));
ok('conv 年份 0-99 无 +1900 特例', (function () { const r = CV.tsFromDate('0027-06-15', '12:00'); return r.ok && r.date === '0027-06-15'; })(), (CV.tsFromDate('0027-06-15', '12:00').date || CV.tsFromDate('0027-06-15', '12:00').reason));
ok('conv 年份 0000 拒绝', CV.tsFromDate('0000-01-01', '00:00').ok === false, '');
ok('conv 年份 96 闰年 2/29', (function () { const r = CV.tsFromDate('0096-02-29', '12:00'); return r.ok && r.date === '0096-02-29'; })(), (CV.tsFromDate('0096-02-29', '12:00').date || CV.tsFromDate('0096-02-29', '12:00').reason));
/* 只查 date 会漏掉按 UTC 定年带来的整段时刻偏移（0096-02-28 12:00 曾回显 20:05:43） */
ok('conv 年份 0-99 本地时刻不偏移', ['0001', '0027', '0096', '0099'].every(function (y) { const r = CV.tsFromDate(y + '-02-28', '12:00'); return r.ok && r.date === y + '-02-28' && r.time === '12:00:00'; }), (CV.tsFromDate('0096-02-28', '12:00').local || ''));
ok('conv 年份 闰日与跨 99/100 间隔', (function () { const a = CV.tsFromDate('0096-02-28', '12:00'); const b = CV.tsFromDate('0096-02-29', '12:00'); const c = CV.tsFromDate('0099-12-31', '12:00'); const d = CV.tsFromDate('0100-01-01', '12:00'); return a.ok && b.ok && c.ok && d.ok && b.unixS - a.unixS === 86400 && d.unixS - c.unixS === 86400; })(), '');
ok('conv 颜色 hex 转 rgb/hsl', (function () { const r = CV.colorParse('#ff7f50'); return r.ok && r.rgb === 'rgb(255, 127, 80)' && r.hsl === 'hsl(16, 100%, 66%)' && r.ramp.length === 11; })(), JSON.stringify(CV.colorParse('#ff7f50')).slice(0, 120));
ok('conv 颜色非法输入报错', CV.colorParse('/efgxyz').ok === false, '');
ok('conv 大小写转换', CV.caseConvert('hello world foo bar', 'camel') === 'helloWorldFooBar'
  && CV.caseConvert('hello world', 'snake') === 'hello_world'
  && CV.caseConvert('hello world', 'kebab') === 'hello-world', '');
ok('conv slug 保留中文', CV.slugify('Hello 世界 foo!', '-') === 'hello-世界-foo', CV.slugify('Hello 世界 foo!', '-'));
ok('conv 文本统计', (function () { const r = CV.textStats('你好 ab cdef\n线二\n\n段三'); return r.chinese === 6 && r.words === 8 && r.lines === 4 && r.paras === 2; })(), JSON.stringify(CV.textStats('你好 ab cdef\n线二\n\n段三')));
/* 十四轮：结尾换行表示「最后一行结束」，不该多算一行 */
ok('conv 行数不计尾随换行', (function () {
  const r = CV.textStats('a\nb\n');
  return r.lines === 2 && CV.textStats('a\nb').lines === 2 && CV.textStats('a\n\nb').lines === 3 && CV.textStats('').lines === 0 && CV.textStats('\n').lines === 0;
})(), JSON.stringify([CV.textStats('a\nb\n').lines, CV.textStats('\n').lines]));
ok('conv 排序自然序', CV.sortLines('b\na\nc10\nc2', 'natural') === 'a\nb\nc2\nc10', CV.sortLines('b\na\nc10\nc2', 'natural'));
ok('conv 行去重', (function () { const r = CV.dedupeLines('a\nb\na'); return r.split('\n').length === 2; })(), '');
ok('conv 行去重原型键', CV.dedupeLines('__proto__\ntoString\n__proto__\nfoo') === '__proto__\ntoString\nfoo', '');
ok('world +00 国际前缀', W.parsePhone('+0012125550123').ok === true, '');
ok('world E.164 15 位上限', W.parsePhone('+1212555012345678').ok === false, '');
ok('world 共享区号标记', (function () { const r = W.parsePhone('+12125550123'); return !!(r.sharedDial && r.sharedDial.length > 1); })(), '');
ok('tz 夏令时空洞拒绝', T.localToUtc('America/New_York', '2026-03-08', '02:30').reason === 'nonexistent-local-time', '');
ok('tz 负偏移搜索', T.search('-0:30').length === 0 && T.search('+5:45').length === 1, '');
/* 十四轮：非数值偏移不该拼成 UTC+NaN:NaN；DST 边界按真实规则取值 */
ok('tz formatOffset 非数值返回空串', T.formatOffset(NaN) === '' && T.formatOffset(undefined) === '' && T.formatOffset(Infinity) === '', String(T.formatOffset(NaN)));
ok('tz formatOffset 半时区', T.formatOffset(-330) === 'UTC-05:30' && T.formatOffset(345) === 'UTC+05:45', T.formatOffset(-330));
ok('tz 2027 美国 DST 切换时刻', T.offsetMinutes(T.zones.filter((z) => z.id === 'America/New_York')[0], Date.UTC(2027, 2, 14, 7)) === -240
  && T.offsetMinutes(T.zones.filter((z) => z.id === 'America/New_York')[0], Date.UTC(2027, 10, 7, 6)) === -300, '');
ok('tz 2027 欧洲 DST 切换时刻', T.offsetMinutes(T.zones.filter((z) => z.id === 'Europe/London')[0], Date.UTC(2027, 2, 28, 1)) === 60
  && T.offsetMinutes(T.zones.filter((z) => z.id === 'Europe/London')[0], Date.UTC(2027, 9, 31, 1)) === 0, '');
/* 十四轮：formatUnit 允许直接喂文本，且不因字符串抛错 */
ok('conv formatUnit 接受字符串', CV.formatUnit('12') === '12' && CV.formatUnit('0.5') === '0.5' && CV.formatUnit('') === null && CV.formatUnit('abc') === null, String(CV.formatUnit('12')));
/* 十四轮：加拿大邮编首字母只表示省，D/F/I/O/Q/U/W/Z 不用于首字母 */
const ADX = (await import('../src/core/addr.js')).default;
ok('addr 加拿大邮编首字母规则', (function () {
  const okList = ['K1A 0B1', 'M5V 2T6', 'V6B 1A1'];
  const badList = ['D1A 0B1', 'W1A 0B1', 'Z1A 0B1', 'F1A 0B1', 'I1A 0B1', 'O1A 0B1', 'Q1A 0B1', 'U1A 0B1', 'K1D 0B1'];
  return okList.every((c) => ADX.validatePostcode('CA', c).ok === true) && badList.every((c) => ADX.validatePostcode('CA', c).ok === false);
})(), JSON.stringify(ADX.validatePostcode('CA', 'D1A 0B1')));
ok('hash 64B 候选无 sha3-256', !globalThis.SHT.hash.identify(globalThis.SHT.hash.digest('abc', 'sha3-512').hex).candidates.some((c) => c.algo === 'sha3-256'), '');
ok('password 周期 4 重复检测', globalThis.SHT.password.strength('Aa1!Aa1!Aa1!Aa1!').warnings.some((w) => /重复/.test(w)), '');
ok('id nanoid 长度上限 64', globalThis.SHT.id.nanoid(999).length === 64, '');
ok('conv 单位换算', Math.abs(CV.convertUnit(1, 'km', 'mi', CV.unitTables.length) - 0.621371192) < 1e-9, String(CV.convertUnit(1, 'km', 'mi', CV.unitTables.length)));
ok('conv 温度换算', CV.tempConvert(100, 'c', 'f') === 212 && CV.tempConvert(32, 'f', 'c') === 0, '');
/* 十一轮：绝对零度边界——恰好等于可换算，再低一位必须拒绝 */
ok('conv 温度 -273.15 °C 可换算为 0 K', CV.tempConvert(-273.15, 'c', 'k') === 0 && CV.tempCheck(-273.15, 'c').ok, String(CV.tempConvert(-273.15, 'c', 'k')));
ok('conv 温度 -273.16 °C 拒绝（低于绝对零度）', CV.tempConvert(-273.16, 'c', 'k') === null && CV.tempCheck(-273.16, 'c').reason === 'below-absolute-zero', String(CV.tempConvert(-273.16, 'c', 'k')));
ok('conv 温度 -459.67 °F 可换算，-459.68 °F 拒绝', CV.tempCheck(-459.67, 'f').ok && CV.tempCheck(-459.68, 'f').reason === 'below-absolute-zero', '');
ok('conv 温度 -0.01 K 拒绝', CV.tempCheck(-0.01, 'k').reason === 'below-absolute-zero', '');
ok('conv tempCheck 非法单位返回 bad-unit', CV.tempCheck(1, 'x').reason === 'bad-unit', '');
ok('conv 进制换算', CV.baseConvert('255', '10', '16') === 'FF' && CV.baseConvert('ff', '16', '2') === '11111111', '');

/* ---------- magic 自动识别 ---------- */
globalThis.SHT = globalThis.SHT || {};
globalThis.SHT.conv = CV;
/* codec 必须先于 magic 加载：magic 挂到 SHT.codec.magic，晚加载会把已挂的方法保留 */
globalThis.SHT.codec = (await import('../src/core/codec.js')).default;
globalThis.SHT.ui = globalThis.SHT.ui || {};
const MG = (await import('../src/core/magic.js')).default;
const magicResBase64 = MG('5L2g5aW9');
ok('magic 识别 Base64', magicResBase64.ok && magicResBase64.candidates.some((c) => c.label === 'Base64' && c.decoded === '你好'), JSON.stringify(magicResBase64).slice(0, 140));
const magicResJson = MG('{"a":1}');
ok('magic 识别 JSON', magicResJson.ok && magicResJson.candidates.some((c) => c.label.indexOf('JSON') >= 0), JSON.stringify(magicResJson).slice(0, 140));
const magicResTs = MG('1737244800');
ok('magic 识别 Unix 秒时间戳', magicResTs.ok && magicResTs.candidates.some((c) => c.label.indexOf('时间戳') >= 0), JSON.stringify(magicResTs).slice(0, 140));
const magicResPlain = MG('随便一段没有编码的文本');
ok('magic 随机文本不给错标签', magicResPlain.ok && magicResPlain.candidates.length === 0, JSON.stringify(magicResPlain).slice(0, 120));
const magicResHex = MG('48656c6c6f');
ok('magic 识别 Hex', magicResHex.ok && magicResHex.candidates.some((c) => c.label === 'Hex' && c.decoded === 'Hello'), JSON.stringify(magicResHex).slice(0, 140));

/* ---------- 十轮：magic 修复断言 ---------- */
{
  const b32 = MG('NBSWY3DP');
  ok('magic 识别 Base32（无填充）', b32.ok && b32.candidates.some((c) => c.label === 'Base32' && c.decoded === 'hello'), JSON.stringify(b32).slice(0, 160));
  const b32p = MG('MZXW6===');
  ok('magic 识别 Base32（带填充，解出 foo）', b32p.ok && b32p.candidates.some((c) => c.label === 'Base32' && c.decoded === 'foo'), JSON.stringify(b32p).slice(0, 160));
  const fpWords = ['test', 'data', 'node', 'html', 'json', 'code', 'name', 'user', 'true', 'null', 'main', 'text', 'form', 'home', 'info', 'http', '1234', 'hello', 'world', 'admin', 'guest', 'login', 'email', 'read', 'open', 'save', 'load', 'list', 'item', 'type', 'size', 'time', 'date', 'year', 'uuid', 'hash', 'salt'];
  const fp = fpWords.filter((w) => MG(w).candidates.length > 0);
  ok('magic 普通英文单词不再误报为 Base64（38 词）', fp.length === 0, fp.join(','));
  const deadbeef = MG('deadbeef');
  ok('magic 不把 deadbeef 当 Hex 吐出替换字符乱码', deadbeef.ok && !deadbeef.candidates.some((c) => c.label === 'Hex'), JSON.stringify(deadbeef.candidates.map((c) => c.label)));
}

/* ---------- 二维码矩阵结构（不回环解码，仅校验规范几何） ---------- */
/* qr.js 依赖 document.createElementNS，这里给一个只记账的假节点把矩阵取出来。
   注意：只测"画出了 SVG"会漏掉"扫不出来"，所以必须校验时序线与功能区位置。 */
globalThis.document = globalThis.document || {
  createElementNS: (ns, tag) => ({ tag, attrs: {}, children: [], setAttribute(k, v) { this.attrs[k] = v; }, appendChild(c) { this.children.push(c); } })
};
await import('../src/ui/components/qr.js');
const QR = globalThis.SHT.ui.comp.qr;
function qrGrid(el, size) {
  const unit = 6;
  const path = el.children.find((c) => c.tag === 'path');
  const g = Array.from({ length: size }, () => new Array(size).fill(0));
  const re = /M(\d+) (\d+)h(\d+)v(\d+)h-(\d+)z/g;
  let m;
  while ((m = re.exec(path.attrs.d))) {
    const c = Number(m[1]) / unit - 1;
    const r = Number(m[2]) / unit - 1;
    if (Number.isInteger(r) && Number.isInteger(c) && r >= 0 && c >= 0) g[r][c] = 1;
  }
  return g;
}
(function qrSpec() {
  const built = QR.svg('HELLO');
  if (!built.ok) return ok('qr 生成 HELLO', false, JSON.stringify(built));
  const size = built.size;
  const g = qrGrid(built.svg, size);
  /* 时序线：row6 与 col6 必须在 8..size-9 全程交替（偶数为暗模块） */
  let timingBad = 0;
  for (let i = 8; i <= size - 9; i += 1) {
    const want = i % 2 === 0 ? 1 : 0;
    if (g[6][i] !== want) timingBad += 1;
    if (g[i][6] !== want) timingBad += 1;
  }
  ok('qr 时序线贯通', timingBad === 0, '错误模块数=' + timingBad);
  /* 三个探测图形 */
  let finderBad = 0;
  for (const [tr, tc] of [[0, 0], [0, size - 7], [size - 7, 0]]) {
    for (let dr = -1; dr <= 7; dr += 1) {
      for (let dc = -1; dc <= 7; dc += 1) {
        const r = tr + dr, c = tc + dc;
        if (r < 0 || c < 0 || r >= size || c >= size) continue;
        const ring = Math.max(Math.abs(dr - 3), Math.abs(dc - 3));
        if (g[r][c] !== (ring !== 2 && ring !== 4 ? 1 : 0)) finderBad += 1;
      }
    }
  }
  ok('qr 探测图形完整', finderBad === 0, '错误模块数=' + finderBad);
  /* 暗模块 */
  ok('qr 暗模块', g[size - 8][8] === 1, 'got=' + g[size - 8][8]);
  /* 格式信息：两份副本必须一致，且 BCH(15,5) 余数为 0。
     源码按 LSB 优先放置，所以按放置顺序组装后要位反转才是标准格式串。 */
  const fmtBits = (pts) => {
    let n = 0;
    for (const [r, c] of pts) n = (n << 1) | g[r][c];
    return n;
  };
  const rev15 = (x) => { let o = 0; for (let i = 0; i < 15; i += 1) o = (o << 1) | ((x >> i) & 1); return o; };
  const bchRem = (x) => {
    let rem = x ^ 0x5412;
    for (let i = 14; i >= 10; i -= 1) if ((rem >> i) & 1) rem ^= 0x537 << (i - 10);
    return rem;
  };
  const copy1 = [];
  for (let i = 0; i <= 5; i += 1) copy1.push([i, 8]);
  copy1.push([7, 8], [8, 8], [8, 7]);
  for (let i = 9; i <= 14; i += 1) copy1.push([8, 14 - i]);
  const copy2 = [];
  for (let i = 0; i < 8; i += 1) copy2.push([8, size - 1 - i]);
  for (let i = 8; i <= 14; i += 1) copy2.push([size - 15 + i, 8]);
  const f1 = fmtBits(copy1);
  const f2 = fmtBits(copy2);
  ok('qr 格式信息两副本一致', f1 === f2, '0x' + f1.toString(16) + ' vs 0x' + f2.toString(16));
  ok('qr 格式信息 BCH 正确', bchRem(rev15(f1)) === 0, 'remainder=' + bchRem(rev15(f1)));
})();

/* ---------- 十轮：货币科学计数法补零 / 车牌 / 公司名 / 盎司系数 ---------- */
{
  const CU = (await import('../src/core/currency.js')).default;
  /* 1e983 ETH = 10^(983+18) Wei，十进制共 1002 位；修复前被截成 1001 位 */
  const eth = CU.toBase('1e983', 'ETH');
  const digits = eth.ok ? eth.text.replace(/,/g, '').split(' ')[0] : '';
  ok('currency 1e983 ETH 位数正确（1002 位）', eth.ok && digits.length === 1002 && digits === '1' + '0'.repeat(1001), 'len=' + digits.length);
  const btc = CU.toBase('1e993', 'BTC');
  const btcDigits = btc.ok ? btc.text.replace(/,/g, '').split(' ')[0] : '';
  ok('currency 1e993 BTC 位数正确（1002 位）', btc.ok && btcDigits.length === 1002, 'len=' + btcDigits.length);
  const eth982 = CU.toBase('1e982', 'ETH');
  const d982 = eth982.ok ? eth982.text.replace(/,/g, '').split(' ')[0] : '';
  ok('currency 1e982 ETH 等值点仍为 1001 位', eth982.ok && d982.length === 1001, 'len=' + d982.length);
  const eth308 = CU.toBase('1e308', 'ETH');
  ok('currency 1e308 ETH 仍可换算且为 327 位', eth308.ok && eth308.text.replace(/,/g, '').split(' ')[0].length === 327, 'len=' + (eth308.ok ? eth308.text.replace(/,/g, '').split(' ')[0].length : 0));
  const tooSmall = CU.toBase('1e-9', 'BTC');
  ok('currency 1e-9 BTC 仍被拒绝（超最小单位精度）', tooSmall.ok === false && tooSmall.reason === 'bad-amount', JSON.stringify(tooSmall));
  const small = CU.toBase('1e-8', 'BTC');
  ok('currency 1e-8 BTC 仍为 1 聪', small.ok && small.value === 1, JSON.stringify(small).slice(0, 120));

  const LK = (await import('../src/core/lookup-data.js')).default;
  ok('车牌 黑L=哈尔滨（原松花江）', /哈尔滨/.test(LK.plate['黑']['L']), LK.plate['黑']['L']);
  ok('车牌 黑M=绥化 黑N=黑河 黑P=大兴安岭 黑R=农垦', /绥化/.test(LK.plate['黑']['M']) && /黑河/.test(LK.plate['黑']['N']) && /大兴安岭/.test(LK.plate['黑']['P']) && /农垦/.test(LK.plate['黑']['R']), '');
  ok('车牌 赣D=吉安 赣F=抚州', /吉安/.test(LK.plate['赣']['D']) && /抚州/.test(LK.plate['赣']['F']), '');
  ok('车牌 鄂D=荆州 鄂M=仙桃 鄂Q=恩施 鄂S=随州', /荆州/.test(LK.plate['鄂']['D']) && /仙桃/.test(LK.plate['鄂']['M']) && /恩施/.test(LK.plate['鄂']['Q']) && /随州/.test(LK.plate['鄂']['S']), '');
  ok('车牌 吉H=延边 吉J=松原 吉K=长白山', /延边/.test(LK.plate['吉']['H']) && /松原/.test(LK.plate['吉']['J']) && /长白山/.test(LK.plate['吉']['K']), '');
  ok('车牌 藏H=驻四川天全 藏J=驻青海格尔木', /天全/.test(LK.plate['藏']['H']) && /格尔木/.test(LK.plate['藏']['J']), '');
  ok('车牌 川G=成都（增补）', /成都/.test(LK.plate['川']['G']), LK.plate['川']['G']);
  ok('车牌 苏U=苏州（增补）', /苏州/.test(LK.plate['苏']['U']), LK.plate['苏']['U']);
  ok('车牌 晋H=忻州 晋J=吕梁 晋K=晋中', /忻州/.test(LK.plate['晋']['H']) && /吕梁/.test(LK.plate['晋']['J']) && /晋中/.test(LK.plate['晋']['K']), '');
  ok('车牌 桂F=崇左 桂R=贵港 桂P=防城港', /崇左/.test(LK.plate['桂']['F']) && /贵港/.test(LK.plate['桂']['R']) && /防城港/.test(LK.plate['桂']['P']), '');
  ok('车牌 蒙E=呼伦贝尔 蒙G=通辽 蒙K=鄂尔多斯 蒙M=阿拉善', /呼伦贝尔/.test(LK.plate['蒙']['E']) && /通辽/.test(LK.plate['蒙']['G']) && /鄂尔多斯/.test(LK.plate['蒙']['K']) && /阿拉善/.test(LK.plate['蒙']['M']), '');
  ok('车牌 甘F=酒泉 甘J=定西 甘M=庆阳', /酒泉/.test(LK.plate['甘']['F']) && /定西/.test(LK.plate['甘']['J']) && /庆阳/.test(LK.plate['甘']['M']), '');
  ok('车牌 湘G=张家界 湘J=常德 湘N=怀化', /张家界/.test(LK.plate['湘']['G']) && /常德/.test(LK.plate['湘']['J']) && /怀化/.test(LK.plate['湘']['N']), '');
  ok('车牌 皖Q=巢湖 皖R=池州 皖S=亳州', /巢湖/.test(LK.plate['皖']['Q']) && /池州/.test(LK.plate['皖']['R']) && /亳州/.test(LK.plate['皖']['S']), '');
  ok('车牌 冀X=雄安新区', /雄安/.test(LK.plate['冀']['X']), LK.plate['冀']['X']);
  ok('车牌 新S=昆玉市', /昆玉/.test(LK.plate['新']['S']), LK.plate['新']['S']);
  ok('车牌 鲁U=青岛 鲁V=潍坊 鲁Y=烟台', /青岛/.test(LK.plate['鲁']['U']) && /潍坊/.test(LK.plate['鲁']['V']) && /烟台/.test(LK.plate['鲁']['Y']), '');
  ok('车牌 豫V=郑州（增补）', /郑州/.test(LK.plate['豫']['V']), LK.plate['豫']['V']);
  ok('车牌 陕U=西安（增补）', /西安/.test(LK.plate['陕']['U']), LK.plate['陕']['U']);
  ok('车牌 辽V=省直机关', /省直/.test(LK.plate['辽']['V']), LK.plate['辽']['V']);

  const RD = (await import('../src/core/random.js')).default;
  let coBad = 0, coLtd = 0;
  for (let i = 0; i < 600; i += 1) {
    const v = RD.companyEn({ seed: i + 1 }).value;
    if (/Co\.,\s*$/.test(v)) coBad += 1;
    if (/Co\., Ltd\.$/.test(v)) coLtd += 1;
  }
  ok('random companyEn 不再产生截断的 "Co.," 结尾（600 样本）', coBad === 0, 'bad=' + coBad);
  ok('random companyEn 仍能生成完整的 "Co., Ltd."（600 样本）', coLtd > 30, 'ltd=' + coLtd);

  ok('conv 盎司系数与 currency 一致（28.349523125 g）', CV.unitTables.weight.oz === 0.028349523125 && CU.weightUnits().find((u) => u.id === 'oz').grams === 28.349523125, 'conv=' + CV.unitTables.weight.oz);
  ok('currency toPurity("1000") 返回 1（千分制满值）', CU.toPurity('1000') === 1 && CU.toPurity('999') === 0.999 && CU.toPurity('1001') === null, String(CU.toPurity('1000')));
  ok('conv 1 oz = 28.349523125 g', Math.abs(CV.convertUnit(1, 'oz', 'g', CV.unitTables.weight) - 28.349523125) < 1e-12, String(CV.convertUnit(1, 'oz', 'g', CV.unitTables.weight)));

  /* 十一轮：算术溢出给出明确理由，不用 Infinity 冒充结果 */
  const ovConvert = CU.convert('1e308', 'USD', 'CNY', '1e10');
  ok('currency convert 溢出返回 overflow', ovConvert.ok === false && ovConvert.reason === 'overflow', JSON.stringify(ovConvert));
  const ovMetal = CU.metalValue(1e308, 1e308, '999');
  ok('currency metalValue 溢出返回 overflow', ovMetal.ok === false && ovMetal.reason === 'overflow', JSON.stringify(ovMetal));
  const ovWeight = CU.weightConvert(1e308, 't', 'mg');
  ok('currency weightConvert 溢出返回 overflow', ovWeight.ok === false && ovWeight.reason === 'overflow', JSON.stringify(ovWeight));
  ok('currency 正常换算不受溢出检查影响', CU.convert('100', 'USD', 'CNY', '7.2').value === 720 && CU.metalValue(31.1034768, 2000, '999').value === 1998 && CU.weightConvert(1, 'kg', 'g').value === 1000, '');

  const AD = (await import('../src/core/addr.js')).default;
  /* Node 环境没有内联邮编库：无库时返回 db-missing 是正确的。
     首次调用会把「已尝试」标记置位，所以先注入最小内联库，再验证有库分支。 */
  ok('addr 邮编库未加载时返回 db-missing', AD.lookupPostcode('GR', '104 32').reason === 'db-missing', JSON.stringify(AD.lookupPostcode('GR', '104 32')));
  delete globalThis.SHT.pack;
  {
    /* addr.js 是 CJS，query 不生效；用子进程在干净模块状态下注入最小内联库验证有库分支 */
    const { spawnSync } = await import('node:child_process');
    const script = [
      "require('./src/core/inflate.js');",
      "globalThis.SHT.inlinePacked={postcodes:'FAKE'};",
      "globalThis.SHT.pack={unpack:()=>JSON.stringify({meta:{source:'test',updatedAt:'2026-01-01',count:1,countries:['US'],cnCount:0},blocks:{US:'10001\\tNew York\\tNew York'},cn:''})};",
      "const A=require('./src/core/addr.js');",
      "const gr=A.lookupPostcode('GR','104 32');",
      "const us=A.lookupPostcode('US','10001');",
      "console.log(JSON.stringify({gr:gr.reason,usOk:us.ok,usRows:us.rows&&us.rows.length}));"
    ].join('');
    const out = spawnSync(process.execPath, ['-e', script], { cwd: process.cwd(), encoding: 'utf8' });
    let parsed = null;
    try { parsed = JSON.parse((out.stdout || '').trim().split('\n').pop()); } catch (e) { parsed = null; }
    ok('addr 有库但该国无末级块返回 no-postcode-data', parsed && parsed.gr === 'no-postcode-data', out.stdout + out.stderr);
    ok('addr 有末级块的国家仍能命中', parsed && parsed.usOk === true && parsed.usRows === 1, out.stdout + out.stderr);
  }
}

/* ---------- 十一轮：inflate 与 zlib 判定一致 ---------- */
{
  const P = (await import('../src/core/inflate.js')).default;
  const plain = Buffer.from('the quick brown fox jumps over the lazy dog '.repeat(50));
  const good = zlib.deflateRawSync(plain);
  /* 正常解压必须逐字节一致 */
  ok('inflate 正常流与 zlib 一致', Buffer.from(P.inflateRaw(new Uint8Array(good))).equals(plain), '');
  /* 损坏流：与 zlib 同接受同拒绝、接受时内容一致（raw deflate 无校验和，判定以 zlib 为准） */
  let mismatch = 0, firstBad = null;
  for (let i = 0; i < good.length; i += 1) {
    const c = Buffer.from(good); c[i] ^= 0xff;
    let pOk = true, pOut = null;
    try { pOut = Buffer.from(P.inflateRaw(new Uint8Array(c))); } catch (e) { pOk = false; }
    let zOk = true, zOut = null;
    try { zOut = zlib.inflateRawSync(c); } catch (e) { zOk = false; }
    if (pOk !== zOk || (pOk && !pOut.equals(zOut))) {
      mismatch += 1;
      if (!firstBad) firstBad = { i, pOk, zOk, pLen: pOut && pOut.length, zLen: zOut && zOut.length };
    }
  }
  ok('inflate 单字节翻转流判定与 zlib 全一致（' + good.length + ' 组）', mismatch === 0, JSON.stringify(firstBad));
  /* 动态码表码长重复写越界必须抛错，不能静默截断后吐出看似合法的输出 */
  let overflowRejected = false;
  try { P.inflateRaw(new Uint8Array([0x05, 0x00, 0x00, 0x00, 0x00])); } catch (e) { overflowRejected = true; }
  ok('inflate 对损坏流抛错而非吐垃圾', overflowRejected, '');
}

/* ---------- summary ---------- */
const pass = results.filter((r) => r.pass).length;
const fail = results.length - pass;
for (const r of results.filter((x) => !x.pass)) console.log('FAIL  ' + r.name + '   ' + r.detail);
console.log('\nPASS=' + pass + '  FAIL=' + fail + '  TOTAL=' + results.length);
if (fail) process.exitCode = 1;

import crypto from 'node:crypto';
import fs from 'node:fs';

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

const rx = K.regexTest('(\\d+)', 'g', 'a1b22c333');
ok('codec regexTest match', rx.ok && rx.matches.length === 3, rx.ok ? rx.matches.length : rx.reason);
ok('codec regexTest invalid pattern', K.regexTest('([', 'g', 'x').ok === false, K.regexTest('([', 'g', 'x').reason);
ok('codec regexTest risky guarded', K.regexTest('(a+)+$', 'g', 'aaaa').ok === false, K.regexTest('(a+)+$', 'g', 'aaaa').reason);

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
ok('conv 颜色 hex 转 rgb/hsl', (function () { const r = CV.colorParse('#ff7f50'); return r.ok && r.rgb === 'rgb(255, 127, 80)' && r.hsl === 'hsl(16, 100%, 66%)' && r.ramp.length === 11; })(), JSON.stringify(CV.colorParse('#ff7f50')).slice(0, 120));
ok('conv 颜色非法输入报错', CV.colorParse('/efgxyz').ok === false, '');
ok('conv 大小写转换', CV.caseConvert('hello world foo bar', 'camel') === 'helloWorldFooBar'
  && CV.caseConvert('hello world', 'snake') === 'hello_world'
  && CV.caseConvert('hello world', 'kebab') === 'hello-world', '');
ok('conv slug 保留中文', CV.slugify('Hello 世界 foo!', '-') === 'hello-世界-foo', CV.slugify('Hello 世界 foo!', '-'));
ok('conv 文本统计', (function () { const r = CV.textStats('你好 ab cdef\n线二\n\n段三'); return r.chinese === 6 && r.words === 8 && r.lines === 4 && r.paras === 2; })(), JSON.stringify(CV.textStats('你好 ab cdef\n线二\n\n段三')));
ok('conv 排序自然序', CV.sortLines('b\na\nc10\nc2', 'natural') === 'a\nb\nc2\nc10', CV.sortLines('b\na\nc10\nc2', 'natural'));
ok('conv 行去重', (function () { const r = CV.dedupeLines('a\nb\na'); return r.split('\n').length === 2; })(), '');
ok('conv 行去重原型键', CV.dedupeLines('__proto__\ntoString\n__proto__\nfoo') === '__proto__\ntoString\nfoo', '');
ok('world +00 国际前缀', W.parsePhone('+0012125550123').ok === true, '');
ok('world E.164 15 位上限', W.parsePhone('+1212555012345678').ok === false, '');
ok('world 共享区号标记', (function () { const r = W.parsePhone('+12125550123'); return !!(r.sharedDial && r.sharedDial.length > 1); })(), '');
ok('tz 夏令时空洞拒绝', T.localToUtc('America/New_York', '2026-03-08', '02:30').reason === 'nonexistent-local-time', '');
ok('tz 负偏移搜索', T.search('-0:30').length === 0 && T.search('+5:45').length === 1, '');
ok('hash 64B 候选无 sha3-256', !globalThis.SHT.hash.identify(globalThis.SHT.hash.digest('abc', 'sha3-512').hex).candidates.some((c) => c.algo === 'sha3-256'), '');
ok('password 周期 4 重复检测', globalThis.SHT.password.strength('Aa1!Aa1!Aa1!Aa1!').warnings.some((w) => /重复/.test(w)), '');
ok('id nanoid 长度上限 64', globalThis.SHT.id.nanoid(999).length === 64, '');
ok('conv 单位换算', Math.abs(CV.convertUnit(1, 'km', 'mi', CV.unitTables.length) - 0.621371192) < 1e-9, String(CV.convertUnit(1, 'km', 'mi', CV.unitTables.length)));
ok('conv 温度换算', CV.tempConvert(100, 'c', 'f') === 212 && CV.tempConvert(32, 'f', 'c') === 0, '');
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

/* ---------- summary ---------- */
const pass = results.filter((r) => r.pass).length;
const fail = results.length - pass;
for (const r of results.filter((x) => !x.pass)) console.log('FAIL  ' + r.name + '   ' + r.detail);
console.log('\nPASS=' + pass + '  FAIL=' + fail + '  TOTAL=' + results.length);
if (fail) process.exitCode = 1;

#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ipdb = require(path.join(ROOT, 'src', 'core', 'ipdb.js'));
const phoneloc = require(path.join(ROOT, 'src', 'core', 'phoneloc.js'));

const CSV_HEAD = {
  ip: 's,e,cc,prov,city,isp',
  phone: 'seg,prov,city,carrier,areaCode,type'
};

function parseArgs(argv) {
  const out = { ip: null, phone: null, outDir: path.join(ROOT, 'data'), date: new Date().toISOString().slice(0, 10), source: '' };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--ip') out.ip = argv[++i];
    else if (a === '--phone') out.phone = argv[++i];
    else if (a === '--out') out.outDir = path.resolve(argv[++i]);
    else if (a === '--date') out.date = argv[++i];
    else if (a === '--source') out.source = argv[++i];
    else if (a === '--help' || a === '-h') out.help = true;
  }
  return out;
}

function usage() {
  const lines = [
    '用法: node tools/gen-data.mjs [--ip 源文件] [--phone 源文件] [--out 目录] [--date YYYY-MM-DD] [--source 来源说明]',
    '',
    '支持的 IP 源: .csv（表头 ' + CSV_HEAD.ip + '）、.json（契约格式）、.txt（竖线分隔）、.dat（二进制地址库）',
    '支持的号码源: .csv（表头 ' + CSV_HEAD.phone + '）、.json（契约格式）、.dat（号段二进库）',
    '',
    '竖线分隔的 IP 文本按 起始IP|结束IP|国家|省|市|运营商[|国家码] 解析，',
    '字段顺序与常见的开源归属库导出格式一致；缺列的行跳过并计入错误数。',
    '',
    '未提供源文件时不会生成任何数据文件，仓库内保持空库状态。'
  ];
  process.stdout.write(lines.join('\n') + '\n');
}

function ipToU32(text) {
  const parts = String(text).trim().split('.');
  if (parts.length !== 4) return null;
  let n = 0;
  for (const p of parts) {
    const v = Number(p);
    if (!Number.isInteger(v) || v < 0 || v > 255) return null;
    n = n * 256 + v;
  }
  return n >>> 0;
}

/* 竖线分隔的 IP 段文本：0.0.0.0|0.255.255.255|国家|省|市|运营商|国家码 */
function importPipeText(text, source) {
  const ranges = [];
  let bad = 0;
  let reserved = 0;
  for (const line of String(text).split(/\r?\n/)) {
    if (!line.trim()) continue;
    const f = line.split('|');
    if (f.length < 6) { bad += 1; continue; }
    const s = ipToU32(f[0]);
    const e = ipToU32(f[1]);
    if (s === null || e === null || s > e) { bad += 1; continue; }
    const country = String(f[2] || '').trim();
    const prov = String(f[3] || '').trim();
    const city = String(f[4] || '').trim();
    const ispRaw = String(f[5] || '').trim();
    const cc = String(f[6] || '').trim();
    /* 保留段与全空占位不构成真实归属，跳过而不是记成空记录 */
    if (country === 'Reserved' || (!country && !prov && !city && !ispRaw)) { reserved += 1; continue; }
    const rec = { s, e };
    if (cc) rec.cc = cc;
    if (prov && prov !== '0') rec.prov = prov;
    if (city && city !== '0') rec.city = city;
    if (ispRaw && ispRaw !== '0') rec.isp = ispRaw;
    ranges.push(rec);
  }
  ranges.sort((a, b) => a.s - b.s || a.e - b.e);
  return { ok: true, ranges, bad, reserved, total: ranges.length, meta: { source: source || '竖线分隔文本', count: ranges.length } };
}

function readText(file) {
  return fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, '');
}

function buildIp(src, source, date) {
  const ext = path.extname(src).toLowerCase();
  let res;
  if (ext === '.dat') {
    res = ipdb.importBinary(new Uint8Array(fs.readFileSync(src)));
  } else if (ext === '.csv') {
    res = ipdb.importCsv(readText(src), source || path.basename(src));
  } else if (ext === '.txt') {
    res = importPipeText(readText(src), source || path.basename(src));
    if (res.ok && (res.bad || res.reserved)) {
      process.stdout.write('竖线文本：有效 ' + res.total + ' 条，跳过保留段 ' + res.reserved + ' 条，坏行 ' + res.bad + ' 条\n');
    }
  } else if (ext === '.json') {
    res = ipdb.importJson(readText(src));
  } else {
    return { ok: false, reason: 'unsupported-source' };
  }
  if (!res.ok) return res;
  /* 竖线文本直接给出 records，其余通道需回读已导入的库 */
  const doc = res.ranges
    ? { meta: { source: source || path.basename(src), updatedAt: date, count: res.ranges.length }, ranges: res.ranges }
    : ipdb.exportDoc();
  doc.meta.source = source || doc.meta.source || path.basename(src);
  doc.meta.updatedAt = date;
  doc.meta.count = doc.ranges.length;
  return { ok: true, doc };
}

/*
  号段二进库（小端序）：
    头 8 字节 = uint32 版本码 + uint32 首个索引偏移
    索引区每 9 字节 = uint32 7 位号段 + uint32 记录偏移（文件头绝对偏移）+ uint8 类型码
    记录区为 UTF-8 "省|市|邮编|区号"，\0 分隔
  类型码 1/2/3 记作普通手机，其余记作虚拟运营商。
*/
function importPhoneBinary(buf, source, date) {
  if (buf.length < 8) return { ok: false, reason: 'invalid-bytes' };
  const ver = buf.readUInt32LE(0);
  const firstIndex = buf.readUInt32LE(4);
  if (firstIndex < 8 || firstIndex >= buf.length) return { ok: false, reason: 'binary-format-unsupported' };
  const indexBytes = buf.length - firstIndex;
  if (indexBytes % 9 !== 0) return { ok: false, reason: 'binary-format-unsupported' };

  function readRecord(offset) {
    if (offset < 8 || offset >= firstIndex) return null;
    let end = offset;
    while (end < firstIndex && buf[end] !== 0) end += 1;
    const f = buf.toString('utf8', offset, end).split('|');
    return {
      prov: (f[0] || '').trim(),
      city: (f[1] || '').trim(),
      areaCode: (f[3] || '').trim()
    };
  }

  const CARRIER = { 1: '中国移动', 2: '中国联通', 3: '中国电信' };
  const segs = [];
  const count = indexBytes / 9;
  for (let i = 0; i < count; i += 1) {
    const p = firstIndex + i * 9;
    const prefix = buf.readUInt32LE(p);
    const recOff = buf.readUInt32LE(p + 4);
    const code = buf[p + 8];
    const rec = readRecord(recOff);
    if (!rec || !rec.prov) continue;
    const item = { seg: String(prefix).padStart(7, '0'), prov: rec.prov, city: rec.city };
    if (CARRIER[code]) item.carrier = CARRIER[code];
    if (rec.areaCode) item.areaCode = rec.areaCode;
    item.type = code >= 1 && code <= 3 ? 'mobile' : 'virtual';
    segs.push(item);
  }
  segs.sort((a, b) => a.seg.localeCompare(b.seg));
  return {
    ok: true,
    doc: {
      meta: { source: source || '号段二进库', updatedAt: date, count: segs.length },
      segs: segs
    },
    version: String(ver)
  };
}

function buildPhone(src, source, date) {
  const ext = path.extname(src).toLowerCase();
  let res;
  if (ext === '.csv') {
    res = phoneloc.importCsv(readText(src), source || path.basename(src));
  } else if (ext === '.json') {
    res = phoneloc.importJson(readText(src), source);
  } else if (ext === '.dat') {
    const bin = importPhoneBinary(fs.readFileSync(src), source || path.basename(src), date);
    if (!bin.ok) return bin;
    if (!bin.doc.segs.length) return { ok: false, reason: 'no-valid-rows' };
    process.stdout.write('号段二进库：版本码 ' + bin.version + '，解出 ' + bin.doc.segs.length + ' 条\n');
    return { ok: true, doc: bin.doc };
  } else {
    return { ok: false, reason: 'unsupported-source' };
  }
  if (!res.ok) return res;
  const doc = phoneloc.exportDoc();
  doc.meta.source = source || doc.meta.source || path.basename(src);
  doc.meta.updatedAt = date;
  doc.meta.count = doc.segs.length;
  return { ok: true, doc };
}

function writeOut(file, doc) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(doc, null, 2) + '\n', 'utf8');
  const bytes = fs.statSync(file).size;
  process.stdout.write('写入 ' + path.relative(ROOT, file) + ' 条目 ' + doc.meta.count + ' 字节 ' + bytes + ' 来源 ' + doc.meta.source + ' 日期 ' + doc.meta.updatedAt + '\n');
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) return usage();
  if (!args.ip && !args.phone) {
    process.stdout.write('未指定 --ip / --phone 源文件，保持空库，未生成任何数据文件。\n');
    return usage();
  }
  if (args.ip) {
    const r = buildIp(args.ip, args.source, args.date);
    if (!r.ok) process.stdout.write('IP 库生成失败: ' + r.reason + (r.error ? ' ' + r.error : '') + '\n');
    else if (!r.doc.ranges.length) process.stdout.write('IP 源无有效记录，未写文件。\n');
    else writeOut(path.join(args.outDir, 'ipv4.json'), r.doc);
  }
  if (args.phone) {
    const r = buildPhone(args.phone, args.source, args.date);
    if (!r.ok) process.stdout.write('号码库生成失败: ' + r.reason + (r.error ? ' ' + r.error : '') + '\n');
    else if (!r.doc.segs.length) process.stdout.write('号码源无有效记录，未写文件。\n');
    else writeOut(path.join(args.outDir, 'phone.json'), r.doc);
  }
}

main();

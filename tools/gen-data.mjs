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
    '支持的 IP 源: .csv（表头 ' + CSV_HEAD.ip + '）、.json（契约格式）、.dat（二进制地址库）',
    '支持的号码源: .csv（表头 ' + CSV_HEAD.phone + '）、.json（契约格式）',
    '',
    '未提供源文件时不会生成任何数据文件，仓库内保持空库状态。'
  ];
  process.stdout.write(lines.join('\n') + '\n');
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
  } else if (ext === '.json') {
    res = ipdb.importJson(readText(src));
  } else {
    return { ok: false, reason: 'unsupported-source' };
  }
  if (!res.ok) return res;
  const doc = ipdb.exportDoc();
  doc.meta.source = source || doc.meta.source || path.basename(src);
  doc.meta.updatedAt = date;
  doc.meta.count = doc.ranges.length;
  return { ok: true, doc };
}

function buildPhone(src, source, date) {
  const ext = path.extname(src).toLowerCase();
  let res;
  if (ext === '.csv') {
    res = phoneloc.importCsv(readText(src), source || path.basename(src));
  } else if (ext === '.json') {
    res = phoneloc.importJson(readText(src), source);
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

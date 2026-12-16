// release/zip.mjs —— 确定性 zip 写入（Node 内置，无外部依赖）。供 release/build-plugin.mjs 与 release/build-director-pack.mjs 共用。
// 固定时间戳（2026-01-01）、固定顺序、无额外字段：同一环境重复构建得到字节一致的 zip。同时写出 <out>.sha256。
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, basename } from 'node:path';
import { deflateRawSync } from 'node:zlib';

const EPOCH = new Date('2026-01-01T00:00:00Z'); // 固定时间戳：同版本重复构建得到字节一致的 zip
const sha256 = (p) => createHash('sha256').update(readFileSync(p)).digest('hex');
const CRC_TABLE = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const crc32 = (buf) => { let c = 0xFFFFFFFF; for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
export function zipDir(dir, out, top) {
  const entries = [];
  const walk = (d, rel) => {
    for (const e of readdirSync(d, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))) {
      const r = `${rel}/${e.name}`;
      if (e.isDirectory()) { entries.push({ name: `${r}/`, dir: true }); walk(join(d, e.name), r); }
      else entries.push({ name: r, data: readFileSync(join(d, e.name)), exec: e.name.endsWith('.sh') });
    }
  };
  walk(dir, top);
  const dosTime = ((EPOCH.getUTCHours() << 11) | (EPOCH.getUTCMinutes() << 5) | (EPOCH.getUTCSeconds() >> 1)) & 0xFFFF;
  const dosDate = (((EPOCH.getUTCFullYear() - 1980) << 9) | ((EPOCH.getUTCMonth() + 1) << 5) | EPOCH.getUTCDate()) & 0xFFFF;
  const parts = []; const central = []; let offset = 0;
  for (const e of entries) {
    const name = Buffer.from(e.name, 'utf8');
    const raw = e.dir ? Buffer.alloc(0) : e.data;
    const data = e.dir ? raw : deflateRawSync(raw, { level: 9 });
    const crc = e.dir ? 0 : crc32(raw);
    const lh = Buffer.alloc(30);
    lh.writeUInt32LE(0x04034b50, 0); lh.writeUInt16LE(20, 4); lh.writeUInt16LE(0, 6); lh.writeUInt16LE(e.dir ? 0 : 8, 8);
    lh.writeUInt16LE(dosTime, 10); lh.writeUInt16LE(dosDate, 12); lh.writeUInt32LE(crc, 14);
    lh.writeUInt32LE(data.length, 18); lh.writeUInt32LE(raw.length, 22); lh.writeUInt16LE(name.length, 26);
    parts.push(lh, name, data);
    const ch = Buffer.alloc(46);
    ch.writeUInt32LE(0x02014b50, 0); ch.writeUInt16LE((3 << 8) | 20, 4); ch.writeUInt16LE(20, 6); ch.writeUInt16LE(0, 8); ch.writeUInt16LE(e.dir ? 0 : 8, 10);
    ch.writeUInt16LE(dosTime, 12); ch.writeUInt16LE(dosDate, 14); ch.writeUInt32LE(crc, 16);
    ch.writeUInt32LE(data.length, 20); ch.writeUInt32LE(raw.length, 24); ch.writeUInt16LE(name.length, 28);
    ch.writeUInt32LE(((e.dir ? 0o40755 : e.exec ? 0o100755 : 0o100644) << 16) >>> 0, 38); ch.writeUInt32LE(offset, 42);
    central.push(ch, name);
    offset += lh.length + name.length + data.length;
  }
  const cd = Buffer.concat(central);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0); eocd.writeUInt16LE(entries.length, 8); eocd.writeUInt16LE(entries.length, 10); eocd.writeUInt32LE(cd.length, 12); eocd.writeUInt32LE(offset, 16);
  writeFileSync(out, Buffer.concat([...parts, cd, eocd]));
  writeFileSync(`${out}.sha256`, `${sha256(out)}  ${basename(out)}\n`);
}

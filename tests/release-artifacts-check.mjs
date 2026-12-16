// 只读核对 release/artifacts 下每个 zip：哈希、清单、解压测试、包内版本与校验文件。输出不含文件内容。
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { readFileSync, readdirSync, writeFileSync, mkdirSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const ROOT = process.cwd(); const ART = join(ROOT, 'release', 'artifacts'); const EV = join(ROOT, 'tests', 'evidence', 'release-001'); mkdirSync(EV, { recursive: true });
const sha = (b) => createHash('sha256').update(b).digest('hex');
const walk = (d, o = []) => { for (const e of readdirSync(d, { withFileTypes: true })) { const p = join(d, e.name); if (e.isDirectory()) walk(p, o); else o.push(p); } return o; };
const out = ['| 压缩包 | 字节 | sha256 与 .sha256 | 清单条数 = 包内文件数 | unzip -t | 包内版本 | 包内 checksums |', '|---|---|---|---|---|---|---|'];
let bad = 0;
for (const z of readdirSync(ART).filter((f) => f.endsWith('.zip')).sort()) {
  const name = z.replace(/\.zip$/, ''); const zip = join(ART, z); const size = readFileSync(zip).length;
  const h = sha(readFileSync(zip)); const hOk = existsSync(zip + '.sha256') && readFileSync(zip + '.sha256', 'utf8').split(/\s+/)[0] === h;
  const man = readFileSync(join(ART, name + '.manifest.txt'), 'utf8').split('\n').filter((l) => /^[0-9a-f]{64}  /.test(l));
  const dir = join(tmpdir(), 'aidev-artifacts-check-' + process.pid + '-' + name); mkdirSync(dir, { recursive: true });
  const t = spawnSync('unzip', ['-tqq', zip], { encoding: 'utf8' }); const tOk = t.status === 0 && !/error/i.test(t.stdout + t.stderr);
  const x = spawnSync('unzip', ['-o', '-qq', zip, '-d', dir], { encoding: 'utf8' }); const tops = readdirSync(dir); const top = tops.length === 1 ? join(dir, tops[0]) : join(dir, '(无顶层目录)'); const files = existsSync(top) ? walk(top) : []; // 插件包的顶层目录名是 aidev-os
  // 清单路径：插件与迁移包相对压缩包根（含顶层目录），总指挥与验收分包相对顶层目录；总指挥包的清单不含清单自身
  const self = existsSync(join(top, 'MANIFEST.txt')) ? 1 : 0;
  const manOk = x.status === 0 && man.length > 0 && files.length === man.length + self && man.every((l) => { const c = [join(dir, l.slice(66)), join(top, l.slice(66))].find((q) => existsSync(q)); return c && sha(readFileSync(c)) === l.slice(0, 64); });
  let ver = '—'; const vp = join(top, 'VERSION'); if (existsSync(vp)) ver = readFileSync(vp, 'utf8').trim();
  if (name.startsWith('aidev-os-plugin')) { const pj = JSON.parse(readFileSync(join(top, '.claude-plugin', 'plugin.json'), 'utf8')); ver = `${pj.version}（plugin.json）`; }
  let ck = '无此文件'; const cp = join(top, 'checksums.sha256');
  if (existsSync(cp)) { const L = readFileSync(cp, 'utf8').split('\n').filter(Boolean); const badCk = L.filter((l) => !existsSync(join(top, l.slice(66))) || sha(readFileSync(join(top, l.slice(66)))) !== l.slice(0, 64)); ck = `${L.length} 条，不符 ${badCk.length}`; if (badCk.length) bad++; }
  const verOk = ver === '—' ? /^Director-Acceptance|Development-Director/.test(name) : name.endsWith(ver.split('（')[0]);
  const row = { hOk, tOk, manOk, verOk }; if (!hOk || !tOk || !manOk || !verOk) bad++;
  out.push(`| ${z} | ${size} | ${hOk ? '一致' : '不符'} | ${manOk ? `相符（${man.length}）` : `不符（清单 ${man.length} / 包内 ${files.length}）`} | ${tOk ? '无错误' : '有错误'} | ${ver}${verOk ? '' : ' ✗ 与文件名不符'} | ${ck} |`);
  rmSync(dir, { recursive: true, force: true });
}
const txt = `# 发行包归档校验（只读；${new Date().toISOString()}）\n\n${out.join('\n')}\n\n== 汇总: ${bad === 0 ? '全部通过' : bad + ' 个包存在问题'} ==\n`;
writeFileSync(join(EV, 'ARTIFACTS.txt'), txt); console.log(txt);

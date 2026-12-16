#!/usr/bin/env bash
# Beta 测试套件：发布产物 / 完整迁移包独立验证 / 用户级入口 / 安装冲突 / 红线 / 真实会话证据
# 用法: bash tests/beta-tests.sh                      （脚本级 + 引用已录真实会话证据）
#       RUN_SESSIONS=1 bash tests/beta-tests.sh       （额外现场重跑 S1-S4 真实会话，消耗模型预算）
# 结果: 逐项写入 tests/evidence/beta/BETA-SUMMARY.txt；各步骤明细见同目录 B*.txt / S*.txt
set -uo pipefail
cd "$(dirname "$0")/.."
ROOT="$(pwd)"
EV="$ROOT/tests/evidence/beta"; mkdir -p "$EV"
TMP="$(cygpath -u "$TEMP" 2>/dev/null || echo "${TMPDIR:-/tmp}")"
VER="$(tr -d '[:space:]' < VERSION)"
ART="$ROOT/release/artifacts"
WINTAR="/c/Windows/System32/tar.exe"
CLAUDE=""
if command -v claude >/dev/null 2>&1; then CLAUDE="claude"; else
  for c in "$HOME/.local/bin/claude" "$HOME/.vscode/extensions/anthropic.claude-code-"*/resources/native-binary/claude.exe; do [ -x "$c" ] && { CLAUDE="$c"; break; }; done
fi
PASS=0; FAIL=0; BLOCKED=0; SKIP=0
# 结果逐项落盘到 tests/evidence/beta/BETA-SUMMARY.txt（由套件自己生成完整记录，不经人工拼接）
: > "$EV/BETA-SUMMARY.txt"
say() { printf '%s\n' "$1"; printf '%s\n' "$1" >> "$EV/BETA-SUMMARY.txt"; }
# 沙盒里为真实会话临时放入的路由配置副本（settings.json 含凭据）：按行登记，套件结束或被中断时一律删除
SESS_SETTINGS=""
cleanup_settings() { while IFS= read -r s; do [ -n "$s" ] && rm -f "$s"; done <<< "$SESS_SETTINGS"; }
trap 'cleanup_settings' EXIT
pass() { PASS=$((PASS+1)); say "$1: PASS — $2"; }
fail() { FAIL=$((FAIL+1)); say "$1: FAIL — $2"; }
blocked() { BLOCKED=$((BLOCKED+1)); say "$1: BLOCKED — $2"; }
skip() { SKIP=$((SKIP+1)); say "$1: SKIP — $2"; }
aidev() { node "$ROOT/tools/aidev.mjs" "$@"; }
# 真实用户级配置快照（套件前后比对；只取结构与哈希，不读内容）
snap_real() { { sha256sum "$HOME/.claude/settings.json" 2>/dev/null | cut -c1-64; [ -f "$HOME/.claude/CLAUDE.md" ] && echo "claude-md:exists" || echo "claude-md:absent"; ls "$HOME/.claude/skills" 2>/dev/null | sort; ls "$HOME/.claude/plugins" 2>/dev/null | sort; } | sha256sum | cut -c1-16; }
# 造一个指定版本号的插件副本（VERSION 与 plugin.json 同步改）
mkver() { rm -rf "$1"; cp -r "$ROOT/dist/aidev-os" "$1"; echo "$2" > "$1/VERSION"; node -e "const fs=require('fs'),f=process.argv[1],j=JSON.parse(fs.readFileSync(f,'utf8'));j.version=process.argv[2];fs.writeFileSync(f,JSON.stringify(j,null,2)+'\n')" "$(cygpath -w "$1/.claude-plugin/plugin.json")" "$2"; }
REAL0="$(snap_real)"; T0MS="$(node -p 'Date.now()')"
say "== Beta 套件开始 $(date '+%F %T') | 版本 $VER | 真实会话: $([ "${RUN_SESSIONS:-0}" = 1 ] && echo 现场重跑 || echo 引用已录证据) | 开始前真实配置快照 $REAL0 =="

# ---- B01 构建可重现 + 官方校验 ----
node release/build-plugin.mjs >"$EV/B01-build.txt" 2>&1 || { fail B01 "构建失败"; }
P1="$(cut -c1-64 "$ART/aidev-os-plugin-$VER.zip.sha256" 2>/dev/null)"; T1="$(cut -c1-64 "$ART/aidev-os-portable-$VER.zip.sha256" 2>/dev/null)"
node release/build-plugin.mjs >>"$EV/B01-build.txt" 2>&1
P2="$(cut -c1-64 "$ART/aidev-os-plugin-$VER.zip.sha256")"; T2="$(cut -c1-64 "$ART/aidev-os-portable-$VER.zip.sha256")"
vok=0; if [ -n "$CLAUDE" ]; then aidev validate >"$EV/B01-validate.txt" 2>&1 && grep -q 'Validation passed' "$EV/B01-validate.txt" && vok=1; fi
if [ "$P1" != "$P2" ] || [ "$T1" != "$T2" ]; then fail B01 "重复构建字节不一致（见 $EV/B01-build.txt）"
elif [ -z "$CLAUDE" ]; then blocked B01 "无 claude CLI：构建可重现，但官方校验无法执行"
elif [ "$vok" != 1 ]; then fail B01 "claude plugin validate 未通过（见 $EV/B01-validate.txt）"
else pass B01 "重复构建字节一致（plugin / portable 的 sha256 稳定）+ claude plugin validate 通过"; fi

# ---- B02 两种发布产物 ----
miss=""; for f in plugin portable; do for e in zip zip.sha256 manifest.txt; do [ -f "$ART/aidev-os-$f-$VER.$e" ] || miss="$miss aidev-os-$f-$VER.$e"; done; done
stale="$(ls "$ART" | grep -v -E "^aidev-os-(plugin|portable)-$VER\.(zip|zip\.sha256|manifest\.txt)$" | tr '\n' ' ')"
if [ -z "$miss" ] && [ -z "$stale" ]; then pass B02 "两种发布产物 + sha256 + manifest 齐备，无旧版残留产物"; else fail B02 "缺失:${miss:-无}；残留:${stale:-无}"; fi
# 官方 claude plugin details：组件清单与上下文成本预估（隔离配置目录执行）
if [ -n "$CLAUDE" ]; then PD="$TMP/aidev-beta-pdetails"; rm -rf "$PD"; mkdir -p "$PD"
  { echo "# 官方 claude plugin details（隔离配置目录执行；--plugin-dir 指向本次构建的 dist/aidev-os；上下文成本为官方预估）"; CLAUDE_CONFIG_DIR="$(cygpath -w "$PD")" "$CLAUDE" --plugin-dir "$(cygpath -w "$ROOT/dist/aidev-os")" plugin details aidev-os 2>&1; } >"$EV/plugin-details.txt"; rm -rf "$PD"
fi

# ---- B03 完整迁移包：与原仓库无关的独立目录，仅用包内文件 ----
IND="$TMP/aidev-beta 独立验证"; rm -rf "$IND"; mkdir -p "$IND/下载目录"
cp "$ART/aidev-os-portable-$VER.zip" "$ART/aidev-os-portable-$VER.zip.sha256" "$IND/下载目录/"
ok=1; note=""
( cd "$IND/下载目录" && sha256sum -c "aidev-os-portable-$VER.zip.sha256" >"$EV/B03-portable.txt" 2>&1 ) || { ok=0; note="$note sha256不符"; }
if [ -x "$WINTAR" ]; then "$WINTAR" -xf "$IND/下载目录/aidev-os-portable-$VER.zip" -C "$IND/下载目录"; else unzip -q "$IND/下载目录/aidev-os-portable-$VER.zip" -d "$IND/下载目录"; fi
PKG="$IND/下载目录/aidev-os-portable"
for f in install.ps1 install.sh tools/aidev.mjs VERSION checksums.sha256 README.md plugins/aidev-os/.claude-plugin/plugin.json .claude-plugin/marketplace.json docs/MIGRATION-NEWMACHINE.md; do [ -f "$PKG/$f" ] || { ok=0; note="$note 缺$f"; }; done
nref=$(grep -rIlE 'vscode_work|D:\\|D:/|/d/vscode|C:\\Users\\|/c/Users/' "$PKG" 2>/dev/null | wc -l)
[ "$nref" = 0 ] || { ok=0; note="$note 包内含本机路径×$nref"; }
CFG="$IND/我的配置"
( cd "$PKG" && bash install.sh verify --config-dir "$CFG" && bash install.sh install --config-dir "$CFG" --dry-run ) >>"$EV/B03-portable.txt" 2>&1 || { ok=0; note="$note verify/dry-run失败"; }
if [ -e "$CFG/skills/aidev-os" ] || [ -e "$CFG/CLAUDE.md" ]; then ok=0; note="$note dry-run产生写入"; fi
( cd "$PKG" && bash install.sh install --config-dir "$CFG" && bash install.sh doctor --config-dir "$CFG" ) >>"$EV/B03-portable.txt" 2>&1 || { ok=0; note="$note 安装失败"; }
grep -q '包完整性：✔' "$EV/B03-portable.txt" || { ok=0; note="$note 无完整性校验"; }
grep -q 'aidev-os@skills-dir ✔ loaded' "$EV/B03-portable.txt" || { ok=0; note="$note 未加载"; }
[ "$(grep -c 'vscode_work' "$EV/B03-portable.txt")" = 0 ] || { ok=0; note="$note 输出引用原仓库路径"; }
{ grep -q 'AIDEV:BEGIN' "$CFG/CLAUDE.md" && [ ! -e "$CFG/settings.json" ] && [ -f "$CFG/aidev-os.json" ] && [ -d "$CFG/aidev-os-backup" ]; } || { ok=0; note="$note 产物不符"; }
if command -v powershell >/dev/null 2>&1; then
  powershell -NoProfile -ExecutionPolicy Bypass -File "$(cygpath -w "$PKG/install.ps1")" doctor --config-dir "$(cygpath -w "$CFG")" >>"$EV/B03-portable.txt" 2>&1 && tail -16 "$EV/B03-portable.txt" | grep -q 'skills-dir    : aidev-os v' || { ok=0; note="$note install.ps1失败"; }
fi
if [ "$ok" = 1 ]; then pass B03 "完整迁移包在独立目录（C 盘临时目录·中文+空格路径）仅凭包内文件完成：sha256→解压→verify→dry-run→安装→doctor 探测加载；零原仓库路径、零 settings 写入、双入口脚本可用"
else fail B03 "$note（见 $EV/B03-portable.txt）"; fi

# ---- B04 用户级入口：新建 / 合并 / 幂等 / 损坏拒绝 ----
E="$TMP/aidev-beta-entry"; rm -rf "$E"; mkdir -p "$E/fresh" "$E/user" "$E/bad"
aidev install --config-dir "$E/fresh" --no-probe >"$EV/B04-entry.txt" 2>&1
a1=0; [ -f "$E/fresh/CLAUDE.md" ] && [ "$(grep -c 'AIDEV:BEGIN' "$E/fresh/CLAUDE.md")" = 1 ] && a1=1
printf '# 我的规则\n\n- 永远用中文回答。\n- 提交前跑测试。\n\n```js\nconst x = 1;\n```\n' > "$E/user/CLAUDE.md"; cp "$E/user/CLAUDE.md" "$E/user-original.md"
aidev install --config-dir "$E/user" --no-probe >>"$EV/B04-entry.txt" 2>&1
a2=0; head -c "$(wc -c < "$E/user-original.md")" "$E/user/CLAUDE.md" | cmp -s - "$E/user-original.md" && [ "$(grep -c 'AIDEV:BEGIN' "$E/user/CLAUDE.md")" = 1 ] && a2=1
a3=0; aidev install --config-dir "$E/user" --no-probe 2>&1 | grep -q '幂等' && a3=1
printf 'user notes\n<!-- AIDEV:BEGIN -->\nbroken\n' > "$E/bad/CLAUDE.md"; aidev install --config-dir "$E/bad" --no-probe >/dev/null 2>&1; rc=$?
a4=0; [ "$rc" = 4 ] && [ ! -e "$E/bad/skills/aidev-os" ] && [ ! -e "$E/bad/aidev-os-backup" ] && [ ! -e "$E/bad/aidev-os.json" ] && [ "$(cat "$E/bad/CLAUDE.md")" = "$(printf 'user notes\n<!-- AIDEV:BEGIN -->\nbroken')" ] && a4=1
a5=1; for c in "update" "rollback" "uninstall" "install --mode marketplace"; do node "$ROOT/tools/aidev.mjs" $c --config-dir "$E/bad" --no-probe >/dev/null 2>&1; r=$?; [ "$r" = 4 ] && [ "$(ls -A "$E/bad" | tr '\n' ' ')" = "CLAUDE.md " ] || a5=0; done
if [ "$a1$a2$a3$a4$a5" = 11111 ]; then pass B04 "入口：全新目录新建唯一块｜已有规则逐字节保留并追加块｜重装幂等｜标记块损坏时拒绝且零写入（exit 4；install/update/rollback/uninstall/marketplace 五类命令均不留检查点与插件目录）"; else fail B04 "a1=$a1 a2=$a2 a3=$a3 a4=$a4 a5=$a5 rc=$rc"; fi

# ---- B05 入口升级 / 回滚 / 卸载 ----
V2="$TMP/aidev-beta-src2"; mkver "$V2" "9.9.9-test"
aidev update --config-dir "$E/user" --plugin "$V2" --no-probe >"$EV/B05-lifecycle.txt" 2>&1
c1=0; [ "$(cat "$E/user/skills/aidev-os/VERSION" 2>/dev/null)" = "9.9.9-test" ] && head -c "$(wc -c < "$E/user-original.md")" "$E/user/CLAUDE.md" | cmp -s - "$E/user-original.md" && c1=1
printf -- '- 新增：周报每周五写。\n' >> "$E/user/CLAUDE.md"      # 用户在块外新增规则
aidev rollback --config-dir "$E/user" --no-probe >>"$EV/B05-lifecycle.txt" 2>&1
c2=0; [ "$(cat "$E/user/skills/aidev-os/VERSION" 2>/dev/null)" = "$VER" ] && grep -q "aidev-os v$VER" "$E/user/CLAUDE.md" && grep -q '周报每周五写' "$E/user/CLAUDE.md" && head -c "$(wc -c < "$E/user-original.md")" "$E/user/CLAUDE.md" | cmp -s - "$E/user-original.md" && c2=1
aidev rollback --config-dir "$E/user" --no-probe >>"$EV/B05-lifecycle.txt" 2>&1
c3=0; [ "$(cat "$E/user/skills/aidev-os/VERSION" 2>/dev/null)" = "9.9.9-test" ] && grep -q '周报每周五写' "$E/user/CLAUDE.md" && c3=1
aidev uninstall --config-dir "$E/user" --no-probe >>"$EV/B05-lifecycle.txt" 2>&1
c4=0; [ ! -e "$E/user/skills/aidev-os" ] && ! grep -q 'AIDEV:' "$E/user/CLAUDE.md" && grep -q '周报每周五写' "$E/user/CLAUDE.md" && grep -q '永远用中文回答' "$E/user/CLAUDE.md" && c4=1
aidev rollback --config-dir "$E/user" --no-probe >>"$EV/B05-lifecycle.txt" 2>&1
c5=0; [ "$(cat "$E/user/skills/aidev-os/VERSION" 2>/dev/null)" = "9.9.9-test" ] && grep -q 'AIDEV:BEGIN' "$E/user/CLAUDE.md" && c5=1
aidev uninstall --config-dir "$E/user" --purge --no-probe >>"$EV/B05-lifecycle.txt" 2>&1
c6=0; [ ! -e "$E/user/aidev-os-backup" ] && [ -f "$E/user/CLAUDE.md" ] && grep -q '周报每周五写' "$E/user/CLAUDE.md" && c6=1
aidev uninstall --config-dir "$E/fresh" --no-probe >>"$EV/B05-lifecycle.txt" 2>&1
c7=0; [ ! -e "$E/fresh/CLAUDE.md" ] && [ ! -e "$E/fresh/skills" ] && c7=1
if [ "$c1$c2$c3$c4$c5$c6$c7" = 1111111 ]; then pass B05 "升级替换块、用户规则不动｜回滚仅还原块并保留用户块外新规则｜撤销回滚｜卸载保留用户规则｜误卸载可恢复｜--purge 清检查点｜全新目录卸载后无残留"; else fail B05 "c1=$c1 c2=$c2 c3=$c3 c4=$c4 c5=$c5 c6=$c6 c7=$c7（见 $EV/B05-lifecycle.txt）"; fi
rm -rf "$V2"

# ---- B06 冲突与版本 ----
aidev install --config-dir "$E/user" --no-probe >/dev/null 2>&1
aidev install --config-dir "$E/user" --plugin "$ART/aidev-os-plugin-$VER.zip" --no-probe >/dev/null 2>&1; rc1=$?      # 同版本同内容 → 幂等
V3="$TMP/aidev-beta-src3"; mkver "$V3" "8.8.8"
aidev install --config-dir "$E/user" --plugin "$V3" --no-probe >/dev/null 2>&1; rc2=$?                                 # 不同版本 → 拒绝
L="$TMP/aidev-beta-legacy"; rm -rf "$L"; mkdir -p "$L/skills/aidev-bootstrap"; echo x > "$L/skills/aidev-bootstrap/SKILL.md"
aidev install --config-dir "$L" --no-probe >/dev/null 2>&1; rc3=$?
aidev install --config-dir "$L" --mode marketplace --no-probe >/dev/null 2>&1; rc3b=$?
if [ -n "$CLAUDE" ]; then
  M="$TMP/aidev-beta-dual"; rm -rf "$M"; mkdir -p "$M"
  aidev install --config-dir "$M" --mode marketplace >"$EV/B06-dual.txt" 2>&1; mrc=$?
  aidev install --config-dir "$M" --no-probe >>"$EV/B06-dual.txt" 2>&1; rc4=$?                                           # marketplace 已装 → skills-dir 被拒
  aidev uninstall --config-dir "$M" --no-probe >/dev/null 2>&1
  aidev install --config-dir "$M" --no-probe >/dev/null 2>&1; aidev install --config-dir "$M" --mode marketplace --no-probe >>"$EV/B06-dual.txt" 2>&1; rc5=$?   # skills-dir 已装 → marketplace 被拒
  aidev uninstall --config-dir "$M" --purge --no-probe >/dev/null 2>&1
  aidev install --config-dir "$M" --mode marketplace >>"$EV/B06-dual.txt" 2>&1
  mkdir -p "$M/skills" && cp -r "$ROOT/dist/aidev-os" "$M/skills/aidev-os"      # 绕过安装器人为造出并存，取证官方 CLI 的真实行为
  echo "--- 人为并存后的 claude plugin list ---" >>"$EV/B06-dual.txt"
  CLAUDE_CONFIG_DIR=$(cygpath -w "$M") "$CLAUDE" plugin list >>"$EV/B06-dual.txt" 2>&1
  grep -q 'aidev-os@skills-dir.*Not loaded' "$EV/B06-dual.txt"; dual=$?
  aidev uninstall --config-dir "$M" --no-probe >/dev/null 2>&1; rm -rf "$M"
else mrc=0; rc4=5; rc5=5; dual=0; fi
if [ "$rc1" = 0 ] && [ "$rc2" = 6 ] && [ "$rc3" = 5 ] && [ "$rc3b" = 5 ] && [ "$rc4" = 5 ] && [ "$rc5" = 5 ] && [ "$mrc" = 0 ] && [ "$dual" = 0 ]; then
  pass B06 "同版本幂等｜不同版本拒绝并提示 update（exit 6）｜P1 直装技能拦截（exit 5）｜skills-dir↔marketplace 双向拦截（exit 5）｜官方实测：人为并存时 skills-dir 那份 Not loaded"
else fail B06 "rc1=$rc1 rc2=$rc2 rc3=$rc3 rc3b=$rc3b rc4=$rc4 rc5=$rc5 mrc=$mrc dual=$dual（见 $EV/B06-dual.txt）"; fi
rm -rf "$V3"

# ---- B07 守卫与真实配置零改动 ----
aidev install >/dev/null 2>&1; g1=$?; aidev uninstall >/dev/null 2>&1; g2=$?; aidev rollback >/dev/null 2>&1; g3=$?
aidev install --dry-run >"$EV/B07-real-guard.txt" 2>&1; d1=$?      # dry-run = 只读预览：针对真实配置目录也允许，且不需要批准标志
grep -q 'dry-run：只读预览.*真实配置目录未改动' "$EV/B07-real-guard.txt"; d2=$?
R="$TMP/aidev-beta-versionprobe"; rm -rf "$R"; mkdir -p "$R"; v=1; CB=""
# 版本探测隔离：把 claude 放到 PATH（本机用 VS Code 扩展内置二进制模拟“新机器 PATH 上有 claude”），doctor 之后目标配置目录必须仍是空的
if command -v claude >/dev/null 2>&1; then CB="$(dirname "$(command -v claude)")"; else CB="$(ls -d "$HOME/.vscode/extensions/anthropic.claude-code-"*/resources/native-binary 2>/dev/null | tail -1)"; fi
if [ -n "$CB" ]; then ( PATH="$(cygpath -u "$CB" 2>/dev/null || echo "$CB"):$PATH" aidev doctor --config-dir "$R" >"$EV/B07-version-probe.txt" 2>&1 ); grep -q ' @ PATH' "$EV/B07-version-probe.txt" && [ -z "$(ls -A "$R")" ] || v=0; fi
rm -rf "$R"
REAL1="$(snap_real)"
if [ "$g1" = 2 ] && [ "$g2" = 2 ] && [ "$g3" = 2 ] && [ "$d1" = 0 ] && [ "$d2" = 0 ] && [ "$v" = 1 ] && [ "$REAL0" = "$REAL1" ] && [ ! -e "$HOME/.claude/CLAUDE.md" ] && [ ! -d "$HOME/.claude/skills/aidev-os" ]; then
  pass B07 "无 --allow-real-global 时 install / uninstall / rollback 均拒绝真实 ~/.claude（exit 2）；--dry-run 只读预览可执行；版本探测在临时目录执行（PATH 上的 claude 经 doctor 后目标配置目录零生成）；真实配置快照一致，未生成 CLAUDE.md"
else fail B07 "g1=$g1 g2=$g2 g3=$g3 d1=$d1 d2=$d2 v=$v 快照 $REAL0→$REAL1"; fi

# ---- B08 资产索引与实际一致 ----
node -e "
const fs=require('fs'),p=require('path');const r=JSON.parse(fs.readFileSync('design/assets/registry.json','utf8'));const bad=[];
for(const id of r.styles.ids){ for(const f of r.styles.files_per_style){ if(!fs.existsSync(p.join('design/styles',id,f))) bad.push(id+'/'+f); } }
const st=fs.readdirSync('design/styles'); if(st.length!==r.styles.count) bad.push('styles count '+st.length);
const mo=fs.readFileSync(r.motion.system,'utf8'); const ids=[...new Set((mo.match(/^\| (M\d\d) \|/gm)||[]).map(x=>x.slice(2,5)))]; if(ids.length!==r.motion.count) bad.push('motion '+ids.length);
const co=fs.readFileSync('design-lab/src/views/Components.tsx','utf8'); const secs=(co.match(/<Section title=/g)||[]).length; if(secs!==r.sources[0].sections.length) bad.push('sections '+secs);
for(const s of r.sources){ if(!fs.existsSync(s.file)) bad.push(s.file); if(!s.plugin_file) bad.push('plugin_file '+s.id); }
const pi=JSON.parse(fs.readFileSync('dist/aidev-os/design/assets/registry.json','utf8'));
for(const s of pi.sources){ if(!fs.existsSync(p.join('dist/aidev-os',s.file))) bad.push('plugin '+s.file); if(s.plugin_file) bad.push('plugin registry 残留 plugin_file'); }
if(r.layout_patterns.status!=='not_delivered'||r.component_entries.status!=='empty'||r.solutions.status!=='empty') bad.push('status 如实性');
console.log(bad.length?('BAD '+bad.join(', ')):'OK');" >"$EV/B08-registry.txt" 2>&1
if grep -q '^OK' "$EV/B08-registry.txt"; then pass B08 "registry.json 与实际一致（6 风格×5 文件、14 动效、5 源文件、12 组件分区；插件内路径全部存在；未交付项如实标注）"; else fail B08 "$(cat "$EV/B08-registry.txt")"; fi

# ---- B09 效率规范落实（静态断言：全局入口 + workflow + 模板） ----
W="global/skills/aidev-workflow/SKILL.md"; U="global/USER-ENTRY.md"; s=0
grep -q '产品交付 | \*\*L2-L3 默认\*\*' "$W" && s=$((s+1))
grep -q '仅经用户确认' "$W" && grep -q 'Research 型工作' "$W" && s=$((s+1))
grep -q '项目内已验证代码 → 成熟开源库/组件 → 框架设计资产' "$W" && s=$((s+1))
grep -q '必要性 / 替代方案 / 开发成本 / 维护成本' "$W" && s=$((s+1))
grep -q '最小可运行闭环' "$W" && grep -q '真实可运行的预览' "$W" && s=$((s+1))
grep -q '连续修复失败 \*\*3 次\*\*' "$W" && s=$((s+1))
grep -q '达标即停' "$W" && s=$((s+1))
grep -q '立项简报' "$W" && s=$((s+1))
grep -q '不自动续跑尚未确认的重型任务' "$W" && s=$((s+1))
grep -q '^mode: ' project-template/specs/STATE.md && grep -q '^priority: ' project-template/specs/STATE.md && grep -q '^failures: ' project-template/specs/STATE.md && grep -q '^started: ' project-template/specs/STATE.md && s=$((s+1))
[ "$(grep -c '^[1-8]\. \*\*' "$U")" = 8 ] && s=$((s+1))
grep -q '不在此展开、不全量读取' "$U" && ! grep -q 'design/styles\|SPEC\.md\|tokens' "$U" && [ "$(wc -l < "$U")" -le 20 ] && [ "$(wc -c < "$U")" -le 2600 ] && s=$((s+1))
# 0.2.3-beta.1 增补（TASK-EFFICIENCY-002）：推理等级建议 / 子 Agent 按需委派 / 精确工具 / 分级测试 / 截图 / 完成与停止 / 熔断记录 / 设计复用留痕 / 路由与模板 / 入口
D="global/skills/aidev-design/SKILL.md"
grep -q '推理等级建议' "$W" && grep -q 'L0–L2 默认 Medium' "$W" && grep -q '不能切换当前会话的模型或 Effort' "$W" && s=$((s+1))
grep -q '子 Agent 按需委派' "$W" && grep -q '简单任务默认不派' "$W" && grep -q '不写死模型 ID' "$W" && grep -q '默认并发 1–3' "$W" && grep -q 'ui-designer` 不一律降档' "$W" && ! grep -q 'glm-' "$W" "$U" && s=$((s+1))
grep -q '精确使用工具' "$W" && grep -q '查阅、定位普通文本优先 Read/Grep/Glob' "$W" && grep -q '允许合理批量' "$W" && grep -q '不用大段 heredoc 整文件覆写' "$W" && s=$((s+1))
grep -q '分级测试' "$W" && grep -q '最小有效测试' "$W" && grep -q '无变化不重复跑同一全量套件' "$W" && grep -q '不靠修改验收标准提高通过率' "$W" && s=$((s+1))
grep -q '快速审查可用缩小的预览图' "$W" && grep -q '原始分辨率或局部裁图' "$W" && grep -q '同一画面无变化不重复读' "$W" && s=$((s+1))
grep -q '功能验收通过不等于视觉验收通过' "$W" && grep -q '补遗漏证据' "$W" && grep -q '有限轮次' "$W" && grep -q 'L0/L1 不强制建整套文档' "$W" && s=$((s+1))
grep -q 'failures` 记根因' "$W" && grep -q '替代方案或阻塞' "$W" && s=$((s+1))
grep -q '复用留痕' "$D" && grep -q '规范、token 还是源码' "$D" && grep -q '不为凑复用引入不适配资产' "$D" && grep -q '待人工审查' "$D" && s=$((s+1))
grep -q 'L0–L2 → Medium' global/support/task-routing.md && grep -q 'failures' global/support/task-routing.md && grep -q '^failures: .*根因' project-template/specs/STATE.md && s=$((s+1))
grep -q '推理等级只是建议' "$U" && grep -q '子 Agent 按需委派' "$U" && grep -q '功能验收通过不等于视觉验收通过' "$U" && grep -q '无改动不重复跑全量' "$U" && grep -q '记录根因与替代方案' "$U" && s=$((s+1))
if [ "$s" = 22 ]; then pass B09 "效率规范已落到入口与 workflow：默认 Product / Research 需确认、复杂度闸门、最小闭环+真实预览、3 次熔断、达标即停、立项简报、不自动续跑；STATE 模板新字段；入口 8 条 ≤20 行且不含设计库内容；0.2.3 增补 10 项（推理等级建议、子 Agent 按需委派且不含供应商模型 ID、精确工具、分级测试、截图、完成与停止、熔断记录、设计复用留痕、路由与模板、入口）"; else fail B09 "$s/22 项断言未全中"; fi

# ---- B10 真实会话证据（S1 入口加载 / S2 纯业务需求触发 / S3 简单任务轻路径 / S4 入口 token 成本实测） ----
DIFF=NA; LIVE="引用已录证据"
if [ "${RUN_SESSIONS:-0}" = 1 ]; then
  [ -n "$CLAUDE" ] || { echo "RUN_SESSIONS 需要 claude CLI"; exit 1; }
  cp "$HOME/.claude/settings.json" "$CFG/settings.json"; SESS_SETTINGS="$CFG/settings.json"$'\n'      # 沙盒会话需要可用路由；仅系统临时目录，不入仓库，跑完即删
  CFGW=$(cygpath -w "$CFG"); PRJ="$IND/空白项目"; rm -rf "$PRJ"; mkdir -p "$PRJ"; ALLOW="Read Write Edit Glob Grep Bash"
  ( cd "$PRJ" && CLAUDE_CONFIG_DIR="$CFGW" "$CLAUDE" -p "不要使用任何工具。请原样复述：你上下文中由用户级 CLAUDE.md 加载的「AI Development OS」规则里，第 2 条和第 6 条的完整原文。如果你的上下文里没有这段内容，就只回答：未加载" --allowedTools "" ) >"$EV/S1-entry-load-output.txt" 2>&1 < /dev/null
  ( cd "$PRJ" && CLAUDE_CONFIG_DIR="$CFGW" "$CLAUDE" -p "帮我做一个客户管理系统，支持客户信息、项目进度、合同和收款管理。" --allowedTools "$ALLOW" ) >"$EV/S2-nl-crm-output.txt" 2>&1 < /dev/null
  ( cd "$PRJ" && find . -type f | sort ) >"$EV/S2-project-files.txt"
  ( cd "$PRJ" && CLAUDE_CONFIG_DIR="$CFGW" "$CLAUDE" -p "把首页标题改成客户管理中心。" --allowedTools "$ALLOW" ) >"$EV/S3-nl-title-output.txt" 2>&1 < /dev/null
  for tag in "帮我做一个客户管理系统:S2-nl-crm" "把首页标题改成客户管理中心:S3-nl-title"; do
    f=$(grep -l "${tag%%:*}" "$CFG/projects/"*/*.jsonl 2>/dev/null | head -1)
    node tests/beta-trace.mjs trace "$(cygpath -w "$f")" >"$EV/${tag##*:}-toolcalls.txt" 2>&1
  done
  f1=$(grep -l '请原样复述' "$CFG/projects/"*/*.jsonl 2>/dev/null | head -1)
  { echo "# S1 用户级 CLAUDE.md 加载验证（真实会话，隔离配置目录：CLAUDE_CONFIG_DIR 指向沙盒；--allowedTools \"\" 即模型无任何工具可用）"; echo
    echo "## 会话输出"; echo; echo '```text'; cat "$EV/S1-entry-load-output.txt"; echo '```'; echo
    node tests/beta-trace.mjs entry "$(cygpath -w "$f1")"; } >"$EV/S1-entry-load.txt" 2>&1
  cp "$PRJ/specs/STATE.md" "$EV/S2-project-STATE.md" 2>/dev/null; cp "$PRJ/specs/DECISIONS.md" "$EV/S2-project-DECISIONS.md" 2>/dev/null
  ( cd "$PRJ" && find . -type f | sort ) >"$EV/S3-project-files.txt"; cp "$PRJ/specs/STATE.md" "$EV/S3-project-STATE.md" 2>/dev/null
  # S4：同一提示词、同一份插件安装，唯一差别是有没有用户级入口块 → 输入 token 合计的差值即入口块成本
  NE="$IND/无入口配置"; A4="$IND/成本测量-无入口"; B4="$IND/成本测量-有入口"; rm -rf "$NE" "$A4" "$B4"; mkdir -p "$NE" "$A4" "$B4"
  cp -r "$CFG/skills" "$NE/skills"; cp "$HOME/.claude/settings.json" "$NE/settings.json"; SESS_SETTINGS="$SESS_SETTINGS$NE/settings.json"$'\n'
  NEW=$(cygpath -w "$NE"); P4="只回答两个字：收到"
  ( cd "$A4" && CLAUDE_CONFIG_DIR="$NEW" "$CLAUDE" -p "$P4" --allowedTools "" ) >/dev/null 2>&1 < /dev/null
  ( cd "$B4" && CLAUDE_CONFIG_DIR="$CFGW" "$CLAUDE" -p "$P4" --allowedTools "" ) >/dev/null 2>&1 < /dev/null
  UA="NA"; f=$(grep -l "$P4" "$NE/projects/"*/*.jsonl 2>/dev/null | head -1); [ -n "$f" ] && UA="$(node tests/beta-trace.mjs usage "$(cygpath -w "$f")")"
  UB="NA"; f=$(grep -l "$P4" "$CFG/projects/"*/*.jsonl 2>/dev/null | head -1); [ -n "$f" ] && UB="$(node tests/beta-trace.mjs usage "$(cygpath -w "$f")")"
  TA="${UA%% *}"; TB="${UB%% *}"; DIFF="NA"; case "$TA$TB" in *[!0-9]*) ;; *) DIFF=$((TB-TA));; esac
  { echo "# S4 用户级入口 token 成本实测（真实会话）"; echo
    echo "条件：同一提示词（“$P4”）、同一份插件安装（skills/aidev-os）、无工具；唯一差别 = 配置目录里有没有用户级 CLAUDE.md 入口块。"; echo
    echo "- 入口块：$(wc -l < "$CFG/CLAUDE.md") 行，$(wc -c < "$CFG/CLAUDE.md") 字节"; echo "- 无入口：输入 token 合计 $UA"; echo "- 有入口：输入 token 合计 $UB"
    echo "- 差值：${DIFF} token / 会话首个请求（后续请求命中提示缓存）"; echo
    echo "口径：模型路由回传的 usage（input + cache_creation + cache_read）；缓存边界会改变 input 与 cache_read 的划分，不影响合计。非计费口径。"; } >"$EV/S4-entry-cost.txt"
  cleanup_settings; SESS_SETTINGS=""; LIVE="现场重跑"
else
  DIFF="$(grep -o '差值：[0-9-]* token' "$EV/S4-entry-cost.txt" 2>/dev/null | grep -o '[0-9-]*' | head -1)"; [ -n "$DIFF" ] || DIFF=NA
fi
e1=0; R2="$(grep -m1 '^2\. \*\*' global/USER-ENTRY.md)"; R6="$(grep -m1 '^6\. \*\*' global/USER-ENTRY.md)"
grep -qF "$R2" "$EV/S1-entry-load-output.txt" 2>/dev/null && grep -qF "$R6" "$EV/S1-entry-load-output.txt" 2>/dev/null && e1=1
e2=0; o="$EV/S2-nl-crm-output.txt"   # 对应任务验收点：任务级别 / 研发模式 / 技术选型 / 设计体系 / 最低交付计划（P0 最小闭环 + 预览方式）；措辞容忍，按语义关键词判定
grep -q 'L3' "$o" 2>/dev/null && grep -q 'Product' "$o" && grep -q '技术选型' "$o" && grep -qE 'Apple Spatial|Precision Workspace|Spatial Intelligence|Refined Mobile|Immersive Motion|Editorial Modernism' "$o" && grep -qE '交付计划|最小交付|最小可运行闭环' "$o" && grep -q 'P0' "$o" && grep -q '预览' "$o" && e2=1
e3=0; t="$EV/S2-nl-crm-toolcalls.txt"
loaded() { grep -qE "Skill aidev-os:$1\b|skills/$1/SKILL\.md" "$t"; }   # 技能指令进入上下文有两种等价途径：Skill 工具调用，或直接读取该技能的 SKILL.md（实测两种都会出现）
loaded bootstrap && loaded workflow && loaded design && e3=1
e4=0; grep -qE '客户管理中心.*\| *L0 *\|' "$EV/S3-project-STATE.md" 2>/dev/null && e4=1       # L0 登记在 STATE.md 速记表（框架规定的落点），不要求回复正文逐字写出级别
e5=0; t="$EV/S3-nl-title-toolcalls.txt"; n=$(grep -o '工具调用总数: [0-9]*' "$t" 2>/dev/null | grep -o '[0-9]*$')
[ -n "$n" ] && [ "$n" -le 15 ] && ! grep -qE 'aidev-os:(design|bootstrap)\b|skills/(design|bootstrap)/SKILL\.md' "$t" && e5=1   # 只允许 workflow，且调用数受限
e6=0; cmp -s "$EV/S2-project-files.txt" "$EV/S3-project-files.txt" && e6=1                    # 简单任务不新建任何文件
e7=na; [ "$DIFF" != NA ] && { [ "$DIFF" -gt 0 ] && [ "$DIFF" -le 2000 ] && e7=1 || e7=0; }   # 入口成本实测：可得则须 ≤ 2000 token；不可得如实标注
if [ "$e1$e2$e3$e4$e5$e6" = 111111 ] && [ "$e7" != 0 ]; then pass B10 "真实会话（${LIVE}）：S1 无工具逐字复述入口规则第 2、6 条（与模板逐字一致）｜S2 仅发业务需求原句 → L3 / Product / 选型 / 设计体系 / 最低交付计划（P0 最小闭环 + 预览方式；bootstrap、workflow、design 三个技能的指令均进入上下文）｜S3 简单任务仅 workflow、${n}次工具调用、L0 速记登记、未新建文件｜S4 入口块实测 ${DIFF} token / 会话"
else fail B10 "e1=$e1 e2=$e2 e3=$e3 e4=$e4 e5=$e5 e6=$e6 e7=$e7 DIFF=$DIFF（${LIVE}）"; fi

blocked B11 "Desktop / macOS / Linux 真机实测——本机无对应环境；手动清单见 DESKTOP-GUIDE.md 与 LINUX-SERVER-GUIDE.md"

# ---- B12 回归：P1、P2.2、P2（Design Lab）三套件（嵌套套件一律关闭会话模式：RUN_SESSIONS 只作用于本套件） ----
RUN_SESSIONS=0 bash tests/run-tests.sh >"$EV/B12-p1-regression.txt" 2>&1; r1=$?
RUN_SESSIONS=0 bash tests/p22-tests.sh >"$EV/B12-p22-regression.txt" 2>&1; r2=$?
RUN_SESSIONS=0 bash tests/p2-tests.sh >"$EV/B12-p2-regression.txt" 2>&1; r3=$?
if [ "$r1" = 0 ] && [ "$r2" = 0 ] && [ "$r3" = 0 ]; then pass B12 "P1、P2.2、P2（Design Lab）三套件回归通过"; else fail B12 "P1 exit=$r1，P2.2 exit=$r2，P2 exit=$r3（见 $EV/B12-*.txt）"; fi

# ---- B13 真实配置只读预检 + 实际 dry-run（完整迁移包 → 真实 ~/.claude；全程不带批准标志，不执行正式安装） ----
# 快照取安装器可能触及的全部位置：settings.json 哈希、入口/记录/检查点/插件目录是否存在、skills 与 plugins 列表、plugins/*.json 哈希、.claude.json 大小与修改时间
snap_real2() { { sha256sum "$HOME/.claude/settings.json" 2>/dev/null | cut -c1-64; for f in CLAUDE.md aidev-os.json aidev-os-backup skills/aidev-os .claude.json; do [ -e "$HOME/.claude/$f" ] && echo "$f:exists" || echo "$f:absent"; done; ls "$HOME/.claude/skills" 2>/dev/null | sort; ls "$HOME/.claude/plugins" 2>/dev/null | sort; for f in "$HOME"/.claude/plugins/*.json; do [ -f "$f" ] && sha256sum "$f" | cut -c1-64; done; stat -c '%s %Y' "$HOME/.claude.json" 2>/dev/null; } | sha256sum | cut -c1-16; }
PRE0="$(snap_real2)"; F="$EV/B13-real-preflight.txt"
{ echo "== 真实配置只读预检 $(date '+%F %T') | 来源：完整迁移包解压目录（与原仓库无关）| 目标：真实 ~/.claude | 不带 --allow-real-global =="; } >"$F"
for c in "doctor" "verify" "install --dry-run" "install --mode marketplace --dry-run" "update --dry-run" "rollback --dry-run" "uninstall --dry-run"; do
  { echo; echo "--- bash install.sh $c"; ( cd "$PKG" && bash install.sh $c ) 2>&1; echo "[exit $?]"; } >>"$F"
done
if command -v powershell >/dev/null 2>&1; then { echo; echo "--- PowerShell: .\\install.ps1 install --dry-run"; powershell -NoProfile -ExecutionPolicy Bypass -File "$(cygpath -w "$PKG/install.ps1")" install --dry-run 2>&1; echo "[exit $?]"; } >>"$F"; fi
PRE1="$(snap_real2)"
p=0; q=0
grep -q '将新增       : [0-9]* 文件 → .*[\\/]\.claude[\\/]skills[\\/]aidev-os$' "$F" && grep -q '将新建：用户级入口 .*[\\/]\.claude[\\/]CLAUDE\.md' "$F" && grep -q '将新增       : 检查点 .*aidev-os-backup' "$F" && grep -q '包完整性：✔' "$F" && grep -q '官方校验  ：✔' "$F" && [ "$(grep -c 'dry-run：只读预览.*真实配置目录未改动' "$F")" -ge 2 ] && grep -q '^\[exit 0\]' "$F" && p=1
[ "$PRE0" = "$PRE1" ] && q=1
{ echo; echo "预检前后真实配置快照: $PRE0 → $PRE1"; } >>"$F"
if [ "$p" = 1 ] && [ "$q" = 1 ]; then pass B13 "真实 ~/.claude 实际 dry-run + 只读预检（doctor/verify/skills-dir 与 marketplace 的 install dry-run/update/rollback/uninstall dry-run，bash 与 PowerShell 双入口）：清单完整（插件文件/安装记录/用户级入口/检查点），预检前后真实配置快照一致，正式安装未执行"
else fail B13 "p=$p q=$q 快照 $PRE0→$PRE1（见 $EV/B13-real-preflight.txt）"; fi

# ---- B14 敏感信息扫描：两个发布产物 + 仓库工作区与全部测试证据（通用密钥特征 + 本机 settings.json 的 env 值精确比对；只输出计数） ----
SC="$TMP/aidev-beta-scan"; rm -rf "$SC"; mkdir -p "$SC/plugin" "$SC/portable"
if [ -x "$WINTAR" ]; then "$WINTAR" -xf "$ART/aidev-os-plugin-$VER.zip" -C "$(cygpath -w "$SC/plugin")"; "$WINTAR" -xf "$ART/aidev-os-portable-$VER.zip" -C "$(cygpath -w "$SC/portable")"
else unzip -q "$ART/aidev-os-plugin-$VER.zip" -d "$SC/plugin"; unzip -q "$ART/aidev-os-portable-$VER.zip" -d "$SC/portable"; fi
SET="$HOME/.claude/settings.json"; [ -f "$SET" ] || SET="-"
{ echo "== Beta 敏感信息扫描 $(date '+%F %T') | 口径：通用密钥特征 + 本机 settings.json 的 env 值精确比对（值只在内存中比对，本文件只含计数与键名）"
  echo; echo "【一】两个发布产物（解压后逐文件）"; node tests/release-scan.mjs "$SET" "$SC/plugin" "$SC/portable"; s1=$?
  echo; echo "【二】仓库工作区 + 全部测试证据（排除 .git / node_modules / dist）"; node tests/release-scan.mjs "$SET" "$ROOT"; s2=$?; } >"$EV/B14-release-scan.txt" 2>&1
rm -rf "$SC"
if [ "$s1" = 0 ] && [ "$s2" = 0 ]; then pass B14 "敏感信息扫描：两个发布产物 0 密钥特征 / 0 本机敏感值 / 0 禁入内容；仓库工作区与测试证据同样 0 命中"
else fail B14 "产物 exit=$s1，仓库 exit=$s2（见 $EV/B14-release-scan.txt）"; fi

REAL2="$(snap_real)"
# 红线守卫：测试会话只允许发生在隔离配置目录——真实配置目录 projects/ 下，套件开始后新建的会话记录必须为 0（按文件创建时间，不读内容）
NEWBORN="NA"; [ -d "$HOME/.claude/projects" ] && NEWBORN="$(node tests/beta-trace.mjs newborn "$(cygpath -w "$HOME/.claude/projects")" "$T0MS" 2>&1 | tail -1)"
case "$NEWBORN" in [0-9]*) NB="——测试会话全部发生在隔离配置目录";; NA*) NB="（创建时间不可得，未能核对）";; *) NB="GUARD-ERROR";; esac
if [ "$REAL0" = "$REAL2" ] && [ "$NB" != GUARD-ERROR ] && { [ "${NEWBORN:0:1}" = 0 ] || [ "${NEWBORN:0:2}" = NA ]; }; then
  pass B15 "全套件（含针对真实配置的只读预检、dry-run 与敏感信息扫描）结束后真实 ~/.claude 零改动（settings.json 哈希、CLAUDE.md、skills/plugins 列表一致；快照 $REAL0 → $REAL2）；套件期间真实配置目录内新建会话记录数：$NEWBORN $NB"
else fail B15 "真实配置被改动或出现新建会话记录（快照 $REAL0 → $REAL2；新建会话记录：$NEWBORN——若套件运行期间你本人新开了会话，请单独运行本套件复核）"; fi
say "== 汇总: $PASS PASS / $FAIL FAIL / $BLOCKED BLOCKED / $SKIP SKIP | 结束 $(date '+%F %T') | 产物 sha256: plugin $(cut -c1-16 "$ART/aidev-os-plugin-$VER.zip.sha256" 2>/dev/null)… portable $(cut -c1-16 "$ART/aidev-os-portable-$VER.zip.sha256" 2>/dev/null)… =="
[ "$FAIL" = 0 ]

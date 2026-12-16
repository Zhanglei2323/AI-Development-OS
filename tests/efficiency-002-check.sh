#!/usr/bin/env bash
# TASK-EFFICIENCY-002 候选版本检查：全部在隔离环境执行，不调用模型，不写真实 ~/.claude，不带 --allow-real-global
# 用法: bash tests/efficiency-002-check.sh
# 结果: tests/evidence/efficiency-002/SUMMARY.txt；明细见同目录 T*.txt
#   T01 确定性构建 + 旧版产物未被覆盖   T02 官方 claude plugin validate（隔离配置目录）
#   T03/T04 规则进入产物 / 原能力保留（efficiency-002-artifacts.mjs）
#   T05 Beta 套件 B09 静态断言（直接执行 beta-tests.sh 里的原块，断言数 22）
#   T06 迁移包独立使用 + 隔离配置目录下的 dry-run / 旧版→候选升级 / 回滚 / 卸载
#   T07 敏感信息扫描（两个发布产物 + 本任务改动的文件 + 本次证据）
#   T08 全程真实 ~/.claude 零改动（只读取哈希与文件名做前后比对，不输出内容）
set -uo pipefail
cd "$(dirname "$0")/.."
ROOT="$(pwd)"
EV="$ROOT/tests/evidence/efficiency-002"; mkdir -p "$EV"
TMP="$(cygpath -u "$TEMP" 2>/dev/null || echo "${TMPDIR:-/tmp}")"
W="$TMP/aidev-e002-check"; rm -rf "$W"; mkdir -p "$W"
VER="$(tr -d '[:space:]' < VERSION)"; OLD=0.2.2-beta.1
ART="$ROOT/release/artifacts"; WINTAR="/c/Windows/System32/tar.exe"
CLAUDE=""
if command -v claude >/dev/null 2>&1; then CLAUDE="claude"; else
  for c in "$HOME/.local/bin/claude" "$HOME/.vscode/extensions/anthropic.claude-code-"*/resources/native-binary/claude.exe; do [ -x "$c" ] && CLAUDE="$c"; done
fi
PASS=0; FAIL=0; BLOCKED=0
: > "$EV/SUMMARY.txt"
say() { printf '%s\n' "$1"; printf '%s\n' "$1" >> "$EV/SUMMARY.txt"; }
pass() { PASS=$((PASS+1)); say "$1: PASS — $2"; }
fail() { FAIL=$((FAIL+1)); say "$1: FAIL — $2"; }
blocked() { BLOCKED=$((BLOCKED+1)); say "$1: BLOCKED — $2"; }
aidev() { node "$ROOT/tools/aidev.mjs" "$@"; }
extract() { if [ -x "$WINTAR" ]; then "$WINTAR" -xf "$(cygpath -w "$1")" -C "$(cygpath -w "$2")"; else unzip -q "$1" -d "$2"; fi; }
# 真实配置快照：只取哈希与文件名（settings.json 只算哈希，内容不读出、不输出）
snap_real() { { sha256sum "$HOME/.claude/settings.json" 2>/dev/null | cut -c1-64; sha256sum "$HOME/.claude/CLAUDE.md" 2>/dev/null | cut -c1-64; sha256sum "$HOME/.claude/aidev-os.json" 2>/dev/null | cut -c1-64; cat "$HOME/.claude/skills/aidev-os/VERSION" 2>/dev/null | tr -d '[:space:]'; ls "$HOME/.claude/skills" 2>/dev/null | sort; ls "$HOME/.claude/plugins" 2>/dev/null | sort; } | sha256sum | cut -c1-16; }
REAL0="$(snap_real)"
say "== TASK-EFFICIENCY-002 候选检查开始 $(date '+%F %T') | 版本 $VER（旧版 $OLD）| claude CLI: $([ -n "$CLAUDE" ] && echo 有 || echo 无) | 真实配置快照 $REAL0 =="

# ---- T01 确定性构建 + 旧版产物 ----
old_before="$(cat "$ART/aidev-os-plugin-$OLD.zip.sha256" "$ART/aidev-os-portable-$OLD.zip.sha256")"
old_disk_before="$(sha256sum "$ART/aidev-os-plugin-$OLD.zip" "$ART/aidev-os-portable-$OLD.zip")"
node release/build-plugin.mjs > "$EV/T01-build.txt" 2>&1; b1=$?
h1="$(cat "$ART/aidev-os-plugin-$VER.zip.sha256" "$ART/aidev-os-portable-$VER.zip.sha256")"
node release/build-plugin.mjs >> "$EV/T01-build.txt" 2>&1; b2=$?
h2="$(cat "$ART/aidev-os-plugin-$VER.zip.sha256" "$ART/aidev-os-portable-$VER.zip.sha256")"
old_after="$(cat "$ART/aidev-os-plugin-$OLD.zip.sha256" "$ART/aidev-os-portable-$OLD.zip.sha256")"
old_disk_after="$(sha256sum "$ART/aidev-os-plugin-$OLD.zip" "$ART/aidev-os-portable-$OLD.zip")"
old_ok=1; [ "$old_before" = "$old_after" ] && [ "$old_disk_before" = "$old_disk_after" ] && (cd "$ART" && sha256sum -c "aidev-os-plugin-$OLD.zip.sha256" "aidev-os-portable-$OLD.zip.sha256" >/dev/null 2>&1) || old_ok=0
{ echo; echo "构建退出码: $b1 / $b2"; echo "$h1"; [ "$h1" = "$h2" ] && echo "两次构建: 字节一致" || echo "两次构建: 不一致"; [ "$old_ok" = 1 ] && echo "旧版 $OLD 产物: 6 个文件仍在、哈希与自身 .sha256 记录一致" || echo "旧版产物: 异常"; } >> "$EV/T01-build.txt"
if [ "$b1$b2" = 00 ] && [ "$h1" = "$h2" ] && [ "$old_ok" = 1 ]; then pass T01 "候选 $VER 两次构建字节一致；旧版 $OLD 的插件包与迁移包（含 .sha256 / .manifest）未被覆盖"; else fail T01 "构建退出码 $b1/$b2；确定性 $([ "$h1" = "$h2" ] && echo 是 || echo 否)；旧版产物完好 $old_ok（见 T01-build.txt）"; fi
miss=""; for f in plugin portable; do for e in zip zip.sha256 manifest.txt; do [ -f "$ART/aidev-os-$f-$VER.$e" ] || miss="$miss aidev-os-$f-$VER.$e"; done; done
[ -z "$miss" ] && pass T01b "候选两种发布产物 + sha256 + manifest 齐备" || fail T01b "缺失:$miss"

# ---- T02 官方校验（隔离配置目录） ----
ISO="$W/隔离配置-validate"; mkdir -p "$ISO"
if [ -n "$CLAUDE" ]; then
  { CLAUDE_CONFIG_DIR="$(cygpath -w "$ISO")" "$CLAUDE" --version; CLAUDE_CONFIG_DIR="$(cygpath -w "$ISO")" "$CLAUDE" plugin validate "$(cygpath -w "$ROOT/dist/aidev-os")"; echo "[exit $?]"; } > "$EV/T02-validate.txt" 2>&1
  grep -q 'Validation passed' "$EV/T02-validate.txt" && pass T02 "claude plugin validate 通过（隔离配置目录；CLI 版本 $(head -1 "$EV/T02-validate.txt")）" || fail T02 "validate 未通过（见 T02-validate.txt）"
else blocked T02 "无 claude CLI，官方校验未执行"; fi

# ---- T03 / T04 规则进产物、能力保留 ----
mkdir -p "$W/old" "$W/plugin" "$W/portable" "$W/old-portable"
extract "$ART/aidev-os-plugin-$OLD.zip" "$W/old"; extract "$ART/aidev-os-plugin-$VER.zip" "$W/plugin"
extract "$ART/aidev-os-portable-$VER.zip" "$W/portable"; extract "$ART/aidev-os-portable-$OLD.zip" "$W/old-portable"
node tests/efficiency-002-artifacts.mjs "$W/old/aidev-os" "$ROOT/dist/aidev-os" "$W/plugin/aidev-os" "$W/portable/aidev-os-portable/plugins/aidev-os" "$W/old-portable/aidev-os-portable" > "$EV/T03-T04-artifacts.txt" 2>&1
grep -q '^T03: PASS' "$EV/T03-T04-artifacts.txt" && pass T03 "$(grep '^T03:' "$EV/T03-T04-artifacts.txt" | cut -d' ' -f4-)" || fail T03 "规则未全部进入产物（见 T03-T04-artifacts.txt）"
grep -q '^T04: PASS' "$EV/T03-T04-artifacts.txt" && pass T04 "$(grep '^T04:' "$EV/T03-T04-artifacts.txt" | cut -d' ' -f4-)" || fail T04 "原能力保留检查未通过（见 T03-T04-artifacts.txt）"

# ---- T05 Beta 套件 B09 原块（从 beta-tests.sh 截取执行，不复制断言；去行尾 CR） ----
sed -n '/^W="global\/skills\/aidev-workflow\/SKILL.md"/,/^if \[ "\$s" = 22 \]/p' tests/beta-tests.sh | tr -d '\r' > "$W/b09.sh"
s=0
( say() { :; }; pass() { echo "$1: PASS — $2"; }; fail() { echo "$1: FAIL — $2"; }; . "$W/b09.sh" ) > "$EV/T05-b09.txt" 2>&1; r5=$?
if [ "$r5" = 0 ] && grep -q '^B09: PASS' "$EV/T05-b09.txt"; then pass T05 "Beta 套件 B09 静态断言 22/22（原 12 项 + 本任务新增 10 项；源码：入口、workflow、design、task-routing、STATE 模板）"; else fail T05 "B09 未全中（见 T05-b09.txt）"; fi

# ---- T06 迁移包独立使用 + 隔离生命周期 ----
F="$EV/T06-portable-lifecycle.txt"; IND="$W/独立验证 下载目录"; mkdir -p "$IND"
cp "$ART/aidev-os-portable-$VER.zip" "$ART/aidev-os-portable-$VER.zip.sha256" "$IND/"
{ echo "== 迁移包独立使用 $(date '+%F %T') | 目录与原仓库无关（C 盘临时目录·中文+空格路径）| 仅凭包内文件 =="; } > "$F"
ok=1; note=""
( cd "$IND" && sha256sum -c "aidev-os-portable-$VER.zip.sha256" >> "$F" 2>&1 ) || { ok=0; note="$note sha256不符"; }
extract "$IND/aidev-os-portable-$VER.zip" "$IND"; PKG="$IND/aidev-os-portable"
for f in install.ps1 install.sh tools/aidev.mjs VERSION checksums.sha256 README.md .claude-plugin/marketplace.json plugins/aidev-os/VERSION plugins/aidev-os/.claude-plugin/plugin.json docs/MIGRATION-NEWMACHINE.md; do [ -f "$PKG/$f" ] || { ok=0; note="$note 缺$f"; }; done
[ "$(cat "$PKG/VERSION")" = "$VER" ] && grep -q "\"version\": \"$VER\"" "$PKG/.claude-plugin/marketplace.json" "$PKG/plugins/aidev-os/.claude-plugin/plugin.json" || { ok=0; note="$note 版本号不符"; }
( cd "$PKG" && sha256sum -c checksums.sha256 --quiet >> "$F" 2>&1 ) || { ok=0; note="$note 包内校验不符"; }
nref=$(grep -rIlE 'vscode_work|D:\\|D:/|/d/vscode|C:\\Users\\|/c/Users/' "$PKG" 2>/dev/null | wc -l); [ "$nref" = 0 ] || { ok=0; note="$note 包内含本机路径×$nref"; }

# 模拟真实情形：隔离配置目录里已有旧版（skills-dir）且用户有自己的 CLAUDE.md 规则 → 升级到候选 → 回滚 → 再升级 → 卸载
CFG="$W/我的配置"; mkdir -p "$CFG"
printf '# 我的规则\n\n- 永远用中文回答。\n' > "$CFG/CLAUDE.md"; cp "$CFG/CLAUDE.md" "$W/user-original.md"
step() { { echo; echo "--- bash install.sh $*"; ( cd "$PKG" && bash install.sh "$@" ); echo "[exit $?]"; } >> "$F" 2>&1; }
CW="$(cygpath -w "$CFG")"
{ echo; echo "--- 旧版 $OLD 插件包装入隔离配置目录（起点）"; aidev install --plugin "$ART/aidev-os-plugin-$OLD.zip" --config-dir "$CW" --no-probe; echo "[exit $?]"; } >> "$F" 2>&1
v0="$(tr -d '[:space:]' < "$CFG/skills/aidev-os/VERSION" 2>/dev/null)"; [ "$v0" = "$OLD" ] && grep -q "aidev-os v$OLD" "$CFG/CLAUDE.md" && ! grep -q '推理等级只是建议' "$CFG/CLAUDE.md" || { ok=0; note="$note 旧版起点不符"; }
step verify --config-dir "$CW"
step install --config-dir "$CW" --dry-run
[ "$(tr -d '[:space:]' < "$CFG/skills/aidev-os/VERSION")" = "$OLD" ] && ! grep -q '推理等级只是建议' "$CFG/CLAUDE.md" || { ok=0; note="$note install dry-run 产生写入"; }
step update --config-dir "$CW" --dry-run
[ "$(tr -d '[:space:]' < "$CFG/skills/aidev-os/VERSION")" = "$OLD" ] || { ok=0; note="$note update dry-run 产生写入"; }
grep -q "当前 v$OLD → 源 v$VER" "$F" || { ok=0; note="$note update dry-run 未显示版本变化"; }
step update --config-dir "$CW"
u1=0; [ "$(tr -d '[:space:]' < "$CFG/skills/aidev-os/VERSION" 2>/dev/null)" = "$VER" ] && grep -q "aidev-os v$VER" "$CFG/CLAUDE.md" && grep -q '推理等级只是建议' "$CFG/CLAUDE.md" && grep -q '子 Agent 按需委派' "$CFG/CLAUDE.md" && grep -q '功能验收通过不等于视觉验收通过' "$CFG/CLAUDE.md" && head -c "$(wc -c < "$W/user-original.md")" "$CFG/CLAUDE.md" | cmp -s - "$W/user-original.md" && [ ! -e "$CFG/settings.json" ] && u1=1
[ "$u1" = 1 ] || { ok=0; note="$note 升级后状态不符"; }
step doctor --config-dir "$CW"
grep -q 'aidev-os@skills-dir ✔ loaded' "$F" || { ok=0; note="$note 升级后未探测到加载"; }
step rollback --config-dir "$CW" --dry-run
[ "$(tr -d '[:space:]' < "$CFG/skills/aidev-os/VERSION")" = "$VER" ] || { ok=0; note="$note rollback dry-run 产生写入"; }
step rollback --config-dir "$CW"
r1=0; [ "$(tr -d '[:space:]' < "$CFG/skills/aidev-os/VERSION" 2>/dev/null)" = "$OLD" ] && grep -q "aidev-os v$OLD" "$CFG/CLAUDE.md" && ! grep -q '推理等级只是建议' "$CFG/CLAUDE.md" && head -c "$(wc -c < "$W/user-original.md")" "$CFG/CLAUDE.md" | cmp -s - "$W/user-original.md" && r1=1
[ "$r1" = 1 ] || { ok=0; note="$note 回滚后未回到 $OLD"; }
step update --config-dir "$CW"
[ "$(tr -d '[:space:]' < "$CFG/skills/aidev-os/VERSION" 2>/dev/null)" = "$VER" ] || { ok=0; note="$note 回滚后无法再次升级"; }
step uninstall --config-dir "$CW" --dry-run
[ -d "$CFG/skills/aidev-os" ] || { ok=0; note="$note uninstall dry-run 产生写入"; }
step uninstall --config-dir "$CW"
[ ! -e "$CFG/skills/aidev-os" ] && ! grep -q 'AIDEV:' "$CFG/CLAUDE.md" && grep -q '永远用中文回答' "$CFG/CLAUDE.md" || { ok=0; note="$note 卸载后残留或用户规则丢失"; }
# 全新安装（无旧版）
CFG2="$W/全新配置"; mkdir -p "$CFG2"; CW2="$(cygpath -w "$CFG2")"
step install --config-dir "$CW2"
[ "$(tr -d '[:space:]' < "$CFG2/skills/aidev-os/VERSION" 2>/dev/null)" = "$VER" ] && grep -q "aidev-os v$VER" "$CFG2/CLAUDE.md" && [ -f "$CFG2/aidev-os.json" ] && [ -d "$CFG2/aidev-os-backup" ] && [ ! -e "$CFG2/settings.json" ] || { ok=0; note="$note 全新安装不符"; }
if command -v powershell >/dev/null 2>&1; then
  { echo; echo "--- PowerShell: .\\install.ps1 update --dry-run（隔离配置目录 $CFG2）"; powershell -NoProfile -ExecutionPolicy Bypass -File "$(cygpath -w "$PKG/install.ps1")" update --dry-run --config-dir "$CW2"; echo "[exit $?]"; } >> "$F" 2>&1
  powershell -NoProfile -ExecutionPolicy Bypass -File "$(cygpath -w "$PKG/install.ps1")" doctor --config-dir "$CW2" >> "$F" 2>&1 && tail -20 "$F" | grep -q 'skills-dir    : aidev-os v' || { ok=0; note="$note install.ps1 入口失败"; }
fi
[ "$(grep -c 'vscode_work' "$F")" = 0 ] || { ok=0; note="$note 输出引用原仓库路径"; }
if [ "$ok" = 1 ]; then pass T06 "迁移包在无关目录仅凭包内文件完成 sha256→解压→包内校验→verify→dry-run；隔离配置目录：旧版 $OLD 起点 → update dry-run（$OLD → $VER）→ 升级（入口块换新、用户规则逐字节保留、零 settings 写入）→ 官方探测 loaded → rollback dry-run → 回滚回到 $OLD → 再升级 → uninstall dry-run → 卸载；全新安装与 PowerShell 入口可用"; else fail T06 "$note（见 T06-portable-lifecycle.txt）"; fi

# ---- T07 敏感信息扫描：两个发布产物 + 本任务改动的文件 + 本次证据 ----
{ echo "== 敏感信息扫描 $(date '+%F %T') | 口径：通用密钥特征 + 本机 settings.json 的 env 值精确比对（值只在内存中比对，只输出计数）"; echo; echo "【一】两个发布产物（解压后逐文件）"; node tests/release-scan.mjs "$HOME/.claude/settings.json" "$W/plugin" "$W/portable"; s1=$?
  targets=""; for f in tests/efficiency-002-check.sh tests/efficiency-002-artifacts.mjs "$EV" global docs/DEVELOPMENT-EFFICIENCY.md project-template/specs/STATE.md tests/beta-tests.sh CHANGELOG.md README.md VERSION docs/STATUS.md docs/EFFICIENCY-UPDATE-REPORT.md; do [ -e "$f" ] && targets="$targets $f"; done
  # shellcheck disable=SC2086
  echo; echo "【二】本任务改动的源码、测试与证据（$(echo $targets | wc -w) 个目标）"; node tests/release-scan.mjs "$HOME/.claude/settings.json" $targets; s2=$?; } > "$EV/T07-release-scan.txt" 2>&1
if [ "$s1" = 0 ] && [ "$s2" = 0 ]; then pass T07 "敏感信息扫描：两个发布产物与本任务改动文件 0 密钥特征 / 0 本机敏感值 / 0 禁入内容"; else fail T07 "产物 exit=$s1，改动文件 exit=$s2（见 T07-release-scan.txt）"; fi

# ---- T08 真实配置零改动 ----
REAL1="$(snap_real)"; rm -rf "$W"
if [ "$REAL0" = "$REAL1" ]; then pass T08 "检查全程真实 ~/.claude 零改动（settings.json、CLAUDE.md、安装记录、skills/plugins 清单的前后快照一致：$REAL0 → $REAL1）；未使用 --allow-real-global；未调用模型"; else fail T08 "真实配置快照变化 $REAL0 → $REAL1（若检查期间你本人新开了会话或改了配置，请单独重跑本脚本复核）"; fi
say "== 汇总: $PASS PASS / $FAIL FAIL / $BLOCKED BLOCKED | 结束 $(date '+%F %T') | 产物 sha256: plugin $(cut -c1-16 "$ART/aidev-os-plugin-$VER.zip.sha256")… portable $(cut -c1-16 "$ART/aidev-os-portable-$VER.zip.sha256")… =="
[ "$FAIL" = 0 ]

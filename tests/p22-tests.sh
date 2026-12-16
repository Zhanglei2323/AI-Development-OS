#!/usr/bin/env bash
# P2.2 测试套件：原生插件封装 / 跨平台安装 / 迁移验证
# 用法: bash tests/p22-tests.sh          （脚本级 + 引用已归档会话证据）
#       RUN_SESSIONS=1 bash tests/p22-tests.sh   （额外在隔离配置目录现场重跑真实会话，输出到 evidence/p22/live/，消耗模型预算）
set -uo pipefail
cd "$(dirname "$0")/.."
ROOT="$(pwd)"
EV="$ROOT/tests/evidence/p22"; mkdir -p "$EV"
# claude CLI 自动探测（与 beta-tests.sh、安装器 tools/aidev.mjs 同一顺序：PATH → ~/.local/bin → 版本最高的 VS Code 扩展内置二进制；不再写死扩展版本号）
CLAUDE=""
if command -v claude >/dev/null 2>&1; then CLAUDE="claude"
elif [ -x "$HOME/.local/bin/claude" ]; then CLAUDE="$HOME/.local/bin/claude"
else CLAUDE="$(ls -d "$HOME/.vscode/extensions/anthropic.claude-code-"* 2>/dev/null | sort -V | tail -1)/resources/native-binary/claude.exe"; fi
SBX="$(cygpath -u "$TEMP" 2>/dev/null || echo /tmp)/aidev-p22-新机 沙盒"   # 含中文+空格：刻意覆盖苛刻路径
PASS=0; FAIL=0; BLOCKED=0
pass() { PASS=$((PASS+1)); printf '%s\n' "P22-$1: PASS — $2"; }
fail() { FAIL=$((FAIL+1)); printf '%s\n' "P22-$1: FAIL — $2"; }
blocked() { BLOCKED=$((BLOCKED+1)); printf '%s\n' "P22-$1: BLOCKED — $2"; }

# 真实 ~/.claude 不触碰基线（套件前后比对）
REAL_SHA="$(sha256sum "$HOME/.claude/settings.json" 2>/dev/null | awk '{print $1}')"
REAL_AIDEV="$(ls -d "$HOME/.claude/skills/aidev-os" 2>/dev/null || true)"

echo "== P2.2 套件开始 $(date '+%F %T') | 沙盒: $SBX =="

# ---- P22-T01 构建 + 官方校验（官方 CLI 一律在隔离配置目录执行：只读命令也会在配置目录生成状态文件） ----
VCFG="$SBX/validate-cfg"; rm -rf "$VCFG"; mkdir -p "$VCFG"
if [ -z "$CLAUDE" ] || { [ "$CLAUDE" != "claude" ] && [ ! -x "$CLAUDE" ]; }; then
  node release/build-plugin.mjs >"$EV/T01-build.txt" 2>&1 && grep -q 'dist/aidev-os' "$EV/T01-build.txt" \
    && blocked T01 "未找到 claude CLI（PATH、~/.local/bin、VS Code 扩展）：构建通过，官方校验未执行" || fail T01 "构建失败（见 $EV/T01-build.txt）"
else
  { echo "claude CLI: $CLAUDE"; CLAUDE_CONFIG_DIR="$(cygpath -w "$VCFG")" "$CLAUDE" --version; } >"$EV/T01-cli.txt" 2>&1
  node release/build-plugin.mjs >"$EV/T01-build.txt" 2>&1 \
    && grep -q 'dist/aidev-os' "$EV/T01-build.txt" \
    && CLAUDE_CONFIG_DIR="$(cygpath -w "$VCFG")" "$CLAUDE" plugin validate dist/aidev-os >"$EV/T01-validate.txt" 2>&1 \
    && grep -q 'Validation passed' "$EV/T01-validate.txt" \
    && pass T01 "构建 + claude plugin validate 通过" || fail T01 "构建或官方校验失败（见 $EV/T01-*.txt）"
fi
rm -rf "$VCFG"

# ---- P22-T02 插件零硬编码（占位符/旧技能名残留） ----
if ! grep -rn '<框架>\|aidev-bootstrap\|aidev-workflow\|aidev-design' dist/aidev-os --include='*.md' | grep -qv 'aidev-os:'; then
  pass T02 "插件文本无 <框架> 占位符与未限定技能名残留"
else
  fail T02 "存在未转换引用（见上）"
fi

# ---- P22-T03 源框架无机器特定路径 ----
if ! grep -rInE 'D:\\\\vscode|/d/vscode|/c/Users/PC' global/ deploy/ design/ project-template/ tech-selection.md tools/ release/ --include='*.md' --include='*.sh' --include='*.mjs' --include='*.json' 2>/dev/null | grep -v node_modules; then
  pass T03 "框架源无 D 盘/用户名硬编码"
else
  fail T03 "源存在机器特定路径"
fi

# ---- P22-T04 真实全局守卫（exit=2 拒绝写真实 ~/.claude） ----
node tools/aidev.mjs install >/dev/null 2>&1; rc=$?
[ "$rc" = "2" ] && pass T04 "无 --allow-real-global 时拒绝真实 ~/.claude（exit=2）" || fail T04 "守卫失效 exit=$rc"

# ---- P22-T05 安装生命周期（doctor/dry-run/install/幂等/中文空格路径/零 settings 写入） ----
rm -rf "$SBX"; mkdir -p "$SBX/config" "$SBX/homeproj"
node tools/aidev.mjs install --config-dir "$SBX/config" --dry-run >"$EV/T05-dryrun.txt" 2>&1
node tools/aidev.mjs install --config-dir "$SBX/config" >"$EV/T05-install.txt" 2>&1
idem=$(node tools/aidev.mjs install --config-dir "$SBX/config" 2>&1 | tail -1)
[ -f "$SBX/config/skills/aidev-os/.claude-plugin/plugin.json" ] \
  && [ ! -f "$SBX/config/settings.json" ] \
  && echo "$idem" | grep -q '幂等' \
  && pass T05 "安装成功（中文+空格路径）；幂等；未写 settings.json" \
  || fail T05 "安装异常（见 $EV/T05-*.txt）"

# ---- P22-T06 升级/回滚/卸载/用户文件保全 ----
rm -rf dist/aidev-os-testsrc; cp -r dist/aidev-os dist/aidev-os-testsrc; echo "0.2.1-test" > dist/aidev-os-testsrc/VERSION
sed -i 's/"version": "[^"]*"/"version": "0.2.1-test"/' dist/aidev-os-testsrc/.claude-plugin/plugin.json
VER0="$(tr -d '[:space:]' < VERSION)"
node tools/aidev.mjs update --plugin dist/aidev-os-testsrc --config-dir "$SBX/config" >"$EV/T06-update.txt" 2>&1
v1=$(cat "$SBX/config/skills/aidev-os/VERSION" 2>/dev/null)
node tools/aidev.mjs rollback --config-dir "$SBX/config" >>"$EV/T06-update.txt" 2>&1
v2=$(cat "$SBX/config/skills/aidev-os/VERSION" 2>/dev/null)
echo keep > "$SBX/config/user-file.txt"
node tools/aidev.mjs uninstall --purge --config-dir "$SBX/config" >>"$EV/T06-update.txt" 2>&1
if [ "$v1" = "0.2.1-test" ] && [ "$v2" = "$VER0" ] \
  && [ ! -d "$SBX/config/skills/aidev-os" ] && [ -f "$SBX/config/user-file.txt" ] && [ ! -f "$SBX/config/CLAUDE.md" ]; then
  pass T06 "升级→回滚→卸载全链 + 用户文件保全"
else
  fail T06 "生命周期异常 v1=$v1 v2=$v2"
fi
rm -rf dist/aidev-os-testsrc

# ---- P22-T07 双入口（install.sh / install.ps1） ----
node tools/aidev.mjs install --config-dir "$SBX/config" >/dev/null 2>&1
bash install.sh doctor --config-dir "$SBX/config" >"$EV/T07-entries.txt" 2>&1 \
  && grep -q 'skills-dir    : aidev-os v' "$EV/T07-entries.txt" && ok1=1
powershell -NoProfile -ExecutionPolicy Bypass -File install.ps1 doctor --config-dir "$(cygpath -w "$SBX/config")" >>"$EV/T07-entries.txt" 2>&1 \
  && grep -q 'skills-dir    : aidev-os v' "$EV/T07-entries.txt" && ok2=1
[ "${ok1:-0}" = 1 ] && [ "${ok2:-0}" = 1 ] && pass T07 "Shell 与 PowerShell 入口均工作" || fail T07 "入口失败（见 $EV/T07-entries.txt）"

# ---- P22-T08 marketplace 官方命令模式（隔离配置） ----
rm -rf "$SBX/cfg4"
node tools/aidev.mjs install --mode marketplace --config-dir "$SBX/cfg4" >"$EV/T08-marketplace.txt" 2>&1
grep -q 'Successfully installed plugin' "$EV/T08-marketplace.txt" \
  && pass T08 "claude plugin marketplace add + install 官方链路（隔离 CLAUDE_CONFIG_DIR）" \
  || fail T08 "marketplace 模式失败（见 $EV/T08-marketplace.txt）"

# ---- P22-T09 doctor 输出完整（OS/CLI/插件/环境/工具链/风险） ----
node tools/aidev.mjs doctor --config-dir "$SBX/config" >"$EV/T09-doctor.txt" 2>&1
for k in 'OS' 'Claude Code' '兼容性' 'skills-dir' '用户级入口' 'CC Switch'; do grep -q "$k" "$EV/T09-doctor.txt" || { miss="$miss $k"; }; done
[ -z "${miss:-}" ] && pass T09 "doctor 检出全部环境维度" || fail T09 "doctor 缺字段:$miss"

# ---- P22-T10 zip 分发产物安装（原生插件包） ----
z=$(ls release/artifacts/aidev-os-plugin-*.zip | head -1)
rm -rf "$SBX/cfg5"
node tools/aidev.mjs install --plugin "$z" --config-dir "$SBX/cfg5" >"$EV/T10-zip.txt" 2>&1
[ -f "$SBX/cfg5/skills/aidev-os/VERSION" ] \
  && (cd "$(dirname "$z")" && sha256sum -c "$(basename "$z").sha256" >>"$EV/T10-zip.txt" 2>&1) \
  && pass T10 "zip 产物安装 + sha256 校验通过" || fail T10 "zip 安装/校验失败"

# ---- P22-T11 真实会话证据（默认引用已录证据；RUN_SESSIONS=1 额外现场重跑） ----
# 红线：测试会话只允许在隔离配置目录（CLAUDE_CONFIG_DIR=沙盒）运行，绝不以真实 ~/.claude 启动会话；
#       现场输出写入 evidence/p22/live/，不覆盖已归档的历史证据。
if [ "${RUN_SESSIONS:-0}" = "1" ]; then
  LIVE="$EV/live"; rm -rf "$LIVE"; mkdir -p "$LIVE"
  SBXW=$(cygpath -w "$SBX/config"); mkdir -p "$SBX/config"
  cp "$HOME/.claude/settings.json" "$SBX/config/settings.json"      # 沙盒会话需要可用路由；含凭据，仅系统临时目录，跑完即删
  trap 'rm -f "$SBX/config/settings.json"' EXIT
  CLAUDE_CONFIG_DIR="$SBXW" "$CLAUDE" --plugin-dir "$(cygpath -w "$ROOT/dist/aidev-os")" -p "/aidev-os:bootstrap 读取插件根目录下的 VERSION 文件，报告版本号与三个技能加载状态，三行以内。" --allowedTools "Read" >"$LIVE/T02-plugin-session.txt" 2>&1 || true
  cd "$SBX/homeproj" && CLAUDE_CONFIG_DIR="$SBXW" "$CLAUDE" -p "恢复上次中断的任务，给我一屏简报。" --allowedTools "Read Glob Grep Bash" >"$LIVE/T08-session-recovery.txt" 2>&1 || true
  cd "$SBX/homeproj" && CLAUDE_CONFIG_DIR="$SBXW" "$CLAUDE" -p "读出 specs/STATE.md 的 status 值（L0 小任务，不要建新文件）。" --allowedTools "Read Glob Grep" >"$LIVE/T09-l0-lightpath.txt" 2>&1 || true
  cd "$ROOT"; rm -f "$SBX/config/settings.json"; trap - EXIT
  echo "现场会话输出（隔离配置目录）: $LIVE；归档证据 $EV/T*.txt 未改动"
fi
ok=1
grep -q '0\.2' "$EV/T02-plugin-session.txt" 2>/dev/null || ok=0
grep -qE 'READY|未接入' "$EV/T08-session-recovery.txt" 2>/dev/null || ok=0
grep -q 'READY' "$EV/T09-l0-lightpath.txt" 2>/dev/null || ok=0
[ -f "$EV/T07-newmachine-nl-init.txt" ] || ok=0
[ "$ok" = 1 ] && pass T11 "P2.2 历史会话证据齐备（归档时的插件版本，早于 0.2.1 版本号提交：--plugin-dir 加载 / NL 触发初始化 / 恢复 / L0）；最新会话证据见 Beta 套件 B10" || fail T11 "会话证据缺失（$EV）"

# ---- BLOCKED 登记 ----
blocked T12 "Desktop 客户端 / macOS / Linux 真机实测——本机无对应环境；已提供手动验证清单（PHASE-02.2-ACCEPTANCE）"

# ---- 真实 ~/.claude 未触碰终检 ----
NOW_SHA="$(sha256sum "$HOME/.claude/settings.json" 2>/dev/null | awk '{print $1}')"
NOW_AIDEV="$(ls -d "$HOME/.claude/skills/aidev-os" 2>/dev/null || true)"
if [ "$REAL_SHA" = "$NOW_SHA" ] && [ "$REAL_AIDEV" = "$NOW_AIDEV" ] && [ ! -e "$HOME/.claude/CLAUDE.md" ]; then
  pass T13 "真实 ~/.claude 全程零改动（settings.json 哈希一致，未安装 aidev-os，未生成 CLAUDE.md）"
else
  fail T13 "真实 ~/.claude 被改动！"
fi

echo "== 汇总: $PASS PASS / $FAIL FAIL / $BLOCKED BLOCKED =="
[ "$FAIL" = 0 ]

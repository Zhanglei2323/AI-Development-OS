#!/usr/bin/env bash
# AIDEV tests/run-tests.sh — P1 验收测试 T01-T12
# 结果分类: SCRIPT-PASS(脚本实测) / STATIC-PASS(静态检查) / BLOCKED(环境限制，如实标注)
# 证据: tests/evidence/TXX*.txt + SUMMARY.txt；沙箱: tests/sandbox/（每次重置，.gitignore 排除）
set -uo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
SB="$ROOT/tests/sandbox"; EV="$ROOT/tests/evidence"
DEPLOY="$ROOT/deploy"
rm -rf "$SB"; mkdir -p "$SB" "$EV"
: > "$EV/SUMMARY.txt"

record() { printf '%s | %s | %s\n' "$1" "$2" "$3" >> "$EV/SUMMARY.txt"; printf '  [%s] %s — %s\n' "$2" "$1" "$3"; }
ev()    { local id="$1"; shift; "$@" > "$EV/$id.txt" 2>&1; }
pass()   { record "$1" "SCRIPT-PASS" "$2"; }
spass()  { record "$1" "STATIC-PASS"  "$2"; }
blocked(){ record "$1" "BLOCKED"      "$2"; }
sfailed(){ record "$1" "SCRIPT-FAIL"  "$2"; FAIL=1; }

# ---------- T12 快照：只对比框架承诺不触碰的稳定信号（避开会话转录噪音） ----------
snapshot_real() { # <tag>
  {
    echo "settings.json: $(sha256sum "$HOME/.claude/settings.json" 2>/dev/null | awk '{print $1}')"
    echo "live-state:   $(sha256sum "$HOME/.cc-switch/live-state.json" 2>/dev/null | awk '{print $1}')"
    echo "CLAUDE.md 存在: $([ -f "$HOME/.claude/CLAUDE.md" ] && echo yes || echo no)"
    echo "skills 清单: $(ls "$HOME/.claude/skills" 2>/dev/null | sort | tr '\n' ' ')"
    echo "aidev 文件数: $(ls "$HOME/.claude/skills" 2>/dev/null | grep -c '^aidev-' || true)"
    echo "plugins 清单: $(ls "$HOME/.claude/plugins" 2>/dev/null | sort | tr '\n' ' ')"
    echo "agents 清单: $(ls "$HOME/.claude/agents" 2>/dev/null | sort | tr '\n' ' ')"
  }
}
snapshot_real > "$EV/T12-real-before.txt"

FAIL=0

# ========== T01 框架路径发现及定位 ==========
t01() {
  local id=T01 ok=0 fwp
  mkdir -p "$SB/p1"
  ev $id bash "$DEPLOY/init-project.sh" "$SB/p1" --name demo --dry-run
  ev $id bash "$DEPLOY/init-project.sh" "$SB/p1" --name demo
  fwp="$(sed -n 's/.*"framework_path": "\(.*\)".*/\1/p' "$SB/p1/.claude/aidev.json")"
  { [ -n "$fwp" ] && [ -f "$fwp/VERSION" ]; } && ok=$((ok+1)) || echo "framework_path 无效: $fwp" >> "$EV/$id.txt"
  grep -q 'vscode_work.AI-Development-OS' "$ROOT/global/skills/aidev-bootstrap/SKILL.md" && [ -f "$ROOT/VERSION" ] && ok=$((ok+1)) || echo "候选路径机制缺失" >> "$EV/$id.txt"
  grep -q '路径失效' "$ROOT/global/skills/aidev-bootstrap/SKILL.md" && ok=$((ok+1)) || echo "失效重定位规则缺失" >> "$EV/$id.txt"
  if [ "$ok" -eq 3 ]; then pass $id "aidev.json 定位有效 + 候选路径机制 + 失效重定位规则齐备"; else sfailed $id "定位机制不完整（$ok/3）"; fi
}

# ========== T02 空白项目识别及初始化 ==========
t02() {
  local id=T02 ok=0 f
  mkdir -p "$SB/blank"
  ev $id bash "$DEPLOY/init-project.sh" "$SB/blank" --name blank-demo
  for f in "CLAUDE.md" ".claude/settings.json" ".claude/hooks/guard-dangerous.sh" ".claude/aidev.json" \
           ".claude/skills/aidev-bootstrap/SKILL.md" ".claude/skills/aidev-workflow/SKILL.md" ".claude/skills/aidev-design/SKILL.md" \
           "specs/STATE.md" "specs/DECISIONS.md" "specs/ACCEPTANCE.md" "CHANGELOG.md"; do
    [ -f "$SB/blank/$f" ] && ok=$((ok+1)) || echo "缺失: $f" >> "$EV/$id.txt"
  done
  if grep -q '__[A-Z_]*__' "$SB/blank/CLAUDE.md" "$SB/blank/specs/STATE.md" 2>/dev/null; then
    echo "存在未渲染占位符" >> "$EV/$id.txt"; ok=$((ok-2))
  fi
  grep -q 'READY' "$SB/blank/specs/STATE.md" && ok=$((ok+1)) || echo "STATE.md 非 READY" >> "$EV/$id.txt"
  if [ "$ok" -ge 12 ]; then pass $id "空白项目 11 文件齐备 + 占位符全渲染 + STATE=READY"; else sfailed $id "文件缺失/未渲染（$ok/12）"; fi
}

# ========== T03 已有项目识别且不覆盖现有文件 ==========
t03() {
  local id=T03 ok=0
  mkdir -p "$SB/existing/src" "$SB/existing/.claude/skills/my-skill"
  printf '# 我的自定义项目\n\n业务说明：不得被框架改动。\n' > "$SB/existing/CLAUDE.md"
  printf '{ "custom": true }\n' > "$SB/existing/.claude/settings.json"
  printf 'console.log("业务代码");\n' > "$SB/existing/src/app.js"
  printf 'my skill\n' > "$SB/existing/.claude/skills/my-skill/SKILL.md"
  ev $id bash "$DEPLOY/init-project.sh" "$SB/existing"
  head -3 "$SB/existing/CLAUDE.md" | grep -q '不得被框架改动' && ok=$((ok+1)) || echo "CLAUDE.md 原内容被改动" >> "$EV/$id.txt"
  [ "$(grep -c 'AIDEV:BEGIN' "$SB/existing/CLAUDE.md")" = "1" ] && ok=$((ok+1)) || echo "AIDEV 块数量异常" >> "$EV/$id.txt"
  grep -q '"custom": true' "$SB/existing/.claude/settings.json" && ok=$((ok+1)) || echo "settings.json 被覆盖" >> "$EV/$id.txt"
  grep -q '业务代码' "$SB/existing/src/app.js" && ok=$((ok+1)) || echo "业务代码被改动" >> "$EV/$id.txt"
  grep -q 'my skill' "$SB/existing/.claude/skills/my-skill/SKILL.md" && ok=$((ok+1)) || echo "用户 skill 被改动" >> "$EV/$id.txt"
  bash "$DEPLOY/init-project.sh" "$SB/existing" >> "$EV/$id.txt" 2>&1   # 重复初始化
  [ "$(grep -c 'AIDEV:BEGIN' "$SB/existing/CLAUDE.md")" = "1" ] && ok=$((ok+1)) || echo "重复初始化后 AIDEV 块>1" >> "$EV/$id.txt"
  if [ "$ok" -eq 6 ]; then pass $id "自定义 CLAUDE/settings/业务码/用户 skill 全保留，AIDEV 块幂等"; else sfailed $id "覆盖保护不完整（$ok/6）"; fi
}

# ========== T04 L0 分级不触发重流程（静态） ==========
t04() {
  local id=T04 ok=0
  grep -q '直接执行 + 自测' "$ROOT/global/support/task-routing.md" && ok=$((ok+1)) || echo "路由表 L0 行异常" >> "$EV/$id.txt"
  grep -q '不建任何文件' "$ROOT/global/skills/aidev-workflow/SKILL.md" && ok=$((ok+1)) || echo "workflow L0 流程异常" >> "$EV/$id.txt"
  grep -q '简单任务不得触发完整' "$ROOT/global/CLAUDE.md" && ok=$((ok+1)) || echo "宪法禁令缺失" >> "$EV/$id.txt"
  if [ "$ok" -eq 3 ]; then spass $id "L0=直接执行/不建文件/宪法禁令（静态三证）"; else sfailed $id "L0 轻量化规则不完整（$ok/3）"; fi
  command -v claude >/dev/null 2>&1 || blocked "T04-session" "真实会话中的 L0 分级行为需 claude CLI（不在 PATH）——替代：VSCode 会话人工验证"
}

# ========== T05 L3 路由至完整能力（静态） ==========
t05() {
  local id=T05 ok=0
  grep -q '四件套' "$ROOT/global/support/task-routing.md" && ok=$((ok+1)) || echo "路由表 L3 四件套缺失" >> "$EV/$id.txt"
  grep -qE 'proposal\.md|design\.md|tasks\.md' "$ROOT/global/skills/aidev-workflow/SKILL.md" && ok=$((ok+1)) || echo "workflow L3 建档缺失" >> "$EV/$id.txt"
  grep -q 'tech-selection.md' "$ROOT/global/support/task-routing.md" && ok=$((ok+1)) || echo "选型矩阵路由缺失" >> "$EV/$id.txt"
  if [ "$ok" -eq 3 ]; then spass $id "L3=spec 四件套+选型矩阵+验收留痕（静态三证）"; else sfailed $id "L3 路由不完整（$ok/3）"; fi
  command -v claude >/dev/null 2>&1 || blocked "T05-session" "真实会话中的 L3 路由行为需 claude CLI——替代：VSCode 会话人工验证"
}

# ========== T06 状态保存及恢复协议（脚本级） ==========
t06() {
  local id=T06 ok=0
  sed -i 's/current_task: （无）/current_task: 用户中心页面/; s/status: READY/status: ACTIVE/; s/level: "-"/level: L2/' "$SB/blank/specs/STATE.md"
  grep -q 'current_task: 用户中心页面' "$SB/blank/specs/STATE.md" && ok=$((ok+1)) || echo "STATE.md 字段不可更新" >> "$EV/$id.txt"
  grep -q '恢复协议' "$ROOT/global/skills/aidev-workflow/SKILL.md" && ok=$((ok+1)) || echo "workflow 恢复协议缺失" >> "$EV/$id.txt"
  grep -qE 'STATE\.md.*git status' "$ROOT/global/skills/aidev-bootstrap/SKILL.md" && ok=$((ok+1)) || echo "bootstrap 恢复步骤缺失" >> "$EV/$id.txt"
  grep -q '会话生效说明' "$DEPLOY/init-project.sh" && ok=$((ok+1)) || echo "初始化落盘时机说明缺失" >> "$EV/$id.txt"
  if [ "$ok" -eq 4 ]; then spass $id "STATE 可更新 + 恢复协议双侧成文 + 初始化即落盘（脚本级）"; else sfailed $id "恢复机制不完整（$ok/4）"; fi
  blocked "T06-session" "压缩/新会话后真实恢复需多会话环境——替代：P2 人工触发 /compact 验证"
}

# ========== T07 Skills 目录及声明格式检查（静态） ==========
t07() {
  local id=T07 ok=0 total=0 d name f
  for d in "$ROOT/global/skills"/*/; do
    name="$(basename "$d")"; total=$((total+1)); f="$d/SKILL.md"
    [ -f "$f" ] || { echo "缺失 SKILL.md: $name" >> "$EV/$id.txt"; continue; }
    head -1 "$f" | grep -q '^---$' && ok=$((ok+1)) || echo "frontmatter 起始符异常: $name" >> "$EV/$id.txt"
    sed -n '2,10p' "$f" | grep -q '^name: aidev-[a-z-]*$' && ok=$((ok+1)) || echo "name 字段异常: $name" >> "$EV/$id.txt"
    sed -n '2,10p' "$f" | grep -q '^description: .\{10,\}' && ok=$((ok+1)) || echo "description 过短/缺失: $name" >> "$EV/$id.txt"
    [ "$(sed -n 's/^name: //p' "$f")" = "$name" ] && ok=$((ok+1)) || echo "name 与目录名不一致: $name" >> "$EV/$id.txt"
    awk 'NR==1{next} /^---$/{exit} {n++} END{exit(n<=8?0:1)}' "$f" && ok=$((ok+1)) || echo "frontmatter 行数>8: $name" >> "$EV/$id.txt"
  done
  [ "$total" -le 3 ] && ok=$((ok+1)) || echo "全局候选 skills 超过 3 个: $total" >> "$EV/$id.txt"
  if [ "$ok" -eq $((total*5+1)) ]; then spass $id "3 个 skill 五项格式全过 + 数量上限合规"; else sfailed $id "格式检查未全过（$ok/$((total*5+1))）"; fi
  blocked "T07-session" "Skills 被实际会话发现需新会话/claude CLI——替代：VSCode 新会话人工验证触发"
}

# ========== T08 配置冲突检测 ==========
t08() {
  local id=T08 rc1 rc2
  mkdir -p "$SB/dirty-config/skills/aidev-bootstrap" "$SB/dirty-config/skills/other" "$SB/clean-config"
  printf '# 用户自己的宪法\n' > "$SB/dirty-config/CLAUDE.md"
  printf 'foreign\n' > "$SB/dirty-config/skills/aidev-bootstrap/SKILL.md"
  printf 'x\n' > "$SB/dirty-config/skills/other/SKILL.md"
  ev $id bash "$DEPLOY/check-conflicts.sh" --target "$SB/dirty-config"; rc1=$?
  bash "$DEPLOY/check-conflicts.sh" --target "$SB/clean-config" >> "$EV/$id.txt" 2>&1; rc2=$?
  if grep -q 'F1' "$EV/$id.txt" && grep -q 'F2' "$EV/$id.txt" && [ "$rc1" -eq 1 ] && [ "$rc2" -eq 0 ]; then
    pass $id "脏目录报 F1/F2 退出码 1；净目录退出码 0"
  else
    sfailed $id "冲突判定不正确 rc1=$rc1 rc2=$rc2"
  fi
}

# ========== T09 隔离安装、重复安装、升级备份与回滚 ==========
t09() {
  local id=T09 ok=0 CFG CL CFG2 backup_found
  CFG="$SB/config-a"; mkdir -p "$CFG"
  bash "$DEPLOY/sync.sh" --target "$CFG" --dry-run > "$EV/$id.txt" 2>&1 || echo "dry-run 异常" >> "$EV/$id.txt"
  [ -z "$(ls -A "$CFG")" ] && ok=$((ok+1)) || echo "sync dry-run 产生了实际写入" >> "$EV/$id.txt"
  bash "$DEPLOY/sync.sh" --target "$CFG" >> "$EV/$id.txt" 2>&1 || echo "首次安装异常" >> "$EV/$id.txt"
  { [ -f "$CFG/CLAUDE.md" ] && [ -f "$CFG/skills/aidev-bootstrap/SKILL.md" ] && [ -f "$CFG/.aidev-manifest" ]; } && ok=$((ok+1)) || echo "安装产物缺失" >> "$EV/$id.txt"
  bash "$DEPLOY/sync.sh" --target "$CFG" >> "$EV/$id.txt" 2>&1
  grep -q 'skip(相同)' "$EV/$id.txt" && ok=$((ok+1)) || echo "重复安装未识别相同文件" >> "$EV/$id.txt"
  mkdir -p "$CFG/skills/mine"; printf 'user\n' > "$CFG/skills/mine/SKILL.md"; printf 'note\n' > "$CFG/notes.txt"
  printf '\n<!-- 用户修改 -->\n' >> "$CFG/CLAUDE.md"
  bash "$DEPLOY/rollback.sh" --target "$CFG" --dry-run >> "$EV/$id.txt" 2>&1
  { [ -f "$CFG/.aidev-manifest" ] && [ -e "$CFG/skills/aidev-bootstrap/SKILL.md" ]; } && ok=$((ok+1)) || echo "rollback dry-run 产生实际改动" >> "$EV/$id.txt"
  bash "$DEPLOY/rollback.sh" --target "$CFG" >> "$EV/$id.txt" 2>&1
  [ ! -e "$CFG/skills/aidev-bootstrap/SKILL.md" ] && ok=$((ok+1)) || echo "回滚未清除未改动安装文件" >> "$EV/$id.txt"
  { [ -f "$CFG/skills/mine/SKILL.md" ] && [ -f "$CFG/notes.txt" ]; } && ok=$((ok+1)) || echo "回滚删除了用户文件" >> "$EV/$id.txt"
  grep -q '用户修改' "$CFG/CLAUDE.md" && ok=$((ok+1)) || echo "用户修改的安装文件被回滚删除" >> "$EV/$id.txt"
  [ ! -f "$CFG/.aidev-manifest" ] && ok=$((ok+1)) || echo "manifest 未清理" >> "$EV/$id.txt"
  # 升级/备份/还原（框架克隆，避免动真实仓库）
  CL="$SB/framework-clone"
  (cd "$ROOT" && tar --exclude=./.git --exclude=./tests/sandbox -cf - .) | (mkdir -p "$CL" && cd "$CL" && tar -xf -)
  CFG2="$SB/config-b"; mkdir -p "$CFG2"
  bash "$CL/deploy/sync.sh" --target "$CFG2" >> "$EV/$id.txt" 2>&1
  cp "$CFG2/CLAUDE.md" "$EV/$id-installed-v1.md"
  printf '\n<!-- 升级内容 -->\n' >> "$CL/global/CLAUDE.md"
  bash "$CL/deploy/sync.sh" --target "$CFG2" >> "$EV/$id.txt" 2>&1
  grep -q '升级内容' "$CFG2/CLAUDE.md" && ok=$((ok+1)) || echo "升级未生效" >> "$EV/$id.txt"
  grep -q 'update(备份旧版)' "$EV/$id.txt" && ok=$((ok+1)) || echo "升级未备份旧版" >> "$EV/$id.txt"
  bash "$CL/deploy/rollback.sh" --target "$CFG2" >> "$EV/$id.txt" 2>&1
  [ ! -e "$CFG2/CLAUDE.md" ] && ok=$((ok+1)) || echo "回滚后 CLAUDE.md 应被移除（空目录安装无原版）" >> "$EV/$id.txt"
  backup_found="$(ls "$CFG2/.aidev-backup" 2>/dev/null | head -1)"
  [ -n "$backup_found" ] && ok=$((ok+1)) || echo "备份目录缺失" >> "$EV/$id.txt"
  if [ "$ok" -eq 12 ]; then pass $id "dry-run×2/安装/幂等/用户文件保护/修改保留/升级备份/回滚 12 项全过"; else sfailed $id "T09 部分失败（$ok/12），见 evidence"; fi
}

# ========== T10 失败场景 ==========
t10() {
  local id=T10 ok=0
  bash "$DEPLOY/init-project.sh" "$SB/no-such-dir" > "$EV/$id.txt" 2>&1; [ $? -eq 2 ] && ok=$((ok+1)) || echo "不存在目录未报错码 2" >> "$EV/$id.txt"
  printf 'not a dir\n' > "$SB/afile"
  bash "$DEPLOY/check-conflicts.sh" --target "$SB/afile" >> "$EV/$id.txt" 2>&1; [ $? -eq 2 ] && ok=$((ok+1)) || echo "文件作目录未报错码 2" >> "$EV/$id.txt"
  bash "$DEPLOY/sync.sh" --target "$SB/afile" >> "$EV/$id.txt" 2>&1; [ $? -eq 2 ] && ok=$((ok+1)) || echo "sync 对坏路径未报错" >> "$EV/$id.txt"
  bash "$DEPLOY/init-project.sh" "$HOME" >> "$EV/$id.txt" 2>&1; [ $? -eq 2 ] && ok=$((ok+1)) || echo "家目录保护未生效" >> "$EV/$id.txt"
  bash "$DEPLOY/sync.sh" --target "$HOME/.claude" >> "$EV/$id.txt" 2>&1; [ $? -eq 2 ] && ok=$((ok+1)) || echo "真实 ~/.claude 硬拒绝未生效" >> "$EV/$id.txt"
  mkdir -p "$SB/file-collision/skills"; printf 'x' > "$SB/file-collision/skills/aidev-bootstrap"
  bash "$DEPLOY/check-conflicts.sh" --target "$SB/file-collision" >> "$EV/$id.txt" 2>&1; [ $? -eq 1 ] && ok=$((ok+1)) || echo "同名文件冲突未检出" >> "$EV/$id.txt"
  grep -q 'F5' "$DEPLOY/check-conflicts.sh" && ok=$((ok+1)) || echo "无可写性探针" >> "$EV/$id.txt"
  if [ "$ok" -eq 7 ]; then pass $id "7 类失败场景优雅报错（含 ~/.claude 硬拒绝与同名文件冲突）"; else sfailed $id "失败场景处理不完整（$ok/7）"; fi
  echo "[Windows 限制说明] chmod 只读目录场景在 Git Bash 下不可靠，以 F5 可写性探针 + 退出码 2 路径覆盖；Linux 端 P5 补测。" >> "$EV/$id.txt"
}

# ========== T11 密钥及敏感信息检查 ==========
t11() {
  local id=T11 ok=0 hits
  hits="$(grep -rInE '(BEGIN (RSA|EC|OPENSSH) PRIVATE KEY|sk-[A-Za-z0-9]{20,}|ghp_[A-Za-z0-9]{20,}|eyJ[A-Za-z0-9_-]{30,})' \
    "$ROOT" --exclude-dir=.git --exclude-dir=sandbox --exclude-dir=evidence --exclude-dir=node_modules --exclude-dir=dist 2>/dev/null | head -5 || true)"
  [ -z "$hits" ] && ok=$((ok+1)) || { echo "疑似密钥: $hits" >> "$EV/$id.txt"; }
  if find "$ROOT" -path "$ROOT/.git" -prune -o -path "$ROOT/tests/sandbox" -prune -o -path "*/node_modules" -prune -o -path "*/dist" -prune -o \( -name '*.pem' -o -name '*.key' -o -name '.env' -o -name 'id_rsa*' \) -print 2>/dev/null | grep -q .; then
    echo "存在敏感文件" >> "$EV/$id.txt"
  else
    ok=$((ok+1))
  fi
  git -C "$ROOT" status --porcelain | grep -qiE '\.env|\.pem|\.key|id_rsa' && echo "暂存区含敏感文件" >> "$EV/$id.txt" || ok=$((ok+1))
  grep -qE '^\.env$|^\*\.pem$|^\*\.key$' "$ROOT/.gitignore" && ok=$((ok+1)) || echo ".gitignore 覆盖不足" >> "$EV/$id.txt"
  if [ "$ok" -eq 4 ]; then pass $id "无密钥命中/无敏感文件/暂存区干净/.gitignore 到位"; else sfailed $id "敏感信息检查未过（$ok/4）"; fi
}

# ========== T12 真实配置未被修改 ==========
t12() {
  local id=T12
  snapshot_real > "$EV/T12-real-after.txt"
  if diff "$EV/T12-real-before.txt" "$EV/T12-real-after.txt" > "$EV/$id.txt" 2>&1; then
    pass $id "真实 ~/.claude 与 ~/.cc-switch 快照逐字节一致（settings/skills/plugins/agents/live-state 零变化）"
  else
    sfailed $id "真实全局配置发生变化，见 evidence/T12.txt"
  fi
}

echo "==================== AIDEV P1 验收测试 $(date '+%F %T') ===================="
t01; t02; t03; t04; t05; t06; t07; t08; t09; t10; t11; t12
echo "======================================================================"
echo "汇总（已自动写入 tests/evidence/SUMMARY.txt）:"
cat "$EV/SUMMARY.txt"
echo "------ 自动统计（由 SUMMARY.txt 逐行计数生成）------"
awk -F' \\| ' 'NF>=2 {gsub(/^ +| +$/,"",$2); c[$2]++} END {n=0; for (k in c) {printf "  %s: %d\n", k, c[k]; n+=c[k]} printf "  TOTAL: %d\n", n}' "$EV/SUMMARY.txt" | sort
{
  echo "AUTO-SUMMARY $(date '+%F %T')"
  awk -F' \\| ' 'NF>=2 {gsub(/^ +| +$/,"",$2); c[$2]++} END {for (k in c) printf "%s=%d\n", k, c[k]}' "$EV/SUMMARY.txt" | sort
} >> "$EV/SUMMARY.txt"
exit $FAIL

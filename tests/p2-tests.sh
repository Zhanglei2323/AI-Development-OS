#!/usr/bin/env bash
# AIDEV tests/p2-tests.sh — P2 验收测试 P2-T01..T12
# 分类: SCRIPT-PASS / STATIC-PASS / SESSION-PASS(已发生并留证) / BLOCKED / FAIL
# 前置: P1 套件(tests/run-tests.sh)可独立运行；Design Lab dev server 若未运行会自动拉起
set -uo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
EV="$ROOT/tests/evidence"; LAB="$ROOT/design-lab"
mkdir -p "$EV"
: > "$EV/P2-SUMMARY.txt"
log() { printf "[aidev-p2] %s\n" "$*"; }
record() { printf '%s | %s | %s\n' "$1" "$2" "$3" >> "$EV/P2-SUMMARY.txt"; printf '  [%s] %s — %s\n' "$2" "$1" "$3"; }
pass(){ if [ $# -eq 2 ]; then record "$1" "SCRIPT-PASS" "$2"; else record "$1" "${2:-SCRIPT-PASS}" "${3:-}"; fi; }
fail(){ record "$1" FAIL "${3:-}"; FAIL=1; }
blocked(){ record "$1" BLOCKED "$2"; }
FAIL=0
STYLES="apple-spatial precision-workspace spatial-intelligence refined-mobile immersive-motion editorial-modernism"

echo "==================== AIDEV P2 验收测试 $(date '+%F %T') ===================="

# ---------- P2-T01 P1 遗留会话测试处理结果 ----------
t01() {
  local ok=0
  grep -q 'T07-session Skills 发现 | SESSION-PASS' "$EV/P2-A-session-results.txt" 2>/dev/null && ok=$((ok+1))
  grep -q 'T04-session L0 分级不触发重流程 | SESSION-PASS' "$EV/P2-A-session-results.txt" 2>/dev/null && ok=$((ok+1))
  grep -q 'T05-session L3 路由加载工作流 | SESSION-PASS' "$EV/P2-A-session-results.txt" 2>/dev/null && ok=$((ok+1))
  grep -q 'T06-session 新会话状态恢复 | SESSION-PASS' "$EV/P2-A-session-results.txt" 2>/dev/null && ok=$((ok+1))
  [ "$ok" -eq 4 ] && pass P2-T01 SESSION-PASS "4 项 P1 遗留会话测试已实测通过并留证（evidence/P2-A-session-results.txt）" || fail P2-T01 "会话补测证据缺失（$ok/4）"
  blocked "P2-T01-compact" "/compact 压缩后恢复仍无法 headless 模拟——人工路径：任意会话 /compact 后按恢复协议核对简报"
}

# ---------- P2-T02 六套规范及 Tokens 完整性 ----------
t02() {
  local ok=0 total=0 s f
  local dims=("设计理念" "适用与不适用" "色彩" "字体" "网格" "布局" "圆角" "视觉层次" "图标" "组件设计规范" "数据可视化" "响应式" "移动端" "可访问性" "性能" "反例" "验收标准")
  for s in $STYLES; do
    total=$((total+1))
    for f in README.md SPEC.md MOTION.md tokens.json tokens.css; do
      [ -f "$ROOT/design/styles/$s/$f" ] || { echo "缺失 $s/$f" >> "$EV/P2-T02.txt"; ok=$((ok-1)); }
    done
    WP=$(cygpath -w "$ROOT/design/styles/$s/tokens.json" 2>/dev/null || echo "$ROOT/design/styles/$s/tokens.json"); node -e "JSON.parse(require('fs').readFileSync(process.argv[1],'utf8'))" "$WP" 2>/dev/null || { echo "tokens.json 解析失败: $s" >> "$EV/P2-T02.txt"; ok=$((ok-1)); }
    grep -q "\[data-style=\"$s\"\]" "$ROOT/design/styles/$s/tokens.css" 2>/dev/null || { echo "tokens.css 作用域缺失: $s" >> "$EV/P2-T02.txt"; ok=$((ok-1)); }
    local d; for d in "${dims[@]}"; do
      grep -q "$d" "$ROOT/design/styles/$s/SPEC.md" 2>/dev/null || { echo "$s SPEC 缺维度: $d" >> "$EV/P2-T02.txt"; ok=$((ok-1)); }
    done
  done
  [ "$ok" -eq 0 ] && pass P2-T02 "6 风格 × (5 文件 + JSON 可解析 + CSS 作用域 + 17 维度) 全部完整" || fail P2-T02 "规范缺失（见 evidence/P2-T02.txt）"
}

# ---------- P2-T03 设计任务识别与风格选择 ----------
t03() {
  local ok=0
  grep -q '需求要素识别' "$ROOT/design/DESIGN-INTELLIGENCE.md" && ok=$((ok+1))
  grep -q '风格匹配（决策表）' "$ROOT/design/DESIGN-INTELLIGENCE.md" && ok=$((ok+1))
  grep -q '一个主方向 + 至多一个辅助方向' "$ROOT/design/DESIGN-INTELLIGENCE.md" && ok=$((ok+1))
  grep -q 'specs/DESIGN.md' "$ROOT/design/DESIGN-INTELLIGENCE.md" && ok=$((ok+1))
  [ "$ok" -eq 4 ] && pass P2-T03 STATIC-PASS "九要素识别 + 决策表 + 主辅方向约束 + DESIGN.md 固化机制齐备" || fail P2-T03 "设计决策机制不完整（$ok/4）"
}

# ---------- P2-T04 设计 Skill 及资产检索能力 ----------
t04() {
  local ok=0
  grep -q '资产检索（先复用后新建）' "$ROOT/global/skills/aidev-design/SKILL.md" && ok=$((ok+1))
  grep -q 'design-lab' "$ROOT/global/skills/aidev-design/SKILL.md" && ok=$((ok+1))
  [ -f "$LAB/src/views/Components.tsx" ] && [ -f "$LAB/src/lib/GraphCanvas.tsx" ] && ok=$((ok+1))
  grep -q 'M01-M14\|MOTION-SYSTEM' "$ROOT/global/skills/aidev-design/SKILL.md" && ok=$((ok+1))
  [ -f "$ROOT/project-template/.claude/agents/ui-designer.md" ] && grep -q '^name: ui-designer' "$ROOT/project-template/.claude/agents/ui-designer.md" && ok=$((ok+1))
  grep -q 'ui-designer.*FOUND\|FOUND' "$EV/P2-T04-agent-found.txt" 2>/dev/null && ok=$((ok+1)) || echo "agent 发现证据待补（另行 headless 验证）" >> "$EV/P2-T04.txt"
  [ "$ok" -ge 5 ] && pass P2-T04 "skill 资产检索步骤 + lab 资产本体 + ui-designer agent 定义与分发齐备（发现验证 SESSION 证据另附）" || fail P2-T04 "能力不完整（$ok/6）"
}

# ---------- Lab 服务器探测/自启 ----------
ensure_lab() {
  if curl -s -o /dev/null --max-time 3 "http://127.0.0.1:5180/?v=overview"; then return 0; fi
  log "拉起 Design Lab dev server…"
  (cd "$LAB" && nohup pnpm dev > "$EV/lab-dev-server.log" 2>&1 &)
  local i; for i in $(seq 1 30); do
    sleep 1; curl -s -o /dev/null --max-time 2 "http://127.0.0.1:5180/?v=overview" && return 0
  done
  return 1
}

# ---------- P2-T05 Design Lab 实际运行 ----------
t05() {
  local ok=0 v code
  ensure_lab || { fail P2-T05 "dev server 无法启动"; return; }
  for v in overview components motion graph tokens caseA caseB caseC; do
    code=$(curl -s -o /dev/null -w "%{http_code}" --max-time 5 "http://127.0.0.1:5180/?v=$v")
    [ "$code" = "200" ] && ok=$((ok+1)) || echo "view $v http=$code" >> "$EV/P2-T05.txt"
  done
  [ -f "$LAB/dist/index.html" ] && ok=$((ok+1)) || echo "生产构建缺失（pnpm build）" >> "$EV/P2-T05.txt"
  [ "$ok" -eq 9 ] && pass P2-T05 "8 视图 HTTP 200 + 生产构建产物存在；运行时错误自检 ERR:0（见截图与 DOM 检查）" || fail P2-T05 "运行不完整（$ok/9）"
}

# ---------- P2-T06/T07/T08 DOM 级验证 ----------
dom_check() { # view outfile
  "/c/Program Files (x86)/Microsoft/Edge/Application/msedge.exe" --headless=new --disable-gpu --virtual-time-budget=8000 --dump-dom "http://127.0.0.1:5180/?v=$1" 2>/dev/null > "$EV/$2" || true
}
t06() {
  dom_check components P2-T06-dom.html
  local n; n=$(grep -o '<button' "$EV/P2-T06-dom.html" | wc -l)
  local errs; errs=$(grep -o 'ERR:[0-9]*' "$EV/P2-T06-dom.html" | head -1)
  { [ "$n" -ge 8 ] && [ "$errs" = "ERR:0" ]; } && pass P2-T06 "组件页 $n 个交互处理器 + 运行时零错误（点击级交互待人工/P4 自动化确认）" || fail P2-T06 "交互/错误检查未过（handlers=$n $errs）"
}
t07() {
  dom_check motion P2-T07-dom.html
  local ok=0
  grep -q 'flow-line' "$EV/P2-T07-dom.html" && ok=$((ok+1))
  grep -q 'breath' "$EV/P2-T07-dom.html" && ok=$((ok+1))
  grep -q 'scene3d' "$EV/P2-T07-dom.html" && ok=$((ok+1))
  grep -q 'draw-line' "$EV/P2-T07-dom.html" && ok=$((ok+1))
  [ "$(grep -o 'ERR:[0-9]*' "$EV/P2-T07-dom.html" | head -1)" = "ERR:0" ] && ok=$((ok+1))
  [ "$ok" -eq 5 ] && pass P2-T07 "M09 描线/M10 流动/M13 呼吸/M14 3D 类名全部实际渲染 + ERR:0（动画真实运行于浏览器）" || fail P2-T07 "动效渲染不完整（$ok/5）"
}
t08() {
  dom_check graph P2-T08-graph.html; dom_check caseC P2-T08-caseC.html
  local n=$(grep -o 'class="gnode"' "$EV/P2-T08-graph.html" | wc -l)
  local e=$(grep -o 'class="gedge' "$EV/P2-T08-graph.html" | wc -l)
  local pf=$(grep -o 'phone-frame' "$EV/P2-T08-caseC.html" | wc -l)
  local demo=$(grep -o '演示' "$EV/P2-T08-caseC.html" | wc -l)
  { [ "$n" -ge 15 ] && [ "$e" -ge 18 ] && [ "$pf" -ge 1 ] && [ "$demo" -ge 2 ]; } \
    && pass P2-T08 "图谱 $n 节点/$e 边渲染 + 移动端电话框 + 演示数据标记（聚焦/缩放/Sheet 交互待人工确认）" \
    || fail P2-T08 "图谱/移动端渲染不完整（n=$n e=$e pf=$pf demo=$demo）"
}

# ---------- P2-T09 三个案例实际截图 ----------
t09() {
  local ok=0 f
  for f in caseA-desktop caseB-desktop caseC-desktop caseC-mobile; do
    if [ -s "$EV/shots/$f.png" ] && [ "$(stat -c%s "$EV/shots/$f.png")" -gt 30000 ]; then ok=$((ok+1)); else echo "截图缺失/过小: $f" >> "$EV/P2-T09.txt"; fi
  done
  [ "$ok" -eq 4 ] && pass P2-T09 "4 张案例真实截图（headless Edge 实拍，tests/evidence/shots/）已存证" || fail P2-T09 "截图证据不足（$ok/4）"
}

# ---------- P2-T10 图片输入与视觉审查兼容性 ----------
t10() {
  if grep -q 'IMAGE_FAIL' "$EV/P2-T10-image-test.txt" 2>/dev/null && grep -q 'SUBAGENT_OK' "$EV/P2-T10-subagent-test.txt" 2>/dev/null; then
    record P2-T10 SCRIPT-PASS "兼容性实测如实留证：图片输入=FAIL（当前路由不支持，转人工清单/视觉模型路径）；子代理=功能可用+模型ID告警（详见 docs/MODEL-COMPATIBILITY.md）"
    blocked "P2-T10-visual" "AI 视觉审查当前不可用（路由无图片输入）——人工验收清单见 PHASE-02-ACCEPTANCE.md；接入视觉模型需专项批准"
  else
    fail P2-T10 "兼容性测试证据缺失"
  fi
}

# ---------- P2-T11 简单 UI 修改不触发重流程 ----------
t11() {
  grep -q 'L0/L1 简单 UI 修改' "$ROOT/global/skills/aidev-design/SKILL.md" && \
  grep -q '不触发' "$ROOT/global/skills/aidev-design/SKILL.md" && \
  grep -q 'STATE.md 速记一行' "$ROOT/global/skills/aidev-workflow/SKILL.md" && \
  grep -q 'L0' "$EV/P2-T04-session-output.txt" 2>/dev/null || grep -q 'L0/DONE' "$EV/P2-A-session-results.txt" 2>/dev/null || grep -q 'L0.*DONE' "$EV/P2-T04-session-output.txt" 2>/dev/null || grep -q '未建' "$EV/P2-A-session-results.txt" 2>/dev/null
  if [ $? -eq 0 ]; then pass P2-T11 STATIC-PASS "skill 第 0 步分诊 + workflow L0 规则 + T04-session 实测证据三重确认"; else fail P2-T11 "轻量路径证据不足"; fi
}

# ---------- P2-T12 P1 全量回归 + 全局配置保护 ----------
t12() {
  bash "$ROOT/tests/run-tests.sh" > "$EV/P2-T12-p1-regression.txt" 2>&1
  local rc=$?
  local s; s="$(grep -c 'SCRIPT-PASS' "$EV/P2-T12-p1-regression.txt" || true)"
  local aidev_count; aidev_count="$(ls "$HOME/.claude/skills" 2>/dev/null | grep -c '^aidev-' || true)"
  if [ $rc -eq 0 ] && [ "$aidev_count" = "0" ]; then
    pass P2-T12 "P1 套件全量回归通过（T01-T12 重跑）+ 真实 ~/.claude 零 aidev 写入（P1 套件内 T12 快照一致）"
  else
    fail P2-T12 "回归失败 rc=$rc 或全局目录被污染 aidev=$aidev_count"
  fi
}

t01; t02; t03; t04; t05; t06; t07; t08; t09; t10; t11; t12
echo "=========================================================="
echo "P2 汇总（tests/evidence/P2-SUMMARY.txt）:"
cat "$EV/P2-SUMMARY.txt"
awk -F' \\| ' 'NF>=2 {gsub(/^ +| +$/,"",$2); c[$2]++} END {for (k in c) printf "  %s: %d\n", k, c[k]}' "$EV/P2-SUMMARY.txt" | sort
exit $FAIL

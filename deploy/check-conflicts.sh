#!/usr/bin/env bash
# AIDEV check-conflicts.sh — 安装前冲突检测（只报告，不修改任何文件）
# 用法: bash check-conflicts.sh --target <配置根目录>
# 退出码: 0=无冲突 1=发现冲突 2=用法/环境错误
set -uo pipefail
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=lib.sh
. "$SCRIPT_DIR/lib.sh"

usage() { cat <<'EOF'
用法: check-conflicts.sh --target <配置根目录>
  配置根目录 = 拟安装 CLAUDE.md 与 skills/ 的目录（如隔离测试目录）
  退出码: 0 无冲突 | 1 有冲突 | 2 用法/环境错误
EOF
}

TARGET=""
while [ $# -gt 0 ]; do
  case "$1" in
    --target) TARGET="${2:-}"; shift 2 ;;
    -h|--help) usage; exit 0 ;;
    *) usage; die "未知参数: $1" 2 ;;
  esac
done
[ -n "$TARGET" ] || { usage; die "缺少 --target" 2; }
[ -d "$TARGET" ] || die "目标目录不存在: $TARGET" 2
guard_real_global "$TARGET"
TARGET="$(cd "$TARGET" && pwd)"

MANIFEST="$TARGET/.aidev-manifest"
conflicts=0; warnings=0

log "冲突检测：目标=$TARGET"
log "框架=$FW_ROOT 版本=$FW_VERSION"

# F1: CLAUDE.md 占用
if [ -f "$TARGET/CLAUDE.md" ]; then
  if [ -f "$MANIFEST" ] && mf_has_file "$MANIFEST" "CLAUDE.md"; then
    log "  [OK] CLAUDE.md 已是框架安装（manifest 记录在案），可安全更新"
  else
    warn "  [F1][冲突] 已存在非框架的 CLAUDE.md，安装将中止（需先处理或换目标目录）"
    conflicts=$((conflicts+1))
  fi
fi

# F2: skills 名称冲突
SKILL_SRC="$FW_ROOT/global/skills"
for skill_dir in "$SKILL_SRC"/*/; do
  [ -d "$skill_dir" ] || continue
  name="$(basename "$skill_dir")"
  dst="$TARGET/skills/$name"
  if [ -e "$dst" ]; then
    if [ -f "$MANIFEST" ] && mf_has_file "$MANIFEST" "skills/$name/SKILL.md"; then
      log "  [OK] skills/$name 为框架安装，可安全更新"
    else
      warn "  [F2][冲突] skills/$name 已存在且非框架 manifest 记录 — 可能来自 CC Switch 同步或用户自建"
      conflicts=$((conflicts+1))
    fi
  fi
done

# F3: 外部 skill 混居提示（不阻断）
if [ -d "$TARGET/skills" ]; then
  foreign="$(ls "$TARGET/skills" 2>/dev/null | grep -v '^aidev-' || true)"
  [ -n "$foreign" ] && { warn "  [F3][提示] 目标 skills/ 存在非 aidev 前缀目录（框架不会触碰）: $(echo "$foreign" | tr '\n' ' ')"; warnings=$((warnings+1)); }
fi

# F4: CC Switch 同步机制冲突风险
if [ -d "$HOME/.cc-switch" ]; then
  warn "  [F4][提示] 检测到 ~/.cc-switch — CC Switch 的 skill 同步（skillStorageLocation=cc_switch）可能向同一 skills 目录写入，升级/切换供应商时注意备份"
  warnings=$((warnings+1))
fi

# F5: 目标可写性
if ! touch "$TARGET/.aidev-probe-$$" 2>/dev/null; then
  warn "  [F5][冲突] 目标目录不可写"
  conflicts=$((conflicts+1))
else
  rm -f "$TARGET/.aidev-probe-$$"
fi

echo "----"
if [ "$conflicts" -gt 0 ]; then
  log "结论: 发现 $conflicts 项冲突 / $warnings 项提示 — 阻断安装"
  exit 1
fi
log "结论: 无冲突（$warnings 项提示）— 可以安装"
exit 0

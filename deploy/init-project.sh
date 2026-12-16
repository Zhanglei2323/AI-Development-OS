#!/usr/bin/env bash
# AIDEV init-project.sh — 非侵入式项目初始化（空白/已有项目通用；永不覆盖已有文件）
# 用法: bash init-project.sh <项目目录> [--dry-run] [--name <名称>] [--type <类型>] [--git]
set -uo pipefail
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=lib.sh
. "$SCRIPT_DIR/lib.sh"

usage() { cat <<'EOF'
用法: init-project.sh <项目目录> [--dry-run] [--name <名称>] [--type web-app|mini-program|backend|library|prototype|other>] [--git]
  行为: 空白项目 → 从模板创建全套；已有项目 → 追加式接入（AIDEV 标记块），已有文件一律不动
  幂等: 重复执行只补缺失文件；内容不同的同名文件保留现状并提示
EOF
}

PROJ=""; DRY=0; NAME=""; PTYPE=""; DO_GIT=0
while [ $# -gt 0 ]; do
  case "$1" in
    --dry-run) DRY=1; shift ;;
    --name) NAME="${2:-}"; shift 2 ;;
    --type) PTYPE="${2:-}"; shift 2 ;;
    --git) DO_GIT=1; shift ;;
    -h|--help) usage; exit 0 ;;
    -*) usage; die "未知参数: $1" 2 ;;
    *) [ -z "$PROJ" ] && PROJ="$1" || die "多余的位置参数: $1" 2; shift ;;
  esac
done
[ -n "$PROJ" ] || { usage; die "缺少项目目录" 2; }
[ -d "$PROJ" ] || die "项目目录不存在（请先创建）: $PROJ" 2
PROJ="$(cd "$PROJ" && pwd)"

# 禁止把框架自身或其他已有 git 仓库当目标以外，还应禁止误初始化家目录等
case "$PROJ" in
  "$HOME"|"$HOME/.claude"|"$FW_ROOT") die "拒绝以该目录为项目目标: $PROJ" 2 ;;
esac

DRY_TAG=""; [ $DRY -eq 1 ] && DRY_TAG=" [dry-run]"
FW_DISPLAY="$(aidev_display_path "$FW_ROOT")"
[ -z "$NAME" ] && NAME="$(basename "$PROJ")"
[ -z "$PTYPE" ] && PTYPE="unset"
DATE="$(date +%Y-%m-%d)"

TPL="$FW_ROOT/project-template"
created=""; skipped=""; kept=""

log "init-project 开始: 项目=$PROJ$DRY_TAG 框架=$FW_DISPLAY@$FW_VERSION"

# ---- 1. 检测项目形态 ----
EXISTING_CLAUDE=0; EXISTING_PROJ=0
[ -f "$PROJ/CLAUDE.md" ] && EXISTING_CLAUDE=1
ls "$PROJ"/package.json "$PROJ"/pom.xml "$PROJ"/Cargo.toml "$PROJ"/go.mod "$PROJ"/src >/dev/null 2>&1 && EXISTING_PROJ=1
if [ $EXISTING_CLAUDE -eq 1 ] || [ $EXISTING_PROJ -eq 1 ]; then
  log "形态: 已有项目（CLAUDE.md=$EXISTING_CLAUDE 业务痕迹=$EXISTING_PROJ）→ 追加式接入"
else
  log "形态: 空白项目 → 模板创建"
fi

# ---- 2. CLAUDE.md ----
if [ $DRY -eq 0 ]; then mkdir -p "$PROJ"; fi
if [ $EXISTING_CLAUDE -eq 0 ]; then
  if [ ! -e "$PROJ/CLAUDE.md" ]; then
    printf '  %-8s %s\n' "create" "CLAUDE.md"
    [ $DRY -eq 0 ] && {
      sed -e "s|__PROJECT_NAME__|$NAME|g" -e "s|__PROJECT_TYPE__|$PTYPE|g" \
          -e "s|__PROJECT_LEVEL__|-|g" \
          -e "s|__PROJECT_STACK__|$([ $EXISTING_PROJ -eq 1 ] && echo '已有项目-待识别登记' || echo '待定（L3 流程选定）')|g" \
          -e "s|__FRAMEWORK_VERSION__|$FW_VERSION|g" \
          -e "s|__FRAMEWORK_PATH__|$FW_DISPLAY|g" \
          -e "s|__DATE__|$DATE|g" "$TPL/CLAUDE.md" > "$PROJ/CLAUDE.md"
    }
  else
    printf '  %-8s %s\n' "keep" "CLAUDE.md"; skipped="$skipped
$PROJ/CLAUDE.md"
  fi
else
  # 已有 CLAUDE.md：注入/更新 AIDEV 标记块（只动标记块内内容）
  if grep -q 'AIDEV:BEGIN' "$PROJ/CLAUDE.md"; then
    printf '  %-8s %s\n' "update" "CLAUDE.md (AIDEV 块刷新)"
    [ $DRY -eq 0 ] && {
      block_tmp="$(mktemp)"
      sed -e "s|__FRAMEWORK_PATH__|$FW_DISPLAY|g" "$TPL/aidev-block.md" > "$block_tmp"
      # 用 awk 替换 BEGIN..END 之间内容
      awk -v blk="$block_tmp" '
        /AIDEV:BEGIN/ { inblock=1; while ((getline line < blk) > 0) print line; close(blk); next }
        /AIDEV:END/   { inblock=0; next }
        !inblock { print }
      ' "$PROJ/CLAUDE.md" > "$PROJ/CLAUDE.md.tmp" && mv "$PROJ/CLAUDE.md.tmp" "$PROJ/CLAUDE.md"
      rm -f "$block_tmp"
    }
  else
    printf '  %-8s %s\n' "append" "CLAUDE.md (追加 AIDEV 块)"
    [ $DRY -eq 0 ] && {
      echo "" >> "$PROJ/CLAUDE.md"
      sed "s|__FRAMEWORK_PATH__|$FW_DISPLAY|g" "$TPL/aidev-block.md" >> "$PROJ/CLAUDE.md"
    }
  fi
fi

# ---- 3. .claude/ 能力文件（存在即跳过，绝不覆盖） ----
for f in ".claude/settings.json" ".claude/hooks/guard-dangerous.sh"; do
  if [ ! -e "$PROJ/$f" ]; then
    printf '  %-8s %s\n' "create" "$f"
    [ $DRY -eq 0 ] && { mkdir -p "$PROJ/$(dirname "$f")"; cp "$TPL/$f" "$PROJ/$f"; }
  else
    printf '  %-8s %s\n' "keep" "$f（已有，未修改——若为自定义 settings.json，安全 hook 需手动并入，见 global/support/security-boundary.md）"
    skipped="$skipped
$PROJ/$f"
  fi
done

# skills：相同内容跳过；内容不同保留现状并警告
for skill_dir in "$FW_ROOT/global/skills"/*/; do
  [ -d "$skill_dir" ] || continue
  sname="$(basename "$skill_dir")"
  dstskill="$PROJ/.claude/skills/$sname"
  if [ -d "$dstskill" ]; then
    if diff -rq "$skill_dir" "$dstskill" >/dev/null 2>&1; then
      printf '  %-8s %s\n' "keep" ".claude/skills/$sname（相同）"
    else
      warn "  keep    .claude/skills/$sname（内容与框架不同，保留项目版本；如需强制更新请手动删除后重跑）"
      kept="$kept
$dstskill"
    fi
  else
    printf '  %-8s %s\n' "create" ".claude/skills/$sname"
    [ $DRY -eq 0 ] && copy_tree "$skill_dir" "$dstskill"
  fi
done

# agents：项目级子代理（存在即跳过，绝不覆盖）
if [ -d "$TPL/.claude/agents" ]; then
  for agent_file in "$TPL/.claude/agents"/*.md; do
    [ -f "$agent_file" ] || continue
    aname="$(basename "$agent_file")"
    if [ ! -e "$PROJ/.claude/agents/$aname" ]; then
      printf '  %-8s %s\n' "create" ".claude/agents/$aname"
      [ $DRY -eq 0 ] && { mkdir -p "$PROJ/.claude/agents"; cp "$agent_file" "$PROJ/.claude/agents/$aname"; }
    else
      printf '  %-8s %s\n' "keep" ".claude/agents/$aname"
      skipped="$skipped
$PROJ/.claude/agents/$aname"
    fi
  done
fi

# aidev.json（框架自有文件，可安全写入/更新）
if [ ! -f "$PROJ/.claude/aidev.json" ]; then
  printf '  %-8s %s\n' "create" ".claude/aidev.json"
else
  printf '  %-8s %s\n' "update" ".claude/aidev.json"
fi
[ $DRY -eq 0 ] && {
  mkdir -p "$PROJ/.claude"
  printf '{\n  "framework": "ai-development-os",\n  "framework_path": "%s",\n  "framework_version": "%s",\n  "initialized_at": "%s",\n  "updated_at": "%s"\n}\n' \
    "$FW_DISPLAY" "$FW_VERSION" "$DATE" "$DATE" > "$PROJ/.claude/aidev.json"
}

# ---- 4. specs/ 状态文件（存在即跳过） ----
for f in "specs/STATE.md" "specs/DECISIONS.md" "specs/ACCEPTANCE.md" "CHANGELOG.md"; do
  if [ ! -e "$PROJ/$f" ]; then
    printf '  %-8s %s\n' "create" "$f"
    [ $DRY -eq 0 ] && { mkdir -p "$PROJ/$(dirname "$f")"; sed "s|__DATE__|$DATE|g" "$TPL/$f" > "$PROJ/$f"; }
  else
    printf '  %-8s %s\n' "keep" "$f"; skipped="$skipped
$PROJ/$f"
  fi
done

# ---- 5. 可选 git 初始化 ----
if [ $DO_GIT -eq 1 ] && [ ! -d "$PROJ/.git" ] && [ $DRY -eq 0 ]; then
  git -C "$PROJ" init >/dev/null 2>&1 && log "已执行 git init（未提交，身份与提交由项目自行决定）"
fi

echo "----"
log "初始化完成$DRY_TAG。跳过(已存在) $(printf '%s' "$skipped" | grep -c . || true) 项；保留(内容不同) $(printf '%s' "$kept" | grep -c . || true) 项"
log "会话生效说明: Skills 在会话启动时被发现。若在现有会话中初始化，请开启新会话或 /resume；初始化已写 specs/STATE.md（status=READY），中断可恢复。"

#!/usr/bin/env bash
# AIDEV sync.sh — 框架全局层安装到指定配置根目录（dry-run/备份/manifest/幂等；拒写真实 ~/.claude）
# 用法: bash sync.sh --target <配置根目录> [--dry-run]
set -uo pipefail
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=lib.sh
. "$SCRIPT_DIR/lib.sh"

usage() { cat <<'EOF'
用法: sync.sh --target <配置根目录> [--dry-run]
  安装内容: global/CLAUDE.md -> <target>/CLAUDE.md ; global/skills/aidev-* -> <target>/skills/
  特性: 安装前自动冲突检测；被覆盖文件按时间戳备份；生成 .aidev-manifest；重复执行幂等
EOF
}

TARGET=""; DRY=0
while [ $# -gt 0 ]; do
  case "$1" in
    --target) TARGET="${2:-}"; shift 2 ;;
    --dry-run) DRY=1; shift ;;
    -h|--help) usage; exit 0 ;;
    *) usage; die "未知参数: $1" 2 ;;
  esac
done
[ -n "$TARGET" ] || { usage; die "缺少 --target" 2; }
[ -d "$TARGET" ] || die "目标目录不存在: $TARGET" 2
guard_real_global "$TARGET"
TARGET="$(cd "$TARGET" && pwd)"

log "sync 开始: 目标=$TARGET 版本=$FW_VERSION$([ $DRY -eq 1 ] && echo ' [dry-run]')"

# 前置冲突检测（复用 check-conflicts.sh，非 0 即中止）
bash "$SCRIPT_DIR/check-conflicts.sh" --target "$TARGET" || die "冲突检测未通过，安装中止（未做任何修改）" 1

MANIFEST="$TARGET/.aidev-manifest"
TS="$(date +%Y%m%dT%H%M%S)"
BACKUP_DIR=""        # 相对 target
changes=0; skipped=0

backup_existing() { # <相对路径>
  local rel="$1" src="$TARGET/$1"
  [ -f "$src" ] || return 0
  BACKUP_DIR=".aidev-backup/$TS"
  mkdir -p "$TARGET/$BACKUP_DIR/$(dirname "$rel")"
  cp -p "$src" "$TARGET/$BACKUP_DIR/$rel"
}

install_file() { # <源文件> <相对目标路径>
  local src="$1" rel="$2" dst="$TARGET/$2" act=""
  local new_sha; new_sha="$(file_sha "$src")"
  if [ -f "$dst" ]; then
    local cur_sha; cur_sha="$(file_sha "$dst")"
    if [ "$cur_sha" = "$new_sha" ]; then act="skip(相同)"; skipped=$((skipped+1));
    else
      act="update(备份旧版)"
      # 区分被覆盖内容的归属：用户原文件（需可还原） vs 框架自身旧版（不还原，仅留证据）
      local old_sha="" kind="user"
      [ -f "$MANIFEST" ] && old_sha="$(mf_file_sha "$MANIFEST" "$rel")"
      [ -n "$old_sha" ] && [ "$old_sha" = "$cur_sha" ] && kind="ours"
      backup_existing "$rel"
      if [ $DRY -eq 0 ]; then echo "overwritten:$rel=$kind" >> "$MANIFEST.ow"; fi
    fi
  else
    act="create"
  fi
  printf '  %-10s %s\n' "$act" "$rel"
  if [ $DRY -eq 0 ]; then
    case "$act" in
      update*) mkdir -p "$(dirname "$dst")"; cp -p "$src" "$dst"; changes=$((changes+1)) ;;
      create*) mkdir -p "$(dirname "$dst")"; cp -p "$src" "$dst"; changes=$((changes+1)) ;;
    esac
    echo "file:$rel=$new_sha" >> "$MANIFEST.tmp"
  fi
}

rm -f "$MANIFEST.tmp" "$MANIFEST.ow"

# 计划安装清单
log "安装计划:"
install_file "$FW_ROOT/global/CLAUDE.md" "CLAUDE.md"
for skill_dir in "$FW_ROOT/global/skills"/*/; do
  [ -d "$skill_dir" ] || continue
  while IFS= read -r f; do
    install_file "$skill_dir/$f" "skills/$(basename "$skill_dir")/$f"
  done < <(list_files_rel "$skill_dir")
done

if [ $DRY -eq 0 ]; then
  {
    echo "# AIDEV-MANIFEST v1 (生成于 $TS，rollback.sh 依赖此文件，勿手动编辑)"
    echo "format=1"
    echo "framework_root=$FW_ROOT"
    echo "framework_version=$FW_VERSION"
    echo "installed_at=$TS"
    echo "backup_dir=${BACKUP_DIR:-none}"
    cat "$MANIFEST.tmp"
    [ -f "$MANIFEST.ow" ] && cat "$MANIFEST.ow"
  } > "$MANIFEST"
  rm -f "$MANIFEST.tmp" "$MANIFEST.ow"
  log "完成: 变更 $changes 项 / 跳过 $skipped 项；manifest=$MANIFEST；备份=${BACKUP_DIR:-无}"
else
  rm -f "$MANIFEST.tmp" "$MANIFEST.ow"
  log "dry-run 结束: 未做任何修改"
fi

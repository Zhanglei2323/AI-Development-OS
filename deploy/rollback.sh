#!/usr/bin/env bash
# AIDEV rollback.sh — 按 manifest 还原 sync.sh 安装前的状态
# 规则: 只处理 manifest 记录的文件；用户后来修改/新建的文件一律保留；备份目录保留作证据
# 用法: bash rollback.sh --target <配置根目录> [--dry-run]
set -uo pipefail
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=lib.sh
. "$SCRIPT_DIR/lib.sh"

usage() { cat <<'EOF'
用法: rollback.sh --target <配置根目录> [--dry-run]
  前提: 该目录存在 .aidev-manifest（由 sync.sh 生成）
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

MANIFEST="$TARGET/.aidev-manifest"
[ -f "$MANIFEST" ] || die "未找到 manifest（该目录可能未安装过框架）: $MANIFEST" 2

BACKUP_DIR="$(mf_get "$MANIFEST" "backup_dir")"
log "rollback 开始: 目标=$TARGET$([ $DRY -eq 1 ] && echo ' [dry-run]')；备份目录=${BACKUP_DIR:-none}"

removed=0; kept_modified=0; restored=0

# 1) 删除"我们安装且用户未修改"的文件；用户修改过的保留并提示
while IFS='=' read -r rel rec_sha; do
  case "$rel" in file:*) rel="${rel#file:}" ;; *) continue ;; esac
  dst="$TARGET/$rel"
  if [ ! -e "$dst" ]; then continue; fi
  cur_sha="$(file_sha "$dst")"
  if [ "$cur_sha" = "$rec_sha" ]; then
    printf '  %-14s %s\n' "remove(未改动)" "$rel"; [ $DRY -eq 0 ] && rm -f "$dst"; removed=$((removed+1))
  else
    warn "  keep(用户修改过，保留): $rel — 安装前原版在备份目录（如有）"
    kept_modified=$((kept_modified+1))
  fi
done < "$MANIFEST"

# 2) 从备份恢复"用户原文件"（标记 kind=user 才还原；框架自身旧版 kind=ours 只留证据，不还原）
if [ -n "$BACKUP_DIR" ] && [ "$BACKUP_DIR" != "none" ] && [ -d "$TARGET/$BACKUP_DIR" ]; then
  while IFS= read -r brel; do
    dst="$TARGET/$brel"
    kind="$(sed -n "s/^overwritten:$brel=//p" "$MANIFEST" | head -1)"
    if [ -e "$dst" ]; then
      warn "  skip-restore(路径已被用户重建): $brel"
    elif [ "$kind" = "user" ] || [ -z "$kind" ]; then
      printf '  %-14s %s\n' "restore(原文件)" "$brel"
      [ $DRY -eq 0 ] && { mkdir -p "$(dirname "$dst")"; cp -p "$TARGET/$BACKUP_DIR/$brel" "$dst"; }
      restored=$((restored+1))
    else
      printf '  %-14s %s\n' "skip(框架旧版)" "$brel"
    fi
  done < <(cd "$TARGET/$BACKUP_DIR" && find . -type f | sed 's|^\./||')
fi

# 3) 清理空目录（只删我们留下的空 skills/aidev-* 目录）
if [ $DRY -eq 0 ]; then
  find "$TARGET/skills" -type d -empty -delete 2>/dev/null
  rm -f "$MANIFEST"
fi

echo "----"
log "完成: 删除 $removed / 保留用户修改 $kept_modified / 恢复原文件 $restored；备份目录保留作证据$([ $DRY -eq 1 ] && echo '（dry-run 未实际执行）')"

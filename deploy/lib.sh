#!/usr/bin/env bash
# AIDEV deploy 公共函数库（Windows Git Bash / Linux 通用）
# shellcheck shell=bash

aidev_root() { cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd; }

FW_ROOT="$(aidev_root)"
FW_VERSION="$(tr -d '[:space:]' < "$FW_ROOT/VERSION" 2>/dev/null || echo unknown)"

# 框架路径的跨平台展示形式（Git Bash 下输出 D:/... 形式，Linux 下输出 /...）
aidev_display_path() {
  local p
  p="$(cd "$1" 2>/dev/null && pwd -W 2>/dev/null)" && { printf '%s\n' "$p"; return 0; }
  (cd "$1" 2>/dev/null && pwd)
}

log()  { printf '[aidev] %s\n' "$*"; }
warn() { printf '[aidev][WARN] %s\n' "$*" >&2; }
die()  { printf '[aidev][ERROR] %s\n' "$*" >&2; exit "${2:-1}"; }

file_sha() { sha256sum "$1" 2>/dev/null | awk '{print $1}'; }

# 硬性安全边界：拒绝向真实全局配置目录写入（P6 专项批准前）
guard_real_global() {
  local target; target="$(cd "$1" 2>/dev/null && pwd)" || die "目标目录不存在: $1" 2
  local home_claude; home_claude="$(cd "$HOME/.claude" 2>/dev/null && pwd)" || true
  if [ -n "$home_claude" ] && [ "$target" = "$home_claude" ] && [ "${AIDEV_ALLOW_REAL_GLOBAL:-0}" != "1" ]; then
    die "拒绝写入真实 ~/.claude（安全边界第 1 层）。全局安装延迟至 P6 或设置 AIDEV_ALLOW_REAL_GLOBAL=1 专项批准。" 2
  fi
}

# manifest 键值读取：<manifest文件> <key>
mf_get() { sed -n "s/^$2=//p" "$1" 2>/dev/null | head -1; }
mf_has_file() { grep -q "^file:$2=" "$1" 2>/dev/null; }
mf_file_sha() { sed -n "s/^file:$2=//p" "$1" 2>/dev/null | head -1; }

# 递归列出源目录下所有文件（相对路径）
list_files_rel() {
  (cd "$1" && find . -type f | sed 's|^\./||')
}

# 复制目录树到目标（保持结构）
copy_tree() { # <src-dir> <dst-dir>
  mkdir -p "$2"
  cp -R "$1/." "$2/"
}

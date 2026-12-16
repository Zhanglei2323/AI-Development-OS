#!/usr/bin/env bash
# install.sh —— AI Development OS 安装器 POSIX/Git Bash 入口（实际逻辑见 tools/aidev.mjs）
# 用法: ./install.sh doctor|install|update|rollback|uninstall|validate [选项]
set -euo pipefail
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

NODE_BIN="$(command -v node 2>/dev/null || true)"
if [ -z "$NODE_BIN" ]; then
  for c in /usr/local/bin/node /opt/homebrew/bin/node "$HOME/.nvm/versions/node"/latest*/bin/node "/c/Program Files/nodejs/node.exe" "$HOME/AppData/Roaming/npm/node.exe"; do
    [ -x "$c" ] && NODE_BIN="$c" && break
  done
fi
[ -z "$NODE_BIN" ] && { echo "[aidev][ERROR] 未找到 Node.js（安装器依赖 Node ≥18）。请安装 Node 后重试。" >&2; exit 3; }

exec "$NODE_BIN" "$SCRIPT_DIR/tools/aidev.mjs" "$@"

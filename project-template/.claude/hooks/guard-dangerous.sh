#!/usr/bin/env bash
# AIDEV guard-dangerous.sh — PreToolUse(Bash) 高危命令拦截（安全边界第 7 层）
# 输入：stdin JSON（含 .tool_input.command）；退出码：0 放行 / 2 阻断 / 其他 非阻断（fail-open）
set -uo pipefail

INPUT="$(cat 2>/dev/null || true)"
CMD="$(printf '%s' "$INPUT" | sed -n 's/.*"command"[[:space:]]*:[[:space:]]*"\([^"]*\)".*/\1/p' | head -1)"

# 无 command 字段（如子命令/无参调用）不处理
[ -z "$CMD" ] && exit 0

block() {
  printf '%s' "{\"hookSpecificOutput\":{\"hookEventName\":\"PreToolUse\",\"permissionDecision\":\"deny\",\"permissionDecisionReason\":\"AIDEV 安全防护：$1\"}}" >&2
  exit 2
}

# 1) rm -rf 指向根/家目录/关键系统目录
if printf '%s' "$CMD" | grep -qE 'rm[[:space:]]+(-[a-zA-Z]*[[:space:]]+)*-[a-zA-Z]*r[a-zA-Z]*f[a-zA-Z]*[a-zA-Z]*[[:space:]]+(/|/\*|~|~/\*|\$HOME|\"\$HOME\"|\$HOME/\*)([[:space:]]|$)'; then
  block "禁止 rm -rf 根目录/家目录"
fi

# 2) 强制推送主分支
if printf '%s' "$CMD" | grep -qE 'git[[:space:]]+push.*(--force|-f)[[:space:]].*(origin[[:space:]]+)?(main|master)([[:space:]]|$)|git[[:space:]]+push.*(main|master).*(--force|-f)([[:space:]]|$)'; then
  block "禁止强制推送 main/master"
fi

# 3) 管道执行远程脚本
if printf '%s' "$CMD" | grep -qE '(curl|wget)[^|]*\|[[:space:]]*(sudo[[:space:]]+)?(ba)?sh'; then
  block "禁止 curl|sh 管道执行远程脚本"
fi

# 4) 危险磁盘操作
if printf '%s' "$CMD" | grep -qE '(mkfs|dd[[:space:]]+of=/dev/(sd|hd|nvme|disk))'; then
  block "禁止格式化/裸写磁盘设备"
fi

exit 0

#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."

full=false
desktop=true
for arg in "$@"; do
  case "$arg" in
    --full) full=true ;;
    --skip-desktop) desktop=false ;;
    *) printf '未知选项 %s\n' "$arg" >&2; exit 64 ;;
  esac
done
server_base="${SERVER_BASE:-http://127.0.0.1:${SERVER_PORT:-9640}}"
web_port="${WEB_PORT:-4540}"
curl --fail --silent --show-error --max-time 5 "$server_base/health" >/dev/null
curl --fail --silent --show-error --max-time 5 "http://127.0.0.1:$web_port/" >/dev/null
echo "后端和 PC 工作台均已就绪。"
if "$desktop"; then
  echo "电脑工位可使用 pnpm computer:preflight 单独自检。"
fi
if "$full"; then
  SERVER_BASE="$server_base" pnpm release:gate
fi

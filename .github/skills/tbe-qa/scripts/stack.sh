#!/usr/bin/env bash
# Local stack control for agent QA runs.
#   stack.sh up [app...]     start Mongo (if down) + the given apps (default: api platform), wait until they answer
#   stack.sh warm <url...>   request pages once so Next.js compiles them before recording
#   stack.sh status
#   stack.sh down            stop everything this script started
# Logs and PIDs live in $QA_DIR/.stack (QA_DIR defaults to ~/Downloads/tbe-qa-<branch>).
set -euo pipefail

REPO_ROOT=$(git rev-parse --show-toplevel)
BRANCH=$(git -C "$REPO_ROOT" rev-parse --abbrev-ref HEAD | tr '/' '-')
QA_DIR=${QA_DIR:-"$HOME/Downloads/tbe-qa-$BRANCH"}
STATE="$QA_DIR/.stack"
MONGOD_CONF=${MONGOD_CONF:-/opt/homebrew/etc/mongod.conf}
mkdir -p "$STATE"

port_of() {
  case "$1" in
    api) echo 3004 ;; platform) echo 3000 ;; prep-yatra) echo 3001 ;;
    techyatra) echo 3003 ;; dsayatra) echo 3005 ;; resume-yatra) echo 3006 ;;
    oncampus) echo 3007 ;; admin) echo 3008 ;; onboarding) echo 5173 ;;
    *) echo "unknown app: $1" >&2; exit 1 ;;
  esac
}

listening() { lsof -nP -iTCP:"$1" -sTCP:LISTEN -t 2>/dev/null | head -1; }

wait_http() {
  local url=$1 tries=${2:-90}
  for _ in $(seq "$tries"); do
    curl -s -o /dev/null -m 5 "$url" && return 0
    sleep 2
  done
  echo "timed out waiting for $url" >&2
  return 1
}

up() {
  local apps=("$@")
  [ ${#apps[@]} -eq 0 ] && apps=(api platform)

  if [ -z "$(listening 27017)" ]; then
    echo "starting mongod ($MONGOD_CONF)"
    nohup mongod --config "$MONGOD_CONF" </dev/null >"$STATE/mongod.log" 2>&1 &
    echo 27017 >"$STATE/mongod.owned"
    for _ in $(seq 30); do [ -n "$(listening 27017)" ] && break; sleep 1; done
  fi
  [ -n "$(listening 27017)" ] || { echo "mongod did not start, see $STATE/mongod.log" >&2; exit 1; }

  for app in "${apps[@]}"; do
    local port; port=$(port_of "$app")
    if [ -n "$(listening "$port")" ]; then
      echo "$app already on :$port (reusing, not owned)"
      continue
    fi
    echo "starting $app on :$port (log: $STATE/$app.log)"
    # A plain backgrounded command (no `cd && ...` list) so no bash subshell lingers holding our stdout.
    nohup pnpm -C "$REPO_ROOT" --filter "@tbe/$app" dev </dev/null >"$STATE/$app.log" 2>&1 &
    echo "$port" >"$STATE/$app.owned"
  done

  for app in "${apps[@]}"; do
    local port; port=$(port_of "$app")
    wait_http "http://localhost:$port/" && echo "$app ready on :$port"
  done
}

warm() {
  for url in "$@"; do
    curl -s -o /dev/null -m 180 -w "%{http_code} %{time_total}s $url\n" "$url" || echo "fail $url"
  done
}

status() {
  for app in mongo api platform prep-yatra techyatra dsayatra resume-yatra oncampus admin onboarding; do
    local port; [ "$app" = mongo ] && port=27017 || port=$(port_of "$app")
    [ -n "$(listening "$port")" ] && echo "$app :$port up" || true
  done
}

down() {
  for f in "$STATE"/*.owned; do
    [ -e "$f" ] || continue
    local name port; name=$(basename "$f" .owned); port=$(cat "$f")
    for pid in $(lsof -nP -iTCP:"$port" -sTCP:LISTEN -t 2>/dev/null); do
      kill "$pid" 2>/dev/null && echo "stopped $name (pid $pid)"
    done
    rm -f "$f"
  done
}

cmd=${1:-status}; shift || true
case "$cmd" in
  up) up "$@" ;; warm) warm "$@" ;; status) status ;; down) down ;;
  *) echo "usage: stack.sh up [app...] | warm <url...> | status | down" >&2; exit 1 ;;
esac

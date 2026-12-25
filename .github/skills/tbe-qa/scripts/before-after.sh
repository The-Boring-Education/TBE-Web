#!/usr/bin/env bash
# Before/after captures for UI changes, against the same running dev servers.
#   before-after.sh base [ref]                  swap the branch's UI changes out (default ref: origin/development); servers hot-reload to "before"
#   before-after.sh head                        swap them back in and check the tree matches HEAD again
#   before-after.sh pair <before> <after> <out> [scale%]   labelled side-by-side PNG (e.g. 50% for 1440px shots)
# The patch lives in $QA_DIR/.stack/ui.patch. Never use git stash for this.
set -euo pipefail

REPO_ROOT=$(git rev-parse --show-toplevel)
BRANCH=$(git -C "$REPO_ROOT" rev-parse --abbrev-ref HEAD | tr '/' '-')
QA_DIR=${QA_DIR:-"$HOME/Downloads/tbe-qa-$BRANCH"}
PATCH="$QA_DIR/.stack/ui.patch"
mkdir -p "$QA_DIR/.stack"

# UI-facing code only: the API, tests, docs and dependency manifests stay at HEAD.
PATHSPEC=(. ':(exclude)apps/api' ':(exclude)apps/testing' ':(exclude)docs' ':(exclude).github'
  ':(exclude)*.md' ':(exclude)**/package.json' ':(exclude)pnpm-lock.yaml')

case "${1:-}" in
  base)
    REF=${2:-origin/development}
    [ -f "$PATCH" ] && { echo "already on base ($PATCH exists); run: before-after.sh head" >&2; exit 1; }
    git -C "$REPO_ROOT" diff --quiet HEAD || { echo "commit or discard tracked changes first" >&2; exit 1; }
    BASE=$(git -C "$REPO_ROOT" merge-base "$REF" HEAD)
    git -C "$REPO_ROOT" diff --binary "$BASE" HEAD -- "${PATHSPEC[@]}" >"$PATCH"
    [ -s "$PATCH" ] || { rm -f "$PATCH"; echo "no UI changes vs $REF" >&2; exit 1; }
    git -C "$REPO_ROOT" apply -R "$PATCH"
    echo "on base $(git -C "$REPO_ROOT" rev-parse --short "$BASE") for:"
    git -C "$REPO_ROOT" diff --name-only HEAD | sed 's/^/  /'
    echo "warm the pages, capture before-*.png, then run: before-after.sh head"
    ;;
  head)
    [ -f "$PATCH" ] || { echo "nothing to restore ($PATCH missing)" >&2; exit 1; }
    git -C "$REPO_ROOT" apply "$PATCH"
    git -C "$REPO_ROOT" diff --quiet HEAD || { echo "tree differs from HEAD after restore; inspect git status" >&2; exit 1; }
    rm -f "$PATCH"
    echo "back on HEAD $(git -C "$REPO_ROOT" rev-parse --short HEAD)"
    ;;
  pair)
    BEFORE=${2:?before.png}; AFTER=${3:?after.png}; OUT=${4:?out.png}; SCALE=${5:-100%}
    label() {
      magick "$1" -resize "$SCALE" -background '#111' -gravity north -splice 0x44 \
        -fill white -font Helvetica-Bold -pointsize 24 -annotate +0+10 "$2" "$3"
    }
    TMP=$(mktemp -d); trap 'rm -rf "$TMP"' EXIT
    label "$BEFORE" BEFORE "$TMP/b.png"; label "$AFTER" AFTER "$TMP/a.png"
    magick "$TMP/b.png" \( -size 24x10 xc:'#111' \) "$TMP/a.png" -background '#111' -gravity north +append +repage "$OUT"
    echo "$OUT"
    ;;
  *)
    sed -n '2,6p' "$0" >&2; exit 1 ;;
esac

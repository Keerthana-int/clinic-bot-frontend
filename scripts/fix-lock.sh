#!/usr/bin/env bash
# Fix for: "A lock file already exists in the repository, which blocks this operation from completing."
# Removes all known Git lock files (index, packed-refs, ref locks). Run from repo root: ./scripts/fix-lock.sh

set -e
REPO_ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$REPO_ROOT"

REMOVED=0

# Index lock (commit, add, merge, etc.)
if [ -f .git/index.lock ]; then
  rm -f .git/index.lock
  echo "Removed .git/index.lock"
  REMOVED=1
fi

# Packed-refs lock (fetch, push, ref updates)
if [ -f .git/packed-refs.lock ]; then
  rm -f .git/packed-refs.lock
  echo "Removed .git/packed-refs.lock"
  REMOVED=1
fi

# Ref locks under refs/ (fetch/push per ref)
while IFS= read -r -d '' f; do
  rm -f "$f"
  echo "Removed $f"
  REMOVED=1
done < <(find .git/refs -name '*.lock' -print0 2>/dev/null || true)

# HEAD.lock if present
if [ -f .git/HEAD.lock ]; then
  rm -f .git/HEAD.lock
  echo "Removed .git/HEAD.lock"
  REMOVED=1
fi

if [ "$REMOVED" -eq 1 ]; then
  echo "Done. Retry your Git command (e.g. git fetch)."
else
  echo "No Git lock files found."
  echo "If fetch still fails: close Cursor/IDE and any Git GUIs, then run 'git fetch' in a plain terminal."
  echo "If the error was with pnpm: this repo uses npm. Run 'npm install' instead."
fi

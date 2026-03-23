#!/bin/sh
# Fail the build if .next contains root-relative asset URLs (href/src="/_next or '/_next).
# Only match actual link/script attributes to avoid false positives from JSON/manifests.
set -e
ROOT_NEXT=$( (grep -rE '(href|src)="/_next' .next 2>/dev/null || true; grep -rE "(href|src)='/_next" .next 2>/dev/null || true) )
if [ -n "$ROOT_NEXT" ]; then
  echo "ERROR: Build output contains root-relative _next URLs (will 503 in production):"
  echo "$ROOT_NEXT"
  exit 1
fi
echo "OK: No root-relative _next URLs in build output."

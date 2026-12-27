#!/usr/bin/env bash
# Runs the Playwright end-to-end tests, in Chromium or in the browsers named in ENGINES ("chromium firefox webkit").
# Downloads each browser once (inbound only).
set -euo pipefail
cd "$(dirname "$0")/.."
read -ra engines <<<"${ENGINES:-chromium}"
npx playwright install "${engines[@]}"
npx playwright test "$@"

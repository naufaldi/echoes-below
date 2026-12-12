#!/usr/bin/env bash
set -euo pipefail
W=output/characters/wave78-elian-runtime
node --import tsx "$W/fixture.ts"
node_modules/.bin/vite --config "$W/vite.config.mjs" > "$W/vite.log" 2>&1 &
pid=$!
trap 'kill "$pid" 2>/dev/null || true' EXIT
for i in {1..30}; do if curl --fail --silent --max-time 1 "http://127.0.0.1:5199/$W/index.html" >/dev/null; then break; fi; sleep .2; done
node "$W/browser.mjs" > "$W/browser.log" 2>&1

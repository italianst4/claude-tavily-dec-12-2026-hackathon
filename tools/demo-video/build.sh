#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
[ -x ../../web/node_modules/.bin/next ] || npm ci --prefix ../../web
[ -x node_modules/.bin/playwright ] || npm ci
node -e "require('fs').accessSync(require('playwright').chromium.executablePath())" 2>/dev/null || node_modules/.bin/playwright install chromium
[ -x .venv/bin/python ] || uv venv .venv
.venv/bin/python -c 'import piper_tts' 2>/dev/null || uv pip install --python .venv/bin/python piper-tts==1.9.1
[ -s .venv/en_US-lessac-medium.onnx.json ] && [ -s .venv/en_US-lessac-medium.onnx ] ||
  .venv/bin/python -m piper_tts.download_voices --download-dir .venv en_US-lessac-medium
.venv/bin/python voice.py
.venv/bin/python transcript.py
node record.mjs
echo "Video ready in demo/final-demo.mp4"

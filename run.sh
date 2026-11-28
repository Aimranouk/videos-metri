#!/usr/bin/env bash
# Uso: ./run.sh guiones/<nombre>.json   →  crea videos/<nombre>.mp4
# Prepara todo la primera vez (dependencias, Chromium, voces Kokoro) y luego genera el vídeo.
set -euo pipefail
cd "$(dirname "$0")"
ROOT="$PWD"
GUION="$1"
NAME="$(basename "$GUION" .json)"

# voces
pip install --break-system-packages -q kokoro-onnx soundfile numpy >/dev/null 2>&1 || pip install -q kokoro-onnx soundfile numpy
mkdir -p .tts
for f in kokoro-v1.0.onnx voices-v1.0.bin; do
  [ -s ".tts/$f" ] || curl -sSL -o ".tts/$f" "https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/$f"
done

# motor de render
cd engine
command -v pnpm >/dev/null || npm i -g pnpm@11 >/dev/null 2>&1
[ -d node_modules ] || pnpm install --frozen-lockfile >/dev/null 2>&1 || pnpm install >/dev/null 2>&1
npx playwright-core install chromium >/dev/null 2>&1 || true
cd "$ROOT"

KOKORO_DIR="$ROOT/.tts" python3 engine/tools/chisme.py "$GUION" "videos/$NAME.mp4"
ls -la "videos/$NAME.mp4"

#!/usr/bin/env bash
# One-time setup for AD NEXUS on a new machine. Safe to run again.
#
#   ./setup.sh           web app: dependencies, .env.local, content
#   ./setup.sh --voice   also the voice service (Python venv + ~350 MB Kokoro model)
#
# Then start it with ./run.sh (see README.md).

set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
WEB="$ROOT/apps/web"
VOICE_DIR="$ROOT/services/voice"

WITH_VOICE=0
for arg in "$@"; do
  case "$arg" in
    --voice) WITH_VOICE=1 ;;
    -h|--help) sed -n '2,7p' "$0"; exit 0 ;;
    *) echo "Unknown option: $arg (try --help)" >&2; exit 1 ;;
  esac
done

log()  { printf '\033[36m[setup]\033[0m %s\n' "$*"; }
warn() { printf '\033[33m[setup]\033[0m %s\n' "$*" >&2; }
fail() { printf '\033[31m[setup]\033[0m %s\n' "$*" >&2; exit 1; }

# ---- Node.js 22.9+ (the content scripts use --env-file-if-exists) -----------
command -v node >/dev/null || fail "Install Node.js 22.9 or newer (https://nodejs.org), then run this again."
NODE_V="$(node -p 'process.versions.node')"
node -e 'const [a,b]=process.versions.node.split(".").map(Number); process.exit(a>22||(a===22&&b>=9)?0:1)' \
  || fail "Node.js $NODE_V is too old; install 22.9 or newer."
log "Node.js $NODE_V"

# ---- web dependencies -----------------------------------------------------
log "Installing web dependencies..."
(cd "$WEB" && npm ci)

# ---- settings -------------------------------------------------------------
if [ -f "$WEB/.env.local" ]; then
  log "apps/web/.env.local already exists; left unchanged."
else
  cp "$WEB/.env.example" "$WEB/.env.local"
  log "Created apps/web/.env.local (AD Intelligence in mock mode). Edit it to use Ollama, voice and the Pulse sheet."
fi

# ---- content --------------------------------------------------------------
# Space and Innovation read private sources in data/ (not in git). Without them those walls say nothing is supplied.
cd "$WEB"
npm run --silent sync:geometry
if [ -f "$ROOT/data/AD Space - rooms and activities.csv" ]; then
  npm run --silent content:space || warn "AD Space content had problems (see above)."
else
  warn "No data/ sources for AD Space: its layers will show that nothing is supplied."
fi
if [ -f "$ROOT/data/AD Innovation - projects.csv" ]; then
  command -v ffmpeg >/dev/null || [ -n "${FFMPEG:-}" ] || warn "ffmpeg not found: project videos are skipped (set FFMPEG or install it)."
  npm run --silent content:innovation || warn "AD Innovation content had problems (see above)."
else
  warn "No data/ sources for AD Innovation: the wall will be empty."
fi
npm run --silent content:pulse || warn "AD Pulse content had problems (see above)."

# ---- voice service (optional) ---------------------------------------------
if [ "$WITH_VOICE" = 1 ]; then
  PYTHON="$(command -v python3 || command -v python || true)"
  [ -n "$PYTHON" ] || fail "Install Python 3.10+ for the voice service, or run without --voice."
  cd "$VOICE_DIR"
  if [ ! -d .venv ]; then
    log "Creating the voice service's Python environment..."
    "$PYTHON" -m venv .venv
  fi
  VPY=".venv/Scripts/python.exe"; [ -x "$VPY" ] || VPY=".venv/bin/python"
  "$VPY" -m pip install --quiet -r requirements.txt
  mkdir -p models
  BASE="https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0"
  for f in kokoro-v1.0.onnx voices-v1.0.bin; do
    if [ -s "models/$f" ]; then
      log "models/$f already downloaded."
    else
      log "Downloading $f..."
      curl -fL --retry 3 -o "models/$f.part" "$BASE/$f" && mv "models/$f.part" "models/$f"
    fi
  done
  grep -q '^VOICE_URL=' "$WEB/.env.local" || warn "Set VOICE_URL=http://localhost:8880 in apps/web/.env.local to turn the voice on."
fi

log "Done. Start it with:  ./run.sh   (or ./run.sh prod for the kiosk)"

#!/usr/bin/env bash
# Run AD NEXUS: the web app, plus the voice service and AD Pulse sync when they are set up.
#
#   ./run.sh            development server (next dev) on http://localhost:3000
#   ./run.sh prod       production build, then next start
#   ./run.sh --no-voice / --no-pulse   skip a side service
#   PORT=4000 ./run.sh  another port
#   ./run.sh prod --share  also share it privately on your Tailscale network (HTTPS)
#
# Ollama is not started here: it runs on the workstation (OLLAMA_URL in apps/web/.env.local).
# Ctrl+C stops everything this script started.

set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
WEB="$ROOT/apps/web"
VOICE_DIR="$ROOT/services/voice"
ENV_FILE="$WEB/.env.local"

MODE="dev"
WITH_VOICE=1
WITH_PULSE=1
SHARE=0
for arg in "$@"; do
  case "$arg" in
    dev|prod) MODE="$arg" ;;
    --no-voice) WITH_VOICE=0 ;;
    --no-pulse) WITH_PULSE=0 ;;
    --share) SHARE=1 ;;
    -h|--help) sed -n '2,11p' "$0"; exit 0 ;;
    *) echo "Unknown option: $arg (try --help)" >&2; exit 1 ;;
  esac
done
export PORT="${PORT:-3000}"

log()  { printf '\033[36m[run]\033[0m %s\n' "$*"; }
warn() { printf '\033[33m[run]\033[0m %s\n' "$*" >&2; }

# Read one value from .env.local without exporting the whole file (empty when unset).
env_value() {
  [ -f "$ENV_FILE" ] || return 0
  { grep -E "^[[:space:]]*$1=" "$ENV_FILE" || true; } | tail -n 1 | cut -d= -f2- | tr -d '\r' | sed -e 's/^["'\'']//' -e 's/["'\'']$//'
}

# ---- checks ---------------------------------------------------------------
command -v node >/dev/null || { echo "Node.js is not installed or not on PATH." >&2; exit 1; }
command -v npm  >/dev/null || { echo "npm is not on PATH." >&2; exit 1; }
[ -f "$ENV_FILE" ] || warn "No apps/web/.env.local: AD Intelligence falls back to its defaults, voice and sheet sync are off."

if [ ! -d "$WEB/node_modules" ]; then
  log "Installing web dependencies (npm ci)..."
  (cd "$WEB" && npm ci)
fi

# ---- clean shutdown -------------------------------------------------------
PIDS=()
cleanup() {
  trap - INT TERM EXIT
  if [ ${#PIDS[@]} -gt 0 ]; then
    log "Stopping side services..."
    for pid in "${PIDS[@]}"; do kill "$pid" 2>/dev/null || true; done
    wait 2>/dev/null || true
  fi
}
trap cleanup INT TERM EXIT

# ---- voice service (Kokoro) -----------------------------------------------
VOICE_URL="$(env_value VOICE_URL)"
if [ "$WITH_VOICE" = 1 ] && [ -n "$VOICE_URL" ]; then
  PY="$VOICE_DIR/.venv/Scripts/python.exe"
  [ -x "$PY" ] || PY="$VOICE_DIR/.venv/bin/python"
  if [ ! -x "$PY" ]; then
    warn "VOICE_URL is set but services/voice/.venv is missing; see services/voice/README.md. Text only."
  elif [ ! -f "$VOICE_DIR/models/kokoro-v1.0.onnx" ]; then
    warn "Voice models are missing in services/voice/models; see services/voice/README.md. Text only."
  elif curl -fsS --max-time 2 "${VOICE_URL%/}/health" >/dev/null 2>&1; then
    log "Voice service already running at $VOICE_URL"
  else
    log "Starting voice service..."
    (cd "$VOICE_DIR" && exec "$PY" server.py) &
    PIDS+=($!)
  fi
fi

# ---- Ollama health (informational only) ------------------------------------
OLLAMA_URL="$(env_value OLLAMA_URL)"
if [ -n "$OLLAMA_URL" ]; then
  if curl -fsS --max-time 2 "${OLLAMA_URL%/}/api/tags" >/dev/null 2>&1; then
    log "Ollama reachable."
  else
    warn "Ollama is not reachable at OLLAMA_URL; AD Intelligence will show 'temporarily unavailable' (or set INTELLIGENCE_PROVIDER=mock)."
  fi
fi

# ---- AD Pulse sheet sync (every five minutes) ------------------------------
cd "$WEB"
if [ "$WITH_PULSE" = 1 ] && [ -n "$(env_value PULSE_SHEET_CSV)" ]; then
  log "Starting AD Pulse sheet sync..."
  npm run --silent content:pulse:watch &
  PIDS+=($!)
fi

# ---- Tailscale share (private to your tailnet, never public) ----------------
# `tailscale serve --bg` is remembered by Tailscale, so it keeps working after a restart.
# Turn it off with:  tailscale serve --https=443 off
if [ "$SHARE" = 1 ]; then
  if ! command -v tailscale >/dev/null; then
    warn "--share: Tailscale is not installed."
  else
    [ "$MODE" = "dev" ] && warn "--share with dev mode is slow for remote viewers; use: ./run.sh prod --share"
    TS_IP="$(tailscale ip -4 2>/dev/null | head -n 1)"
    TS_NAME="$(tailscale status --json 2>/dev/null | grep -m 1 '"DNSName"' | sed -E 's/.*"DNSName": *"([^"]*)\.".*/\1/')"
    if timeout 15 tailscale serve --bg "$PORT" >/dev/null 2>&1; then
      log "Shared on your Tailscale network: https://$TS_NAME"
    else
      warn "Tailscale Serve is not enabled for this tailnet (run 'tailscale serve --bg $PORT' once to get the link that enables it)."
      [ -n "$TS_IP" ] && log "Meanwhile, Tailscale devices can open: http://$TS_IP:$PORT"
    fi
  fi
fi

# ---- web app ---------------------------------------------------------------
if [ "$MODE" = "prod" ]; then
  log "Building (production)..."
  npm run build
  log "Starting on http://localhost:$PORT"
  npm run start -- -p "$PORT"
else
  log "Starting dev server on http://localhost:$PORT"
  npm run dev -- -p "$PORT"
fi

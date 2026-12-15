# AD NEXUS

A browser-based visitor experience for the AD department's 4K touch kiosk: a holographic homepage and four modules.

- **AD Space:** a 3D model of the floor.
- **AD Innovation:** the project wall.
- **AD Pulse:** the activities wall.
- **AD Intelligence:** a grounded assistant that answers from published content.

## Quick start

You need **Node.js 22.9+** and **Git Bash** on Windows (or any bash on macOS/Linux).

```bash
git clone https://github.com/Aiswariya3a/AD-NEXUS.git
cd AD-NEXUS
./setup.sh          # dependencies, settings file, content
./run.sh            # http://localhost:3000
```

With nothing configured, the app runs fully offline:
- AD Intelligence runs in mock mode, labelled "Development mode".
- AD Pulse shows sample content.
- AD Space and AD Innovation show that no content has been supplied.

## Running

| Command | What it does |
| --- | --- |
| `./run.sh` | Development server with live reload. |
| `./run.sh prod` | Production build, then serve. Use this on the kiosk and for remote viewers. |
| `./run.sh prod --share` | Also share it privately on your Tailscale network over HTTPS (see below). |
| `./run.sh --no-voice` / `--no-pulse` | Skip the voice service or the Google Sheet sync. |
| `PORT=4000 ./run.sh` | Use another port. |

`run.sh` also starts the voice service and the AD Pulse sheet sync when they are configured, and checks that Ollama can be reached. Ctrl+C stops everything it started.

## Configuration

Settings live in `apps/web/.env.local`. `setup.sh` creates it from `apps/web/.env.example`, which explains every setting. It is never committed.

| Feature | What to set up |
| --- | --- |
| Real AI answers | Set `INTELLIGENCE_PROVIDER=auto`, `OLLAMA_URL` and `OLLAMA_MODEL`. Ollama runs on the RTX workstation. |
| Spoken answers | Run `./setup.sh --voice` (downloads about 350 MB), then set `VOICE_URL=http://localhost:8880`. |
| Live AD Pulse | Set `PULSE_SHEET_CSV` to the master Google Sheet's CSV export link. |
| AD Space and AD Innovation content | Put the master's CSV files and videos in `data/`, which is private and not in git, then run `./setup.sh` again. See `apps/web/README.md`. |

## Viewing from another device (Tailscale)

1. Install [Tailscale](https://tailscale.com) on the kiosk PC and on the viewing device. Sign both in to the same tailnet.
2. In the Tailscale admin console, turn on **HTTPS Certificates** (under DNS) and **Serve**.
3. On the kiosk PC, run `./run.sh prod --share`. It prints the link, for example `https://<machine>.<tailnet>.ts.net`.

The link works only for devices in your tailnet; it is never public. The 3D is drawn by the viewing device's own GPU, so smooth 4K needs a capable device and a current Chrome or Edge.

To stop sharing, run `tailscale serve --https=443 off`.

## Repository

| Path | Contents |
| --- | --- |
| `apps/web/` | The Next.js app. Its README covers development, tests and content pipelines. |
| `services/voice/` | Kokoro text-to-speech service (Python). |
| `assets/geometry/` | AD Space floor geometry. |
| `SPEC.md`, `DESIGN.md`, `AGENTS.md`, `CLAUDE.md` | Product spec, design language and contributor rules. |

Checks, run in `apps/web`: `npm test`, `npm run lint`, `npm run typecheck`.

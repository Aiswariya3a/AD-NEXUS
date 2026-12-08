# AD NEXUS voice service

Speaks AD Intelligence's answers with [Kokoro](https://github.com/thewh1teagle/kokoro-onnx) (Apache-2.0), an open-weight neural text-to-speech model, through ONNX Runtime. The Next.js server calls it; the browser never does. It keeps no logs and stores nothing.

## Set up (once)

```bash
cd services/voice
python -m venv .venv
.venv/Scripts/python -m pip install -r requirements.txt      # Linux: .venv/bin/python
mkdir -p models
curl -L -o models/kokoro-v1.0.onnx https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/kokoro-v1.0.onnx
curl -L -o models/voices-v1.0.bin  https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/voices-v1.0.bin
```

`.venv/` and `models/` are not committed.

## Run

```bash
.venv/Scripts/python server.py                  # laptop: http://127.0.0.1:8880
.venv/bin/python server.py --host 0.0.0.0       # workstation: reachable on the LAN only; do not expose it publicly
```

Then set `VOICE_URL` (and optionally `VOICE_NAME`, `VOICE_SPEED`) in `apps/web/.env.local`.
`GET /health` lists the available voices. The English male voices start with `am_` (American) and `bm_` (British).

## Names

The English voices guess names from their spelling, so most Indian names come out wrong. `pronunciations.json` lists how to say them, written the way they sound: `"Jeevamugunthan": "JEE-va-moo-goon-dun"`. Hyphens split syllables, CAPITALS mark the stressed one, and the file's `_sounds` line is the chart of letter groups (`ee` as in see, `aa` as in father, …). The service turns each spelling into exact sounds with that chart, so the result doesn't depend on how the voice would read the letters. The screen still shows the normal spelling; only speech changes. A letter written three or more times counts as two (`DHEEE` is `DHEE`, `muuu` is `muu`, said "moo"), and stress written on a syllable with no vowel moves to the next vowel. Edits apply without a restart, and the service prints a warning for letters the chart doesn't know. Check each entry by ear with the person named.

# AD NEXUS — web frontend

Next.js + React + TypeScript, with Three.js through React Three Fiber for AD Space. Uses npm.
Project rules live in the repository root: `SPEC.md`, `DESIGN.md`, `AGENTS.md` and `CLAUDE.md`.

```bash
npm install
npm run dev        # http://localhost:3000; copies assets/geometry into public/geometry first
npm test           # unit tests (geometry, scene building, inactivity rules)
npm run typecheck
npm run lint
npm run build && npm start
```

## Routes and structure

- `/`: the homepage (`src/features/home/`). It has the wordmark, the floor as a hologram on a glowing projector base, and the four module symbols orbiting it on a drawn track. The intro sweeps the camera down while the floor rises into place. The first touch on a symbol shows its label; a second touch opens it.
- `/intelligence`: AD Intelligence (`src/features/intelligence/`), with its server routes under `src/app/api/intelligence/`.
- `/pulse`: AD Pulse (`src/features/pulse/`).
- `/innovation`: AD Innovation (`src/features/innovation/`).
- `/space`: AD Space (`src/features/ad-space/`).
- **Shell** (`src/features/shell/`): it wraps every page from the root layout.
  - **Self-running show** (`show.ts`, replacing the old standby screen): while the kiosk is idle, the homepage picks each module in turn, opens it and lets it play (AD Innovation 15 minutes, AD Pulse 3, AD Space 3, AD Intelligence 2), then picks the next. A touch anywhere stops the show and leaves the visitor on the screen showing. The kiosk opens with the show running.
  - **Inactivity rules:** back to the homepage after 2 minutes, then the show starts after 1 more minute. Starting the show clears all temporary visitor state.
  - **Holds:** typed-but-unsent text holds the timers. Future modules can hold them with `useIdleHold(true)`, for example while an AI answer is still arriving.
- **Reduced motion:** with reduced motion on, the activation, orbit and turning model are skipped or held still.

AD Space (`/space`) is built from `../../assets/geometry/ad-space.geometry.json`.
It is a working plan at approximate scale (±10%), not a measured survey.
The few values the source material does not give are labelled working values in `ASSUMPTIONS` (`src/features/ad-space/geometry/build.ts`).

Design tokens are provisional, pending the final DESIGN.md tokens:
- shared colours and motion: `src/lib/tokens.ts`, mirrored as CSS variables in `src/app/globals.css`;
- AD Space scene colours: `src/features/ad-space/theme.ts`;
- module symbols: `src/features/home/ModuleIcon.tsx`, provisional until the brand work is done.

## AD Space layer content

The Physical Space, People and Activities layers read `public/content/space.json`. It is generated, and ignored by git:

```
npm run content:space                    # build from data/ and the saved GitHub profiles (offline)
npm run content:space -- --fetch-github  # read each public GitHub profile first and save it to data/
```

Sources, outside the app and not committed:
- `data/AD Space - rooms and activities.csv`
- `data/AD Space - people.csv`
- the team photo folder named in the people file.

The script lists every problem it finds and skips bad rows. A failed run leaves the last good content in place. Without the content file, AD Space still works and each layer says that nothing has been supplied.

## AD Innovation content

The wall reads `public/content/innovation.json`. It is generated, and ignored by git. Build it with `npm run content:innovation`.

Sources, outside the app and not committed:
- `data/AD Innovation - projects.csv`: one row per project. The master sets "show", "featured", "order" and "domain", and edits the texts.
- `data/AD Innovation - publications.csv`: shown only when marked published, with a venue.
- `data/project-videos/`: the phase 3 demo videos, downloaded from SharePoint and kept with their original file names (any sub-folders). Each video is matched to its project by the file name in the projects file.

For each video, ffmpeg makes a still for the card, a 7-second silent loop (played by featured cards and by the card in the wall's rotating spotlight), and a compressed demo of at most 1080p for the presentation. Everything is 16:9, like the cards: a video of another shape is fitted over a blurred copy of itself. The results are cached in `data/.innovation-media/` and re-encoded only when the source changes or `MEDIA_VERSION` in the script is raised. Set `FFMPEG` if ffmpeg is not on the PATH. A project without a video gets generated cover art (`ProjectArt`).

Showcase films replace uploads that don't show the work well, such as phone recordings of a screen, code editors or placeholder slides. They are a HyperFrames project in `data/showcase/`: one 20-second template (`index.html`) and one row of text per project in `rows.json`, condensed from that team's own entries in the projects file. Where the upload has usable footage, a 6-second clip of it (`assets/<team id>-demo.mp4`, set as the row's `demo`) plays on a screen beside the idea, captioned as the team's own demo. Leave `demo` empty when the footage is unsuitable, for example when it shows people's faces. Render them with HyperFrames' batch render into `data/showcase/renders/<team id>.mp4`. A render there replaces that team's upload the next time `npm run content:innovation` runs; delete it to go back to the upload.

## AD Pulse content

The wall reads `public/content/pulse.json`. It is generated, and ignored by git. Build it with `npm run content:pulse`.

**Where the content comes from**, first available wins:
1. **The master's Google Sheet.** Set `PULSE_SHEET_CSV` in `apps/web/.env.local` (ignored by git) to the CSV export address of its Items tab: `https://docs.google.com/spreadsheets/d/<sheet id>/export?format=csv&gid=<Items tab gid>`. The sheet must be shared so that anyone with the link can view. Each good read is saved as `data/AD Pulse - items.csv`.
2. **`data/AD Pulse - items.csv`:** that saved copy (so the kiosk keeps working offline), or a CSV exported by hand.
3. **The committed sample** (`scripts/samples/AD Pulse - items (sample).csv`). The wall then shows a "Sample content" notice and a Sample tag on every item.

A read that fails, or a sheet whose header row was changed, never replaces good content: the saved copy is used, and with no copy the last built content stays.

**Syncing:** `npm run content:pulse` reads once. `npm run content:pulse:watch` re-reads the sheet every five minutes (SPEC 6.5) and rebuilds when it changed; keep it running beside the app on the kiosk. Text changes reach the wall on the next visit without a rebuild. **New photo or video files do not:** Next.js serves only the `public/` files present at build time, so after adding media run `npm run build` and restart the app.

The master keeps the content in `templates/AD Pulse - content template.xlsx` (upload it to Google Sheets or use it in Excel). It has drop-downs, a check column that flags rows needing a fix, a guide tab and the category list.

Columns (a proposal: the sheet schema and the category list are still open decisions, SPEC 6.5 and 15):
- `item_id`, `show (yes/no)`, `featured (yes/no)`, `category`, `title`: required for a row to appear;
- `date` and `end date`, written yyyy-mm-dd;
- `venue`, `summary`, `details`, `participants` (separated by `;`), `outcomes`;
- `images` (files in `data/pulse-media/`, separated by `;`), `video` (one MP4 or WebM file), `links` (separated by `;`), `registration link`.

How the wall uses them:
- **Layout:** featured items come first, larger. The rest are grouped into one band per category, newest first. Bands follow the provisional order in `CATEGORY_ORDER` (`scripts/build-pulse-content.mjs`), and any other category comes after, alphabetically.
- **Upcoming:** an item is upcoming while its end date, or its date, is today or later. The wall works this out from the kiosk's own clock, so it never goes stale. Upcoming items get a glowing date block and an Upcoming tag.
- **Detail view:** a small update opens as a compact card. An item with participants, outcomes, a video, several photos or long details opens full screen.
- **Missing fields** are left out. An item without a photo gets generated cover art. Links are shown as text, because the kiosk does not follow them.

## AD Intelligence

The assistant runs inside this Next.js app (SPEC §11, decided 2026-12-07); there is no separate backend.

- **Knowledge:** `server/knowledge.ts` reads the published content (`public/content/space.json`, `innovation.json`, `pulse.json`) into records. It re-reads whenever a file changes, so the Pulse sheet sync reaches the assistant without a restart. Sample Pulse content is never used as fact.
- **Retrieval:** `server/retrieve.ts` does keyword (BM25) search with no extra dependencies. A short follow-up that refers back ("tell me more", "who built it?") is searched together with the previous question.
- **Answer policy:** `server/policy.ts`. Department facts come only from the matched records, cited as [S1]. When the records don't hold the answer, the assistant says the knowledge base doesn't contain it. General AI knowledge is labelled and shown apart.
- **Providers:** `server/providers.ts`, configured in `.env.local`, which is server-only and never committed:

  | Variable | Values |
  |---|---|
  | `INTELLIGENCE_PROVIDER` | `auto` (default): the local model when healthy, otherwise "temporarily unavailable". `ollama` or `mock` pin a provider (the master's manual override). |
  | `OLLAMA_URL` | the Ollama address on the RTX workstation, e.g. `http://<workstation>:11434` |
  | `OLLAMA_MODEL` | an installed model name (still to be chosen) |

  - The **mock** provider is for laptop development and tests. It answers only by listing matching records, and the screen labels it "Development mode".
  - **Hosted inference is not wired in.** It needs authorisation to send department content to an outside provider (SPEC §5.2).
  - Nothing a visitor types is logged or stored.
- **Voice:** answers and the greeting are spoken by Kokoro, an open-weight neural voice (Apache-2.0), served by `../../services/voice` next to Ollama.
  - The app reaches it through `/api/intelligence/speak`; the browser never sees its address.
  - `speech.ts` sends each finished sentence while the answer is still streaming, so speech starts early. Citations and Markdown are left out of what is spoken.
  - Settings in `.env.local`: `VOICE_URL` (e.g. `http://localhost:8880`; unset means text only), `VOICE_NAME` (a Kokoro voice, default `am_michael`), `VOICE_SPEED` (0.7–1.3).
  - If the voice service is down, the kiosk stays silent and the text still works.
- **Screen:** `IntelligenceView.tsx` shows:
  - a short greeting, spoken once on arrival and always shown as text, with a mute control;
  - suggested questions from current content;
  - streamed answers, with a small Sources label under each;
  - New conversation, which clears everything;
  - clear Thinking, Answering and Unavailable states.

  The kiosk's inactivity timers wait while an answer is streaming.

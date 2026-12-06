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

- `/`: the homepage (`src/features/home/`). It has the wordmark, the floor as a hologram on a glowing projector base, and the four module symbols orbiting it on a drawn track. The intro sweeps the camera down while the floor rises into place. The first touch on a symbol shows its label; a second touch opens it. AD Intelligence, AD Pulse and AD Innovation are not built yet and say so.
- `/space`: AD Space (`src/features/ad-space/`).
- **Shell** (`src/features/shell/`): it wraps every page from the root layout.
  - **Standby:** it owns standby (`src/features/standby/`), an SVG HUD core over drifting particles. A touch spins the rings up and they burst into light. The kiosk opens in standby on `/`.
  - **Inactivity rules:** back to the homepage after 2 minutes, then standby after 1 more minute. Entering standby clears all temporary visitor state.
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


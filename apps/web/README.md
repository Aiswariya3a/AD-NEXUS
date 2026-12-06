# AD NEXUS — web frontend

Next.js + React + TypeScript, with Three.js through React Three Fiber for AD Space. Uses npm.
Project rules live in the repository root: `SPEC.md`, `DESIGN.md`, `AGENTS.md` and `CLAUDE.md`.

```bash
npm install
npm run dev        # http://localhost:3000/space; copies assets/geometry into public/geometry first
npm test           # unit tests (geometry validation and scene building)
npm run typecheck
npm run lint
npm run build && npm start
```

AD Space (`/space`) is built from `../../assets/geometry/ad-space.geometry.json`.
It is a working plan at approximate scale (±10%), not a measured survey.
The few values the source material does not give are labelled working values in `ASSUMPTIONS` (`src/features/ad-space/geometry/build.ts`).

Colour tokens in `src/features/ad-space/theme.ts` are provisional, pending final DESIGN.md tokens.

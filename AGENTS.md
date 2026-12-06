# AGENTS.md
## AD NEXUS — Cross-tool project and agent instructions

This file is the shared operating contract for AI coding agents working in the AD NEXUS repository. It is tool-neutral and applies to Codex, Cursor, Jules, Claude Code, and other agents unless a more specific nested `AGENTS.md` overrides it.

**Read first:** `SPEC.md` for product requirements and `DESIGN.md` for the visual system. These are the authoritative sources for what AD NEXUS must do and how it must look. Do not invent requirements or silently change approved decisions.

## 1. Project identity

AD NEXUS is a visitor-facing, touch-first, browser-based interactive showcase for the AI & Data Science (AD) department at KGiSL School of Innovation. It is not an internal departmental operating system, LMS, CMS, or administrative portal.

Its four MVP modules are:
1. AD Intelligence
2. AD Pulse
3. AD Innovation
4. AD Space

AD Learn is explicitly outside the MVP.

## 2. Source-of-truth hierarchy

When instructions appear to conflict, use this order:
1. Explicit, latest user decision recorded in the project specification.
2. `SPEC.md` — product scope, requirements, constraints, acceptance expectations.
3. `DESIGN.md` — visual identity, UI patterns, motion, interaction and accessibility.
4. This `AGENTS.md` — shared engineering and agent workflow.
5. `CLAUDE.md` — Claude Code-specific workflow and preferences.
6. Existing implementation and comments, which may be stale and must not override the documents above.

If a decision is unresolved, preserve it as unresolved. Do not turn a recommendation, example, provisional list, or proposed technology into an approved requirement.

## 3. Before changing code

1. Inspect the repository before proposing or making structural changes.
2. Read `SPEC.md`, `DESIGN.md`, and this file. Claude Code should also read `CLAUDE.md`.
3. Check for nested `AGENTS.md` files and obey the closest applicable instructions.
4. Identify the affected module, data flow, deployment boundary, and relevant tests.
5. Reuse existing patterns where they are sound; avoid unnecessary rewrites.
6. If the task depends on missing institutional facts, floor-plan geometry, images, credentials, or data schemas, ask for the source material. Never fabricate it.
7. Do not start a broad implementation when a material product decision remains unresolved. Ask one focused question.

## 4. Engineering principles

- Build for a large 4K interactive touchscreen first; desktop and smaller screens should remain usable.
- Touch is primary. Essential actions must never depend on hover.
- Keep UI rendering, business logic, content ingestion, AI-provider access, and infrastructure concerns separated.
- Use typed interfaces and explicit validation at system boundaries.
- Prefer small, cohesive components and modules over monoliths.
- Keep the UI responsive while AI, media, or content requests are pending.
- Provide loading, empty, unavailable, stale-data, and error states. Never leave a blank screen.
- Preserve last-known-good content when synchronization fails.
- Use local assets and cache where practical to support offline operation.
- Optimize 3D scenes and media before adding decorative effects.
- Respect reduced-motion preferences and provide a usable muted experience.
- Do not make external services a hard dependency for cached visitor content.
- Avoid unnecessary dependencies and paid services. Project budget is below ₹10,000.
- Do not introduce telemetry, visitor identification, accounts, or tracking beyond the approved privacy requirements.

## 5. Product and data guardrails

- The visitor-facing application is read-only.
- No visitor accounts, profiles, editing, administrative dashboards, CMS portal, role-based access, faculty accounts, or approval workflows.
- Google Sheets is the preferred master content source, maintained by one designated master. The exact schema is not finalized.
- Synchronize content every five minutes. Validate before publishing. Update cache atomically only after a successful sync. A failed sync must not replace valid cached content.
- Record last successful sync metadata.
- Keep architectural geometry and 3D assets separately versioned; do not derive geometry from Sheets.
- Institutional facts must come from verified content. Do not invent faculty, room, project, event, achievement, capacity, publication, or curriculum facts.
- Development placeholders must be visibly marked as sample/demo content and must not ship as real institutional information.
- Omit unavailable optional fields instead of rendering empty labels or fabricated values.
- Do not claim that a project has a working demo unless a working demo is actually supplied.
- Do not send institutional or personal/confidential data to hosted AI providers without explicit authorization.
- Do not expose Ollama, databases, vector stores, internal APIs, or administrative interfaces directly to the public internet.
- Never commit secrets, API keys, passwords, tokens, private datasets, or credentials.

## 6. AI integration guardrails

- Use a provider abstraction so the frontend does not depend on Ollama, Groq, Google AI Studio, or another specific provider.
- Local inference on the RTX 3090 workstation is the primary target.
- Hosted free-tier providers are secondary options, not mandatory dependencies.
- Local is the default provider. Automatic cloud fallback is allowed only after local health failure and only for data approved for external processing.
- A master-controlled manual provider override takes precedence over automatic selection until returned to automatic mode.
- Automatic mode should return to local when local health recovers.
- Both providers must use the same approved AD NEXUS knowledge base and grounding rules.
- Distinguish verified institutional information from general AI knowledge.
- Never fabricate an institutional answer. If verified information is missing, say so and optionally provide clearly labelled general information.
- AI unavailability must be communicated honestly. Do not simulate a real response.
- Keep secrets and provider credentials server-side.
- Provide a mock AI provider for local development so development does not require a local LLM or cloud API key.

## 7. 3D and visual implementation guardrails

- Follow `DESIGN.md` for the unified holographic visual system.
- AD Space must use architecturally accurate geometry based on approved floor plans and reference material.
- Do not invent room positions, dimensions, walls, doors, corridors, furniture, or equipment.
- Preserve an isometric camera model; do not replace AD Space with a 2D plan or first-person walkthrough.
- The homepage miniature and AD Space should share consistent underlying architectural geometry where technically appropriate.
- Keep overlays and contextual panels from obscuring the model.
- Use progressive loading/lazy loading for heavy assets.
- Provide fallbacks when WebGL or high-performance effects are unavailable.
- Motion must be purposeful, smooth, interruptible where appropriate, and compatible with reduced-motion settings.

## 8. Privacy, analytics, and session behaviour

- No individual visitor profiling or visitor accounts.
- The approved direction is anonymous usage/experience analytics retained for 30 days, then deleted.
- Do not claim data is anonymous if identifiers remain linkable. Minimize collection, redact identifiers where possible, and document actual anonymization/de-identification.
- Do not intentionally collect names, phone numbers, or email addresses.
- Analytics access is restricted to the master.
- Privacy notice, institutional approval, and legal review are required before production analytics are enabled.
- New Conversation clears visible conversation and temporary conversational context immediately. Analytics retention is independent.
- Standby resets temporary visitor interaction state, but must not interrupt an active AI response, transition, or unsent visitor input.
- Do not log raw prompts or sensitive conversation content unless separately approved.

## 9. Accessibility and interaction

- Large touch targets and clear selected/pressed/focused states.
- No essential hover-only interaction.
- Keyboard access should be provided where applicable.
- Maintain readable contrast and text sizes at 4K viewing distance.
- Provide visible Home and Reset controls with distinct semantics.
- Sound must be optional, globally muteable, and never required to understand an interaction.
- Voice input is optional and not required for MVP.
- If a microphone is added later, recording must require explicit activation and show a clear listening state. No background capture.
- Spoken AI output should also appear as text.

## 10. Development workflow

For each task:
1. Restate the intended change internally and identify affected requirements.
2. Inspect current implementation and local instructions.
3. Make the smallest coherent change.
4. Add or update tests for changed behaviour.
5. Run relevant lint, type-check, unit, integration, and build commands that exist in the repository.
6. Report commands run and their outcomes accurately.
7. Note any tests not run and why.
8. Update documentation when architecture, commands, data contracts, or behaviour changes.

Do not claim tests passed unless they were actually executed. Do not hide warnings or failing checks.

## 11. Commands and repository conventions

The repository's actual package manager, scripts, directory structure, and commands must be inspected and recorded here when the project scaffold is established. Do not invent commands.

### Established 2026-12-06

| Path | Contents |
|---|---|
| `apps/web/` | Next.js 16 + React 19 + TypeScript frontend. Package manager: **npm** (`package-lock.json`). Node 24 |
| `apps/web/src/features/ad-space/` | AD Space: geometry validation and scene building (pure, unit-tested), the React Three Fiber scene, and the view |
| `assets/geometry/ad-space.geometry.json` | Versioned AD Space geometry, produced by `floor plan/tools/finalize.py` and copied here. The app copies it into `apps/web/public/geometry/` (generated, git-ignored) before `dev` and `build` |
| `floor plan/` | Source plan, photos, analysis and the Python geometry tools |

Commands, run in `apps/web/`:

| Command | What it does |
|---|---|
| `npm install` | Install dependencies |
| `npm run dev` | Development server; syncs the geometry first |
| `npm run build` | Production build; syncs the geometry first. Serve it with `npm start` |
| `npm test` | Vitest unit tests |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run lint` | ESLint |
| `npm run sync:geometry` | Copy `assets/geometry` into `public/geometry` |

To regenerate the geometry, run in `floor plan/`:
1. `python tools/trace_geometry.py floorplan.png ad-space.geometry.draft.json`
2. `python tools/finalize.py ad-space.geometry.draft.json ad-space.geometry.json AD_SPACE_FLOOR_PLAN.png AD_SPACE_FLOOR_PLAN.svg`
3. Copy `ad-space.geometry.json` to `assets/geometry/`.

`apps/web/AGENTS.md` is written by Next.js (`next dev` re-adds it). It points agents to the version-matched docs in `node_modules/next/dist/docs/`.

General rules:
- Inspect `package.json`, lockfiles, Python project metadata, Docker files, and CI configuration before running commands.
- Use the package manager indicated by the committed lockfile.
- Do not introduce a second package manager.
- Keep environment configuration documented in `.env.example`; never commit `.env`.
- Keep generated files, caches, local model files, build output, and secrets out of version control.
- Use clear, consistent names and avoid unexplained abbreviations.
- Keep API contracts and schemas versionable and validated.

## 12. Git and change safety

- Do not reset, force-push, rewrite history, delete user data, or overwrite uncommitted work unless explicitly authorized.
- Inspect `git status` before changes that could affect existing work.
- Do not modify unrelated files.
- Do not commit unless asked.
- Avoid destructive migrations. Provide reversible migration paths and backups for persistent data changes.
- Never store large model weights or sensitive source datasets in Git.

## 13. Nested instructions

A subproject may add a nested `AGENTS.md` for more specific requirements, for example:
- `apps/web/AGENTS.md`
- `services/ai/AGENTS.md`
- `services/content-sync/AGENTS.md`
- `assets/ad-space/AGENTS.md`

Nested instructions may refine local implementation details but must not contradict `SPEC.md` or `DESIGN.md`. If a conflict is unavoidable, stop and ask.

## 14. Definition of done

A change is complete only when:
- It satisfies the relevant approved requirement.
- It follows the design system where UI is affected.
- It does not introduce fabricated institutional data or unapproved data flows.
- It handles loading, empty, error, and unavailable states as applicable.
- It preserves cache/offline behaviour where relevant.
- Relevant tests and checks have been run and results reported.
- Documentation is updated where necessary.
- No secrets or unintended generated assets are included.

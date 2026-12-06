# CLAUDE.md
## AD NEXUS — Claude Code project handbook

This file provides persistent project guidance for Claude Code. It complements the cross-tool rules in `AGENTS.md`; it does not replace them.

## 1. Mandatory reading order

At the start of a project session:
1. Read `AGENTS.md`.
2. Read `SPEC.md` for approved product requirements and unresolved decisions.
3. Read `DESIGN.md` before changing UI, interaction, motion, typography, colour, or 3D presentation.
4. Inspect repository structure, Git status, package scripts, and relevant nested `AGENTS.md` files.
5. Read the relevant module-specific code before proposing a change.

Treat `AGENTS.md` as shared neutral instructions and this file as Claude Code-specific guidance. If a nested `CLAUDE.md` exists, read it for the relevant scope.

## 2. Authority and ambiguity

- `SPEC.md` is the source of truth for product behaviour and scope.
- `DESIGN.md` is the source of truth for visual and interaction design.
- `AGENTS.md` is the source of truth for shared engineering guardrails.
- This file contains Claude-specific workflow preferences only.
- Do not infer that a proposed technology, sample, provisional domain, or example has been approved.
- Preserve open questions as open questions. Ask one focused clarification when a decision blocks implementation.
- Do not silently expand MVP scope.
- Never Add Co-Authored-By lines to commits or PRs

## 3. Claude Code working style

- Start with repository inspection; do not assume a framework or folder layout.
- Before editing, provide a concise implementation plan for multi-file or architectural work.
- Prefer incremental, reviewable changes over broad rewrites.
- Explain trade-offs when a choice affects performance, maintainability, security, deployment, or budget.
- Avoid speculative abstractions. Introduce abstractions when they solve a demonstrated cross-cutting concern.
- Keep components focused and interfaces explicit.
- Preserve existing working behaviour unless the task explicitly changes it.
- Do not create extra documentation files unless they serve a clear maintenance purpose or the user requests them.
- Do not create nested agent instruction files unless the subproject genuinely needs different rules.
- Do not automatically add dependencies for functionality already available in the stack.

## 4. Tool and command discipline

- Inspect scripts and lockfiles before running commands.
- Use the repository's existing package manager and environment.
- Run the narrowest relevant tests first, then broader checks when practical.
- Do not claim a command succeeded unless its actual result confirms success.
- Do not run destructive shell commands or broad formatting/migration operations without inspecting their impact.
- Ask before committing, pushing, deploying, changing production data, or modifying secrets/configuration outside the repository.
- Keep local machine-specific configuration out of committed files.

## 5. Architecture guidance

AD NEXUS is a browser-based visitor experience with a separate AI/backend workstation. Maintain clear boundaries between:
- visitor-facing frontend,
- 3D scene and asset presentation,
- backend/API,
- AI orchestration and provider adapters,
- knowledge retrieval and source attribution,
- Google Sheets content ingestion and cache,
- static/3D/media assets,
- deployment and observability.

The exact stack and directory structure are not finalized. Candidate technologies recorded in `SPEC.md` are proposals, not authorization to install or adopt them. Confirm the chosen architecture before scaffolding.

## 6. AI-specific guidance

- Keep provider selection behind a server-side adapter/interface.
- Provide a deterministic mock provider for development and tests.
- Do not make local development depend on Ollama or external API credentials.
- Do not leak provider keys to browser code.
- Use the same grounding/knowledge policy across local and hosted providers.
- Do not treat model output as a source of institutional truth.
- Show unavailable/unsupported states honestly.
- Ensure a visitor can use the experience without voice input or audio output.

## 7. Visual and 3D guidance

Before visual changes, read `DESIGN.md`. Maintain the single unified AD NEXUS holographic design language; do not assign independent themes to modules.

AD Space geometry is a factual model of the actual floor. Do not fabricate geometry. If floor plans, reference photos, or room inventory are missing, build only reusable technical scaffolding or ask for source material; do not create a fake floor and present it as real.

Optimize for 4K touch displays while preserving graceful behaviour on development screens and lower-performance hardware. Provide reduced-motion and low-effects paths.

## 8. Data and privacy

- Visitor UI is read-only.
- Google Sheets is the preferred master content source; exact schemas are pending.
- Sync target: every five minutes; cache updates must be validated and atomic.
- Keep the last-known-good cache after sync failure.
- Do not expose database, vector store, Ollama, or internal endpoints publicly.
- Do not send institutional or confidential content to external providers without authorization.
- Analytics direction is 30-day retention with no visitor profiles; actual anonymization, approval, and privacy notice must be verified before implementation.
- Do not store raw conversation content by default.

## 9. When finished

Summarize:
- files changed,
- behaviour implemented,
- tests/checks executed and their actual outcomes,
- remaining risks or unresolved decisions,
- any required manual setup.

Do not say “complete” if required assets, credentials, tests, or approvals are still missing.
# DESIGN.md
## AD NEXUS — UI and visual design system

**Document purpose:** This document defines the visual identity, visual tokens, interaction language, motion principles, and presentation rules for AD NEXUS. Product scope and functional behaviour are defined in `SPEC.md`. Engineering-agent behaviour is defined in `AGENTS.md`.

## 1. Design intent

AD NEXUS should feel like entering a sophisticated, intelligent, spatial interface inside an advanced AI & Data Science environment. It should be futuristic without becoming a game interface, science-fiction parody, or unreadable effects showcase.

The experience is:
- institutional and credible,
- immersive and cinematic,
- touch-first and visitor-friendly,
- information-rich but uncluttered,
- visually unified across all modules,
- usable without sound, voice, hover, or network access to external services.

The visual system should support curiosity and exploration while keeping the department, people, projects, achievements, and actual physical environment central.

## 2. Brand identity

**Name:** AD NEXUS  
**Department:** AI & Data Science, KGiSL School of Innovation  
**Tagline:** None. Do not invent or add one.

### Logo direction
- Geometric emblem plus AD NEXUS wordmark.
- The emblem should communicate intelligence, connectivity, convergence, and innovation.
- Futuristic, precise, and institutional rather than playful or overly decorative.
- It must remain legible at small sizes and on a 4K display.
- Do not use “The Intelligence Floor” or another unapproved tagline.

## 3. Unified visual language

All four modules share one visual system. Do not give AD Intelligence, AD Pulse, AD Innovation, and AD Space separate themes.

### Core palette direction
The approved direction is dark navy/near-black with restrained electric blue and cyan accents. Exact HEX values remain to be selected and validated in implementation.

| Token | Direction | Use |
|---|---|---|
| Background | Near-black / deep navy | Main environment and scene backgrounds |
| Surface | Deep blue-grey, translucent | Cards, panels, overlays |
| Primary accent | Electric blue | Primary actions, active module, focus |
| Secondary accent | Restrained cyan | Fine highlights, scanning and data accents |
| Text primary | High-contrast near-white | Main content |
| Text secondary | Cool muted grey | Metadata and supporting text |
| Borders | Low-opacity cool blue | Panel outlines and separators |
| Success / warning / error | Accessible semantic colours | Status only; never decorative |

Exact colour tokens, contrast ratios, typography families, type scale, spacing scale, radii, shadows, blur levels, and glow values must be finalized as implementation tokens. Do not invent a final brand palette from the directional descriptions above.

### Materials and effects
- Holographic glass and translucent surfaces.
- Restrained glowing outlines and edge highlights.
- Layered depth and subtle parallax where it helps orientation.
- Fine particles and scanning lines used sparingly.
- Soft bloom/glow; avoid overexposure and neon clutter.
- Preserve text clarity over visual effects.
- Use consistent icon geometry and stroke weights.

## 4. Typography and information hierarchy

Exact typeface and numeric scale are pending. Choose a modern, highly legible sans-serif with strong numerals and clear distinction between headings, body, and metadata.

Principles:
- Large, clear module and section titles.
- Body text readable at a distance on a 4K display.
- Secondary metadata visibly subordinate.
- Avoid excessive uppercase text and long blocks of all-caps labels.
- Use consistent line lengths and spacing.
- Keep source attribution and technical metadata compact but readable.
- Never use glow as the only way to distinguish text or controls.

## 5. Touch-first interaction

The primary display is a large BenQ 4K interactive touchscreen.

- Large touch targets with generous spacing.
- Essential interactions must work by touch; never rely on hover.
- Hover may enhance desktop use but cannot reveal the only route to an action.
- Clearly communicate idle, focus, pressed, selected, active, disabled, loading, and error states.
- Avoid tiny controls, dense toolbars, and precision gestures.
- Avoid gestures that require two hands or fine motor accuracy unless an equivalent control exists.
- Keep critical navigation obvious at every depth.
- Provide a persistent, recognizable Home control in every module and deeper view.
- Use distinct labels and semantics for Home and Reset.

## 6. Homepage

The homepage is a spatial launch environment, not a dashboard.

### Composition
- Minimal presentation with AD NEXUS emblem/wordmark.
- A large central miniature 3D model of the department.
- Four orbiting module entry symbols around the central model:
  - AD Intelligence
  - AD Pulse
  - AD Innovation
  - AD Space
- All four symbols remain visible.
- Module labels appear on touch/focus; the selected symbol glows. *Updated 2026-12-06 (user: the symbols must read clearly as buttons):* each symbol always shows its name, and one touch acts: an available module opens, while one not built yet says so.
- The central miniature model opens full AD Space.
- Do not add achievement cards, event feeds, project highlights, or dashboard widgets to the homepage.
- Ambient motion is allowed but must not distract from the entry points.

## 7. Standby and activation

### Standby visual
- A central rotating holographic geometric core.
- Concentric rings, scanning lines, and subtle particles.
- Small AD NEXUS wordmark below the core.
- No separate branding panel or complex data panels.
- Touch anywhere activates the experience.

### Activation transition
- Core accelerates.
- Core disassembles into particles.
- Particles reconstruct the homepage.
- A short greeting audio may accompany the transition.
- No long boot sequence.

Standby and activation motion must be smooth and optimized. Respect mute and reduced-motion preferences. A muted visitor must receive the same functional experience.

## 8. Module transitions and cinematic motion

Use a coherent spatial transition language:
- Module entry: spatial zoom, scene transform, or controlled camera movement.
- AD Space entry: miniature model expands into the full floor model.
- Module exit: scene retracts or transitions back to the spatial home.
- Project selection: selected project expands into an immersive presentation.
- Room selection: selected room highlights, then optionally moves into a closer isometric focus.
- Context panels reveal near the selected object.
- Switching modules uses spatial movement rather than unrelated page effects.

Motion must be purposeful, smooth, and not artificially delayed. Avoid long transitions that block visitor interaction. Provide reduced-motion alternatives and lower-effects fallbacks.

## 9. Shared panels and cards

- Use translucent holographic surfaces with restrained outlines.
- Prioritize readability over glass effects.
- Avoid stacking too many panels.
- Contextual panels should remain near their related object where possible.
- Do not obscure the central 3D model or important content.
- Use consistent card radii, padding, icon sizing, and title placement.
- Use visual emphasis for featured content without making all content compete for attention.
- Do not show empty fields; omit unavailable metadata.

## 10. AD Intelligence visual treatment

- Hybrid conversational interface.
- Readable chat bubbles for ordinary conversation.
- Floating holographic panels for rich results.
- Contextual cards for projects, faculty, facilities, recommendations, images, and resources.
- Compact tappable suggested-question cards.
- Suggested prompts may include fixed introductory prompts and dynamic prompts based on current departmental content.
- Source attribution appears as a small, unobtrusive “Sources” label with expandable details.
- Keep answer text primary; sources and technical metadata are secondary.
- Provide clear states for thinking, streaming, provider unavailable, and network loss.
- Voice output is represented in text as well; audio is optional.
- The interface must remain fully usable without a microphone.

## 11. AD Pulse visual treatment

- Interactive holographic showcase wall.
- Multiple items visible at once; not an automatic slideshow.
- Featured items receive stronger visual emphasis.
- Non-featured items are visually grouped by category and sorted newest first within category.
- Upcoming events must be visually identifiable.
- Use image/video previews where supplied.
- Detail presentation adapts to content size; do not force every item into an identical data-heavy layout.
- Do not add a historical timeline mode.

## 12. AD Innovation visual treatment

- Curated cinematic showcase wall, not a conventional searchable catalogue.
- Multiple projects visible simultaneously.
- Featured projects receive stronger emphasis.
- The visitor does not need to browse category menus to discover projects.
- Project selection opens a quick preview panel and can expand into a full-screen dedicated cinematic presentation.
- Publications appear alongside projects, with an adapted presentation for abstract, methodology, findings, and publication metadata.
- Use supplied media, architecture diagrams, screenshots, videos, and demos where available.
- Do not imply that a working demo exists if only a video, report, or description is supplied.
- Conceptual application domains may help group the curated wall, but the final domain taxonomy depends on the actual project inventory.

## 13. AD Space visual treatment

- Architecturally accurate isometric 3D cutaway of the complete department floor.
- Roof removed to reveal furnished rooms, workstations, and equipment.
- Maintain isometric perspective.
- No first-person walkthrough.
- No 2D floor plan in place of the 3D model.
- Full-floor overview is the default.
- Rooms are selectable; selection highlights the room and may move to a closer isometric focus.
- Controlled zoom, pan, and limited rotation must preserve the isometric feel. *Updated 2026-12-06 (user):* free left–right rotation, tilt limited to above the floor, no panning (the model stays centred).
- Three floating spatial layer icons. *Updated 2026-12-06 (user):* the Projects layer is removed (projects live in AD Innovation), and Activities shows what is done in each space.
  1. Physical Space
  2. People
  3. Activities
- Multiple layers may be active simultaneously. Active icons glow. Touching an active icon deactivates it.
- Small legend explains layer semantics.
- Room category accents are subtle within the shared holographic palette; selected rooms receive stronger glow.
- Contextual panels float near selected rooms and should avoid overlap.
- Reset clears selected room, active layers, and contextual panels, returning to full-floor overview.
- Home leaves AD Space and returns to the homepage.

## 14. Audio design

- Sound effects may accompany module selection, transitions, project selection, AD Space interactions, and return Home.
- Optional subtle ambient sound.
- Global mute and volume control.
- Sound is never required to understand or complete an interaction.
- Keep sounds restrained, short, and non-intrusive.
- Do not loop prominent sound effects.
- Do not use audio as the only indication of a state change.

## 15. 4K, performance, and accessibility

- Design for 4K first, but test at lower resolutions and development laptop conditions.
- Maintain readable typography and controls at expected viewing distance.
- Optimize geometry, textures, draw calls, lighting, shadows, and post-processing.
- Lazy-load heavy media and 3D assets.
- Prefer local caching for static assets.
- Reduce particles, blur, bloom, and expensive effects before sacrificing core functionality.
- Provide a fallback when WebGL or high-performance effects are unavailable.
- Respect reduced-motion preferences.
- Maintain strong contrast in translucent panels.
- Keyboard and focus support should be provided where applicable.
- Never communicate status through colour alone.

## 16. Tokens to finalize during implementation

The following numerical values are deliberately not yet approved:
- exact colour HEX values,
- font family and weights,
- type scale,
- spacing scale,
- panel/card radii,
- border widths and opacity,
- shadow and glow parameters,
- blur levels,
- animation durations and easing curves,
- touch target dimensions,
- breakpoints and responsive layout rules.

Once agreed, define them centrally as design tokens and avoid one-off values.

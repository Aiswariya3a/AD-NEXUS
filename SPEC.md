# SPEC.md
## AD NEXUS — Product requirements and system specification

**Status:** Consolidated requirements baseline. This document records decisions and constraints discussed so far. It is not a claim that all assets, schemas, infrastructure permissions, or implementation technologies are finalized.

**Product:** AD NEXUS  
**Department:** AI & Data Science (AD), KGiSL School of Innovation  
**Primary environment:** Large 4K interactive touchscreen in the department  
**Experience type:** Visitor-facing, browser-based interactive showcase

---

# 1. Product vision

AD NEXUS is an immersive, interactive showcase that introduces visitors to the AI & Data Science department and demonstrates its people, projects, achievements, activities, facilities, and capabilities.

It should generate curiosity and communicate the department's identity and work to visitors, prospective students, parents, management, and industry guests.

It is not an internal operating system, learning management system, departmental administration portal, or generic dashboard.

## 1.1 Product outcomes

A visitor should be able to:
- understand the department's identity and capabilities;
- ask questions about the department and relevant AI/data science topics;
- see current achievements, activities, events, and highlights;
- experience selected student projects and publications;
- understand the physical department environment through an accurate 3D representation;
- move between the four modules without needing an account or staff assistance.

## 1.2 Product principles

1. Visitor-first, not staff-workflow-first.
2. Touch-first, with a large 4K display as the primary target.
3. Immersive and cinematic, but readable and usable.
4. Verified institutional facts only; no fabricated content.
5. Local-first AI and content availability where feasible.
6. Read-only visitor experience.
7. One consistent visual identity across modules.
8. Offline resilience with honest degradation.
9. No visitor accounts or personal profiling.
10. MVP scope must remain controlled.

# 2. Audience and environment

## 2.1 Primary audiences
- Visitors and guests.
- Prospective students.
- Parents and family members.
- Institutional management.
- Industry guests and collaborators.
- Other stakeholders interested in AD capabilities.

## 2.2 Physical setup
- Large BenQ 4K interactive touchscreen.
- Touch enabled.
- Built-in speakers available.
- Connected Windows PC with Intel i5.
- No camera or microphone currently installed.
- A separate nearby workstation has NVIDIA RTX 3090 GPU with 24 GB VRAM, 32 GB RAM, and Ubuntu Linux; it can run continuously and act as the AI/backend server.
- Development laptop: Intel i7, 32 GB RAM, NVIDIA GTX 1050 Ti with 4 GB VRAM, Windows 11, VS Code.
- The user currently cannot access the department machines. Initial development and testing must be possible on the laptop, then deployed to the department environment.

## 2.3 Budget and deployment constraints
- Budget target: below ₹10,000.
- Browser-based visitor experience.
- Touchscreen PC renders the frontend and 3D scene.
- RTX 3090 workstation runs AI inference and backend services.
- LAN is preferred.
- Tailscale was discussed as a possible remote fallback, but actual network, VLAN, firewall, and IT permissions are unknown.
- Do not assume public internet exposure or router port forwarding is permitted.
- Do not expose internal services directly to the public internet.

# 3. MVP scope

The MVP contains exactly four visitor-facing modules:

1. AD Intelligence
2. AD Pulse
3. AD Innovation
4. AD Space

The homepage and standby experience are shared entry states, not additional content modules.

## 3.1 Explicitly out of scope
- AD Learn, courses, learning pathways as an interactive learning product, assessments, and learning assistant.
- Faculty administration or internal departmental workflows.
- Lab issue reporting, Lab Assist, AD Connect.
- Moodle integration dependency.
- Separate AD Vision module.
- Separate research assistant module.
- Faculty admin dashboard.
- CMS portal.
- Visitor accounts, profiles, sign-in, editing, or write operations.
- Faculty accounts, role-based access, approval workflows.
- Visitor detection, camera-based analytics, gesture recognition, or live computer vision.
- Required microphone or voice input.
- First-person AD Space walkthrough.
- 2D floor plan replacing the 3D model.
- Live occupancy tracking or live room-status monitoring.
- Equipment inventory management.
- Historical timeline mode in AD Pulse.
- Conventional visitor-led project catalogue/search experience in AD Innovation.

# 4. Experience structure and navigation

## 4.1 Standby state

When the display is inactive:
- Show a central rotating holographic geometric core.
- Use concentric rings, scanning lines, and subtle particles.
- Place a small AD NEXUS wordmark just below the core.
- Do not show a separate branding panel or complex information panels.
- Touch anywhere activates the experience.

### Activation
- The core accelerates.
- It disassembles into particles.
- The particles reconstruct the homepage.
- A short greeting audio may accompany the transition.
- Avoid a long boot sequence.

*Updated 2026-12-15 (user decision): the standby screen above is replaced by a self-running show.* While nobody is using the kiosk, the homepage picks each module in turn (a highlight sweeps round the orbiting symbols and lands on one, in a fixed order, not at random), opens it and lets it play, then returns to the homepage and picks the next. Order and default durations: AD Innovation 15 minutes, AD Pulse 3, AD Space 3, AD Intelligence 2 (one constant, `features/shell/show.ts`). During AD Innovation the wall plays every on-screen demo loop and, every so often, shows one project's demo film large and silent. A touch anywhere stops the show and leaves the visitor on whatever is showing, ready to use. The show also starts when the kiosk opens.

## 4.2 Homepage

The homepage is a minimal spatial launch environment.

Elements:
- AD NEXUS emblem and wordmark.
- Large central miniature 3D model of the department.
- Four orbiting module entry symbols: AD Intelligence, AD Pulse, AD Innovation, AD Space.
- All four symbols remain visible.
- Labels appear on touch/focus. *Updated 2026-12-06 (user: the symbols must read clearly as buttons):* each symbol always shows its name, and one touch acts: an available module opens, while one not built yet says so.
- Selected module symbol glows.
- The central miniature model opens full AD Space.
- No achievement cards, event feeds, project highlights, or dashboard widgets.

## 4.3 Navigation model
- Spatial navigation; no fixed conventional navigation bar as the primary navigation model.
- Home control must remain obvious and accessible from every module and deeper view.
- The central miniature model and AD Space use consistent architectural geometry where appropriate.
- Module transitions are cinematic and spatial.
- Sound may accompany transitions but is optional and muteable.

## 4.4 Inactivity and session reset
- After 2 minutes of inactivity, return to homepage.
- After one additional minute of inactivity, start the self-running show (§4.1).
- Do not interrupt an active AI response, an in-progress transition, or visitor input that has not been submitted.
- Do not discard an unsent AI question.
- When the show starts, reset temporary visitor interaction state.
- New Conversation in AD Intelligence immediately clears visible conversation and temporary conversational context; it does not erase separately retained analytics.
- The user has not specified a persistent session identity; do not introduce one.

## 4.5 Home versus Reset
These actions are distinct:
- **Home:** leave the current module and return to homepage.
- **Reset in AD Space:** clear selected room, active layers, and contextual panels; restore full-floor overview while remaining in AD Space.

# 5. AD Intelligence

## 5.1 Purpose
A central conversational AI interface for department information and general AI/data science knowledge.

## 5.2 AI runtime and providers
- Primary: local open-weight LLM served from the RTX 3090 workstation using Ollama.
- Secondary: free hosted inference APIs; Groq and Google AI Studio were discussed as examples, not final selections.
- No paid API or credit-card dependency should be required for the intended baseline.
- Use a provider abstraction so the UI does not depend on a particular provider.
- Local inference is the default.
- Cloud fallback may be used if local inference is unavailable or fails health checks, subject to data authorization.
- A master-controlled manual provider override is supported: local or cloud. Manual selection takes precedence until returned to automatic mode.
- In automatic mode, return to local when local service recovers.
- Both providers use the same approved AD NEXUS knowledge base and grounding policy.
- Cloud provider use must not transmit institutional/personal/confidential data without authorization.
- AI service unavailable must be communicated honestly; do not fake responses.

## 5.3 Knowledge and answer policy
Department-first behaviour:
1. Use verified AD NEXUS content for institutional questions.
2. Use general model knowledge for broader questions where helpful.
3. Clearly distinguish institutional facts from general AI knowledge.
4. Never invent institutional facts.
5. If verified information is unavailable, state that the AD NEXUS knowledge base does not currently contain it.
6. Offer clearly labelled general information where useful.

Topics include:
- department overview and capabilities;
- programs and curriculum, when approved data is supplied;
- faculty and expertise;
- facilities and physical spaces;
- projects and publications;
- learning pathways only as factual department information, not as AD Learn;
- activities, achievements, and events;
- AI, data science, programming, and emerging technology questions.

## 5.4 Personality and voice
- JARVIS-inspired qualities, not imitation of a copyrighted character or voice.
- Sophisticated, composed, intelligent, concise, subtly witty, and professional.
- Voice direction: deep, calm, masculine, resonant, clear, measured, confident, not theatrical.
- User confirmed automatic short spoken greeting on entering AD Intelligence.
- Avoid repeating a long introduction during the same session.
- Exact greeting wording remains to be finalized.
- Suggested-question presentation/timing after the greeting remains a refinement item.
- Text is always available; audio is optional and muteable.

## 5.5 Response behaviour
- Short answers for simple questions.
- Structured and more detailed answers for complex questions.
- Progressive follow-up prompts where useful.
- Visitors can ask to elaborate or simplify.
- Hybrid presentation:
  - readable chat bubbles for ordinary conversation;
  - floating holographic panels for rich results;
  - contextual cards for projects, faculty profiles, images, recommendations, and resources.
- Suggested questions include fixed introductory prompts and dynamic prompts based on current projects, achievements, events, and departmental content.
- Sources appear as a small unobtrusive “Sources” label with expandable details. Source title, relevant record details, and links may be shown where available.
- Sources are secondary to the answer, not a dominant panel.

## 5.6 Voice input
- Not required in MVP.
- No microphone currently installed.
- Text input must work independently.
- If a microphone is installed later, voice input requires explicit visitor activation and a visible listening indicator.
- No background audio capture.
- Spoken responses must also be displayed as text.

## 5.7 Conversation controls
- New Conversation clears visible history and temporary conversational context immediately.
- Do not clear approved analytics retention when starting a new conversation.
- No visitor account or profile.

## 5.8 Analytics and privacy
Approved direction:
- Anonymous usage/experience analytics.
- Retain for 30 days, then delete.
- Use aggregate data to improve experience.
- No individual visitor profiling.
- Do not intentionally collect names, phone numbers, or email addresses.
- Analytics access limited to the master.

Implementation conditions:
- Do not call analytics anonymous if identifiers remain linkable.
- Minimize data and redact identifiers where possible.
- Do not log raw prompt/response content by default.
- Retention deletion must account for backups and secondary storage.
- A privacy notice, institutional approval, and legal review are required before production analytics are enabled.
- Exact event schema and analytics store are not yet decided.

# 6. AD Pulse

## 6.1 Purpose
A live-feeling, curated showcase of departmental activities and accomplishments.

## 6.2 Presentation
- Interactive holographic showcase wall.
- Multiple items visible simultaneously.
- Not an automatic slideshow.
- No historical timeline mode.
- Featured content receives stronger visual emphasis.
- Other content is grouped by category and sorted newest first within each category.
- Upcoming events are clearly identifiable.

## 6.3 Content
May include:
- achievements;
- events;
- hackathons;
- workshops;
- competitions;
- milestones;
- student accomplishments;
- upcoming events;
- departmental highlights.

## 6.4 Content detail
Adapt detail to importance and available material:
- Small update: title, date, image, short description.
- Major achievement: photos, videos, participants, outcomes, links where supplied.
- Upcoming event: date, venue, description, registration link where supplied.
- Omit unavailable fields; do not show empty labels.

## 6.5 Featured governance and synchronization
- Featured status is manually marked by the master in Google Sheets.
- Google Sheets sync target: every five minutes.
- Cache content for visitor UI.
- Preserve last-known-good data if sync fails.
- Exact category taxonomy and sheet schema are pending.

# 7. AD Innovation

## 7.1 Purpose
A curated, cinematic presentation of student projects and publications.

## 7.2 Presentation model
- Not a conventional searchable catalogue.
- Visitors are not expected to browse categories or use search to discover content.
- A curated cinematic wall is the default.
- Multiple projects are visible simultaneously.
- Featured projects receive stronger visual emphasis.
- Master controls project visibility, featured status, and presentation order through Google Sheets.
- Projects are grouped conceptually by application domain, but do not require a visitor-facing category menu.

## 7.3 Application domains
Possible conceptual groupings discussed:
- healthcare;
- education;
- agriculture;
- industry/manufacturing;
- sustainability/environment;
- smart cities;
- social impact;
- other.

These are provisional examples only. Final grouping must be based on the actual project inventory.

## 7.4 Project experience
- Selecting a project opens a quick preview panel.
- Visitor can open a full-screen dedicated cinematic project presentation.
- Present available information:
  - problem statement;
  - solution;
  - architecture;
  - technologies;
  - contributors;
  - outcomes;
  - videos;
  - live demos;
  - GitHub and other resources.
- Only show fields for which content exists.
- Do not claim a demo is functional unless a working demo has been provided and verified.

### Decisions recorded 2026-12-06 (user)
- **Source:** the project inventory comes from the AD student-profile project records, curated by the master in `data/AD Innovation - projects.csv` (kept out of git) and built by `npm run content:innovation`.
- **Default shortlist:** the 30 projects that reached phase 3 (proof of concept) with a repository link and a video. The master changes "show", "featured" and "order" per row.
- **Contributors:** student names only. No roll numbers, emails or photos.
- **Links:** web addresses (code, demo) are shown as text and are not followed, so the kiosk never leaves AD NEXUS. Only GitHub/GitLab repositories count as code; Drive or Docs links are left out.

## 7.5 Publications
- Publications appear alongside projects in AD Innovation.
- Adapt the presentation to include abstract, methodology, findings, publication metadata, and links where supplied.
- No separate research assistant module.
- *Updated 2026-12-06 (user):* publications are hidden until the master marks one as published, with its venue. Papers still in progress are never shown.

## 7.6 AD Space integration
*Superseded 2026-12-06 (user):* AD Space has no Projects layer (§8.4), so projects are presented only in AD Innovation. The earlier text said the AD Space Projects layer could show project title, thumbnail, short description and contributors, with “Explore Project” opening AD Innovation.

# 8. AD Space

## 8.1 Purpose
An accurate, immersive, isometric 3D cutaway of the complete AD department floor.

## 8.2 Architectural representation
- Represent the entire department floor.
- Architectural geometry must be accurate, not an approximate or conceptual layout.
- Use a cutaway with roof removed.
- Show furnished room interiors, workstations, and equipment where supported by references.
- Maintain isometric perspective.
- No first-person or room walkthrough.
- No 2D floor plan as a replacement for the 3D model.

## 8.3 Navigation and camera
- Full-floor overview is the default.
- Selectable rooms and zones.
- Zoom and controlled rotation in a restricted range that preserves the isometric feel. *Updated 2026-12-06 (user):* left–right rotation is unlimited, top–bottom tilt is limited so the camera never goes below the floor, and the model stays centred (no panning).
- Pan where useful.
- Selected room receives a highlight.
- Optional closer isometric focus after selection.
- Return to full-floor overview.
- Contextual panel floats near selected room and follows its location where feasible, avoiding overlap.

## 8.4 Data layers
*Updated 2026-12-06 (user):* AD Space has three layers, not four. The Projects layer is removed because projects belong to AD Innovation. The Activities layer shows what is done in each space.

All three layers are in MVP and can be activated individually or combined.

### Physical Space
- Room name.
- Room type.
- Purpose.
- Maximum occupancy capacity.
- No equipment inventory.
- No live occupancy tracking.
- No live room-status monitoring.

### People
- Faculty photograph.
- Name.
- Designation.
- Expertise.
- *Updated 2026-12-06 (user):* the People layer shows faculty only (no student details). Expertise is taken from each person's public GitHub profile (languages, repository topics, bio). The typed expertise is used only where no GitHub profile is available. Content comes from the master's fill-in files in `data/` (kept out of git), built by `npm run content:space`.

### Activities
What is done in the space: the regular use of each room (for example classes, cohort work, training sessions or meetings).
- Activity title.
- Short description.
- When it happens, where that is regular (for example a weekly slot).
- Photographs, where supplied.
- *Superseded 2026-12-06:* activities as dated one-off events. Dated events belong to AD Pulse.

## 8.5 Layer controls
- Three spatial floating icons around the 3D model (Physical Space, People, Activities).
- Touch activates a layer; active icon glows.
- Multiple layers may be active simultaneously.
- Touching an active icon deactivates it.
- Provide a small legend.
- Default state: full floor, no layers active.
- Reset clears selection, all active layers, and contextual panels.

## 8.6 Room appearance
- Shared holographic base appearance.
- Subtle category accents.
- Selected room has stronger glow.
- Geometry remains constant; overlays/data change.

## 8.7 Authoritative source material
The model must be built from:
1. Architectural floor plan — geometry, dimensions, walls, doors, corridors, room relationships.
2. Reference photographs — furniture, interiors, workstations, and equipment.
3. Room inventory — room names, types, purposes, capacities.

These source materials have not yet been supplied. Do not invent room names, layout, dimensions, geometry, or furnishings.

> **Update 2026-12-06:** a partial architectural reference has been supplied (see §8.9). The floor plan is now available as a hand-drawn, unscaled topology reference. Dimensions and the room inventory are still missing. Reference photographs are partially supplied.

## 8.9 Supplied architectural references (recorded 2026-12-06)

Files are in `floor plan/`. The working analysis is in `floor plan/FLOOR_PLAN_ANALYSIS.md`.

### Building and wing
- **Building:** KG Information Systems Pvt. Ltd. Headquarters, KGiSL Industry-Academia Campus, Coimbatore.
- `floor plan/Wing-B.jpg` is an exterior photograph with the AD wing marked by a red rectangle.
- **The AD department occupies only that highlighted wing.** AD Space models the AD department space within that wing, not the whole headquarters building.
- The photograph identifies the wing and shows its exterior character. It is **not** a source of dimensions. It does not establish the plan's orientation relative to the façade.

### Interior floor plan
- `floor plan/floorplan.png` ("AD-SOI PLAN") is a hand-drawn floor plan made by the user. It is the **primary reference for interior topology and approximate spatial arrangement**.
- Preserve its spatial relationships and structural details. Do not treat it as a loose conceptual sketch.
- There is no CAD/DWG file, coordinate set or measurement.

### Legend (user-supplied)

| Drawing representation | Meaning |
|---|---|
| Black wall with yellow line | Full-height wall |
| Black wall without yellow line | Half-height hub wall, about chest height |
| Black solid block | Structural pillar |
| Grey rectangle | Window (permanently closed) |
| Blue outlined shape | Door |
| Red line | BenQ interactive display |
| Pink line | RTX workstation PC |
| Indigo outline | Table connected to a half-height hub wall |
| Curved indigo corners | Curved table edges, including mid-corners; edge-corners are exceptions |
| Small black line on an indigo table | Back side of the table |

### Labelled spaces (user labels; do not rename, do not add rooms)
- Cohort A
- Cohort B
- Cohort C
- GenAI Head Cabin
- Conference Room
- SindhanAI Studio
- Network Room
- AHC Room
- Main glass-door entrance
- Emergency exit
- Alcove: added by the user on 2026-12-06. It is the unnamed faculty workspace between the GenAI Head Cabin and the Conference Room.
- Central shared circulation area

### Reconstruction requirements
These are additions to §8.2–§8.6. They do not replace them.
- Full-height and half-height walls are visibly different in 3D. Half-height hub walls must **not** become full-height partitions.
- Hub tables stay connected to their hub walls and keep their curved geometry. They are not independent rectangular desks.
- Structural pillars, doors, permanently closed windows, BenQ displays and the RTX workstation are placed at their drawn locations.
- Furnishing detail is refined later from reference photographs.
- The goal is **architectural fidelity, not a generic attractive office scene**.

### Orientation (recorded 2026-12-06)
- The user added a compass rose to `floorplan.png`:

  | Drawing edge | Compass direction |
  |---|---|
  | Top | West |
  | Right | North |
  | Bottom | East |
  | Left | South |

  It is drawn on the drawing's axes. Treat it as cardinal orientation, not a surveyed bearing.
- The camera in `Wing-B.jpg` faces **north-west** (user statement, corrected the same day from an initial "south-east"). The visible façades are therefore the wing's south and/or east faces.
- **Façade correspondence, confirmed by the user on 2026-12-06:** the red box shows the department's **south-east corner**.
  - **South face:** visible windows are the alcove window between the GenAI Head Cabin and the Conference Room, and the Conference Room window.
  - **East face:** the window at the end of the common passage beside Cohort C is visible. Cohort C's own window is hidden by a neighbouring block in front of the AD wing.
  - That passage is shared circulation, like the corridor between Cohorts A and B. It is not part of Cohort C (user, 2026-12-06).
  - Cohort A's south window is hidden by the protruding GenAI Head Cabin.
  - Details are in `floor plan/FLOOR_PLAN_ANALYSIS.md` §1.4. The photograph still provides no dimensions.

### Plan revision and interior photographs (recorded 2026-12-06)
- **Plan revision:** the user added **four windows on the west wall**. Two are in Cohort A's middle top bay and two in Cohort B's top-left pod (W11–W14 in the analysis). The plan now marks 14 windows. Nothing else in the drawing changed.
- **Interior reference photographs:** `floor plan/Images/` (15 photos, 1 video). They cover:
  - Cohort A, Cohort C, the central corridor, the Conference Room, SindhanAI Studio;
  - the common area towards SindhanAI;
  - a typical hub table.
- **Main findings** (detail in `floor plan/FLOOR_PLAN_ANALYSIS.md` §9). These are appearance only. Sizes read from photos are estimates, not measurements.
  - **Wall construction (confirmed by the user, 2026-12-06):** every glazed wall except the entrance wall is solid up to about hip height (working estimate ≈ 0.85 m), with glass above up to the ceiling. No wall is fully glass.
    - **Clear glass:** both corridor walls between Cohorts A and B; Cohort A's and Cohort B's walls facing the common area; the GenAI Head Cabin's entrance wall and its wall to the alcove.
    - **Striped frosted glass:** the Conference Room's entrance wall and its wall to the alcove. They are solid from the floor to hip height (0.85 m) with striped glass above, like the GenAI Head Cabin (user, 2026-12-06).
    - **Translucent glass:** Cohort C's north wall and the Network Room / AHC Room south wall, both beside the area outside the main entrance. Also the Network Room's wall facing the common area.
    - **Fully glass, floor to ceiling (clear):** the entrance wall on both sides of the main glass door, up to the translucent walls (2026-12-06). This is the one exception to the hip-height rule.
    - **Solid:** all other full-height walls.
    - The alcove is open, with no wall, on its Cohort C side.
    - Full register: `floor plan/FLOOR_PLAN_ANALYSIS.md` §4.1a.
  - **Hub walls and tables:**
    - hub walls are modular workstation panels with a top rail;
    - hub tables are white with **wave-shaped scooped fronts** and curved inside corners;
    - free run ends are square, which confirms "edge-corners are exceptions".
  - **SindhanAI Studio:** **free-standing bench desks** with desk-mounted screens (not hub-wall tables), and carpet flooring. Other areas have floor tiles.
  - **Displays:** wall-mounted interactive displays appear in several spaces, consistent with the plan's five display marks. The brand and model are not confirmed from the photos.
  - **Not on the plan:**
    - a raised wooden dais, in the same Cohort A hub as a BenQ display. It is to be modelled once its exact position is given.
    - a common-area table and a SindhanAI presenter's table. Both are **temporary and are not modelled** (user, 2026-12-06).
- **Handling:** the photos show identifiable people. They are **reference material only**:
  - do not use them as visitor-facing content;
  - do not send them to external services;
  - do not ship them in builds without consent.
- **Location:** GPS stamps on some photos give an approximate site location (phone GPS, not surveyed).

### Working approximations and further answers (recorded 2026-12-06)
- **Working heights (user-approved approximations; replace when measured):**
  - ceiling ≈ **8 ft (2.44 m)**;
  - half-height hub walls ≈ **chest height of a 5′4″ person**, estimated at **≈ 1.17 m**.
  - glazed-wall sill (top of the solid lower part) ≈ **hip height**, estimated at **≈ 0.85 m**.
  These must be labelled approximate wherever they are used.
- The large black block in the Network Room is a **network rack**, not a structural pillar.
- There are **two daises** (corrected 2026-12-06):
  - one in Cohort A, beneath the corner display B1 and diagonal like it. It sits partly under the adjoining table run;
  - one in the common area in front of B3, the AD NEXUS screen, facing Cohort C.

  There is no dais in Cohort B, SindhanAI Studio or the Conference Room. Each dais is **one step high** (working estimate ≈ 0.15 m), **2.5 m wide** along its display (user, 2026-12-06), and it extends **1.5 m** out from the wall.
- **Final working plan (2026-12-06):** the user has reviewed and corrected the traced geometry and asked for it to be finalized.
  - **Files** (in `floor plan/`):
    - `ad-space.geometry.json`: geometry `final-1`;
    - `AD_SPACE_FLOOR_PLAN.png` and `AD_SPACE_FLOOR_PLAN.svg`: the rendered plan.
  - **Rebuild:** `tools/trace_geometry.py` produces the draft, and `tools/finalize.py` polishes it and renders the plan.
  - **What it is:** the agreed basis for AD Space modelling.
  - **What it is not:** a measured survey. The scale is approximate (±10%), and it must be recalibrated if real measurements become available.
  - **Overall size:** ≈ 32.2 × 21.7 m.
- **Working plan scale (adopted 2026-12-06 at the user's request; approximate):** **50 drawing units = 1 m** on `floorplan.png` (1 px = 2 cm), expected error about ±10%.
  - Estimated from photo evidence, mainly the number of students seated across the central corridor (the user's suggestion). Cross-checked against conference-table seating, display width and bench-desk seating.
  - The whole floor comes out at about 32.2 × 21.8 m. The user corrected the drawing: the building is symmetrical in shape, and SindhanAI Studio does not protrude. Its south wall lines up with the north edge of Cohort B's last common-area door (D9). The Network Room, AHC Room and entrance-row hubs are shortened to match.
  - Cohorts A and B are the same size (user). The plan's small difference is equalised by keeping the outer envelope fixed and moving the corridor about 0.45 m.
  - Window and pillar sizes are approximate, as drawn.
  - BenQ display lengths on the plan are not to scale (user).
    - **Sizes (user, 2026-12-06):** B1, B2 and B3 are 75″ (1709 × 1061 mm); B4 and B5 are 65″ (1488 × 938 mm). Dimensions are BenQ's published sizes; the exact model numbers are not confirmed.
    - **Mounting:** B1–B3 sit with their top a few cm below the ceiling (bottom ≈ 1.33 m). B4 and B5 are centred on their wall. Every display sits on the room-side face of its wall(s) and does not protrude out of the wall. The corner displays B1 and B2 touch both inner wall faces.
    - **Table-top height:** working value 0.75 m.
  - **Doors:** every door opens inward, except D2, which opens outward into the corridor (user). The main entrance D13 is a glass double door with two 1.5 m leaves (3.0 m), centred between the entrance-row hubs, with clear glass on both sides.
  - Normalisation rules that go with it:
    - all tables share a uniform 0.6 m depth (user: all table depths are the same);
    - doors use standard widths at their drawn positions;
    - walls use standard thicknesses.
  - Details: `floor plan/FLOOR_PLAN_ANALYSIS.md` §6.1.
  - The scale must be presented as approximate and replaced if a real measurement becomes available.
- **No further reference photographs are available.** Spaces without photos are modelled from the floor plan only, without invented furnishings.

### Known unknowns
None of these may be fabricated or presented as verified:
- building coordinates (approximate photo-GPS only; see above);
- measured floor, room and wall dimensions (an approximate working scale is recorded above);
- measured ceiling and wall heights (working approximations above);
- door and window dimensions;
- structural column sizes;
- the floor level.

An approximate modelling scale may be set later from measurements, reference photographs or other architectural information. Any scale derived this way must be labelled approximate, together with its method.

### Ambiguities open in the drawing
The full list is in `floor plan/FLOOR_PLAN_ANALYSIS.md` §5. Notable items:
- The plan marks five red BenQ displays. §2.2 describes one interactive touchscreen. One display, annotated "We are in here", is mounted on the outside of Cohort A's south wall. It stands in the common area, facing Cohort C. Cohort C's selectable area is only the area inside its half-height walls (user, 2026-12-06). **It is the only display planned to run AD NEXUS** (user, 2026-12-06).
- ~~A large black block in the Network Room may be a pillar or equipment.~~ Resolved: it is a network rack.
- ~~How the table curvature applies is unclear (the drawing shows square corners).~~ Decided 2026-12-06 (user): straight runs with a constant 0.6 m depth, and one smooth ≈ 0.5 m rounded transition only where two perpendicular runs meet at an inside corner. There are no scoops or waves; backs and free ends stay straight and square. The Alcove, Conference Room, GenAI Head Cabin and SindhanAI tables stay straight boxes. These are working values, not measured (`floor plan/FLOOR_PLAN_ANALYSIS.md` §8).
- Thin black lines on the SindhanAI tables and in the entrance-wall workstation row need interpretation.
- There is an unlabelled alcove between the GenAI Head Cabin and the Conference Room.
- An unlabelled workstation row runs along the entrance wall.
- The RTX workstation is drawn in the Conference Room.

## 8.8 Geometry and content separation
- Geometry and 3D assets are separately versioned.
- Geometry is not generated from Google Sheets.
- Room metadata and overlay content may be synced separately.
- Maintain stable room identifiers to connect geometry to room metadata.

# 9. Content management and data governance

## 9.1 Source of content
Google Sheets is the preferred content source.
- One master maintains content.
- Visitor UI is read-only.
- No separate CMS portal.
- No faculty accounts, roles, permissions hierarchy, or approval workflow.
- Exact tab names and schemas are not finalized.

Potential content tabs discussed:
- faculty;
- rooms;
- projects;
- research/publications;
- achievements;
- events;
- announcements;
- learning resources (future only; not MVP).

These are candidate tabs, not a final schema.

## 9.2 Synchronization
- Target interval: every five minutes.
- Validate incoming content before publishing.
- Update cache atomically only after successful validation.
- Failed sync must not overwrite valid cache.
- Keep last-successful-sync metadata.
- Visitor UI reads from local/server cache, not directly from Google Sheets.
- Handle deleted, malformed, duplicated, and incomplete records safely.
- Exact conflict and deletion semantics remain to be specified.

## 9.3 Content integrity
- Do not fabricate institutional content.
- Use only approved supplied facts.
- Omit missing optional fields.
- Distinguish sample development content from production content.
- Keep asset references stable and validate media availability.
- Do not render a dead demo link as a live demo.

# 10. Offline and failure behaviour

## 10.1 Offline capabilities
When internet access is unavailable but local services remain reachable:
- Local AI may continue while the RTX workstation is reachable on LAN.
- Cached Google Sheets content remains available.
- AD Pulse cached highlights remain available.
- AD Innovation cached project metadata and locally stored media remain available.
- AD Space geometry and assets remain available.
- Cloud AI fallback is unavailable offline.
- External links may fail; communicate that internet connectivity is required.

## 10.2 Backend unavailable
If the RTX AI/backend workstation is unavailable:
- Explain that AI is temporarily unavailable.
- Do not fabricate or simulate an answer.
- Keep static/cached showcase modules working wherever possible.

## 10.3 Resilience
- No blank-screen failures.
- Recover gracefully after application restart.
- Failed content sync preserves last-known-good cache.
- Do not lose unsent visitor input.
- Degrade expensive visual effects before sacrificing core functionality.
- Do not overstate offline capability.

# 11. Proposed technical direction — partly approved

> **Decision 2026-12-06 (user):** the frontend and 3D stack is approved for the AD Space build:
> - **Next.js, React, TypeScript** for the frontend, using **npm**;
> - **Three.js via React Three Fiber**, with drei helpers, for 3D;
> - **Vitest** for unit tests.
>
> **Repository layout:**
> - the frontend lives in `apps/web/`;
> - versioned geometry lives in `assets/geometry/`;
> - `floor plan/` keeps the source plan and the tools that produce the geometry.
>
> **Decision 2026-12-07 (user):** the AD Intelligence backend lives **inside the Next.js app** for the MVP: TypeScript server routes in `apps/web` hold the answer policy, a keyword (BM25) retrieval index over the kiosk's published content, and the provider adapter (development mock, Ollama on the RTX 3090 over the LAN). No separate service, database or vector store for now; it can move to a dedicated service if retrieval outgrows it.
>
> The other rows below are still proposals.

The following technologies were discussed as candidates. They are not final architecture decisions and must be validated before implementation.

| Area | Candidate direction | Status |
|---|---|---|
| Frontend | Next.js, React, TypeScript | **Approved 2026-12-06** |
| Styling/components | Tailwind CSS, shadcn/ui | Proposed |
| 3D | Three.js, React Three Fiber | **Approved 2026-12-06** |
| Backend/API | Python, FastAPI | Superseded for the MVP 2026-12-07: Next.js server routes |
| Database | PostgreSQL | Proposed |
| Vector retrieval | Qdrant | Deferred 2026-12-07: keyword (BM25) retrieval in the MVP |
| RAG/orchestration | LlamaIndex or equivalent | Proposed |
| Local model serving | Ollama | Intended primary direction; model choice pending |
| Hosted inference | Groq, Google AI Studio examples | Secondary candidates; availability/terms to verify |
| Deployment | Docker Compose, Nginx/reverse proxy | Proposed |
| Content source | Google Sheets | Preferred direction |
| Local cache | Server-side cache and local browser/static asset cache | Required behaviour; exact implementation pending |

## 11.1 Architecture boundaries
Maintain separation between:
- visitor frontend;
- 3D rendering and asset presentation;
- backend/API;
- AI orchestration and provider adapters;
- retrieval and source attribution;
- Google Sheets ingestion and validation;
- content cache;
- geometry and media assets;
- deployment and monitoring.

## 11.2 Local development
- Must work on the user's Windows 11 laptop with i7, 32 GB RAM, GTX 1050 Ti 4 GB.
- Do not require the local laptop to run the production LLM.
- Provide a mock AI provider.
- Heavy 3D scenes must have a reduced development mode or manageable sample scene.
- Production AI inference targets the separate RTX 3090 workstation.

# 12. Security and privacy requirements

- No visitor authentication or account creation.
- No public exposure of internal model-serving or database ports.
- Secrets remain server-side.
- No credentials committed to source control.
- No unapproved transmission of institutional data to hosted providers.
- No intentional collection of personal visitor details.
- Analytics access limited to the master.
- Privacy notice and institutional approval before enabling analytics.
- Validate and sanitize content received from Sheets.
- Treat external links and uploaded media as untrusted inputs.
- Use secure transport where network topology permits.
- Actual network topology, certificate strategy, and IT approvals remain open.

# 13. Performance and quality requirements

- Primary target is 4K interactive touchscreen.
- Large touch targets.
- Readable typography and strong contrast.
- Smooth purposeful transitions.
- Reduced-motion mode.
- Lazy-load large media and 3D assets.
- Optimize geometry, textures, draw calls, and post-processing.
- Provide graceful fallback when WebGL/effects are unavailable.
- Avoid unnecessary GPU/CPU load.
- Do not let AI response latency block other modules.
- Cache static content and assets locally.
- Keep UI usable while content refresh is running.

No numeric performance budget or target frame rate has been approved yet; measure on the actual BenQ/i5 setup before finalizing.

# 14. Acceptance criteria by module

## Homepage and standby
- ~~Standby shows the approved geometric core and small wordmark.~~ Superseded 2026-12-15: the self-running show (§4.1) runs while the kiosk is idle.
- Touch stops the show without requiring a button, leaving the visitor on the screen showing.
- Four module symbols remain visible on homepage.
- Central model opens AD Space.
- No dashboard cards or feeds appear on homepage.
- Home remains available from all modules.

## AD Intelligence
- Department-first answers use verified content.
- General AI content is clearly distinguishable from institutional facts.
- Missing institutional facts are not guessed.
- Local provider is default.
- Provider selection/fallback follows approved policy.
- UI remains usable without microphone.
- Text response is available for spoken output.
- Sources are expandable and unobtrusive.
- New Conversation clears current visible/temporary context.

## AD Pulse
- Multiple items appear together.
- Featured flag controls visual emphasis.
- Non-featured items group by category and sort newest first.
- Upcoming events are distinguishable.
- Content adapts to available fields.
- Cached content remains usable if sync fails.

## AD Innovation
- Multiple curated projects appear together.
- Featured status and presentation order are respected.
- Selection opens preview and full cinematic presentation.
- Publications are supported alongside projects.
- Missing media/details are omitted.
- No unsupported demo claims.

## AD Space
- Geometry is based on approved floor plan and references.
- Entire floor appears in isometric cutaway.
- All three layers (§8.4) can be independently toggled and combined.
- Room selection highlights and can focus the camera.
- Contextual panels stay associated with selected room.
- Reset restores full-floor view and clears layers/panels.
- Home returns to homepage.
- No fabricated geometry or room metadata.

## Reliability
- Failed sync preserves last-known-good cache.
- Backend unavailability is communicated honestly.
- No blank-screen failure.
- The show does not start over active input or responses.
- Offline behaviour matches actual available local services and cached assets.

# 15. Open decisions and required inputs

These items must remain visible as pending until resolved.

## Product/content decisions
- Exact AD Intelligence greeting wording.
- Final suggested-question layout/timing after the greeting.
- Final AI model selection and quantization based on RTX 3090 performance.
- Exact hosted fallback provider(s), quotas, privacy terms, and eligibility.
- Final provider health-check and fallback thresholds.
- Exact analytics event schema and storage; privacy/legal approval.
- Exact Google Sheets tabs, columns, stable IDs, and deletion semantics.
- Final project application-domain taxonomy after inventory review.
- Final AD Pulse categories.
- Whether any additional media formats need explicit support.

## Design decisions
- Exact colour values.
- Typography family and scale.
- Spacing, radii, border, glow, blur, shadow and motion tokens.
- Touch target dimensions and responsive breakpoints.
- Exact standby/activation sound assets and wording.
- Reduced-effects thresholds and performance fallback levels.

## AD Space source material
Required before authentic model construction:
- architectural floor plan with dimensions. *Supplied as a final working plan 2026-12-06:* `floor plan/ad-space.geometry.json` and `AD_SPACE_FLOOR_PLAN.png/.svg` (§8.9). They were built from the hand-drawn plan, photographs and the user's corrections, at an approximate scale. Measured dimensions are still desirable;
- calibration measurements, to replace the approximate working scale (50 du = 1 m, ±10%). Optional now, but still desirable;
- orientation: *compass orientation, camera direction and façade correspondence supplied and confirmed 2026-12-06 (§8.9)*. Still required: the floor level;
- answers to the drawing ambiguities listed in `floor plan/FLOOR_PLAN_ANALYSIS.md` §5;
- reference photographs. *Partially supplied 2026-12-06.* Still required for Cohort B, GenAI Head Cabin, the alcove, Network Room, AHC Room, the main entrance, the entrance-wall workstations, the side passages, pillars and the RTX workstation (`floor plan/FLOOR_PLAN_ANALYSIS.md` §6.2);
- room inventory with stable room IDs, names, types, purposes, and capacities. *A provisional draft built from the information supplied so far is in `floor plan/room-inventory.draft.csv`. Full details will come from the user;*
- confirmation of any restricted or non-public areas (still required).

## Infrastructure and deployment
- Actual network topology and LAN access.
- Windows touchscreen browser/kiosk configuration.
- Linux workstation deployment permissions.
- Firewall/VLAN rules and approved service ports.
- DNS/hostname and TLS/certificate approach.
- Tailscale approval/availability if needed.
- Backup/recovery expectations.
- Who maintains the RTX workstation and its uptime.
- Whether internet access is available at the touchscreen and backend.

## Development process
- Final stack and repository structure. *Frontend, 3D and layout decided 2026-12-06 (§11). Backend, data and deployment remain open.*
- Package manager and exact build/test/lint commands. *Frontend: npm, with commands recorded in `AGENTS.md` §11.*
- CI strategy.
- Test strategy for 4K touchscreen and actual hardware.
- Content sample strategy: a hybrid development approach was recommended—clearly marked sample content during development, removed or replaced before deployment—but user confirmation is pending.

# 16. Change control

When requirements change:
1. Record the new decision and date in this document.
2. Update `DESIGN.md` if visual or interaction behaviour changes.
3. Update `AGENTS.md` or `CLAUDE.md` only if agent workflow or engineering guardrails change.
4. Mark superseded requirements clearly rather than leaving contradictory statements.
5. Do not treat implementation convenience as a product decision.

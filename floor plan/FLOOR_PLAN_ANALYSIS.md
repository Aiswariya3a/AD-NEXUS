# AD Space — Floor plan and building reference analysis

**Status:** Working analysis of user-supplied references, for AD Space modelling. It does not approve geometry. It records what the drawing shows, how it was read, and what is still missing.
**Prepared:** 2026-12-06
**Source files (this folder):**

| File | What it is | Notes |
|---|---|---|
| `Wing-B.jpg` | Exterior photograph of the KG Information Systems Pvt. Ltd. Headquarters, KGiSL Industry-Academia Campus, Coimbatore. The AD wing is marked with a red rectangle. | 770 × 466 px JPEG, low resolution. Identifies the wing visually only. Gives no dimensions. **Camera faces north-west** (user statement, 2026-12-06; corrected from an initial south-east). |
| `Images/` | 15 interior reference photographs and 1 video, supplied 2026-12-06. Findings are in §9. | Some show identifiable students and staff. **Reference only** (§9.1). |
| `floorplan.png` | Hand-drawn floor plan of the AD department ("AD-SOI PLAN"). | 2179 × 1392 px PNG, drawn in a raster paint tool with a clean colour palette. This is the **primary reference for interior topology**. There is no scale and there are no dimensions. A **compass rose was added by the user on 2026-12-06** (top-right of the image). **Four windows were added the same day on the west wall (W11–W14, §4.4).** After each update every colour-extracted element was re-checked, and nothing else changed. |

## 0. Conventions used in this document

- **Drawing units (du):** pixel coordinates in `floorplan.png`. The origin is top-left, x increases to the right and y increases downward. The coordinates were extracted by colour (see §0.1) and are **not measurements**. They only preserve the drawing's relative positions.
- "Top / bottom / left / right" refer to the drawing's page orientation. Coordinates stay in page terms.
- **Compass orientation (user-drawn, 2026-12-06):**

  | Drawing edge | Compass direction |
  |---|---|
  | Top | West |
  | Right | North |
  | Bottom | East |
  | Left | South |

  This is a 90° clockwise rotation of a standard north-up compass, not a mirror image. North is +x in drawing units, East is +y. The rose is hand-drawn on the drawing's axes. Treat it as **cardinal to about ±45°**, not as a surveyed bearing (see §1.3).
- Names in **bold** are the user's own labels. Spaces the drawing does not label are described, never named. Their names are still needed (see §5).
- Provisional IDs (`space.*`, `D1`, `P1`, and so on) are working references only. Stable room IDs must be confirmed before they connect to Google Sheets metadata (SPEC §8.8).

### 0.1 Colour key, as found in the file

The file uses an exact palette, which makes the legend machine-readable:

| RGB in file | Legend meaning (user-supplied) | Observed line weight |
|---|---|---|
| black `0,0,0` + yellow `255,242,0` beside it | Full-height wall | ~5 du black + yellow |
| black `0,0,0`, no yellow | Half-height (chest-height) hub wall | ~5 du (cohort hub walls) |
| black, thinner, no yellow | **Ambiguous:** table back-side marker or thin partition (see §5) | 2–3 du |
| solid black block | Structural pillar (exception: the Network Room block is a network rack, user 2026-12-06) | 35–90 du blocks |
| grey `127,127,127` | Window (permanently closed) | 3–5 du |
| cyan `0,162,232` inside a thick black bar | Door | — |
| red `237,28,36` | BenQ interactive display | — |
| pink `255,174,201` | RTX workstation PC | — |
| indigo `63,72,204` | Tables connected to hub walls | 1 du outline |
| purple `163,73,164` | **Not in legend:** outline drawn around four pillars | — |

## 1. Building and wing

### 1.1 What the photograph establishes
- The headquarters is a long, multi-block white building. Its façades step forward and back across the frame. On the far right is a glazed block with a portico entrance.
- The red rectangle marks the **topmost visible storey of the third block from the left**. That block sits between the two-tower block on the left and the taller block with a rooftop structure on the right.
- Inside the rectangle the façade has two planes with a visible vertical step. The left plane has one narrow window and one paired window. The right plane has two paired windows.
- About 6 window rows are visible above ground on that block. The image is too low-resolution and partly hidden by trees for a reliable floor count.

### 1.2 Relationship to the floor plan — what can and cannot be said
- The plan describes the AD department inside the marked wing (user statement). The photograph confirms *which* wing. It does **not** confirm:
  - which edge of the plan faces the camera. *Resolved 2026-12-06:* the camera faces north-west; the red box shows the department's south-east corner (§1.3–§1.4);
  - the floor level (the rectangle suggests the top storey, but the floor number should be confirmed);
  - whether AD occupies the whole floor of that wing or part of it;
  - how the plan's outline (south annex, SindhanAI projection, entrance recess) matches the façade steps;
  - ~~whether the photographed façade windows match the windows in the plan~~ *Resolved 2026-12-06:* W5, W6 and W9 are visible; W1 and W10 are hidden (§1.4).
- The blank area below the main glass door (du x≈885–1245, y≈880–1220) has no walls, rooms or labels. It is read as **outside the department**, probably the building's lobby or lift/stair core, but **this is not verified**.
- The emergency exit at the top end of the central corridor suggests an exit or stair on that side of the building. **Not verified.**
- The file name `Wing-B.jpg` suggests the wing is called "Wing B". This is not adopted as a name until confirmed.

### 1.3 Orientation (added 2026-12-06, camera direction corrected the same day)

**User-supplied facts:**
- the plan's compass: top = W, right = N, bottom = E, left = S;
- the camera in `Wing-B.jpg` faces **north-west**. This corrects an earlier statement of south-east. The earlier reading, which leaned towards the north face, has been withdrawn.

**Where things sit on the compass:**
- **West side** (drawing top): the cohort block's outer wall, with the **emergency exit** near its centre. **Cohort A** occupies the south-west and **Cohort B** the north-west. Windows: **W11–W14**, added 2026-12-06. Two are in Cohort A's middle top bay and two in Cohort B's top-left pod.
- **South side** (drawing left):
  - **Cohort A**'s outer wall (x 470, window W1);
  - then a step outward to the south annex (x 330: **GenAI Head Cabin**, alcove, **Conference Room**; windows W5, W6).
- **North side** (drawing right):
  - **Cohort B**'s outer wall (x 1715, window W2);
  - then a step outward to **SindhanAI Studio** (x 2059, windows W7, W8).
- **East side** (drawing bottom):
  - the south annex, the annex passage (W9) and **Cohort C** (W10) at y≈1217;
  - then a deep recess where the department boundary steps back to the entrance wall (y 880) with the **main glass-door entrance**;
  - then the **AHC Room** and **SindhanAI Studio** at y≈1222, with no windows drawn.

**What a north-west-facing camera sees (geometry):**
- A camera facing north-west stands south-east of the building. It sees façades whose outward faces point **south** or **east**.
- The left of the frame points roughly south-west and the right roughly north-east.
- From the department's south-east corner (the Conference Room corner, du x 330, y 1217):
  - the **south face** recedes to the **left** of the frame;
  - the **east face** recedes to the **right**.

### 1.4 Façade correspondence — confirmed by the user (2026-12-06)

**Which plan windows the photograph shows (user statement):**

| Window (§4.4) | Face | In `Wing-B.jpg` |
|---|---|---|
| W5: between GenAI Head Cabin and Conference Room (alcove) | South | **Visible** in the red box |
| W6: Conference Room | South | **Visible** in the red box |
| W9: window at the end of the **common annex passage**, next to Cohort C | East | **Visible** in the red box |
| W10: **Cohort C**'s window | East | **Hidden** by a block standing in front of the AD wing |
| W1: Cohort A | South | **Hidden** by the protruding GenAI Head Cabin / south annex |

**What follows:**
- The red box straddles the department's **south-east corner**. The vertical step seen inside the box (§1.1) is that corner, not a step within one façade:
  - the **south face** of the south annex (alcove W5, Conference Room W6) is on one side;
  - the **east face** (W9, at the end of the annex passage, next to Cohort C) is on the other.
- This agrees with the geometry above. The south face recedes left and the east face recedes right, so W5 and W6 should appear left of the corner and W9 to its right.
- The user's account of hidden windows is also consistent with the plan:
  - the annex projects about 140 du further south than Cohort A, which explains why W1 is hidden;
  - a neighbouring block stands in front of the east face, which explains why W10 is hidden.
- This replaces the earlier "south face only" hypothesis. The plan's compass, the camera direction and the façade correspondence now agree.
- **Precision:** this confirms *which* windows and faces appear in the photograph and their order. It does **not** give dimensions, window sizes or exact bearings.
- The photograph's individual openings are not matched pane by pane. At 770 × 466 px that would be over-reading the image.
- **Still open:**
  - The block in front of the AD wing is a neighbouring building mass. It is outside the department and is not modelled as part of AD Space.

**Conclusion:**
- Use the photograph for:
  - exterior character (white rendered façade, window rhythm);
  - storey position;
  - wing identification;
  - **confirmed orientation**: the south-east corner, with the south face holding W5/W6 and the east face holding W9/W10.
- Never use it for dimensions.

## 2. Overall plan topology

The department outline is irregular. It is built from five drawn parts:

1. **Cohort block** (du x 470–1715, y 138–711): **Cohort A** (left), a **central corridor** (middle) and **Cohort B** (right). All outer walls are full-height.
2. **South annex** (du x 330–472, y 713–1217): **GenAI Head Cabin**, an unlabelled alcove and the **Conference Room**, stacked top to bottom.
3. **Central shared circulation area** (du y ≈ 711–880): runs below the cohort block, joined by the annex passage and the Network/AHC passage.
4. **South-east group** (page bottom-left): **Cohort C** (du x 551–885, y 825–1217), plus a row of workstations along the entrance wall (du x 887–1585, y 822–880).
5. **North-east group** (page bottom-right): **Network Room** (du x 1245–1584, y 880–1058), **AHC Room** (du x 1245–1715, y 1058–1222) and **SindhanAI Studio** (du x 1715–2059, y 708–1222).

The **main glass-door entrance** is in the entrance wall (du y 880). The **emergency exit** is at the top of the central corridor (du y 132).

Overall drawn extent is about 1740 × 1090 du. This is **not** a dimension.

## 3. Space inventory

The capacity, type and purpose of every space are **unknown** until the room inventory is supplied.

| Prov. ID | Space (user label) | Drawing extent (du) | Enclosure | Access | Contents shown in drawing |
|---|---|---|---|---|---|
| `space.cohort-a` | **Cohort A** | x 470–1001, y 138–711 | Full-height outer walls; half-height hub walls inside | D3 (from corridor, into the middle aisle); D5, D6 (from the common area into the bottom bays) | 8 hub-wall bays in 3 rows, U-tables, 1 BenQ (B1), windows W1, W11, W12. B3 is mounted on the outside face of its bottom wall, in the common area, facing Cohort C (user, 2026-12-06). |
| `space.corridor` | *Central corridor* (unlabelled; part of the shared circulation) | x 1001–1139, y 138–711 | Full-height on both sides | Open at the bottom to the common area; D1 emergency exit at the top end | Doors D2, D3, D4 into the cohorts |
| `space.cohort-b` | **Cohort B** | x 1139–1715, y 138–708 | Full-height outer walls; half-height hub walls inside | D2 (from corridor, into the top-left pod); D4 (from corridor, into the middle aisle); D7, D8, D9 (from the common area into the bottom bays) | 2-zone top-left pod, 7 further bays, U-tables, 1 BenQ (B2), windows W2, W13, W14 |
| `space.common` | **Central shared circulation area** | about x 472–1715, y 711–822/880 | Bounded by the cohorts, annex, Cohort C, the entrance-wall workstations and SindhanAI | Hub for most doors | Pillars P1–P4 along its top edge |
| `space.annex-passage` | *Common passage beside the south annex* (unlabelled). **Shared circulation like the central corridor, not part of Cohort C** (user, 2026-12-06). | x 472–551, y 711–1217 | Full-height on the annex side; **half-height on the Cohort C side (Cohort C's page-left wall)** | Joins the common area | W9 at its bottom end; doors D10, D11 |
| `space.network-ahc-passage` | *Dead-end passage* between Network Room and SindhanAI (unlabelled) | x 1584–1715, y 880–1058 | Full-height | Joins the common area | Doors D14 (Network Room) and D15 (AHC Room) |
| `space.genai-head-cabin` | **GenAI Head Cabin** | x 330–470, y 713–829 | Full-height | D10 on its right wall | 1 table (x≈400–428, y≈752–829) attached to the cabin's bottom wall; W4 |
| `space.alcove` | **Alcove**: a faculty workspace with no formal name. The user chose "Alcove" as its label on 2026-12-06. It is its own space, between the GenAI Head Cabin and the Conference Room. | x 330–470, y 829–916 | Full-height on 3 sides; **no wall drawn on its right side** (open to the annex passage) | Open side | J-shaped table running from the GenAI cabin's bottom wall to the Conference Room's top wall; W5 |
| `space.conference` | **Conference Room** | x 330–472, y 916–1217 | Full-height | D11 on its right wall | Rounded-rectangle conference table (x≈362–441, y≈932–1105); BenQ B5 on its top wall; **RTX PC** (R1) on a table in the bottom-left corner; small table with back-side line (x≈426–450, y≈1163–1217); W6 |
| `space.cohort-c` | **Cohort C** | x 551–885, y 825–1217 | **Half-height on top and left**; full-height on the right below y 880 and on the bottom | Two open aisles from the common area (x≈607–668 and x≈775–840) | Central hub spine (x 718) with cross-arms at y≈936 and y≈1077; 3 rows of tables on each side of the spine; W10 |
| `space.entrance-workstations` | *Workstation row along the entrance wall*. **Not a separate zone**: part of the common area. It holds the one PC connected to a BenQ display, which is not modelled (user, 2026-12-06; see §5 item 8). | x 887–1585, y 822–880 | Full-height entrance wall behind; thin (3 du) partition stubs at x≈987, 1178, 1312, 1448, 1585 | From the common area | 4 tables: x≈890–985, 1200–1310, 1328–1432, 1450–1570. The entrance zone (x 987–1178) has no table. |
| `space.network-room` | **Network Room** | x 1245–1584, y 880–1058 | Full-height | D14 on its right wall (from the Network/AHC passage) | **Network rack** (x 1323–1409, y 934–1010; user, 2026-12-06) |
| `space.ahc-room` | **AHC Room** | x 1245–1715, y 1058–1222 | Full-height | D15 on its top wall (from the Network/AHC passage) | **No furniture drawn** |
| `space.sindhanai-studio` | **SindhanAI Studio** | x 1715–2059, y 708–1222 | Full-height | D12 on its left wall (from the common area) | 12 tables in 2 columns of 6 (left x≈1718–1848, right x≈1928–2057), each with a thin black line on its top edge; central aisle x≈1848–1928; BenQ B4 on its top wall; W3, W7, W8 |
| — | **Main glass-door entrance** | D13, x 1003–1138, y 877 | — | Double door (two leaves, x 1003–1068 and 1074–1138) | Connects the entrance area to the space outside (§1.2) |
| — | **Emergency exit** | D1, x 1038–1101, y 132 | — | Top end of the central corridor | — |

### 3.1 Cohort internal structure (hub walls and bays)

**Cohort A** (half-height hub walls, ~5 du):
- Row walls (horizontal):
  - y≈287, segments x 470–566 / 639–691 / 763–880 / 950–1001;
  - y≈393, segments x 470–505 / 565–671 / 751–880 / 950–1001;
  - y≈549, continuous x 470–1001.
- Spine walls (vertical):
  - x 639 and x 812 (y 138–287);
  - x 604 (y 393–620, crossing y 549 as a stub into the bottom-left bay);
  - x 815 (y 393–711).
- Bays:
  - **Top row, 3 bays.** They open downward into a horizontal aisle (y 287–393) through gaps at x 566–639, 691–763 and 880–950.
  - **Middle row, 3 bays.** They open upward into the same aisle through gaps at x 505–565, 671–751 and 880–950.
  - **Bottom row, 2 bays** (x 470–815 and 815–1001). They are closed from above by the continuous y 549 wall and reached through doors D5 and D6 from the common area.
- The aisle reaches the corridor through D3. W1 is at its left end.
- Each bay holds a U-shaped table outline that follows the bay's walls and is open toward the bay's opening, with ends hooked onto the hub walls.

**Cohort B** (half-height hub walls):
- **Top-left pod** (x 1139–1535, y 138–287):
  - closed below by a continuous wall at y≈287 and on the right by x 1535;
  - reached only through D2 from the corridor;
  - has two broken spine walls (x≈1219 and x≈1353), each with a gap at y≈178–213, forming a small horizontal aisle;
  - tables:
    - left zone: a top table under the diagonal BenQ B2, and an L-table below;
    - middle zone: a narrow top table (y≈155–178) and a bottom table (y≈217–262);
    - right zone: one large table (x≈1372–1517, y≈155–262).
- **Top-right bay** (x 1535–1715, y 138–287): opens downward through a gap at x 1535–1605.
- **Aisle** y 287–390: reaches the corridor through D4. W2 is at its right end.
- **Middle row, 3 bays:** row wall y≈390 with gaps at x 1205–1265, 1382–1452 and 1580–1649; spines at x 1316 and x 1520 (y 390–708).
- **Bottom row, 3 bays:** below the continuous y≈549 wall; reached through D7, D8 and D9 from the common area.

**Cohort C:**
- Half-height perimeter on its top edge:
  - segments x 551–607 / 670–775 / 840–887;
  - the remaining gaps form two north–south aisles.
- Half-height left wall at x 551.
- Central spine x 718, running the full depth.
- Cross-arms at y≈936 and y≈1077, attached to:
  - the left wall (x 551–607);
  - the spine (x 668–775);
  - the right wall (x 836–885).
- Tables: zig-zag table units on both faces of each aisle. The bottom row is two U-tables (x≈573–697 and x≈741–865).

## 4. Element registers

### 4.1 Full-height walls (yellow traced)

- **Cohort block:**
  - top edge y 138, x 470–1715;
  - Cohort A left x 470, y 138–829;
  - Cohort A bottom y 711, x 470–1001;
  - corridor walls x 1001 and x 1139, y 138–711;
  - Cohort B bottom y 708, x 1139–1715, broken by pillars P3 and P4;
  - x 1715, y 138–1222 (Cohort B right edge, continuing as the SindhanAI left wall).
- **South annex:**
  - GenAI cabin: x 330–470, y 713–829;
  - alcove: left wall x 330;
  - Conference Room: x 330–472, y 916–1217.
- **South:**
  - outer wall y 1217, x 331–885;
  - Cohort C right wall x 885, y 880–1218;
  - entrance wall y 880, x 885–1585.
- **North-east group (Network Room, AHC Room, SindhanAI):**
  - Network Room: x 1245–1584, y 880–1058;
  - AHC Room: x 1245–1715, y 1058–1222;
  - SindhanAI Studio: y 708, x 1715–2059 and x 2059, y 708–1222.

### 4.1a Full-height wall construction (user, 2026-12-06)

**Glazed walls are not fully glass, with one exception (below).** Each is **solid from the floor to about hip height, with glass from there to the ceiling** (user). The sill height is a working estimate: hip height of a 5′4″ (162.6 cm) person ≈ 0.52 × stature ≈ **0.85 m**. It is not a measurement.

Drawing edges follow the compass: top = W, right = N, bottom = E, left = S.

| Construction | Walls (du) |
|---|---|
| **Clear glass** over a solid lower part | Corridor walls (x 1001 and x 1139, y 138–711). Cohort A's wall to the common area (y 711, x 470–1001; this is the wall B3 is mounted on). Cohort B's wall to the common area (y 708, x 1139–1715). GenAI Head Cabin's entrance wall with D10 (x 470, y 713–829). GenAI Head Cabin's wall to the alcove (y 829, x 330–470). |
| **Striped frosted glass** over a solid lower part. **Confirmed by the user 2026-12-06: solid from the floor to hip height (0.85 m), striped glass above**, the same as the GenAI Head Cabin. The 3D model builds it that way | Conference Room's entrance wall with D11 (x 472, y 916–1217). Conference Room's wall to the alcove (y 916, x 330–472). |
| **Translucent glass** over a solid lower part | The two walls facing the area outside the main entrance: Cohort C's north wall (x 885, y 880–1217), and the Network Room and AHC Room south wall (x 1245, y 880–1222). Also the **Network Room's wall facing the common area and the cohorts** (y 880, x 1245–1584; user, 2026-12-06). |
| **Fully glass, floor to ceiling** (no solid lower part) | The entrance wall on both sides of the main glass door (D13): y 880, x 885–1003 and x 1138–1245, running from the door to the translucent walls (user, 2026-12-06). **Clear glass** (user, 2026-12-06). |
| **Solid** | Every other full-height wall: all outer walls; the GenAI Head Cabin's back and west walls; the remaining Conference Room walls; the remaining Network Room and AHC Room walls; all SindhanAI Studio walls. |

The alcove has **no wall** on its Cohort C / passage side.

**Notes:**
- B3 is mounted on a glazed wall. `Images/COHORT-C/angle1.jpeg` shows it on a dark backing panel. Its mounting detail is cosmetic and can follow that photo.
- Openings in glazed walls (doors D3–D11 and so on) keep their door types from §4.3 and §9.2.

### 4.2 Half-height walls
- All cohort hub walls (§3.1).
- Cohort C's left wall (x 551; half-height confirmed by the user, 2026-12-06) and top segments.
- The partition stubs in the entrance-wall workstation row (thinner; see §5).

### 4.3 Doors (cyan)

| ID | Position (du) | Wall | Connects |
|---|---|---|---|
| D1 | x 1038–1101, y 132 | Outer top wall | Corridor ↔ **Emergency exit** |
| D2 | x 1135, y 197–265 | Corridor right wall | Corridor ↔ Cohort B top-left pod |
| D3 | x 1004, y 303–376 | Corridor left wall | Corridor ↔ Cohort A aisle |
| D4 | x 1135, y 303–377 | Corridor right wall | Corridor ↔ Cohort B aisle |
| D5 | x 704–759, y 706 | Cohort A bottom wall | Common ↔ Cohort A bottom-left bay |
| D6 | x 873–937, y 707 | Cohort A bottom wall | Common ↔ Cohort A bottom-right bay |
| D7 | x 1196–1262, y 703 | Cohort B bottom wall | Common ↔ Cohort B bottom bay 1 |
| D8 | x 1387–1452, y 702 | Cohort B bottom wall | Common ↔ Cohort B bottom bay 2 |
| D9 | x 1530–1598, y 703 | Cohort B bottom wall | Common ↔ Cohort B bottom bay 3 |
| D10 | x 467, y 726–772 | GenAI cabin right wall | Annex passage ↔ GenAI Head Cabin |
| D11 | x 467, y 939–1001 | Conference right wall | Annex passage ↔ Conference Room |
| D12 | x 1708, y 734–795 | SindhanAI left wall | Common ↔ SindhanAI Studio |
| D13 | x 1003–1068 + 1074–1138, y 877 | Entrance wall | **Main glass-door entrance** (double leaf) |
| D14 | x 1580, y 936–1004 | Network Room right wall | Network/AHC passage ↔ Network Room |
| D15 | x 1619–1685, y 1064 | AHC Room top wall | Network/AHC passage ↔ AHC Room |

Swing direction, leaf count (except D13) and door type are not indicated.

### 4.4 Windows (grey, permanently closed)

| ID | Position (du) | Space / wall |
|---|---|---|
| W1 | x 464, y 299–383 | Cohort A left (south-facing) outer wall, at the aisle end. Hidden in `Wing-B.jpg` by the protruding annex. |
| W2 | x 1717, y 300–380 | Cohort B right outer wall, at the aisle end |
| W3 | x 1969–2054, y 705 | SindhanAI top wall |
| W4 | x 366–429, y 710 | GenAI Head Cabin top wall |
| W5 | x 326, y 842–900 | Alcove left (south-facing) wall. Visible in `Wing-B.jpg`. |
| W6 | x 325, y 935–990 | Conference Room left (south-facing) wall. Visible in `Wing-B.jpg`. |
| W7 | x 2063, y 869–936 | SindhanAI right wall |
| W8 | x 2063, y 960–1028 | SindhanAI right wall |
| W9 | x 474–551, y 1220 | Common annex passage, bottom (east-facing) end. Visible in `Wing-B.jpg`. |
| W10 | x 566–641, y 1220 | Cohort C bottom (east-facing) wall. Hidden in `Wing-B.jpg` by a block in front. |
| W11 | x 658–720, y 130–135 | **Added 2026-12-06.** Outer top (west-facing) wall, Cohort A's middle top bay (x 639–812) |
| W12 | x 743–805, y 130–135 | **Added 2026-12-06.** Outer top (west-facing) wall, Cohort A's middle top bay, beside W11. `Images/COHORT-A/anglw2.jpeg` shows a matching pair of windows with roller blinds. |
| W13 | x 1350–1431, y 129–136 | **Added 2026-12-06.** Outer top (west-facing) wall, Cohort B's top-left pod, right zone. It starts at the spine wall (x≈1353). |
| W14 | x 1459–1518, y 128–135 | **Added 2026-12-06.** Outer top (west-facing) wall, Cohort B's top-left pod, right zone, beside W13 |

The plan now marks **14 windows**. None of W11–W14 face the photographed south-east corner, so §1.4 is unchanged.

### 4.5 Structural pillars

| ID | Position (du) | Notes |
|---|---|---|
| P1 | x 784–844, y 712–752 | Below Cohort A's bottom wall, projecting into the common area; purple outline |
| P2 | x 946–1003, y 712–753 | Below Cohort A at the corridor corner; purple outline |
| P3 | x 1138–1191, y 708–751 | Below Cohort B at the corridor corner; purple outline |
| P4 | x 1282–1340, y 708–750 | Below Cohort B; purple outline |
| ~~P5~~ → **NR1** | x 1323–1409, y 934–1010 | **Not a pillar: a network rack** in the Network Room (user, 2026-12-06). Modelled as equipment, not structure. |

### 4.6 BenQ displays (red)

**Updated 2026-12-06 (user; supersedes the 75″-for-all assumption below):**

| Display | Size class | Size (W × H × D) | Mounting |
|---|---|---|---|
| B1, B2, B3 | **75″** | 1709 × 1061 × 118 mm | Top **a few cm below the ceiling** (5 cm used): bottom ≈ 1.33 m, top ≈ 2.39 m. The bottom sits about one CPU cabinet above the table |
| B4 (SindhanAI Studio), B5 (Conference Room) | **65″** | 1488 × 938 × 118 mm | **In the middle of the wall**, vertically (bottom ≈ 0.75 m, top ≈ 1.69 m) and horizontally |

- Sizes are BenQ's published dimensions for the RP04 series; the exact model numbers are not confirmed.
- **No display protrudes out of its wall** (user).
  - B1 and B2, the corner displays, keep their drawn angle and 1.71 m width. Each slides into its corner until both ends touch the inside faces of the outer wall and the corridor wall.
  - B3, B4 and B5 sit on the room-side face of their wall.
  - B1's dais is trimmed to the same inner faces.
  - B2's upper end passes over the top of the adjacent half-height hub wall (1.17 m). The display starts at 1.33 m, so they do not clash.
- **Table-top height** (working value): **0.75 m**, a standard desk. It is consistent with the display bottom at 1.33 m minus one full-tower CPU cabinet (≈ 0.58 m).
- **Door swings** (user): every door opens **inward**, into the room it serves. **D2 is the only exception**: it opens outward into the corridor.
  - D1 (emergency exit) and D13 (main entrance) open into the building.
  - Hinge sides are unknown, except D12's two leaves.

**Display size (2026-12-06):** the drawn lengths are **not to scale** (user). All five displays are modelled at the published size of a **BenQ Board RP7504 (75″)**:
- **1709.4 × 1060.8 × 117.7 mm** (W × H × D), from BenQ's specifications;
- each is centred on its drawn mark and keeps the drawn angle.

This is an **assumption**:
- the actual model is not confirmed;
- the Cohort A and SindhanAI photos suggest a panel between 65″ and 75″. For comparison, BenQ's RP6504 (65″) is 1488 × 938 mm and the RP8604 (86″) is 1957 × 1201 mm;
- the mounting height is still unknown.

To correct it, read the model label on the back or side of a panel. The default size changes in one place in `tools/trace_geometry.py`.

| ID | Position (du) | Mounting as drawn | Facing |
|---|---|---|---|
| B1 | x 926–1000, y 139–174 | Diagonal across the top-right corner of Cohort A's top-right bay | Into the bay (inferred) |
| B2 | x 1135–1214, y 139–173 | Diagonal across the top-left corner of Cohort B's top-left pod | Into the pod (inferred) |
| B3 | x 571–695, y 708–715 | On the **outside face** of Cohort A's bottom wall. Labelled **"We are in here"**. **The planned AD NEXUS screen** (user, 2026-12-06). It is in the **common area**, outside Cohort C's boundary (user, 2026-12-06, §5 item 19). | **Away from Cohort A, towards Cohort C** (confirmed 2026-12-06) |
| B4 | x 1837–1962, y 707–714 | SindhanAI top wall | Into the studio (inferred) |
| B5 | x 367–437, y 915–922 | Conference Room top wall | Into the Conference Room (inferred) |

### 4.7 RTX workstation (pink)
- R1, du x 346–349, y 1128–1201: on a table along the Conference Room's left wall, bottom-left corner. Labelled **"RTX PC"**.

### 4.8 Tables
- Indigo outlines throughout the cohorts, the entrance-wall row, SindhanAI, the GenAI cabin, the alcove and the Conference Room.
- The drawing shows **square corners on every hub table**. The only curved shape drawn is the Conference Room table. The legend's curved-corner rule therefore has to be applied per table from photographs or confirmation (§5).

### 4.9 Circulation paths
- Main entrance (D13) → common area.
- From the common area:
  - corridor → emergency exit (D1), with doors into the Cohort A aisle (D3) and the Cohort B pod and aisle (D2, D4);
  - cohort bottom bays (D5–D9);
  - SindhanAI (D12);
  - annex passage → GenAI cabin (D10), alcove, Conference Room (D11);
  - Cohort C aisles;
  - Network/AHC passage → Network Room (D14), AHC Room (D15).

## 5. Ambiguities in the drawing (need the user's confirmation)

1. **Display orientation and "We are in here":** *(partly informed by photos, §9.4)*
   - ~~Does B3 face the common area?~~ *Resolved 2026-12-06:* B3 is on the outside of Cohort A's wall, facing away from Cohort A. It is in the common area and faces Cohort C (see item 19).
   - ~~Is B3 the screen that will run AD NEXUS?~~ **Resolved 2026-12-06:** **B3 is the only display planned to run AD NEXUS.**
   - The other four (B1, B2, B4, B5) are existing wall displays. Photos show them as interactive panels. They are modelled as wall-mounted displays; their brand does not affect the geometry.
2. ~~**Network Room black block (P5)**~~ **Resolved 2026-12-06:** it is a **network rack**, not a pillar.
3. **Purple outlines on P1–P4:** not in the legend. Do they mean anything (for example cladding or a boxed column)?
4. **Thin black lines (2–3 du):**
   - On SindhanAI tables: *photos indicate these are **low desk-mounted screens** along one long edge of bench desks (§9.3). Please confirm.*
   - At the entrance-wall workstations: *the user points to the SindhanAI passage video, which shows this row. It appears as workstation panels like the hub walls (white/grey with a teal top band), at roughly the same height. They are treated as the half-height class unless corrected.*
   - The hub walls are ~5 du, so the thin lines are drawn differently.
5. **Table corner curvature:** *(largely answered by `Images/HowATableLookLike.jpeg`, §9.3: wave-shaped scooped fronts and curved inside corners; square corners at free run ends. Exact radii still need measuring; photo-based working values applied 2026-12-06, see §8 step 00.)*
   - The drawing shows square corners. Which corners are curved?
   - What exactly is an "edge-corner" (the exception)? Is it a corner at a wall end, at the end of a table run, or another case?
6. **SindhanAI tables:** connected to hub walls or free-standing? The legend says indigo = tables connected to hub walls, but these tables are drawn against the full-height outer walls with no hub wall. *Photos show **free-standing straight bench desks** with white metal legs, perforated modesty panels and desk screens. They are not hub-wall tables (§9.3). Please confirm.*
7. **Unlabelled alcove** between the GenAI cabin and the Conference Room:
   - ~~What is it called, and does it belong to the GenAI Head Cabin?~~ **Resolved 2026-12-06:** it has no formal name. Label it **"Alcove"**. It is a **faculty workspace**, recorded as its own space.
   - ~~Is its right side really open?~~ **Resolved 2026-12-06:** yes. **No wall** separates the alcove from the passage on the Cohort C side.
   - Its walls (user, 2026-12-06):
     - the wall shared with the Conference Room is **striped frosted glass**;
     - the wall shared with the GenAI Head Cabin is **glass**;
     - its outer (south) wall with W5 is solid.
   - Is its table really joined to both walls?
8. ~~**Entrance-wall workstation row**~~ **Resolved 2026-12-06 (as interpreted):** the user says it holds only one PC connected to a BenQ display, which does not need to be shown. Recorded as: part of the common area, not a selectable zone; the PC is not modelled; the drawn tables and panels remain as plan geometry. *If the user meant the tables should be left out entirely, change this.*
9. ~~**Cohort C's left wall**~~ **Resolved 2026-12-06:** confirmed **half-height**, as drawn. It separates Cohort C from the common annex passage.
10. **AHC Room:** no furniture drawn. Is it empty, or not yet drawn? What does "AHC" stand for (needed for the room inventory)?
11. **Blank area below the main entrance:** confirm it is outside the department (building lobby or core).
12. **Cohort sub-bays:** should the bays inside Cohort A/B/C be separate selectable zones in AD Space, or should each cohort be one selectable room?
13. **Door details:** single or double leaf (apart from D13), swing direction, and whether D5–D9 are doors or open archways. *Photos (§9.2) show:*
    - *the door at the end of the common area towards SindhanAI Studio (likely D12) is a grey **double door with unequal leaves** and a frosted fanlight;*
    - *the cohort doors seen in the video are solid doors with a narrow vertical vision panel, set in glazed partitions;*
    - *the Conference Room door is glass with frosted bands.*
14. **Small artifacts:**
    - a short break in the Conference Room's left wall at y≈1141–1154, where the RTX table overlaps it;
    - small black stubs at the alcove's top-left and bottom-left corners;
    - the GenAI cabin's top-left corner.
    These are read as drawing artifacts. Please confirm.
15. **Drawing proportions:**
    - Is the drawing at a roughly uniform scale (for example drawn over a CAD print or traced), or freehand?
    - This decides whether one reference measurement can scale the whole floor, or whether each region needs its own measurements.
16. ~~**Annex passage and Cohort C**~~ **Resolved 2026-12-06:** the passage is a **common passage**, shared circulation like the central corridor between Cohorts A and B. It is not part of Cohort C. W9 is the passage's window and is visible in the photograph. Cohort C's selectable boundary is the area inside its half-height walls.
17. ~~**Furniture and fittings seen in photos but not drawn**~~ **Answered 2026-12-06:**
    - **A. Raised wooden platform (dais)** with a lectern and PA / wireless-microphone unit: it is in **the same Cohort A hub (bay) as a BenQ display**. **Confirmed 2026-12-06: B1's bay** (the top-right bay of the top row, x 812–1001, y 138–287). Its exact position and size within the bay are still needed. **Position (user, 2026-12-06):** directly below B1, set at the **same diagonal angle as B1** across the bay corner.
    - **Daises (user, corrected 2026-12-06):** there are exactly **two**:
      - **B1** in Cohort A;
      - **B3** in the common area, facing Cohort C and parallel to Cohort A's outer wall.
    - There is **no dais at B2** (Cohort B), B4 (SindhanAI Studio) or B5 (Conference Room).
    - Each dais is modelled as a fixed fixture aligned to its display (user, 2026-12-06):
      - **one step high**. Working estimate ≈ 0.15 m, a typical single step; not measured;
      - **2.5 m wide** along its display, centred on it (user, 2026-12-06);
      - **depth: 1.5 m out from the wall** (user, 2026-12-06).
    - The lectern and PA unit are movable equipment and are not modelled unless requested.
    - **B. Common-area table:** **temporary**. It is currently a perfectly round table. **Not modelled.**
    - **C. SindhanAI presenter's table:** **temporary. Not modelled.**
18. ~~**Wall construction**~~ **Resolved 2026-12-06:** see the construction register in §4.1a.
19. ~~**Where Cohort C's boundary is**~~ **Resolved 2026-12-06 (option B):** Cohort C's selectable area is **only the area inside its half-height walls** (about x 551–885, y 825–1217). The strip in front of B3 (about x 551–887, y 711–825, including pillar P1) stays part of the **common area**. B3 is mounted there, on the outside of Cohort A's wall, and **faces Cohort C**.

## 6. Missing measurements and reference material

### 6.1 Measurements (priority order)
1. **Calibration lengths.**

   **WORKING SCALE ADOPTED 2026-12-06: 50 du = 1 m (1 du = 2 cm).** The user asked for an approximate, workable scale because they cannot measure on site. **This is an estimate, not a measurement.** Expected error is about ±10%. It must be shown as approximate and replaced when a real measurement arrives. It is a single parameter (`calibration.metresPerUnit = 0.02`), so changing it later rescales everything.

   Evidence (the estimates agree within about ±10%):

   | Evidence | Drawn | Real-world reading | du per m |
   |---|---|---|---|
   | Seated students in `Images/PassageCohortA_B.jpeg` (user's suggestion): 3 sit cross-legged across the front row, 3–4 per row behind, ≈ 0.8 m each with small gaps | corridor clear width ≈ 135 du | ≈ 2.7–2.9 m | ≈ 47–50 |
   | Conference Room photos: about 10 people seated around the racetrack table | table 173 du long | about 3.4–3.6 m for 10 seats | ≈ 48–51 |
   | SindhanAI bench desks seat 4 people each (two 2-seat modules) in photos | 130 du | ≈ 2.4–2.6 m | ≈ 50–54 |

   **Resulting dimensions** (approximate):
   - whole floor ≈ 32.2 × 21.8 m after the symmetry correction below (34.8 m as drawn);
   - Cohorts A and B: **the same size** (user, 2026-12-06). Each ≈ 11.1 × 11.4 m after equalisation (see the rules below). As drawn they were 10.6 × 11.5 m and 11.5 × 11.4 m;
   - Cohort C ≈ 6.7 × 7.8 m;
   - SindhanAI Studio ≈ 6.9 × 10.3 m;
   - Conference Room ≈ 2.8 × 6.0 m;
   - GenAI Head Cabin ≈ 2.8 × 2.3 m;
   - Alcove ≈ 2.8 × 1.7 m;
   - Network Room ≈ 6.8 × 3.6 m;
   - AHC Room ≈ 9.4 × 3.3 m;
   - central corridor ≈ 2.7 m wide;
   - B1's bay ≈ 3.8 × 3.0 m;
   - pillar P1 ≈ 1.2 × 0.8 m.

   **Normalisation rules that go with this scale** (working assumptions; the user may override any of them):
   - **Tables:** all hub tables have the same depth (user, 2026-12-06). This covers Cohorts A, B and C and the entrance-wall row.
     - The user gives the depth as **at least 0.5 m from the wall**.
     - On the plan, the table line is the **front edge**, and the hub panel or wall behind it is the back. That edge is drawn 18–21 du (0.36–0.42 m) out, below the user's minimum.
     - **Applied 2026-12-06:** every front edge is moved to **0.6 m** from its panel or wall: standard workstation depth, above the 0.5 m minimum. Run lengths and shapes follow the drawing.
     - The photographed wave front, which is narrower mid-run with square free ends, is a visual detail. It is not drawn on the plan.
     - The free-standing SindhanAI bench desks and the Conference Room tables keep their drawn size.
     - Worktop thickness and height are still unknown.
     - The rule moves only a table's front edges, the ones drawn about 17–22 du from a wall. Arm end caps, about 45 du out, keep their drawn position.
   - **User corrections applied in the trace (2026-12-06):**
     - **Entrance-row tables (common area) are all the same size.** The right three are drawn correctly. The left one was drawn too small: a 102 du bay against about 135 du for the others.
       - It now copies the first right-hand table's shape.
       - Its right-hand partition stub moves from x 987 to x 1019, which stays clear of the main glass door (D13 now starts at x 1025.5).
     - **Cohort C right-hand column (user, 2026-12-06):**
       - The top-right table's arms and half wall are lengthened (≈ 0.24 m), so it keeps its drawn shape at 0.6 m depth.
       - The middle and bottom half walls (y 936, y 1077) are lined up with the top one. All three run straight from **x 827 to Cohort C's outer edge (x 885)**, so the three hub entrances align.
       - The table arms attached to these walls all end at x 828.
     - **Equal hub widths (user, 2026-12-06: "I drew wrong"):**
       - **Cohort C:** the three hub rows divide equally, with dividers at y 825 / 955.7 / 1086.3 / 1217. They were drawn at 825 / 936 / 1077 / 1217.
       - **Cohort A, bottom grid** (both rows below the middle aisle): dividers at x 470 / 654.5 / 839 / 1023.5. They were drawn at 470 / 609.7 / 829.1 / 1023.5.
       - **Cohort B, bottom grid:** dividers at x 1161.5 / 1346 / 1530.5 / 1715. They were drawn at 1161.5 / 1330.6 / 1526.2 / 1715.
       - Each hub is 184.5 du (≈ 3.7 m) wide in A and B, and 130.7 du (≈ 2.6 m) in C.
       - Hub walls, tables and doors D5–D9 move piecewise-linearly with their hub, so each keeps its place inside it.
       - The top rows of Cohorts A and B are unchanged.
       - Doors D7–D9 are also snapped onto the cohort bottom wall line (y 710).
     - **SindhanAI Studio bench desks:** rebuilt from photo analysis (`Images/SINDHANAI STUDIO/angle1–3`, 2026-12-06). The user confirms 6 rows.

       | Item | Value | Basis |
       |---|---|---|
       | Layout | 6 rows × 2 columns = 12 benches, with a centre aisle | plan; user |
       | Seats per bench | **4**, on **two 2-seat modules** | photos: four people side by side; module joints are visible in the screen and frame |
       | Bench size | **2.4 × 0.6 m** (two 1.2 m modules) | photos give the seat count and shallow top; 1.2 × 0.6 m is the standard module size (estimate). As drawn it was 2.6 × 0.9 m |
       | Privacy screen | On the **front edge, facing B4**, ≈ 0.35 m above the desktop; perforated modesty panel below | photos |
       | Side walls | Benches 0.1 m from each side wall | photos: the benches run almost to the window wall |
       | Centre aisle | ≈ **1.9 m** (the remainder of the 6.88 m room width) | derived; consistent with angle1 |
       | Row pitch | **1.49 m** (equalised from the drawn screen lines) | plan |
       | Clear gap between rows | ≈ **0.89 m** (chair zone) | derived |
       | Front row to the display wall (B4) | ≈ 1.4 m | plan |
       | Last row to the back wall | ≈ 0.8 m | derived |

       - The presenter's table in front of B4 is temporary and not modelled (§5 item 17C).
     - **SindhanAI door D12 (user, 2026-12-06):**
       - A double door **opening inward**, with a larger west leaf and a **≈ 0.5 m east leaf**. The west leaf is assumed to be 0.9 m, so the door is 1.4 m in total.
       - It sits on the studio's west wall, between the corner (y 709) and the first bench's front line (y 779).
       - At 90° the east leaf lies along that front line and clears the bench. Past about 100° it would hit the bench; the user says it cannot open that far.
       - The earlier "door overlaps the bench" note was wrong and is withdrawn.
     - **Main entrance D13 (user, 2026-12-06):** centred in the open stretch between the entrance-row hubs: left table bay ends at x 1019, right bay starts at x 1178. It now runs **x 1053.5–1143.5**.
       - That leaves **≈ 0.7 m of clear glass on each side** of the door. The full-height clear glass runs x 885–1053.5 and x 1143.5–1245; part of it lies behind the entrance-row tables.
       - Its width is set to a standard **1.8 m** (two 0.9 m leaves), replacing the drawn 2.7 m, which would not fit between the hubs.
       - It lines up with the central corridor: its centre is ≈ 0.12 m off the corridor's centre line.
       - A solid wall segment traced under the door's original drawn position was removed.
     - **Pillars all the same size (user, 2026-12-06):** P1–P4 are each **≈ 1.14 × 0.83 m**, the mean of the drawn sizes. Each stays against the cohort wall at y 710. P2 and P3 stay flush with the corridor walls; P1 and P4 keep their drawn centres.
     - **Symmetry correction (user, 2026-12-06):** the drawing made SindhanAI Studio protrude; the building is symmetrical in shape.
       - The studio's south wall (plan x) now meets the **north edge of D9** at x 1595.7. The whole studio (walls, windows W3/W7/W8, B4, benches, D12) shifts by **119.3 du ≈ 2.39 m**. It keeps its size.
       - The **Network/AHC passage** is narrowed to the width of the passage between the Conference Room and Cohort C: **79 du ≈ 1.58 m**, now x 1516.7–1595.7 (user).
         - The **Network Room** is now x 1245–1516.7 (≈ 5.4 m), and the rack NR1 stays in place.
         - The **AHC Room** is now x 1245–1595.7 (≈ 7.0 m).
         - D14 is on the Network Room's new north wall, and D15 is centred in the passage.
       - The **entrance-row hubs**, all the same size, are lengthened to fill the Network Room's front again. Each bay is **≈ 2.26 m**, and the middle of each table is ≈ 1.06 m.
       - The main entrance D13 is re-centred between the hubs (x 1042.95–1132.95), with ≈ 0.9 m of clear glass on each side.
       - **D13 enlarged (user, later 2026-12-06):** a double glass door of **two 1.5 m leaves (3.0 m)**.
         - It runs x 1012.95–1162.95, centred between the entrance-row hub partitions (x 997.9 and 1178).
         - That leaves ≈ 0.3 m of clear full-height glass on each side.
         - Both leaves open inward and clear the hub partitions by ≈ 0.3 m at 90°.
         - `finalize.py` no longer snaps door and window ends along their wall, so the door stays exactly centred.
       - **Corner wall between D9 and D12 (user):** the two doors do not touch.
         - A small solid wall (**0.15 m**, assumed length) sits on D9's north side and on D12's west side.
         - D9 moves 0.15 m south (plan −x); D12 starts 0.15 m below the corner.
         - To keep the user's door rule (D12's east leaf clears the first bench at 90°), the six bench rows move 0.15 m east (plan +y). The last row is now ≈ 0.63 m from the back wall.
       - The studio's top wall between x 1595.7 and 1715 now borders Cohort B, so it is recorded as an **inner solid wall**. Cohort B's glass wall to the common area ends at D9.
     - **Cohort B, B2 hub (top-left) (user, 2026-12-06):**
       - **D2** moves up next to B2, just past the small corner table under B2's lower end. It is 0.9 m wide (y 181–226) and **opens outward** into the corridor, so it cannot hit B2 or that table.
       - The hub's **bottom table becomes a U**: a new 0.6 m arm runs along the corridor wall from the bottom run up towards D2 (to y 227), opposite the existing right arm.
       - The gap between the two arms is ≈ 0.34 m, because the hub is only ≈ 1.54 m wide.
     - **Opening convention:** doors and windows cut a hole in their host wall. Most traced walls run continuously through their doors (D2–D11, D14), and the 3D build must subtract the openings.
     - **Door-frame lines removed:** the plan draws short black frame lines at the doorways. The trace had read them as half-height walls, which would block the doors in 3D. 14 were removed, one at each of D2–D15; the full list is in the JSON (`removedDoorFrameLines`).
     - **GenAI Head Cabin desk and Alcove J-table: also 0.6 m** (user, 2026-12-06).
       - The GenAI desk, which stands perpendicular to the wall, is 0.6 m wide and centred on its drawn position.
       - The Alcove J-table's two runs along the walls are 0.6 m deep. Its free arm is widened to 0.6 m from its outer edge, and its drawn length is kept.
   - **Doors:** the drawn door symbols are oversized at this scale (≈ 1.3 m). Doors keep their drawn **centre positions** but use standard widths:
     - single doors 0.9 m;
     - D12 (double, unequal leaves) 1.5 m;
     - D1 (emergency) 1.0 m;
     - D13 (main glass double door) keeps its drawn width.
   - **Windows and pillars:** the user confirms the drawn sizes are approximate (2026-12-06). Later the same day, all windows were set to one size (1.4 m) and all pillars to one size (≈ 1.14 × 0.83 m).
   - **Cohorts A and B are equalised** (user: they are the same size):
     - the outer envelope stays fixed (x 470–1715);
     - the corridor keeps its 138 du width;
     - each cohort becomes (1245 − 138) / 2 ≈ 553 du ≈ 11.1 m wide, and the depth is aligned at ≈ 571 du ≈ 11.4 m;
     - this moves the corridor about 22 du (≈ 0.45 m) to the right of where it is drawn. The corridor's corner pillars (P2, P3), the emergency exit (D1) and the main glass door (D13), which lines up with the corridor, move with it;
     - the bays inside each cohort are rescaled proportionally across the width.
   - **Wall thickness** (standard construction values):
     - outer walls 0.23 m;
     - inner solid walls 0.15 m;
     - glazed partitions 0.10 m;
     - hub panels 0.06 m.
   - **Heights:** ceiling 2.44 m, hub walls 1.17 m, glazing sill 0.85 m, dais step 0.15 m (all from §6.1 item 2).
   - **Dais:** 1.5 m deep (user); width **2.5 m** along the display, centred on it (user, 2026-12-06); depth 1.5 m. B1's platform is trimmed where it meets the corner's outer wall and corridor wall.

   **B1 dais and table overlap: resolved 2026-12-06.** The user confirms the overlap is real. The dais is a floor-level platform at the bottom, and the table run in that corner sits over it. Both are modelled as drawn: the dais is a 0.15 m slab, and the table geometry overlaps it in plan.

   *Earlier scale check (door-based; superseded):*
   - The heights supplied so far are vertical, so they cannot scale the plan.
   - Drawn door openings have a median width of ~66 du. If a typical door is 0.9–1.0 m wide (an assumption), that gives a scale of **≈ 66–73 du per metre**.
   - At that scale, B1's bay is only about 2.9 × 2.3 m.
   - A dais extending 1.5 m (≈ 100 du) would then cover most of that bay and overlap its drawn table.
   - So either the bay is drawn smaller than it really is, or the door-based guess is wrong. **One real horizontal measurement is needed before a scale is fixed.**
   - An easy route: count floor tiles. For example, count the tiles across the corridor width and along Cohort A's outer wall, and measure one tile.

   Original request: At least three measured lengths in different directions and regions, to check whether the sketch is to scale:
   - the outer length of the top edge (Cohort A + corridor + Cohort B);
   - the corridor width;
   - the depth of the south annex or SindhanAI.
2. **Height classes.** *Working approximations approved by the user, 2026-12-06. Replace them when measured:*
   - **ceiling ≈ 8 ft ≈ 2.44 m** (user);
   - **hub (half) wall ≈ chest height of a 5′4″ (162.6 cm) person** (user). Using the common anthropometric rule that chest height is about 0.72 × stature, this gives **≈ 1.17 m (≈ 3′10″)**. This is an estimate, not a measurement;
   - **glazed-wall sill ≈ hip height of the same person ≈ 0.52 × stature ≈ 0.85 m** (user said hip height; the figure is an estimate);
   - still unknown: desk/work-surface height, dais height, and door and window heights.

   Original list:
   - floor-to-ceiling height (and false-ceiling height, if any);
   - full-height wall height, if different from the ceiling;
   - hub (half) wall height;
   - wall thickness for the outer walls, inner full-height walls and hub walls.
3. **Overall outline:** the overall dimensions of each block (cohort block, south annex, Cohort C, Network/AHC, SindhanAI).
4. **Room dimensions** for every enclosed room, and the bay sizes in each cohort (at least one typical bay per cohort if the bays repeat).
5. **Pillars:** section size and position (distance from the nearest two walls) for P1–P5.
6. **Openings:**
   - door widths and heights;
   - glass-door width;
   - window widths, sill heights and head heights.
7. **Tables:**
   - table depth and work-surface height;
   - corner radii;
   - typical run lengths;
   - how tables attach to hub walls.
8. **Displays:**
   - BenQ size, mounting height and wall offset;
   - the angle of the diagonal displays (B1, B2).
9. **Orientation.** *Compass, camera direction and façade correspondence supplied and confirmed on 2026-12-06* (§1.3–§1.4). Still needed:
   - the floor level;
   - optionally, a true bearing for the building axis, if accurate sun or exterior alignment is ever wanted.

### 6.2 Reference photographs

*Status 2026-12-06:* photos received for Cohort A, Cohort C, the central corridor, the Conference Room, SindhanAI Studio, the common area towards SindhanAI, and a typical hub table (§9). **Still missing:**
- Cohort B;
- GenAI Head Cabin;
- the alcove;
- Network Room;
- AHC Room;
- main glass-door entrance;
- the entrance-wall workstation row;
- the Network/AHC passage;
- the annex passage;
- pillar close-ups;
- RTX workstation;
- a clear view of each display.

People-free shots are preferred (§9.1).

**Update 2026-12-06:** the user has **no further photos**. Coverage notes:
- the central-corridor photo was taken **from the main entrance**;
- the entrance-wall workstation row appears in the SindhanAI passage video.

Spaces with no photos (Cohort B, GenAI Head Cabin, alcove, Network Room, AHC Room, side passages) are **modelled from the plan only**:
- only the drawn elements (walls, doors, windows, tables, devices) appear;
- generic shared finishes are used;
- **no furnishings are invented.**

The original shot list follows:

- **For each enclosed room:**
  - one wide shot from each corner, or from two opposite corners;
  - shots of the doors, the windows and the ceiling.
- **For each cohort:**
  - an overview from the entrance;
  - close-ups of a typical hub-wall + table junction, the curved table corners and the hub-wall cap or top;
  - any screens or privacy panels.
- **Central corridor:** looking toward the emergency exit, and looking back.
- **Common area:**
  - panorama from the main entrance;
  - a close-up of each pillar.
- **Displays:**
  - each BenQ display in place (B1–B5);
  - the RTX workstation and its table.
- **Floor and ceiling:** surface materials and colours, and lighting layout. These are optional for geometry but needed for the holographic material mapping.
- **Exterior:**
  - a higher-resolution photo of the marked wing;
  - if possible, a photo from the opposite side, to tie the façade to the plan.
- **Any surviving architectural or fire-evacuation plan** posted on the floor. Evacuation plans often show the outline at true proportions.

### 6.3 Inventory still required (SPEC §8.7)

*2026-12-06:* a **provisional inventory** built from the information supplied so far is in `room-inventory.draft.csv`. Each value is marked `user`, `plan`, `inferred-from-name`, `inferred-from-photo` or blank. Capacities are blank. The user will supply full details later.

For each room or zone:
- stable room ID, name, type, purpose and maximum occupancy;
- confirmation of restricted or non-public areas. The Network Room and the AHC Room are likely candidates, but this is **not assumed**.

## 7. Proposed geometry representation

This is a proposal only. The stack is still unapproved (SPEC §11), so it is described as a data contract rather than code.

### 7.1 Principles
1. **Topology first, metric later.** The plan is stored in drawing units together with a `calibration` block. The calibration block stays `null` until measurements arrive. Nothing is presented as metres until it is calibrated.
2. **Every element carries provenance:**
   - `source` (drawing reference, photo or measurement);
   - `status` (`traced` | `assumed` | `verified`).
   The 3D scene can show assumed geometry in a debug view and refuse to ship it unless allowed.
3. **Height comes from classes, not numbers.** Walls carry `heightClass: full | half`. Class heights stay as unset parameters until measured, so the full/half distinction is preserved before real heights are known.
4. **Geometry is separate from content.** The geometry file is versioned under assets. Room names, purposes and capacities come from the content cache, joined by stable `spaceId` (SPEC §8.8).
5. **One source for both scenes.** The homepage miniature and full AD Space are generated from the same file at different levels of detail.

### 7.2 Draft data contract (`ad-space.geometry.json`, versioned)

```jsonc
{
  "schemaVersion": "0.1",
  "geometryVersion": "draft-from-floorplan.png-2026-12-06",
  "units": "drawing",                       // × calibration.metresPerUnit for approximate metres
  "calibration": { "metresPerUnit": 0.02, "method": "estimated: seated students, conference seating, bench seating", "residualError": "~±10%", "status": "approximate-working-scale-2026-12-06", "regions": [] },
  "orientation": {
    "northVector": [1, 0],              // drawing +x = North (user compass, 2026-12-06); cardinal precision only
    "bearingSource": "user-drawn compass rose", "status": "traced",
    "photoCamera": { "file": "Wing-B.jpg", "facing": "NW" },
    "photoView": { "corner": "SE", "visibleWindows": ["W5","W6","W9"], "hiddenWindows": { "W1": "annex projection", "W10": "neighbouring block" }, "status": "verified-by-user" }
  },
  "heightClasses": { "full": 2.44, "half": 1.17, "glazingSill": 0.85, "tableTop": null, "dais": 0.15, "daisDepth": 1.5,
                    "status": "approximate-user-approved-2026-12-06" }, // metres; full = 8 ft ceiling, half ≈ chest height of 5′4″ person
  "vertices":  [{ "id": "v1", "x": 470, "y": 138 }],
  "walls": [{
    "id": "w.cohortA.south", "a": "v12", "b": "v13",
    "heightClass": "full", "thickness": null,
    "construction": "glazedClear",      // solid | glazedClear | glazedStriped | glazedTranslucent (§4.1a); hub walls use "hubPanel"
    "source": "floorplan.png#yellow", "status": "traced"
  }],
  "openings": [{
    "id": "D5", "wall": "w.cohortA.south", "kind": "door",   // door | glassDoor | emergencyExit | window
    "from": 704, "to": 759,                                  // along-wall extent, drawing units
    "leaves": null, "swing": null, "sill": null, "head": null,
    "connects": ["space.common", "space.cohort-a"], "status": "traced"
  }],
  "pillars": [{ "id": "P1", "polygon": [[784,712],[844,712],[844,752],[784,752]], "status": "traced" }],
  "spaces": [{
    "id": "space.cohort-a", "label": "Cohort A",              // label only as the user wrote it
    "boundary": ["w..."], "kind": "room|zone|circulation",
    "selectable": true, "parent": null, "status": "traced"
  }],
  "fixtures": [{
    "id": "t.cohortA.bay1", "kind": "hubTable",
    "outline": [[494,162],[614,162],[614,247],[639,247]],
    "cornerRadii": "unknown",                                // per-vertex once confirmed
    "attachedTo": ["w.cohortA.spine639"], "backEdge": null, "status": "traced"
  }, {
    "id": "t.sindhanai.r1w", "kind": "benchDesk",            // free-standing (photos, §9.3)
    "outline": [[1718,780],[1848,780],[1848,828],[1718,828]],
    "screenEdge": "top", "status": "traced"
  }],
  "devices": [{
    "id": "B3", "kind": "benqDisplay", "mountWall": "w.cohortA.south",
    "from": 571, "to": 695, "facing": "toward-cohort-c", "space": "space.common", "note": "We are in here", "status": "traced"
  }, {
    "id": "R1", "kind": "rtxWorkstation", "space": "space.conference", "status": "traced"
  }]
}
```

### 7.3 Pipeline from data to 3D (once the stack is approved)
1. **Trace.** Turn the colour-extracted elements into the JSON above. This is semi-automatic: the palette is exact, and lines snap to shared vertices.
2. **Calibrate.** Fit `metresPerUnit` from the measured lengths. Report the residual error. If the error is large, use per-region calibration or a measured redraw instead of one global scale.
3. **Validate:**
   - closed space boundaries;
   - every opening lies on a wall;
   - every `spaceId` exists in the content inventory;
   - no uncalibrated or `assumed` element in a production build.
4. **Build the 3D scene:**
   - extrude walls by height class (half walls visibly lower, with a distinct cap);
   - extrude pillars;
   - cut openings;
   - build tables as rounded-polygon slabs once radii are known;
   - place devices as simple proxies, refined from photos;
   - leave the roof off for the cutaway;
   - make the selection meshes for each space from its boundary.
5. **LOD.** Generate the homepage miniature from the same data (walls and pillars only, no fixtures).

## 8. Next steps

00. **FINAL WORKING PLAN, 2026-12-06** (the user asked for it to be finalized):
    - **Files** (in `floor plan/`):
      - `ad-space.geometry.json`: geometry `final-1`, the source for AD Space;
      - `AD_SPACE_FLOOR_PLAN.png`: about 5100 × 4100 px;
      - `AD_SPACE_FLOOR_PLAN.svg`: a vector copy of the PNG.
    - **To rebuild:**
      1. `python tools/trace_geometry.py floorplan.png ad-space.geometry.draft.json`
      2. `python tools/finalize.py ad-space.geometry.draft.json ad-space.geometry.json AD_SPACE_FLOOR_PLAN.png AD_SPACE_FLOOR_PLAN.svg`
    - **Final polish applied** (no new facts added):
      - wall lines drawn 1–5 du apart are merged into one line;
      - all walls are made straight (horizontal or vertical);
      - free wall ends are closed onto the wall they meet;
      - gaps where label arrows crossed a wall are filled;
      - half walls that stopped up to 0.24 m short of a full wall are extended to it;
      - doors and windows are placed on their host wall.
    - **Final corrections:**
      - the Conference Room side tables are 0.6 m deep, and the racetrack table keeps its drawn size with a rounded outline;
      - **Racetrack table resized (user):** D11 opens inward, and its 0.9 m leaf hit the table before opening fully. The table moves 0.1 m towards the outer wall (0.2 m was too far, per the user) and is narrowed to clear the full swing: now **≈ 1.31 × 3.46 m** (x 356–421.5), down from 1.60 m wide.
      - two fragment lines on the Conference Room wall are removed;
      - the Cohort C top-middle table, traced in three pieces, is joined into one. This resolves the "stray line" question.
      - **all 14 windows are the same size** (user): **1.4 m**, the mean of the drawn widths, each centred on its drawn position. None overlaps a neighbour or a wall corner.
    - **Tabletop areas for 3D** (`finalize.py` step 5, added 2026-12-06):
      - **The problem:** tables are traced as front edges only.
      - **Enclosed tops:** each table's top is the area enclosed by its own edges, the walls, doors, pillars and neighbouring tables, within 0.6 m × √2 of its edges.
        - Hairline gaps up to 0.24 m, where a hand-drawn edge stops short, are closed first.
        - Each cell belongs to the nearest table, so no tops overlap.
      - **Exact rectangles:** side tables and bench desks use their exact rectangle.
      - **Pieces that enclose nothing:** a table piece with no enclosed area of its own extends its front edges back to the nearest parallel wall, within 0.8 m.
      - **Result:** stored as `topRects` (du) and `topAreaM2` per fixture.
    - **Hub tables: straight runs, curved inside corners only** (user rule, 2026-12-06; `finalize.py` step 5b). This replaces two earlier attempts with wave/scooped fronts, which the user rejected.
      - **Straight runs:** every run keeps a perfectly straight front edge at the 0.6 m depth. No material is removed anywhere.
      - **Inside corners:** where two perpendicular runs meet, one smooth circular transition of radius **≈ 0.5 m**. That is a working value, not measured. Where the run between two corners is short, the radius is capped so the two arcs meet without overlapping.
      - **Backs:** edges against walls and hub panels stay straight. A front edge must face open floor for its first 0.12 m, so even thin hub panels count as backs.
      - **Free ends:** stay square.
      - **Clean-up:** the footprint is cleaned to exact horizontal and vertical edges first, so hairline 1–3 cm steps are flattened.
      - **Pieces:** table pieces that touch are shaped as one table, with the outline on the main piece (`topMergedInto` on the others).
      - **Cohort A, B1's bay (user):** the U-shaped table below the display is **one** table. The drawing breaks its outline where the display line crosses it, so `trace_geometry.py` joins the separately traced right leg to the top run.
      - **Cohort B, under B2 (user):** the run between the corridor glass wall and the first hub panel is **one** straight table, 0.6 m deep. The drawing shows two small pieces with a gap, so `trace_geometry.py` replaces them with one run.
      - **Straight boxes, unchanged (user):** the Alcove, Conference Room and GenAI Head Cabin tables, the SindhanAI bench desks and the conference side tables.
      - **Validation run:**
        - 36 curved table outlines, 99 corner arcs;
        - every other edge is axis-aligned;
        - shaped area 135.1 m² against a straight footprint of 130.7 m², so nothing was removed; the corner fillets add material.
    - **Still open** (also listed in the JSON's `openItems`):
      - real measurements;
      - table-top and display mounting heights;
      - door swings other than D2 and D12;
      - room metadata;
      - the BenQ model number.
0. **Draft trace produced 2026-12-06:** `ad-space.geometry.draft.json`, with a check image at `ad-space.geometry.draft.overlay.png`. To regenerate both: `python tools/trace_geometry.py floorplan.png ad-space.geometry.draft.json`, then `python tools/overlay.py floorplan.png ad-space.geometry.draft.json <out.png>`.
   - **Contents:** 13 spaces, 108 wall segments (31 full-height, 62 hub-wall panels, 13 desk screens and markers), 15 doors, 14 windows, 4 pillars, 54 table outlines, the network rack, 2 daises and 5 displays plus R1.
   - **Applied:** the working scale, Cohorts A and B made the same size, standard door widths, and wall construction per §4.1a.
   - **Not done yet:** the racetrack conference-table curve (only straight runs are traced); table-top height; any real measurement.
   - **Awaiting the user's visual check.**
1. Confirm the provisional room inventory (`room-inventory.draft.csv`) and fill in its gaps: types, purposes, capacities, restricted areas.
2. The user supplies the calibration measurements (§6.1, items 1–2) and the room inventory (§6.3).
3. After that, produce a traced `ad-space.geometry.json` draft in drawing units, with an overlay image to check it against `floorplan.png`.
4. Choose the stack before any 3D implementation.

## 9. Interior reference photographs — findings (2026-12-06)

Source: `Images/` (15 photos, 1 video).
- These findings describe **appearance and construction** only. Positions come from the plan.
- **Sizes given below are rough visual estimates** from the photos. They are **not measurements** and must not be used as dimensions.
- Matching a photo to a plan location is marked *likely* where the photo alone cannot prove it.

### 9.1 Handling of these photos
- Many photos show **identifiable students, staff and visitors**. One is an event poster with third-party branding.
- They are reference material for modelling only:
  - do not use them as visitor-facing images;
  - do not send them to external AI or hosting services;
  - do not include them in any distributed build without consent (AGENTS.md §5, §8).
- Several photos carry **GPS-camera stamps**: latitude ≈ 11.08425–11.08438, longitude ≈ 76.99699–76.99707, Saravanampatti, Coimbatore.
  - These are phone-GPS readings taken indoors, so they are accurate to tens of metres at best.
  - They record the approximate site only. They are **not surveyed building coordinates**.

### 9.2 Walls, doors and the building fabric

**Central corridor between Cohorts A and B** (`Images/PassageCohortA_B.jpeg`):
- Both full-height walls are **glazed partitions**: a solid blue lower panel (roughly waist height, estimated) with clear glass above, up to the ceiling, in dark-grey aluminium framing.
- **The photo is taken from the main entrance** (user, 2026-12-06), looking straight up the corridor to the emergency exit. This matches the plan: the main glass door (D13, x 1003–1138) lines up with the corridor (x 1001–1139).
- The white wall faces at the corridor mouth (fire extinguisher on the left, notice board on the right) are consistent with pillars P2 and P3.
- A solid door sits at the far end (the emergency exit, D1).
- A fire extinguisher hangs at the corridor mouth.

**Cohort walls facing the common area** (video, `Images/COHORT-C/angle4.jpeg`):
- Glazed partitions with blue lower panels.
- Solid single-leaf doors with a narrow vertical vision panel. These are likely D5–D9.
- Large **square white pillars** stand in front of these walls, consistent with P1–P4.

**Conference Room** (`Images/Conference room/angle1–2.jpeg`):
- Full-height glazed partitions with **striped frosted film**, in aluminium frames.
- A glass door with frosted bands (D11).
- One solid white wall, and a wall section with a blue panel.

**SindhanAI Studio** (`Images/SINDHANAI STUDIO/*`):
- Solid white plastered walls.
- Large windows with roller blinds:
  - one beside the wall display (consistent with W3 beside B4);
  - two side by side on another wall (consistent with W7–W8).
- Door: grey frame with a frosted fanlight.

**Door at the end of the common area towards SindhanAI** (`Images/COHORT-C/PassageToSS.jpeg`):
- Grey **double door with unequal leaves** and a frosted fanlight.
- A sign above it is not legible in the photo.
- *Likely* D12. The plan draws D12 as a single opening.

**Cohort A** (`Images/COHORT-A/anglw2.jpeg`):
- A pair of large windows with roller blinds on the outer wall, consistent with the newly added W11–W12.

**Ceiling, throughout:**
- Suspended grid ceiling with square tiles, recessed louvred light panels, AC grilles, smoke detectors, CCTV domes and speakers.
- SindhanAI Studio has ceiling cassette AC units.
- The AD Space cutaway removes the ceiling, but the ceiling height is still needed.

**Floors:**
- Light, glossy, large-format floor tiles in the cohorts, corridor and common areas.
- **Brown striped carpet tiles in SindhanAI Studio.**

### 9.3 Furniture

**Hub walls (half-height)** (`Images/HowATableLookLike.jpeg`, Cohort A/C photos):
- Modular workstation panel system:
  - aluminium frame and a rounded grey top rail;
  - stacked tiles: fabric (grey, blue, teal) and white laminate/glazed tiles;
  - a power-socket strip just above desk level;
  - panels run down to the floor under the desk.
- People lean on them at about chest height, which matches the legend. Exact height: **to be measured**.

**Hub tables** (`Images/HowATableLookLike.jpeg`):
- White laminate tops fixed to the hub panels.
- The front edge is **wave-shaped**: a concave scoop at each seat, joined by convex curves.
- Inside corners of L-junctions are curved.
- The **free end of a run has a square corner**. This matches the legend's "edge-corners are exceptions".
- Grey end/support panels.

**SindhanAI Studio desks:**
- **Free-standing straight bench desks**, not hub-wall tables:
  - white tops, white metal frame legs;
  - white perforated modesty panels;
  - a low light-wood laminate **screen along one long edge**.
- The screens explain the thin black lines on the plan.
- Rows face the wall display (B4).
- A separate small wooden-top table stands at the front.

**Conference Room:**
- A white **rounded-rectangle (racetrack) table**, matching the drawing.
- Black high-back chairs.
- A low wooden cabinet/credenza along one wall.

**Other items seen:** grey metal lectern, PA amplifier / wireless-microphone receiver, fire extinguishers.

### 9.4 Displays
- Large **wall-mounted interactive displays** appear in Cohort A (two photos), the Cohort C / common-area side (`COHORT-C/angle1`, `angle4`), the Conference Room and SindhanAI Studio. Several show a Windows desktop.
- This supports **several** display locations, matching the plan's five red marks. The photos cannot confirm the brand or model.
- `Images/COHORT-C/angle1.jpeg` shows a large display on a dark panel wall, facing the Cohort C / common-area side.
  - The user confirmed (2026-12-06) that B3 is outside Cohort A's wall, in the common area, facing Cohort C. This photo is consistent with that.
- `Images/COHORT-A/anglw2.jpeg` shows a display high on a wall near a corner, next to the window pair. This is *likely* B1.

### 9.5 Seen in photos but not drawn on the plan
- A **raised wooden platform**, with a lectern and PA / wireless-microphone equipment beside a wall display (`COHORT-A/angle3.jpeg`). Location unknown.
- A **curved white table with seating** in the common area, in front of a glazed cohort wall (video).
- A **small presenter's table** at the front of SindhanAI Studio.

**User answers (2026-12-06):**
- Daises sit only in front of B1 (Cohort A) and B3 (common area, facing Cohort C). B1's dais is directly below the display, at the same diagonal angle (confirmed).
- The common-area table (currently a round table) is temporary and will not be modelled.
- The SindhanAI presenter's table is temporary and will not be modelled.

See §5 item 17.

### 9.6 What the photos do not provide
- No dimensions, heights or radii.
- No views of:
  - Cohort B, GenAI Head Cabin, the alcove, Network Room, AHC Room;
  - the main glass door itself (the corridor photo is taken from it);
  - the Network/AHC passage, the annex passage;
  - the RTX workstation.

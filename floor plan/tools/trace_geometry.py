"""Trace floorplan.png into a draft AD Space geometry JSON (drawing units, approximate scale).

Usage: python trace_geometry.py <floorplan.png> <out.json>
Rules applied are the ones recorded in FLOOR_PLAN_ANALYSIS.md (2026-12-06).
"""
import json
import math
import sys
from collections import deque

import numpy as np
from PIL import Image

SRC, OUT = sys.argv[1], sys.argv[2]
im = np.array(Image.open(SRC).convert("RGB")).astype(int)
H, W, _ = im.shape


def colour(rgb):
    return np.all(im == np.array(rgb), axis=2)


BLACK, YELLOW = colour((0, 0, 0)), colour((255, 242, 0))
INDIGO, CYAN = colour((63, 72, 204)), colour((0, 162, 232))
GREY, RED, PINK = colour((127, 127, 127)), colour((237, 28, 36)), colour((255, 174, 201))


def components(mask, minpx=5):
    seen = np.zeros_like(mask, bool)
    out = []
    for y, x in zip(*np.nonzero(mask)):
        if seen[y, x]:
            continue
        q, pts = deque([(y, x)]), []
        seen[y, x] = True
        while q:
            cy, cx = q.popleft()
            pts.append((cy, cx))
            for dy in (-1, 0, 1):
                for dx in (-1, 0, 1):
                    ny, nx = cy + dy, cx + dx
                    if 0 <= ny < H and 0 <= nx < W and mask[ny, nx] and not seen[ny, nx]:
                        seen[ny, nx] = True
                        q.append((ny, nx))
        if len(pts) >= minpx:
            a = np.array(pts)
            out.append(dict(x0=int(a[:, 1].min()), y0=int(a[:, 0].min()),
                            x1=int(a[:, 1].max()), y1=int(a[:, 0].max()), n=len(pts), pts=a))
    return out


def bands(mask, minlen):
    """Group long axis-aligned pixel runs into segments: (orient, fixed, lo, hi, thickness)."""
    segs = []
    for orient in ("h", "v"):
        m = mask if orient == "h" else mask.T
        open_bands = []  # [lo, hi, first_row, last_row]
        rows = []
        for r in range(m.shape[0]):
            row = m[r]
            runs, s = [], None
            for i, b in enumerate(row):
                if b and s is None:
                    s = i
                if not b and s is not None:
                    if i - s >= minlen:
                        runs.append((s, i - 1))
                    s = None
            if s is not None and len(row) - s >= minlen:
                runs.append((s, len(row) - 1))
            rows.append(runs)
        active = []
        for r, runs in enumerate(rows):
            nxt = []
            used = set()
            for band in active:
                match = None
                for j, (lo, hi) in enumerate(runs):
                    if j not in used and lo <= band[1] + 2 and hi >= band[0] - 2 and abs(lo - band[0]) < 15 and abs(hi - band[1]) < 15:
                        match = j
                        break
                if match is None:
                    open_bands.append(band)
                else:
                    used.add(match)
                    lo, hi = runs[match]
                    nxt.append([min(band[0], lo), max(band[1], hi), band[2], r])
            for j, (lo, hi) in enumerate(runs):
                if j not in used:
                    nxt.append([lo, hi, r, r])
            active = nxt
        open_bands += active
        for lo, hi, r0, r1 in open_bands:
            segs.append((orient, (r0 + r1) / 2.0, lo, hi, r1 - r0 + 1))
    return segs


# ---------------------------------------------------------------- spaces (pre-transform)
SPACES = {
    "cohort-a": ("Cohort A", "room", [(470, 138), (1001, 138), (1001, 711), (470, 711)], True),
    "central-corridor": ("Central corridor", "circulation", [(1001, 138), (1139, 138), (1139, 711), (1001, 711)], True),
    "cohort-b": ("Cohort B", "room", [(1139, 138), (1715, 138), (1715, 708), (1139, 708)], True),
    "genai-head-cabin": ("GenAI Head Cabin", "room", [(330, 713), (470, 713), (470, 829), (330, 829)], False),
    "alcove": ("Alcove", "room", [(330, 829), (470, 829), (470, 916), (330, 916)], False),
    "conference-room": ("Conference Room", "room", [(330, 916), (472, 916), (472, 1217), (330, 1217)], False),
    "annex-passage": ("Annex passage", "circulation", [(472, 711), (551, 711), (551, 1217), (472, 1217)], False),
    "cohort-c": ("Cohort C", "room", [(551, 825), (885, 825), (885, 1217), (551, 1217)], False),
    "common-area": ("Central shared circulation area", "circulation",
                    [(551, 711), (1715, 711), (1715, 880), (885, 880), (885, 825), (551, 825)], False),
    "network-room": ("Network Room", "room", [(1245, 880), (1584, 880), (1584, 1058), (1245, 1058)], False),
    "ahc-room": ("AHC Room", "room", [(1245, 1058), (1715, 1058), (1715, 1222), (1245, 1222)], False),
    "network-ahc-passage": ("Network/AHC passage", "circulation", [(1584, 880), (1715, 880), (1715, 1058), (1584, 1058)], False),
    "sindhanai-studio": ("SindhanAI Studio", "room", [(1715, 708), (2059, 708), (2059, 1222), (1715, 1222)], False),
}


def inside(poly, x, y):
    c = False
    n = len(poly)
    for i in range(n):
        x1, y1 = poly[i]
        x2, y2 = poly[(i + 1) % n]
        if (y1 > y) != (y2 > y) and x < (x2 - x1) * (y - y1) / (y2 - y1) + x1:
            c = not c
    return c


def space_at(x, y):
    for sid, (_, _, poly, _) in SPACES.items():
        if inside(poly, x, y):
            return sid
    return None


def near_department(x, y, tol=4):
    return any(space_at(x + dx, y + dy) for dx in (-tol, 0, tol) for dy in (-tol, 0, tol))


# ---------------------------------------------------------------- transform (cohort A/B equalisation)
A_SCALE, B_SCALE, SHIFT = 553.5 / 531.0, 553.5 / 576.0, 22.5


def T(x, y, cohort=True):
    if cohort and 465 <= x <= 1720 and y <= 760:
        if x <= 1001:
            x = 470 + (x - 470) * A_SCALE
        elif x <= 1139:
            x = x + SHIFT
        else:
            x = 1161.5 + (x - 1139) * B_SCALE
        if 699 <= y <= 716:
            y = 710.0
    elif 860 <= y <= 900 and 995 <= x <= 1145:  # main glass door follows the corridor
        x = x + SHIFT
    return round(x, 1), round(y, 1)


# ---------------------------------------------------------------- full-height walls
GLASS_RULES = [  # (orient, fixed_lo, fixed_hi, span_lo, span_hi, construction)
    ("h", 874, 886, 885, 1003, "glazedFull"), ("h", 874, 886, 1138, 1245, "glazedFull"),
    ("v", 879, 891, 880, 1217, "glazedTranslucent"), ("v", 1239, 1251, 880, 1222, "glazedTranslucent"),
    ("h", 874, 886, 1245, 1584, "glazedTranslucent"),
    ("v", 466, 478, 916, 1217, "glazedStriped"), ("h", 910, 922, 330, 472, "glazedStriped"),
    ("v", 995, 1007, 138, 711, "glazedClear"), ("v", 1133, 1145, 138, 708, "glazedClear"),
    ("h", 704, 716, 470, 1001, "glazedClear"), ("h", 702, 714, 1139, 1715, "glazedClear"),
    ("v", 464, 476, 713, 829, "glazedClear"), ("h", 823, 835, 330, 470, "glazedClear"),
]


def construction_at(orient, fixed, pos):
    for o, flo, fhi, slo, shi, c in GLASS_RULES:
        if o == orient and flo <= fixed <= fhi and slo <= pos <= shi:
            return c
    return "solid"


def is_exterior(orient, fixed, lo, hi):
    mid = (lo + hi) / 2
    pts = [(mid, fixed - 8), (mid, fixed + 8)] if orient == "h" else [(fixed - 8, mid), (fixed + 8, mid)]
    return sum(1 for x, y in pts if space_at(x, y)) < 2


THICK = {"solidExterior": 0.23, "solid": 0.15, "glazedClear": 0.10, "glazedStriped": 0.10,
         "glazedTranslucent": 0.10, "glazedFull": 0.10, "hubPanel": 0.06}

walls = []
for orient, fixed, lo, hi, th in bands(YELLOW, 25):
    # split by construction
    cur, start = None, lo
    for p in range(lo, hi + 2):
        c = construction_at(orient, fixed, p) if p <= hi else None
        if c != cur:
            if cur is not None and p - 1 - start >= 4:
                walls.append(dict(orient=orient, fixed=fixed, lo=start, hi=p - 1, heightClass="full", construction=cur))
            cur, start = c, p
split = []
for w in walls:
    if w["construction"] != "solid":
        split.append(w)
        continue
    cur, start = None, w["lo"]
    for p in range(w["lo"], w["hi"] + 2):
        c = (None if p > w["hi"] else ("solidExterior" if is_exterior(w["orient"], w["fixed"], p, p) else "solid"))
        if c != cur:
            if cur is not None and p - 1 - start >= 4:
                split.append(dict(w, lo=start, hi=p - 1, construction=cur))
            cur, start = c, p
walls = split

# ---------------------------------------------------------------- half-height walls and thin panels
yd = YELLOW.copy()
for _ in range(4):
    yd = yd | np.roll(yd, 1, 0) | np.roll(yd, -1, 0) | np.roll(yd, 1, 1) | np.roll(yd, -1, 1)
half_mask = BLACK & ~yd
in_box = lambda x, y, b: b[0] <= x <= b[2] and b[1] <= y <= b[3]
SINDHAN_BOX, CONF_BOX = (1715, 708, 2059, 1222), (330, 916, 472, 1217)
for orient, fixed, lo, hi, th in bands(half_mask, 20):
    if th < 2 or th > 7:
        continue
    mx, my = ((lo + hi) / 2, fixed) if orient == "h" else (fixed, (lo + hi) / 2)
    if not near_department(mx, my):
        continue
    if th <= 3 and in_box(mx, my, SINDHAN_BOX):
        kind = "deskScreen"
    elif th <= 3 and in_box(mx, my, CONF_BOX):
        kind = "tableBackMarker"
    else:
        kind = "hubPanel"
    walls.append(dict(orient=orient, fixed=fixed, lo=lo, hi=hi, heightClass="half" if kind == "hubPanel" else "fixture",
                      construction=kind, drawnThickness=th))

wall_out = []
counters = {}
for w in walls:
    a = (w["lo"], w["fixed"]) if w["orient"] == "h" else (w["fixed"], w["lo"])
    b = (w["hi"], w["fixed"]) if w["orient"] == "h" else (w["fixed"], w["hi"])
    mid = ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)
    sp = space_at(*mid) or "boundary"
    key = w["construction"]
    counters[key] = counters.get(key, 0) + 1
    rec = dict(id=f"w.{key}.{counters[key]}", a=list(T(*a)), b=list(T(*b)), heightClass=w["heightClass"],
               construction=key, thicknessM=THICK.get(key), source="floorplan.png", status="traced")
    if key in ("deskScreen", "tableBackMarker"):
        rec.pop("thicknessM")
    wall_out.append(rec)

# ---------------------------------------------------------------- openings
DOORS = {  # id: (connects, standard width m or None = keep drawn)
    "D1": (["central-corridor", "outside"], 1.0, "emergencyExit"), "D2": (["central-corridor", "cohort-b"], 0.9, "door"),
    "D3": (["central-corridor", "cohort-a"], 0.9, "door"), "D4": (["central-corridor", "cohort-b"], 0.9, "door"),
    "D5": (["common-area", "cohort-a"], 0.9, "door"), "D6": (["common-area", "cohort-a"], 0.9, "door"),
    "D7": (["common-area", "cohort-b"], 0.9, "door"), "D8": (["common-area", "cohort-b"], 0.9, "door"),
    "D9": (["common-area", "cohort-b"], 0.9, "door"), "D10": (["annex-passage", "genai-head-cabin"], 0.9, "glassDoor"),
    "D11": (["annex-passage", "conference-room"], 0.9, "glassDoor"), "D12": (["common-area", "sindhanai-studio"], 1.5, "doubleDoor"),
    "D13": (["common-area", "outside"], None, "glassDoubleDoor"), "D14": (["network-ahc-passage", "network-room"], 0.9, "door"),
    "D15": (["network-ahc-passage", "ahc-room"], 0.9, "door"),
}
DOOR_POS = {  # drawn extents from the colour analysis: (x0,y0,x1,y1)
    "D1": (1038, 132, 1101, 132), "D2": (1135, 197, 1135, 265), "D3": (1004, 303, 1004, 376), "D4": (1135, 303, 1135, 377),
    "D5": (704, 706, 759, 706), "D6": (873, 707, 937, 707), "D7": (1196, 703, 1262, 703), "D8": (1387, 702, 1452, 702),
    "D9": (1530, 703, 1598, 703), "D10": (467, 726, 467, 772), "D11": (467, 939, 467, 1001), "D12": (1708, 734, 1708, 795),
    "D13": (1003, 877, 1138, 877), "D14": (1580, 936, 1580, 1004), "D15": (1619, 1064, 1685, 1064),
}
U = 50.0  # du per metre (working scale)
openings = []
for did, (conn, wm, kind) in DOORS.items():
    x0, y0, x1, y1 = DOOR_POS[did]
    (tx0, ty0), (tx1, ty1) = T(x0, y0), T(x1, y1)
    horiz = (x1 - x0) >= (y1 - y0)
    cx, cy = (tx0 + tx1) / 2, (ty0 + ty1) / 2
    width = (wm * U) if wm else ((tx1 - tx0) if horiz else (ty1 - ty0))
    a = [round(cx - width / 2, 1), cy] if horiz else [cx, round(cy - width / 2, 1)]
    b = [round(cx + width / 2, 1), cy] if horiz else [cx, round(cy + width / 2, 1)]
    o = dict(id=did, kind=kind, a=a, b=b, widthM=round(width / U, 2), widthSource="standard" if wm else "drawn",
             connects=conn, status="traced")
    if did == "D12":
        o["leaves"] = "double, unequal (photo)"
    if did == "D13":
        o["leaves"] = "double (drawn)"
    openings.append(o)

WINDOWS = {"W1": (464, 299, 467, 383), "W2": (1717, 300, 1720, 380), "W3": (1969, 702, 2054, 707), "W4": (366, 709, 429, 712),
           "W5": (326, 842, 329, 900), "W6": (325, 935, 328, 990), "W7": (2062, 869, 2066, 936), "W8": (2061, 960, 2065, 1028),
           "W9": (474, 1218, 551, 1222), "W10": (566, 1218, 641, 1222), "W11": (658, 130, 720, 135), "W12": (743, 130, 805, 135),
           "W13": (1350, 129, 1431, 136), "W14": (1459, 128, 1518, 135)}
for wid, (x0, y0, x1, y1) in WINDOWS.items():
    horiz = (x1 - x0) >= (y1 - y0)
    if horiz:
        a, b = T(x0, (y0 + y1) / 2), T(x1, (y0 + y1) / 2)
    else:
        a, b = T((x0 + x1) / 2, y0), T((x0 + x1) / 2, y1)
    # all windows are the same size (user, 2026-12-06): 1.4 m (mean of the drawn widths), centred on the drawn window
    WINDOW_W = 1.4 * U
    c = ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)
    if horiz:
        a, b = (round(c[0] - WINDOW_W / 2, 1), c[1]), (round(c[0] + WINDOW_W / 2, 1), c[1])
    else:
        a, b = (c[0], round(c[1] - WINDOW_W / 2, 1)), (c[0], round(c[1] + WINDOW_W / 2, 1))
    openings.append(dict(id=wid, kind="window", operable=False, a=list(a), b=list(b), widthM=1.4,
                         sizeSource="user: all windows the same size; 1.4 m = mean of drawn widths; centred on drawn position",
                         status="traced-position"))

# Door-frame lines: the plan draws black frame lines at most doors; traced as half walls they would block the doorway.
removed_frames = []
for did, (x0, y0, x1, y1) in DOOR_POS.items():
    (tx0, ty0), (tx1, ty1) = T(x0, y0), T(x1, y1)
    horiz = (x1 - x0) >= (y1 - y0)
    for w in list(wall_out):
        if w["construction"] != "hubPanel":
            continue
        (ax, ay), (bx, by) = w["a"], w["b"]
        if horiz and abs(ay - by) < 1 and abs(ay - ty0) <= 12:
            lo, hi, dlo, dhi = min(ax, bx), max(ax, bx), tx0, tx1
        elif not horiz and abs(ax - bx) < 1 and abs(ax - tx0) <= 12:
            lo, hi, dlo, dhi = min(ay, by), max(ay, by), ty0, ty1
        else:
            continue
        if min(hi, dhi) - max(lo, dlo) >= 0.5 * (hi - lo):
            wall_out.remove(w)
            removed_frames.append(f"{w['id']}@{did}")

# ---------------------------------------------------------------- pillars, rack
PILLARS = {"P1": (784, 712, 844, 752), "P2": (946, 712, 1003, 753), "P3": (1138, 708, 1191, 751), "P4": (1282, 708, 1340, 750)}
pillars = []
for pid, (x0, y0, x1, y1) in PILLARS.items():
    poly = [T(x0, y0), T(x1, y0), T(x1, y1), T(x0, y1)]
    pillars.append(dict(id=pid, polygon=[list(p) for p in poly], sizeSource="drawn (approximate)", status="traced"))

# All pillars the same size (user, 2026-12-06): use the mean drawn size. Each stays against the cohort wall (y 710).
# P2 and P3 stay flush with the corridor walls; P1 and P4 keep their centres.
pw = round(sum(p["polygon"][1][0] - p["polygon"][0][0] for p in pillars) / len(pillars), 1)
pd = round(sum(p["polygon"][2][1] - p["polygon"][1][1] for p in pillars) / len(pillars), 1)
for p in pillars:
    (x0, y0), (x1, _), (_, y1), _ = p["polygon"]
    if p["id"] == "P2":
        nx1 = x1; nx0 = nx1 - pw
    elif p["id"] == "P3":
        nx0 = x0; nx1 = nx0 + pw
    else:
        c = (x0 + x1) / 2; nx0, nx1 = c - pw / 2, c + pw / 2
    ny0 = y0; ny1 = ny0 + pd
    p["polygon"] = [[round(nx0, 1), ny0], [round(nx1, 1), ny0], [round(nx1, 1), round(ny1, 1)], [round(nx0, 1), round(ny1, 1)]]
    p.update(widthM=round(pw / U, 2), depthM=round(pd / U, 2), sizeSource="mean of the four drawn pillars; all the same size (user)")

# ---------------------------------------------------------------- tables (indigo outlines)
fixtures = []
tables = components(INDIGO, minpx=20)
for i, c in enumerate(tables, 1):
    cx, cy = (c["x0"] + c["x1"]) / 2, (c["y0"] + c["y1"]) / 2
    sp = space_at(cx, cy) or space_at(c["x0"] + 2, c["y0"] + 2) or "unassigned"
    sub =np.zeros((c["y1"] - c["y0"] + 1, c["x1"] - c["x0"] + 1), bool)
    sub[c["pts"][:, 0] - c["y0"], c["pts"][:, 1] - c["x0"]] = True
    seg_list = []
    for orient, fixed, lo, hi, th in bands(sub, 4):
        if orient == "h":
            a, b = (lo + c["x0"], fixed + c["y0"]), (hi + c["x0"], fixed + c["y0"])
        else:
            a, b = (fixed + c["x0"], lo + c["y0"]), (fixed + c["x0"], hi + c["y0"])
        seg_list.append([list(T(*a)), list(T(*b))])
    kind = "hubTable"
    if sp == "sindhanai-studio":
        kind = "benchDesk"
    if sp == "conference-room" and (c["y1"] - c["y0"]) > 120:
        kind = "conferenceTable"
    rec = dict(id=f"t.{sp}.{i}", kind=kind, space=sp, outlineSegmentsAsDrawn=seg_list,
               bbox=[*T(c["x0"], c["y0"]), *T(c["x1"], c["y1"])],
               depthM=None if kind == "conferenceTable" else 0.6,
               depthNormalisation="pending: drawn ≈0.4 m, to be normalised to 0.6 m from the attached wall/screen",
               status="traced")
    if kind == "conferenceTable":
        rec["shape"] = "racetrack (rounded rectangle)"
        rec.pop("depthNormalisation")
    if kind == "benchDesk":
        rec["screenEdge"] = "top (drawing) — faces display B4"
        rec["freeStanding"] = True
    fixtures.append(rec)

# ---------------------------------------------------------------- user-directed corrections (2026-12-06)
def find_wall(pred):
    hits = [w for w in wall_out if pred(w)]
    assert len(hits) == 1, f"expected one wall, found {len(hits)}"
    return hits[0]


def find_table(pred):
    hits = [f for f in fixtures if f.get("kind") == "hubTable" and pred(f)]
    assert len(hits) == 1, f"expected one table, found {len(hits)}"
    return hits[0]


CORRECTIONS = []

# (1) Common-area entrance row: all four tables are the same size; the right three are drawn correctly.
#     The left table copies the first right-hand table's shape, and its right-hand stub moves out to match the bay width.
row = find_table(lambda f: f["space"] == "common-area" and f["bbox"][0] > 1100)
left = find_table(lambda f: f["space"] == "common-area" and f["bbox"][0] < 900)
BAY_L, BAY_R = 1178, 1312  # template bay between stubs (drawn)
dx = 885 - BAY_L
tmpl = []
for a, b in row["outlineSegmentsAsDrawn"]:
    lo, hi = min(a[0], b[0]), max(a[0], b[0])
    if hi < BAY_L or lo > BAY_R:
        continue
    if a[1] == b[1]:  # horizontal: clip to the bay
        tmpl.append([[max(lo, BAY_L) + dx, a[1]], [min(hi, BAY_R) + dx, b[1]]])
    else:
        tmpl.append([[a[0] + dx, a[1]], [b[0] + dx, b[1]]])
left["outlineSegmentsAsDrawn"] = tmpl
left["bbox"] = [885, min(min(a[1], b[1]) for a, b in tmpl), BAY_R + dx, max(max(a[1], b[1]) for a, b in tmpl)]
left["correction"] = "user: same size as the three right-hand entrance-row tables; shape copied from the first of them"
stub = find_wall(lambda w: w["construction"] == "hubPanel" and w["a"][0] == w["b"][0] == 987.0)
stub["a"][0] = stub["b"][0] = float(BAY_R + dx)
stub["correction"] = "moved from x 987 so the left bay matches the others"
CORRECTIONS.append(f"Entrance-row left table resized to match the right three; its right stub moved x 987 -> {BAY_R + dx}")

# (2) Cohort C right-hand column (user): the top bay is correct once its arm and half wall were lengthened.
#     The middle and bottom half walls line up with it, so all three hub entrances align: each runs straight
#     from x 827 to Cohort C's outer edge (x 885). The table arms attached to them end at the same line (x 828).
HUB_X0, HUB_X1, ARM_X = 827.0, 885.0, 828.0
for y in (825.0, 936.0, 1077.0):
    w = find_wall(lambda w: w["construction"] == "hubPanel" and w["a"][1] == w["b"][1] == y and 815 <= min(w["a"][0], w["b"][0]) <= 845)
    w["a"], w["b"] = [HUB_X0, y], [HUB_X1, y]
    w["correction"] = "aligned with the other hub walls in Cohort C's right-hand column, x 827-885 (user)"
for f in fixtures:
    if f.get("kind") == "hubTable" and f["space"] == "cohort-c" and f["bbox"][2] >= 860:
        moved = False
        for seg in f["outlineSegmentsAsDrawn"]:
            for pt in seg:
                if 820 <= pt[0] <= 842:
                    pt[0] = ARM_X
                    moved = True
        if moved:
            f["bbox"][0] = min(f["bbox"][0], ARM_X)
            f["correction"] = "arm ends aligned to x 828 with the right-hand column's hub walls (user)"
CORRECTIONS.append("Cohort C right-hand column: half walls at y 825, 936, 1077 aligned to x 827-885; attached table arms end at x 828")

# (2b) SindhanAI Studio bench desks, rebuilt from photo analysis (2026-12-06).
#      Photos: each bench seats 4 on two 2-seat modules, with a privacy screen on the front edge (facing B4).
#      Plan: 6 rows x 2 columns (user confirms 6 rows); benches set against the side walls; centre aisle.
BENCH_LEN_M, BENCH_DEPTH_M, WALL_GAP_M = 2.4, 0.6, 0.1   # 2 x 1.2 m modules; standard 0.6 m depth
CORNER_STUB = 0.15 * U  # small wall at the D9/D12 corner (user): west of D12, north of D9
ROW_FRONT_Y, ROWS = 780.0 + CORNER_STUB + 1, 6            # first row just past D12's east leaf (user's door rule)
ROW_PITCH = round((1152.0 - 780.0) / (ROWS - 1), 1)       # equalised from the drawn screen lines (~1.49 m)
S_X0, S_X1 = 1715.0, 2059.0
cols = {"left": (S_X0 + WALL_GAP_M * U, S_X0 + (WALL_GAP_M + BENCH_LEN_M) * U),
        "right": (S_X1 - (WALL_GAP_M + BENCH_LEN_M) * U, S_X1 - WALL_GAP_M * U)}
benches = sorted([f for f in fixtures if f.get("kind") == "benchDesk"], key=lambda f: (f["bbox"][1], f["bbox"][0]))
screens = sorted([w for w in wall_out if w["construction"] == "deskScreen"], key=lambda w: (w["a"][1], w["a"][0]))
assert len(benches) == 12 and len(screens) == 12, (len(benches), len(screens))
for i, (f, w) in enumerate(zip(benches, screens)):
    row, side = i // 2, ("left" if f["bbox"][0] < 1890 else "right")
    x0, x1 = cols[side]
    y0 = round(ROW_FRONT_Y + row * ROW_PITCH, 1)
    y1 = round(y0 + BENCH_DEPTH_M * U, 1)
    f["outlineSegments"] = [[[x0, y0], [x1, y0]], [[x1, y0], [x1, y1]], [[x1, y1], [x0, y1]], [[x0, y1], [x0, y0]]]
    f["bbox"] = [x0, y0, x1, y1]
    f.update(id=f"t.sindhanai-studio.r{row + 1}{side[0]}", row=row + 1, column=side, seats=4, modules=2,
             lengthM=BENCH_LEN_M, depthM=BENCH_DEPTH_M, screenHeightAboveTopM=0.35,
             sizeSource="photo analysis: 4 seats on two 2-seat modules; standard 1.2 x 0.6 m module",
             status="photo-estimated")
    f.pop("screenEdge", None)
    w["a"], w["b"] = [x0, y0], [x1, y0]
    w["note"] = "privacy screen on the bench's front edge, facing B4"
CORRECTIONS.append(f"SindhanAI benches rebuilt: 6 rows x 2, each {BENCH_LEN_M} x {BENCH_DEPTH_M} m, "
                   f"row pitch {ROW_PITCH / U:.2f} m, {WALL_GAP_M} m from side walls (photo analysis)")

# (2c) Main entrance D13 centred in the entrance glass wall between Cohort C (x 885) and the Network Room (x 1245) (user).
#      Width standardised to 1.8 m (2 x 0.9 m leaves): the drawn 2.7 m would overlap the entrance-row table bay ending at x 1019.
ENT_X0, ENT_X1, D13_W = 885.0, 1245.0, 3.0 * U  # double glass door, two 1.5 m leaves (user)
d13 = next(o for o in openings if o["id"] == "D13")
HUB_LEFT_END, HUB_RIGHT_START = 1019.0, 1178.0  # entrance-row table bays either side of the door
c13 = (HUB_LEFT_END + HUB_RIGHT_START) / 2  # centred in the open stretch between the hubs (user), clear glass either side
d13["a"], d13["b"] = [c13 - D13_W / 2, 880.0], [c13 + D13_W / 2, 880.0]
d13.update(widthM=3.0, widthSource="user: double glass door, two 1.5 m leaves",
           leaves=[{"side": "south", "widthM": 1.5, "hinge": "south end"}, {"side": "north", "widthM": 1.5, "hinge": "north end"}],
           note="centred between the entrance-row hubs, with clear glass on both sides (user)")
wall_out[:] = [w for w in wall_out if not (w["construction"] == "hubPanel" and w["a"][1] == w["b"][1] and 865 <= w["a"][1] <= 878
                                            and min(w["a"][0], w["b"][0]) > 990)]  # drawn door frame line, not a wall
# the plan's wall line under the originally drawn door position is not a wall: only the two glass panes and the door remain
wall_out[:] = [w for w in wall_out if not (w["construction"] not in ("glazedFull", "hubPanel")
                                           and abs(w["a"][1] - 880) < 3 and abs(w["b"][1] - 880) < 3
                                           and ENT_X0 + 5 < min(w["a"][0], w["b"][0]) and max(w["a"][0], w["b"][0]) < ENT_X1 - 5)]
glass = [w for w in wall_out if w["construction"] == "glazedFull"]
assert len(glass) == 2, len(glass)
glass.sort(key=lambda w: min(w["a"][0], w["b"][0]))
glass[0]["a"], glass[0]["b"] = [ENT_X0, 880.0], [d13["a"][0], 880.0]
glass[1]["a"], glass[1]["b"] = [d13["b"][0], 880.0], [ENT_X1, 880.0]
CORRECTIONS.append(f"Main entrance D13 centred between the entrance-row hubs: x {d13['a'][0]}-{d13['b'][0]} (1.8 m)")

# (2d) SindhanAI double door D12 (user): opens inward; west leaf larger, east leaf about 0.5 m.
#      At 90 degrees the east leaf lies along the first bench's front line and clears it; past about 100 degrees it would hit the bench.
d12 = next(o for o in openings if o["id"] == "D12")
D12_W = 1.4 * U  # 0.9 m west leaf + 0.5 m east leaf (east leaf from the user; west leaf assumed standard)
east_end = ROW_FRONT_Y - 1  # hinge of the east leaf just before the first bench's front line
d12["a"], d12["b"] = [d12["a"][0], east_end - D12_W], [d12["b"][0], east_end]
d12.update(widthM=1.4, widthSource="user: east leaf about 0.5 m; west leaf 0.9 m assumed",
           leaves=[{"side": "west", "widthM": 0.9, "hinge": "west end"}, {"side": "east", "widthM": 0.5, "hinge": "east end"}],
           swing="inward (into SindhanAI Studio), 90 degrees", note="east leaf clears the first bench at 90 degrees, hits it past about 100 degrees (user)")
CORRECTIONS.append(f"SindhanAI door D12: 1.4 m double door, opens inward, y {d12['a'][1]}-{d12['b'][1]}")

# (3) Equal hub widths (user, 2026-12-06): the drawn grid spacing was wrong. Divide each grid equally.
#     The geometry inside each hub (hub walls, tables, door centres) is remapped piecewise-linearly with its hub.
def piecewise(v, old, new):
    for i in range(len(old) - 1):
        if old[i] - 2 <= v <= old[i + 1] + 2:
            t = (v - old[i]) / (old[i + 1] - old[i])
            return round(new[i] + t * (new[i + 1] - new[i]), 1)
    return v


def equal_split(lo, hi, n):
    return [round(lo + (hi - lo) * k / n, 1) for k in range(n + 1)]


A0, A1 = T(470, 300)[0], T(1001, 300)[0]
B0, B1 = T(1139, 300)[0], T(1715, 300)[0]
GRIDS = [  # (name, axis remapped, region x-range, region y-range, old divisions)
    ("Cohort A bottom grid", "x", (A0, A1), (390, 712), [A0, 609.7, 829.1, A1]),
    ("Cohort B bottom grid", "x", (B0, B1), (386, 712), [B0, 1330.6, 1526.2, B1]),
    ("Cohort C", "y", (546, 888), (820, 1217), [825.0, 936.0, 1077.0, 1217.0]),
]
for name, axis, (x0, x1), (y0, y1), old in GRIDS:
    new = equal_split(old[0], old[-1], len(old) - 1)
    k = 0 if axis == "x" else 1

    def inside_region(pt):
        return x0 - 3 <= pt[0] <= x1 + 3 and y0 <= pt[1] <= y1

    def move(pt):
        if inside_region(pt):
            pt[k] = piecewise(pt[k], old, new)

    for w in wall_out:
        if w["construction"] == "hubPanel" and inside_region(w["a"]) and inside_region(w["b"]):
            move(w["a"]); move(w["b"])
            if w["a"][k] == w["b"][k] or abs(w["a"][k] - w["b"][k]) < 1:  # a divider: snap onto the nearest new division
                for d in new[1:-1]:
                    if abs(w["a"][k] - d) <= 6:
                        w["a"][k] = w["b"][k] = d
    for f in fixtures:
        if f.get("kind") == "hubTable":
            pts = [pt for seg in f["outlineSegmentsAsDrawn"] for pt in seg]
            if pts and all(inside_region(pt) for pt in pts):
                for pt in pts:
                    move(pt)
                xs = [pt[0] for pt in pts]; ys = [pt[1] for pt in pts]
                f["bbox"] = [min(xs), min(ys), max(xs), max(ys)]
    for o in openings:
        if o["kind"] != "window":
            c = [(o["a"][0] + o["b"][0]) / 2, (o["a"][1] + o["b"][1]) / 2]
            if inside_region(c):
                d = piecewise(c[k], old, new) - c[k]
                o["a"][k] = round(o["a"][k] + d, 1); o["b"][k] = round(o["b"][k] + d, 1)
                o["note"] = f"moved with its hub ({name} equalised)"
    CORRECTIONS.append(f"{name}: hub divisions {old} -> {new} (equal widths, user)")

# ---------------------------------------------------------------- table depth normalisation
# The drawn indigo line is the table's FRONT edge; the panel/wall behind it is the back.
# User (2026-12-06): every table has the same depth, at least 0.5 m from the wall. Working value 0.6 m.
TABLE_DEPTH_DU = 0.6 * U
REACH = 30  # a front edge has a wall 17-22 du behind it; arm end caps (~45 du) must not be moved


def nearest_parallel_wall(orient, fixed, lo, hi):
    best = None
    for w in wall_out:
        (ax, ay), (bx, by) = w["a"], w["b"]
        if orient == "h" and abs(ay - by) < 1:
            wf, wlo, whi = ay, min(ax, bx), max(ax, bx)
        elif orient == "v" and abs(ax - bx) < 1:
            wf, wlo, whi = ax, min(ay, by), max(ay, by)
        else:
            continue
        overlap = min(hi, whi) - max(lo, wlo)
        d = fixed - wf
        if overlap > 0.5 * (hi - lo) and 3 < abs(d) <= REACH and (best is None or abs(d) < abs(best)):
            best = d
    return best


for f in fixtures:
    if f.get("kind") != "hubTable":  # free-standing SindhanAI bench desks keep their drawn size
        continue
    moves = {"h": {}, "v": {}}
    for a, b in f["outlineSegmentsAsDrawn"]:
        orient = "h" if abs(a[1] - b[1]) < 1 else ("v" if abs(a[0] - b[0]) < 1 else None)
        if orient is None:
            continue
        fixed = a[1] if orient == "h" else a[0]
        lo, hi = sorted((a[0], b[0]) if orient == "h" else (a[1], b[1]))
        if hi - lo < 8:
            continue
        d = nearest_parallel_wall(orient, fixed, lo, hi)
        if d is not None:
            moves[orient][fixed] = fixed - d + math.copysign(TABLE_DEPTH_DU, d)

    def remap(v, table):
        for old, new in table.items():
            if abs(v - old) <= 3:
                return round(new, 1)
        return v

    norm = []
    for a, b in f["outlineSegmentsAsDrawn"]:
        norm.append([[remap(a[0], moves["v"]), remap(a[1], moves["h"])], [remap(b[0], moves["v"]), remap(b[1], moves["h"])]])
    f["outlineSegments"] = norm
    f["frontEdgesNormalised"] = sum(len(m) for m in moves.values())
    f["depthM"] = 0.6
    f["depthSource"] = "user: all tables same depth, >= 0.5 m from wall; 0.6 m working value"
    f.pop("depthNormalisation", None)

# GenAI Head Cabin desk and Alcove J-table: same 0.6 m table width as all hub tables (user, 2026-12-06).
TW = TABLE_DEPTH_DU
gen = find_table(lambda f: f["space"] == "genai-head-cabin")
gx0, gy0, gx1, gy1 = 400.0, 753.0, 428.0, 829.0                       # drawn: perpendicular to the cabin/alcove wall (y 829)
gc = (gx0 + gx1) / 2
gen["outlineSegments"] = [[[gc - TW / 2, gy0], [gc + TW / 2, gy0]], [[gc - TW / 2, gy0], [gc - TW / 2, gy1]],
                          [[gc + TW / 2, gy0], [gc + TW / 2, gy1]]]
gen.update(depthM=0.6, depthSource="user: same 0.6 m table width; centred on the drawn desk", frontEdgesNormalised=1)
alc = find_table(lambda f: f["space"] == "alcove")
ARM_OUT, ARM_END = 439.0, 892.0                                        # right arm: outer edge and end as drawn
top_front, left_front = 829.0 + TW, 330.0 + TW                         # runs along the y 829 wall and the outer x 330 wall
alc["outlineSegments"] = [[[left_front, top_front], [ARM_OUT - TW, top_front]],
                          [[ARM_OUT - TW, top_front], [ARM_OUT - TW, ARM_END]],
                          [[ARM_OUT - TW, ARM_END], [ARM_OUT, ARM_END]],
                          [[ARM_OUT, 829.0], [ARM_OUT, ARM_END]],
                          [[left_front, top_front], [left_front, 912.0]]]
alc.update(depthM=0.6, depthSource="user: same 0.6 m table width; J-table, free arm widened from its outer edge", frontEdgesNormalised=3)
CORRECTIONS.append("GenAI Head Cabin desk and Alcove J-table set to 0.6 m table width (user)")

fixtures.append(dict(id="NR1", kind="networkRack", space="network-room",
                     polygon=[[1323, 934], [1409, 934], [1409, 1010], [1323, 1010]], sizeSource="drawn (approximate)", status="traced"))

# ---------------------------------------------------------------- devices and daises
devices = []
DISPLAYS = {"B1": ((926, 137), (1000, 174), "cohort-a", "into bay (diagonal)"),
            "B2": ((1214, 137), (1137, 172), "cohort-b", "into pod (diagonal)"),
            "B3": ((571, 711), (695, 711), "common-area", "toward Cohort C"),
            "B4": ((1837, 710), (1962, 710), "sindhanai-studio", "into studio"),
            "B5": ((367, 918), (437, 918), "conference-room", "into room")}
# Drawn display lengths are not to scale (user, 2026-12-06). Use BenQ's published size, centred on the drawn mark.
# Sizes per display (user, 2026-12-06): B1-B3 75 in, B4-B5 65 in; dimensions from BenQ's RP04-series published specs.
BENQ75 = dict(model="BenQ 75 in (RP7504-class; exact model not confirmed)", widthM=1.7094, heightM=1.0608, depthM=0.1177,
              source="BenQ RP7504 specifications (benq.com), 1709.4 x 1060.8 x 117.7 mm")
BENQ65 = dict(model="BenQ 65 in (RP6504-class; exact model not confirmed)", widthM=1.4884, heightM=0.9376, depthM=0.1177,
              source="BenQ RP04-series product overview (benq.com), 1488.4 x 937.6 x 117.7 mm")
CEILING_M, CEILING_GAP_M = 2.44, 0.05
# Mounting (user): B1-B3 top a few cm below the ceiling (bottom about one CPU cabinet above the table);
# B4 (SindhanAI) and B5 (Conference) in the middle of their wall.
DISP_EDGE = {}
for did, (p, q, sp, facing) in DISPLAYS.items():
    a0, b0 = T(*p), T(*q)
    L = math.dist(a0, b0)
    ux, uy = (b0[0] - a0[0]) / L, (b0[1] - a0[1]) / L
    cx, cy = (a0[0] + b0[0]) / 2, (a0[1] + b0[1]) / 2
    BENQ = BENQ75 if did in ("B1", "B2", "B3") else BENQ65
    half = BENQ["widthM"] * U / 2
    a = [round(cx - ux * half, 1), round(cy - uy * half, 1)]
    b = [round(cx + ux * half, 1), round(cy + uy * half, 1)]
    # The display must not protrude out of its wall(s) (user): it sits on the room-side wall face.
    OUTER_FACE_Y = 138 + THICK["solidExterior"] * U / 2
    if did in ("B1", "B2"):  # diagonal across a corner: both ends touch the inner faces, drawn angle kept
        corr_x = T(1001, 300)[0] - THICK["glazedClear"] * U / 2 if did == "B1" else T(1139, 300)[0] + THICK["glazedClear"] * U / 2
        span_x, span_y = abs(ux) * 2 * half, abs(uy) * 2 * half
        top_x = corr_x - span_x if did == "B1" else corr_x + span_x
        a, b = [round(top_x, 1), round(OUTER_FACE_Y, 1)], [round(corr_x, 1), round(OUTER_FACE_Y + span_y, 1)]
    else:  # flat on a wall: move from the wall's centre line onto the face on the room side (+y in all three cases)
        host_t = {"B3": THICK["glazedClear"], "B4": THICK["solidExterior"], "B5": THICK["glazedStriped"]}[did]
        wall_y = {"B3": 710.0, "B4": 710.0, "B5": 916.0}[did]
        a[1] = b[1] = round(wall_y + host_t * U / 2, 1)
    DISP_EDGE[did] = (a, b)
    d = dict(id=did, kind="wallDisplay", space=sp, a=a, b=b, widthM=BENQ["widthM"], heightM=BENQ["heightM"],
             depthM=BENQ["depthM"], model=BENQ["model"], sizeSource=BENQ["source"],
             drawnWidthM=round(L / U, 2), positionSource="centre of drawn mark",
             facing=facing, status="traced-position, user-stated size class")
    if did in ("B1", "B2", "B3"):
        d.update(mountBottomM=round(CEILING_M - CEILING_GAP_M - BENQ["heightM"], 2), mountTopM=CEILING_M - CEILING_GAP_M,
                 mountSource="user: top a few cm below the ceiling (5 cm used); bottom about one CPU cabinet above the table")
    else:
        d.update(mountBottomM=round(CEILING_M / 2 - BENQ["heightM"] / 2, 2), mountTopM=round(CEILING_M / 2 + BENQ["heightM"] / 2, 2),
                 mountSource="user: in the middle of the wall (vertically and horizontally)")
    if did == "B3":
        d.update(role="AD NEXUS screen", note="We are in here")
    devices.append(d)
devices.append(dict(id="R1", kind="rtxWorkstation", space="conference-room", a=[347.5, 1128], b=[347.5, 1201], status="traced"))


DAIS_WIDTH_M, DAIS_DEPTH_M = 2.5, 1.5  # user, 2026-12-06


def dais(p, q, inward, depth_du=DAIS_DEPTH_M * U, width_du=DAIS_WIDTH_M * U):
    (ax, ay), (bx, by) = p, q
    L = math.dist(p, q)
    margin_du = (width_du - L) / 2  # centred on the display
    ux, uy = (bx - ax) / L, (by - ay) / L
    ax, ay, bx, by = ax - ux * margin_du, ay - uy * margin_du, bx + ux * margin_du, by + uy * margin_du
    nx, ny = -uy, ux
    if nx * inward[0] + ny * inward[1] < 0:
        nx, ny = -nx, -ny
    return [[round(ax, 1), round(ay, 1)], [round(bx, 1), round(by, 1)],
            [round(bx + nx * depth_du, 1), round(by + ny * depth_du, 1)], [round(ax + nx * depth_du, 1), round(ay + ny * depth_du, 1)]]


def clip(poly, x0, y0, x1, y1):
    def cut(pts, inside_fn, inter):
        out = []
        for i in range(len(pts)):
            P, Q = pts[i - 1], pts[i]
            if inside_fn(Q):
                if not inside_fn(P):
                    out.append(inter(P, Q))
                out.append(Q)
            elif inside_fn(P):
                out.append(inter(P, Q))
        return out
    def ix(xc):
        return lambda P, Q: [xc, P[1] + (Q[1] - P[1]) * (xc - P[0]) / (Q[0] - P[0])]
    def iy(yc):
        return lambda P, Q: [P[0] + (Q[0] - P[0]) * (yc - P[1]) / (Q[1] - P[1]), yc]
    pts = poly
    pts = cut(pts, lambda P: P[0] >= x0, ix(x0)); pts = cut(pts, lambda P: P[0] <= x1, ix(x1))
    pts = cut(pts, lambda P: P[1] >= y0, iy(y0)); pts = cut(pts, lambda P: P[1] <= y1, iy(y1))
    return [[round(a, 1), round(b, 1)] for a, b in pts]


b1a, b1b = DISP_EDGE["B1"]
b3a, b3b = DISP_EDGE["B3"]
fixtures.append(dict(id="DAIS.B1", kind="dais", space="cohort-a", display="B1", polygon=clip(dais(b1a, b1b, (-1, 1)), 470 + THICK['solidExterior'] * U / 2, 138 + THICK['solidExterior'] * U / 2, T(1001, 300)[0] - THICK['glazedClear'] * U / 2, 710 - THICK['glazedClear'] * U / 2),
                     heightM=0.15, widthM=DAIS_WIDTH_M, depthM=DAIS_DEPTH_M, note="trimmed where it meets the corner walls; sits partly under the adjoining table run (user)", status="user-described"))
fixtures.append(dict(id="DAIS.B3", kind="dais", space="common-area", display="B3", polygon=dais(b3a, b3b, (0, 1)),
                     heightM=0.15, widthM=DAIS_WIDTH_M, depthM=DAIS_DEPTH_M, status="user-described"))

# ---------------------------------------------------------------- spaces out
spaces = []
for sid, (label, kind, poly, cohort) in SPACES.items():
    spaces.append(dict(id=sid, label=label, kind=kind, selectable=(kind == "room"),
                       polygon=[list(T(x, y, cohort)) for x, y in poly], status="traced"))

# ---------------------------------------------------------------- (4) symmetry correction (user, 2026-12-06)
# The drawing made SindhanAI Studio protrude. Its south wall (plan x) moves to D9's north (right) edge.
# The studio shifts as a whole; the Network Room, the AHC Room and the passage between them shorten by the same amount;
# the entrance-row hubs (all the same size) shrink to fit in front of the shorter Network Room.
OLD_STUDIO_X = 1715.0
d9 = next(o for o in openings if o["id"] == "D9")
NEW_STUDIO_X = max(d9["a"][0], d9["b"][0])
PASSAGE_W = 551.0 - 472.0  # same width as the passage between the Conference Room and Cohort C (user)
DELTA_NET = round(1584.0 - (NEW_STUDIO_X - PASSAGE_W), 1)
DELTA = round(OLD_STUDIO_X - NEW_STUDIO_X, 1)


def east_shift(pt, cohort_wall=False):
    x, y = pt
    studio = x >= 1700 and y >= 700 and not cohort_wall
    block = 1440 <= x < 1600 and y >= 879       # Network Room's north wall line and door D14
    if studio:
        pt[0] = round(x - DELTA, 1)
    elif block:
        pt[0] = round(x - DELTA_NET, 1)


# entrance-row hubs first (before the shift): 4 equal bays; the right three fill the Network Room's new front
NET_RIGHT_NEW = 1584.0 - DELTA_NET
BAY = round((NET_RIGHT_NEW - 1178.0) / 3, 1)
old_stubs = [1019.0, 1178.0, 1312.0, 1449.0, 1584.0]
new_stubs = [885.0 + BAY, 1178.0, 1178.0 + BAY, 1178.0 + 2 * BAY, NET_RIGHT_NEW]
for w in wall_out:
    if w["construction"] == "hubPanel" and w["a"][0] == w["b"][0] and 815 <= min(w["a"][1], w["b"][1]) <= 830:
        for o_, n_ in zip(old_stubs, new_stubs):
            if abs(w["a"][0] - o_) < 2:
                w["a"][0] = w["b"][0] = round(n_, 1)
ARM, Y_TOP, Y_MID = TABLE_DEPTH_DU, 827.0, 880.0 - TABLE_DEPTH_DU
row_tables = [f for f in fixtures if f.get("kind") == "hubTable" and f["space"] == "common-area"]
bays = [(885.0, 885.0 + BAY)] + [(1178.0 + k * BAY, 1178.0 + (k + 1) * BAY) for k in range(3)]
segs = []
for b0, b1 in bays:
    segs.append([[[b0, Y_TOP], [b0 + ARM, Y_TOP]], [[b0 + ARM, Y_TOP], [b0 + ARM, Y_MID]], [[b0 + ARM, Y_MID], [b1 - ARM, Y_MID]],
                 [[b1 - ARM, Y_MID], [b1 - ARM, Y_TOP]], [[b1 - ARM, Y_TOP], [b1, Y_TOP]]])
for f in row_tables:
    fixtures.remove(f)
for i, (sg, (b0, b1)) in enumerate(zip(segs, bays), 1):
    fixtures.append(dict(id=f"t.common-area.entrance{i}", kind="hubTable", space="common-area", outlineSegments=sg,
                         outlineSegmentsAsDrawn=[], bbox=[b0, Y_TOP, b1, 880.0], depthM=0.6,
                         bayWidthM=round(BAY / U, 2), status="traced-corrected",
                         correction="entrance-row hubs equal size, shortened with the Network Room (user)"))

# shift the studio and shorten the Network/AHC block
for w in wall_out:
    cohort_wall = min(w["a"][1], w["b"][1]) < 700
    east_shift(w["a"], cohort_wall); east_shift(w["b"], cohort_wall)
# the studio's top wall west of the old corner now borders Cohort B: interior solid, not exterior
for w in list(wall_out):
    if w["construction"] == "solidExterior" and abs(w["a"][1] - w["b"][1]) < 3 and 700 <= w["a"][1] <= 712             and min(w["a"][0], w["b"][0]) < OLD_STUDIO_X < max(w["a"][0], w["b"][0]):
        lo, hi = sorted([w["a"], w["b"]], key=lambda q: q[0])
        wall_out.remove(w)
        wall_out.append(dict(w, id=w["id"] + "a", a=[lo[0], 710.0], b=[OLD_STUDIO_X, 710.0], construction="solid", thicknessM=THICK["solid"],
                             note="SindhanAI Studio / Cohort B shared wall after the symmetry correction"))
        wall_out.append(dict(w, id=w["id"] + "b", a=[OLD_STUDIO_X, hi[1]], b=hi))
for o in openings:
    c = [(o["a"][0] + o["b"][0]) / 2, (o["a"][1] + o["b"][1]) / 2]
    probe = c[:]
    east_shift(probe)
    if probe[0] != c[0]:
        sh = c[0] - probe[0]
        o["a"][0] = round(o["a"][0] - sh, 1); o["b"][0] = round(o["b"][0] - sh, 1)
d14 = next(o for o in openings if o["id"] == "D14")
d14["a"][0] = d14["b"][0] = NET_RIGHT_NEW  # on the Network Room's north wall
for f in fixtures:
    if f.get("space") == "sindhanai-studio":
        for key in ("outlineSegments", "outlineSegmentsAsDrawn"):
            for seg in f.get(key, []):
                for pt in seg:
                    pt[0] = round(pt[0] - DELTA, 1)
        f["bbox"] = [f["bbox"][0] - DELTA, f["bbox"][1], f["bbox"][2] - DELTA, f["bbox"][3]]
for d in devices:
    if d["space"] == "sindhanai-studio":
        d["a"][0] = round(d["a"][0] - DELTA, 1); d["b"][0] = round(d["b"][0] - DELTA, 1)

d12["a"][0] = d12["b"][0] = NEW_STUDIO_X  # D12 sits on the studio's south wall
for did, (w0, w1) in (("B4", (NEW_STUDIO_X, 2059 - DELTA)), ("B5", (330.0, 470.0))):   # middle of the wall (user)
    dv = next(d for d in devices if d["id"] == did)
    half = abs(dv["b"][0] - dv["a"][0]) / 2
    cmid = (w0 + w1) / 2
    dv["a"][0], dv["b"][0] = round(cmid - half, 1), round(cmid + half, 1)
    dv["positionSource"] = "centred on its wall (user)"
# corner stub: D9 moves south (plan -x) by the stub length; D12 already starts CORNER_STUB below the corner
d9["a"][0] = round(d9["a"][0] - CORNER_STUB, 1); d9["b"][0] = round(d9["b"][0] - CORNER_STUB, 1)
d9["note"] = "small solid wall between D9 and the corner with D12 (user)"
for w in wall_out:
    if w["construction"] == "glazedClear" and abs(w["a"][1] - 710) < 1 and abs(w["b"][1] - 710) < 1 and max(w["a"][0], w["b"][0]) == NEW_STUDIO_X:
        if w["a"][0] > w["b"][0]: w["a"][0] = max(d9["a"][0], d9["b"][0])
        else: w["b"][0] = max(d9["a"][0], d9["b"][0])
wall_out.append(dict(id="w.solid.cornerStub", a=[max(d9["a"][0], d9["b"][0]), 710.0], b=[NEW_STUDIO_X, 710.0], heightClass="full",
                     construction="solid", thicknessM=THICK["solid"], source="user", status="user-described",
                     note="small wall dividing D9 and D12 at the Cohort B / SindhanAI corner"))
# D15 (AHC Room door) centred in the narrower passage's south wall
d15 = next(o for o in openings if o["id"] == "D15")
pc = (NET_RIGHT_NEW + NEW_STUDIO_X) / 2
hw = abs(d15["b"][0] - d15["a"][0]) / 2
d15["a"][0], d15["b"][0] = round(pc - hw, 1), round(pc + hw, 1)

# main entrance re-centred between the (smaller) hubs; clear glass either side
c13 = (885.0 + BAY + 1178.0) / 2
d13["a"], d13["b"] = [c13 - D13_W / 2, 880.0], [c13 + D13_W / 2, 880.0]
glass[0]["b"] = [d13["a"][0], 880.0]
glass[1]["a"] = [d13["b"][0], 880.0]

S2 = NEW_STUDIO_X
SPACES["common-area"] = ("Central shared circulation area", "circulation",
                         [(551, 711), (S2, 711), (S2, 880), (885, 880), (885, 825), (551, 825)], False)
SPACES["network-room"] = ("Network Room", "room", [(1245, 880), (NET_RIGHT_NEW, 880), (NET_RIGHT_NEW, 1058), (1245, 1058)], False)
SPACES["ahc-room"] = ("AHC Room", "room", [(1245, 1058), (S2, 1058), (S2, 1222), (1245, 1222)], False)
SPACES["network-ahc-passage"] = ("Network/AHC passage", "circulation", [(NET_RIGHT_NEW, 880), (S2, 880), (S2, 1058), (NET_RIGHT_NEW, 1058)], False)
SPACES["sindhanai-studio"] = ("SindhanAI Studio", "room", [(S2, 710), (2059 - DELTA, 710), (2059 - DELTA, 1222), (S2, 1222)], False)
spaces = []
for sid, (label, kind, poly, cohort) in SPACES.items():
    spaces.append(dict(id=sid, label=label, kind=kind, selectable=(kind == "room"),
                       polygon=[list(T(x, y, cohort)) if cohort else [x, y] for x, y in poly], status="traced"))
CORRECTIONS.append(f"Symmetry: SindhanAI Studio shifted {DELTA} du ({DELTA / U:.2f} m) so its south wall meets D9's north edge (x {S2}); "
                   f"AHC Room shortened by the same; Network/AHC passage narrowed to {PASSAGE_W / U:.2f} m (as the annex passage), Network Room shortened {DELTA_NET / U:.2f} m; "
                   f"entrance-row hubs {BAY / U:.2f} m each; D13 re-centred; corner stub {CORNER_STUB / U:.2f} m between D9 and D12")

# ---------------------------------------------------------------- (5) Cohort B B2 hub: D2 and U-table (user, 2026-12-06)
# D2 moves up next to B2 (it opens outward into the corridor, so it cannot hit B2's corner table); it starts just past
# the corner table under B2. The hub's bottom table becomes a U: a new left arm along the corridor wall rises towards D2.
CORR_B = T(1139, 300)[0]                                   # Cohort B's corridor wall line
d2 = next(o for o in openings if o["id"] == "D2")
corner = next(f for f in fixtures if f.get("kind") == "hubTable" and f["space"] == "cohort-b"
              and f["bbox"][0] < CORR_B + 5 and f["bbox"][3] < 200)            # small table under B2
corner_end = max(pt[1] for seg in corner["outlineSegments"] for pt in seg)
D2_W = 0.9 * U
d2["a"], d2["b"] = [d2["a"][0], round(corner_end + 1, 1)], [d2["b"][0], round(corner_end + 1 + D2_W, 1)]
d2.update(note="moved next to B2 (user)")
# Door swings (user, 2026-12-06): every door opens inward, into the room it serves; D2 is the only exception (outward).
for o in openings:
    if o["kind"] == "window":
        continue
    conn = o.get("connects") or []
    if o["id"] == "D2":
        o["swingInto"], o["swing"] = "central-corridor", "outward (into the corridor)"
    elif conn and conn[-1] == "outside":
        o["swingInto"], o["swing"] = conn[0], "inward (into the building)"
    elif o["id"] == "D12":
        o["swingInto"] = conn[-1]                      # keeps its detailed leaf/swing record
    elif conn:
        o["swingInto"], o["swing"] = conn[-1], "inward (into " + conn[-1] + ")"
    o["swingSource"] = "user"
    o.setdefault("hinge", "unknown")
ut = next(f for f in fixtures if f.get("kind") == "hubTable" and f["space"] == "cohort-b"
          and f["bbox"][0] < CORR_B + 5 and 200 <= f["bbox"][1] <= 230)       # bottom table of the B2 hub
segs = ut["outlineSegments"]
bottom_front = next(sg for sg in segs if abs(sg[0][1] - sg[1][1]) < 1 and min(sg[0][0], sg[1][0]) < CORR_B + 5)
y_front = bottom_front[0][1]
arm_x = CORR_B + TABLE_DEPTH_DU
arm_top = d2["b"][1] + 1
inner = max(bottom_front[0][0], bottom_front[1][0])
segs.remove(bottom_front)
segs += [[[arm_x, y_front], [inner, y_front]], [[arm_x, arm_top], [arm_x, y_front]], [[CORR_B, arm_top], [arm_x, arm_top]]]
ut.update(shape="U (left arm along the corridor wall, towards D2)", correction="U-shape towards D2 (user)")
CORRECTIONS.append(f"Cohort B B2 hub: D2 moved next to B2 (y {d2['a'][1]}-{d2['b'][1]}, opens outward); bottom table made a U with a left arm up to y {arm_top}")

# ---------------------------------------------------------------- (6) Conference Room tables and Cohort C fragment (user, 2026-12-06)
# Side tables are 0.6 m deep like all tables; the racetrack conference table keeps its drawn size (it seats ~10).
fixtures[:] = [f for f in fixtures if not (f.get("space") == "conference-room" and f.get("kind") == "hubTable"
                                           and len(f.get("outlineSegments") or f["outlineSegmentsAsDrawn"]) <= 2
                                           and f["bbox"][2] - f["bbox"][0] < 40 and f["bbox"][0] <= 331 and f["bbox"][3] > 1150
                                           and not any(abs(sg[0][0] - 366) < 1 or abs(sg[1][0] - 366) < 1
                                                       for sg in (f.get("outlineSegments") or f["outlineSegmentsAsDrawn"])
                                                       if abs(sg[0][1] - sg[1][1]) > 1))]
for f in fixtures:
    if f.get("space") != "conference-room":
        continue
    if f.get("kind") == "hubTable" and f["bbox"][0] <= 332:          # corner table with the RTX PC, on the outer wall
        f.update(kind="sideTable", depthM=0.6, outlineSegments=[[[330.0, 1118.0], [360.0, 1118.0]], [[360.0, 1118.0], [360.0, 1217.0]]],
                 bbox=[330.0, 1118.0, 360.0, 1217.0], holds="R1", correction="0.6 m deep (user)")
    elif f.get("kind") == "hubTable" and f["bbox"][0] > 420:         # small table, back panel on its south side
        f.update(kind="sideTable", depthM=0.6, outlineSegments=[[[425.5, 1165.0], [455.5, 1165.0]], [[455.5, 1165.0], [455.5, 1217.0]]],
                 bbox=[425.5, 1165.0, 455.5, 1217.0], correction="0.6 m deep from its back panel (user)")
    elif f.get("kind") == "conferenceTable":
        # D11 opens inward (user): the table must clear its full 90-degree swing. Moved 0.2 m towards the outer wall and
        # narrowed so its edge stops just short of the swing (user: "a bit smaller ... move a few cm to the left").
        D11_LEAF = 0.9 * U
        CONF_WALL_FACE = 470.0 - THICK["glazedStriped"] * U / 2
        x0, y0, r = 361.0 - 0.1 * U, 932.0, 22.0   # user: 0.2 m was too far left; 0.1 m, nearer the centre
        x1, y1 = CONF_WALL_FACE - D11_LEAF - 1.0, 1105.0
        pts = []
        for cx, cy, a0 in ((x1 - r, y0 + r, -90), (x1 - r, y1 - r, 0), (x0 + r, y1 - r, 90), (x0 + r, y0 + r, 180)):
            for k in range(7):
                a = math.radians(a0 + k * 15)
                pts.append([round(cx + r * math.cos(a), 1), round(cy + r * math.sin(a), 1)])
        f.update(outlinePolygon=pts, shape={"type": "roundedRect", "x0": x0, "y0": y0, "x1": x1, "y1": y1, "radius": r},
                 depthM=round((x1 - x0) / U, 2), lengthM=round((y1 - y0) / U, 2))
r1 = next(d for d in devices if d["id"] == "R1")
r1["a"][0] = r1["b"][0] = 345.0
# Cohort C top-middle hub: the table right of the spine was traced in three pieces; join them (mirror of the left table).
parts = [f for f in fixtures if f.get("kind") == "hubTable" and f["space"] == "cohort-c"
         and 738 <= f["bbox"][0] <= 750 and f["bbox"][2] <= 780 and f["bbox"][1] < 960]
if len(parts) == 3:
    segs = [sg for f in parts for sg in (f.get("outlineSegments") or f["outlineSegmentsAsDrawn"])]
    front = 718.0 + TABLE_DEPTH_DU
    hy = sorted(sg[0][1] for sg in segs if abs(sg[0][1] - sg[1][1]) < 1)
    for sg in segs:
        if abs(sg[0][1] - sg[1][1]) < 1:
            for pt in sg:
                if pt[0] < front:
                    pt[0] = front
        elif abs(sg[0][0] - front) < 8:
            sg[0][0] = sg[1][0] = front
            sg[0][1], sg[1][1] = hy[0], hy[-1]
    keep = parts[0]
    keep.update(outlineSegments=segs, correction="three traced pieces joined into one table (mirror of the table left of the spine)")
    xs = [pt[0] for sg in segs for pt in sg]; ys = [pt[1] for sg in segs for pt in sg]
    keep["bbox"] = [min(xs), min(ys), max(xs), max(ys)]
    for f in parts[1:]:
        fixtures.remove(f)
CORRECTIONS.append("Conference side tables 0.6 m deep; racetrack table kept (rounded outline); Cohort C top-middle table pieces joined")
# Cohort A, B1's bay (user, 2026-12-06): the U-shaped table below the display is ONE table. The drawing breaks its
# outline where the display line crosses it, so the right leg was traced as a separate piece; join it to the top run.
top_run = next((f for f in fixtures if f.get("kind") == "hubTable" and f["space"] == "cohort-a"
                and f.get("outlineSegments") and 840 <= f["bbox"][0] <= 860 and f["bbox"][1] < 170), None)
right_leg = next((f for f in fixtures if f.get("kind") == "hubTable" and f["space"] == "cohort-a"
                  and f.get("outlineSegments") and 965 <= f["bbox"][0] <= 980 and f["bbox"][1] < 175), None)
if top_run and right_leg:
    leg_x = max(pt[0] for sg in right_leg["outlineSegments"] for pt in sg if abs(sg[0][0] - sg[1][0]) < 1)
    run_y = min(sg[0][1] for sg in top_run["outlineSegments"] if abs(sg[0][1] - sg[1][1]) < 1)
    for sg in top_run["outlineSegments"]:
        if abs(sg[0][1] - run_y) < 1 and abs(sg[1][1] - run_y) < 1:
            k = 0 if sg[0][0] > sg[1][0] else 1
            sg[k][0] = leg_x                                    # top run's front edge now reaches the leg
    for sg in right_leg["outlineSegments"]:
        if abs(sg[0][0] - leg_x) < 1 and abs(sg[1][0] - leg_x) < 1:
            k = 0 if sg[0][1] < sg[1][1] else 1
            sg[k][1] = run_y                                    # leg's front edge starts at the top run
    segs = top_run["outlineSegments"] + right_leg["outlineSegments"]
    xs = [pt[0] for sg in segs for pt in sg]; ys = [pt[1] for sg in segs for pt in sg]
    top_run.update(outlineSegments=segs, bbox=[min(xs), min(ys), max(xs), max(ys)],
                   outlineSegmentsAsDrawn=top_run["outlineSegmentsAsDrawn"] + right_leg["outlineSegmentsAsDrawn"],
                   correction="one U-shaped table (user): the right leg, traced separately where the B1 display line "
                              "breaks the drawn outline, is joined to the top run")
    fixtures.remove(right_leg)
    CORRECTIONS.append("Cohort A B1 bay: U-shaped table joined into one piece (user)")
# Cohort B, under B2 (user, 2026-12-06): the run between the corridor glass wall and the first hub panel is ONE
# table. The drawing shows two small pieces with a gap (the display line crosses there); replace them with one
# straight run at the standard 0.6 m depth.
b2_pieces = [f for f in fixtures if f.get("kind") == "hubTable" and f["space"] == "cohort-b" and f.get("outlineSegments")
             and f["bbox"][0] >= 1160 and f["bbox"][2] <= 1238 and f["bbox"][1] >= 150 and f["bbox"][3] <= 185]
if len(b2_pieces) == 2:
    x0_ = min(f["bbox"][0] for f in b2_pieces); x1_ = max(f["bbox"][2] for f in b2_pieces)
    front_y = 138.0 + TABLE_DEPTH_DU
    keep = min(b2_pieces, key=lambda f: f["bbox"][0])
    keep.update(outlineSegments=[[[x0_, front_y], [x1_, front_y]]], bbox=[x0_, 138.0, x1_, front_y],
                outlineSegmentsAsDrawn=[sg for f in b2_pieces for sg in f["outlineSegmentsAsDrawn"]],
                correction="one straight table under B2 (user): two drawn pieces joined, 0.6 m deep")
    for f in b2_pieces:
        if f is not keep:
            fixtures.remove(f)
    CORRECTIONS.append("Cohort B under B2: two table pieces joined into one straight table (user)")

doc = {
    "schemaVersion": "0.1",
    "geometryVersion": "draft-1 from floorplan.png (2026-12-06)",
    "status": "DRAFT — approximate; not verified architectural data",
    "units": "drawing (du); metres = du × calibration.metresPerUnit",
    "origin": "top-left of floorplan.png; +x = North, +y = East",
    "calibration": {"metresPerUnit": 0.02, "status": "approximate working scale (±10%)",
                    "method": "seated students across corridor; conference seating; bench seating"},
    "heightClassesM": {"full": 2.44, "half": 1.17, "glazingSill": 0.85, "dais": 0.15, "tableTop": 0.75, "tableTopSource": "working value: standard desk; consistent with display bottom 1.33 m minus one full-tower CPU cabinet (~0.58 m)",
                       "status": "approximate, user-approved 2026-12-06"},
    "wallThicknessM": THICK,
    "openingConvention": "doors and windows cut their host wall; a wall may run continuously through an opening",
    "transformsApplied": [
        "Cohorts A and B equalised: envelope x 470–1715 fixed, corridor width 138 du kept, each cohort 553.5 du wide; "
        "corridor, pillars P2/P3, D1 and D13 shift +22.5 du; cohort bottom walls snapped to y 710",
        "Door widths standardised at drawn centres (single 0.9 m, D12 1.5 m, D1 1.0 m, D13 drawn)",
    ],
    "userCorrections": CORRECTIONS,
    "removedDoorFrameLines": removed_frames,
    "pending": ["room metadata (inventory)", "real measurements"],
    "spaces": spaces, "walls": wall_out, "openings": openings, "pillars": pillars,
    "fixtures": fixtures, "devices": devices,
}
with open(OUT, "w", encoding="utf-8") as f:
    json.dump(doc, f, indent=1, ensure_ascii=False)
summary = {k: len(v) for k, v in doc.items() if isinstance(v, list)}
cons = {}
for w in wall_out:
    cons[w["construction"]] = cons.get(w["construction"], 0) + 1
print("written", OUT, summary, cons)

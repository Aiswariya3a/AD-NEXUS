"""Polish the traced AD Space geometry and render the final floor plan.

Usage: python finalize.py <draft.json> <final.json> <plan.png> <plan.svg>

Polishing (no new facts are added):
  * wall lines drawn 1-5 du apart are snapped onto one line (largest wall length wins), everywhere in the geometry;
  * walls are made axis-aligned; free wall ends within 25 du of a perpendicular wall are extended/trimmed onto it;
  * collinear pieces of the same wall type with gaps <= 15 du (annotation arrows crossing a wall) are joined;
  * doors and windows are snapped onto their host wall line.
"""
import json
import math
import sys
from collections import defaultdict

from PIL import Image, ImageDraw, ImageFont

SRC, OUT_JSON, OUT_PNG, OUT_SVG = sys.argv[1:5]
g = json.load(open(SRC, encoding="utf-8"))
U = 1 / g["calibration"]["metresPerUnit"]  # du per metre
FULL = [w for w in g["walls"] if w["heightClass"] == "full"]


def vertical(w):
    return abs(w["a"][0] - w["b"][0]) < abs(w["a"][1] - w["b"][1])


# ---------------------------------------------------------------- 1. snap wall lines
def clusters(values, tol=5.0):
    vals = sorted(values)
    groups, cur = [], []
    for v, wgt in vals:
        if cur and v - cur[-1][0] > tol:
            groups.append(cur); cur = []
        cur.append((v, wgt))
    if cur:
        groups.append(cur)
    mapping = {}
    for grp in groups:
        weight = defaultdict(float)
        for v, wgt in grp:
            weight[v] += wgt
        rep = max(weight, key=weight.get)
        for v, _ in grp:
            mapping[v] = rep
    return mapping


xs, ys = [], []
# wall ends that meet a door/window are set by that opening: they must not be snapped (or vote) along the wall
OPEN_ENDS = [tuple(o_[k]) for o_ in g["openings"] for k in ("a", "b")]
def at_opening(pt):
    return any(math.dist(pt, q) < 0.5 for q in OPEN_ENDS)
for w in FULL:
    L = math.dist(w["a"], w["b"])
    if vertical(w):
        xs += [(w["a"][0], L), (w["b"][0], L)]
        ys += [(w["a"][1], 10), (w["b"][1], 10)]   # wall ends also vote (lightly) for the perpendicular line
    else:
        ys += [(w["a"][1], L), (w["b"][1], L)]
        xs += [(e[0], 10) for e in (w["a"], w["b"]) if not at_opening(e)]
mx, my = clusters(xs), clusters(ys)
mx = {k: v for k, v in mx.items() if k != v}
my = {k: v for k, v in my.items() if k != v}


def snap_pt(pt):
    for k, v in mx.items():
        if abs(pt[0] - k) < 0.05:
            pt[0] = v; break
    for k, v in my.items():
        if abs(pt[1] - k) < 0.05:
            pt[1] = v; break


def all_points():
    for w in g["walls"]:
        yield w["a"]; yield w["b"]
    for o in g["openings"]:
        yield o["a"]; yield o["b"]
    for p in g["pillars"]:
        yield from p["polygon"]
    for s in g["spaces"]:
        yield from s["polygon"]
    for d in g["devices"]:
        yield d["a"]; yield d["b"]
    for f in g["fixtures"]:
        for key in ("outlineSegments", "outlineSegmentsAsDrawn"):
            for sg in f.get(key) or []:
                yield from sg
        for key in ("polygon", "outlinePolygon"):
            yield from f.get(key) or []


def opening_axis(pt):
    for o_ in g["openings"]:
        if math.dist(pt, o_["a"]) < 0.5 or math.dist(pt, o_["b"]) < 0.5:
            return 0 if abs(o_["a"][1] - o_["b"][1]) < 0.5 else 1   # 0: horizontal opening (x runs along it)
    return None


for pt in all_points():
    ax = opening_axis(pt)
    keep = pt[ax] if ax is not None else None
    snap_pt(pt)
    if ax is not None:           # an opening end (or a wall end meeting it) keeps its position along the wall
        pt[ax] = keep
for w in FULL:  # axis-align
    if vertical(w):
        w["a"][0] = w["b"][0] = round((w["a"][0] + w["b"][0]) / 2, 1)
    else:
        w["a"][1] = w["b"][1] = round((w["a"][1] + w["b"][1]) / 2, 1)


# ---------------------------------------------------------------- 2. close free wall ends onto perpendicular walls
def touches(pt, exclude):
    return any(o is not exclude and (math.dist(pt, o["a"]) < 1 or math.dist(pt, o["b"]) < 1) for o in FULL)


for w in FULL:
    v = vertical(w)
    k = 1 if v else 0                      # axis along which the wall runs
    fixed = w["a"][0] if v else w["a"][1]  # its constant coordinate
    for end in ("a", "b"):
        pt = w[end]
        if touches(pt, w):
            continue
        best = None
        for o in FULL:
            if o is w or vertical(o) == v:
                continue
            c = o["a"][1] if v else o["a"][0]                      # the perpendicular wall's line
            lo, hi = sorted((o["a"][0], o["b"][0]) if v else (o["a"][1], o["b"][1]))
            if lo - 6 <= fixed <= hi + 6 and abs(pt[k] - c) <= 25 and (best is None or abs(pt[k] - c) < abs(pt[k] - best)):
                best = c
        other = w["b" if end == "a" else "a"]
        if best is not None and abs(other[k] - best) > 1:
            pt[k] = best

# ---------------------------------------------------------------- 3. join collinear pieces of the same wall type
merged, used = [], set()
for i, w in enumerate(FULL):
    if i in used:
        continue
    v = vertical(w)
    k = 1 if v else 0
    fixed = w["a"][0] if v else w["a"][1]
    lo, hi = sorted((w["a"][k], w["b"][k]))
    changed = True
    while changed:
        changed = False
        for j, o in enumerate(FULL):
            if j == i or j in used or vertical(o) != v or o["construction"] != w["construction"]:
                continue
            of = o["a"][0] if v else o["a"][1]
            if abs(of - fixed) > 0.5:
                continue
            olo, ohi = sorted((o["a"][k], o["b"][k]))
            if olo <= hi + 15 and ohi >= lo - 15:
                lo, hi = min(lo, olo), max(hi, ohi)
                used.add(j); changed = True
    used.add(i)
    w["a"][k], w["b"][k] = lo, hi
    merged.append(w)
g["walls"] = [w for w in g["walls"] if w["heightClass"] != "full"] + merged
FULL = merged
g["walls"] = [w for w in g["walls"] if math.dist(w["a"], w["b"]) >= 2]

# half-height hub walls: close free ends that stop just short of a full-height wall (<= 12 du)
for w in g["walls"]:
    if w["construction"] != "hubPanel":
        continue
    v = vertical(w); k = 1 if v else 0
    fixed = w["a"][0] if v else w["a"][1]
    for end in ("a", "b"):
        pt = w[end]
        for o in FULL:
            if vertical(o) == v:
                continue
            c = o["a"][1] if v else o["a"][0]
            lo, hi = sorted((o["a"][0], o["b"][0]) if v else (o["a"][1], o["b"][1]))
            if lo - 2 <= fixed <= hi + 2 and 0.5 < abs(pt[k] - c) <= 12:
                pt[k] = c
                break

# ---------------------------------------------------------------- 4. openings onto their host wall
for o in g["openings"]:
    horiz = abs(o["a"][1] - o["b"][1]) < 1
    c = [(o["a"][0] + o["b"][0]) / 2, (o["a"][1] + o["b"][1]) / 2]
    best = None
    for w in FULL:
        if vertical(w) == horiz:
            continue
        if horiz:
            lo, hi = sorted((w["a"][0], w["b"][0])); d = w["a"][1] - c[1]
            ok = lo - 2 <= c[0] <= hi + 2
        else:
            lo, hi = sorted((w["a"][1], w["b"][1])); d = w["a"][0] - c[0]
            ok = lo - 2 <= c[1] <= hi + 2
        if ok and abs(d) <= 10 and (best is None or abs(d) < abs(best)):
            best = d
    if best:
        k = 1 if horiz else 0
        o["a"][k] = round(o["a"][k] + best, 1); o["b"][k] = round(o["b"][k] + best, 1)
        o["hostWallSnapped"] = True

# ---------------------------------------------------------------- 5. tabletop areas (for 3D)
# Tables are traced as their front edges only; the back edge is the wall (or another table). The tabletop is the
# area enclosed by the table's own edges, the walls and neighbouring tables, within reach (0.62 m) of its edges.
# Stored as axis-aligned rectangles (du) in fixture["topRects"]. Derived only from existing geometry.
import numpy as np


def _seg_dist(X, Y, a, b):
    ax, ay = a; bx, by = b
    dx, dy = bx - ax, by - ay
    L2 = dx * dx + dy * dy or 1e-9
    t = np.clip(((X - ax) * dx + (Y - ay) * dy) / L2, 0, 1)
    return np.hypot(X - (ax + t * dx), Y - (ay + t * dy))


def _flood(free, seeds):
    reach = np.zeros_like(free)
    reach[seeds & free] = True
    while True:
        grown = reach.copy()
        grown[1:, :] |= reach[:-1, :]; grown[:-1, :] |= reach[1:, :]
        grown[:, 1:] |= reach[:, :-1]; grown[:, :-1] |= reach[:, 1:]
        grown &= free
        if (grown == reach).all():
            return reach
        reach = grown


def _rects(mask, x0, y0):
    runs = {}
    out = []
    for r in range(mask.shape[0]):
        row = mask[r]
        segs, c = [], 0
        while c < len(row):
            if row[c]:
                c1 = c
                while c1 < len(row) and row[c1]:
                    c1 += 1
                segs.append((c, c1)); c = c1
            else:
                c += 1
        nxt = {}
        for sg in segs:
            if sg in runs:
                nxt[sg] = runs.pop(sg)
            else:
                nxt[sg] = r
        for (c0, c1), r0 in runs.items():
            out.append([x0 + c0, y0 + r0, x0 + c1, y0 + r])
        runs = nxt
    for (c0, c1), r0 in runs.items():
        out.append([x0 + c0, y0 + r0, x0 + c1, y0 + mask.shape[0]])
    return out


BARRIER_WALLS = [w for w in g["walls"] if w["heightClass"] in ("full", "half")] +                 [dict(a=o_["a"], b=o_["b"], thicknessM=0.1) for o_ in g["openings"]] +                 [dict(a=pg[i_ - 1], b=pg[i_], thicknessM=0.02) for pg in (p_["polygon"] for p_ in g["pillars"]) for i_ in range(len(pg))]
RECT_TABLES = [f for f in g["fixtures"] if f["kind"] in ("sideTable", "benchDesk")]   # bbox is the exact table
TABLES = [f for f in g["fixtures"] if f.get("outlineSegments") and f["kind"] == "hubTable"]
REACH_DU = 44   # a tabletop cell is at most 0.6 m x sqrt(2) from its table's front edges (back corners)
GAP_CLOSE = 6   # du: closes gaps up to 0.24 m where a hand-drawn table edge stops short of a wall or corner


def _dilate(m):   # square (8-neighbour) step, so grown shapes keep square corners
    o = m.copy()
    o[1:, :] |= m[:-1, :]; o[:-1, :] |= m[1:, :]
    p_ = o.copy()
    o[:, 1:] |= p_[:, :-1]; o[:, :-1] |= p_[:, 1:]
    return o


GX0 = int(min(min(w["a"][0], w["b"][0]) for w in g["walls"])) - 60
GY0 = int(min(min(w["a"][1], w["b"][1]) for w in g["walls"])) - 60
GX1 = int(max(max(w["a"][0], w["b"][0]) for w in g["walls"])) + 60
GY1 = int(max(max(w["a"][1], w["b"][1]) for w in g["walls"])) + 60
best = np.full((GY1 - GY0, GX1 - GX0), np.inf)
owner = np.full(best.shape, -1)
local = []
for idx, f in enumerate(TABLES):
    segs = f["outlineSegments"]
    pts = [p_ for sg in segs for p_ in sg]
    x0 = int(math.floor(min(p_[0] for p_ in pts))) - REACH_DU - 4
    y0 = int(math.floor(min(p_[1] for p_ in pts))) - REACH_DU - 4
    x1 = int(math.ceil(max(p_[0] for p_ in pts))) + REACH_DU + 4
    y1 = int(math.ceil(max(p_[1] for p_ in pts))) + REACH_DU + 4
    X, Y = np.meshgrid(np.arange(x0, x1) + 0.5, np.arange(y0, y1) + 0.5)
    barrier = np.zeros(X.shape, bool)
    for w in BARRIER_WALLS:
        barrier |= _seg_dist(X, Y, w["a"], w["b"]) <= max(w.get("thicknessM", 0.1) * U / 2, 0.75)
    for o in TABLES:
        for sg in o["outlineSegments"]:
            barrier |= _seg_dist(X, Y, sg[0], sg[1]) <= 0.75
    dist = np.min([_seg_dist(X, Y, sg[0], sg[1]) for sg in segs], axis=0)
    # a table traced as several pieces: reach is measured to every table edge, ownership to the piece's own edges
    near = np.min([_seg_dist(X, Y, sg[0], sg[1]) for o in TABLES for sg in o["outlineSegments"]], axis=0) <= REACH_DU
    closed = barrier
    for _ in range(GAP_CLOSE):
        closed = _dilate(closed)
    free = ~closed
    border = np.zeros(X.shape, bool)
    border[0, :] = border[-1, :] = border[:, 0] = border[:, -1] = True
    outside = _flood(free, border | ~near)
    top = free & ~outside
    for _ in range(GAP_CLOSE + 1):   # grow back onto the drawn edges and wall faces
        top = _dilate(top) & ~(outside & free)
    top &= ~_flood(free, border | ~near) & near
    sl = (slice(y0 - GY0, y1 - GY0), slice(x0 - GX0, x1 - GX0))
    upd = top & (dist < best[sl])
    best[sl][upd] = dist[upd]
    owner[sl][upd] = idx
    local.append((x0, y0, x1, y1))
# fallback for a table piece that encloses nothing (an end edge was never drawn): each front edge extends back
# to the nearest parallel wall face behind it, within 0.8 m.
def _back_rect(sg):
    (ax, ay), (bx, by) = sg
    horiz = abs(ay - by) < abs(ax - bx)
    if horiz:
        lo, hi, c = min(ax, bx), max(ax, bx), ay
    else:
        lo, hi, c = min(ay, by), max(ay, by), ax
    if hi - lo < 1:
        return None
    best_ = None
    for w in BARRIER_WALLS:
        (wx0, wy0), (wx1, wy1) = w["a"], w["b"]
        if horiz != (abs(wy0 - wy1) < abs(wx0 - wx1)):
            continue
        wlo, whi, wc = (min(wx0, wx1), max(wx0, wx1), wy0) if horiz else (min(wy0, wy1), max(wy0, wy1), wx0)
        if min(hi, whi) - max(lo, wlo) < 0.5 * (hi - lo):
            continue
        face = wc - math.copysign(w.get("thicknessM", 0.1) * U / 2, wc - c)
        d_ = face - c
        if 2 < abs(d_) <= 40 and (best_ is None or abs(d_) < abs(best_)):
            best_ = d_
    if best_ is None:
        return None
    c2 = c + best_
    return [lo, min(c, c2), hi, max(c, c2)] if horiz else [min(c, c2), lo, max(c, c2), hi]


for idx, f in enumerate(TABLES):
    x0, y0, x1, y1 = local[idx]
    if not (owner[y0 - GY0:y1 - GY0, x0 - GX0:x1 - GX0] == idx).any():
        fm = np.zeros(owner.shape, bool)
        for r_ in (_back_rect(sg) for sg in f["outlineSegments"]):
            if r_:
                fm[int(round(r_[1])) - GY0:int(round(r_[3])) - GY0, int(round(r_[0])) - GX0:int(round(r_[2])) - GX0] = True
        fm &= owner == -1                      # never overlap a top already given to another table
        owner[fm] = idx
        ys_, xs_ = np.nonzero(fm)
        if len(xs_):
            bx0, by0 = xs_.min(), ys_.min()
            f["topRects"] = _rects(fm[by0:ys_.max() + 1, bx0:xs_.max() + 1], int(bx0) + GX0, int(by0) + GY0)
        else:
            f["topRects"] = []
        f["topAreaM2"] = round(float(fm.sum()) / (U * U), 2)
        f["topSource"] = "front edges extended to the wall behind (table piece encloses no area on its own)"
for f in RECT_TABLES:
    f["topRects"] = [list(f["bbox"])]
    f["topAreaM2"] = round((f["bbox"][2] - f["bbox"][0]) * (f["bbox"][3] - f["bbox"][1]) / (U * U), 2)
for idx, f in enumerate(TABLES):
    if f.get("topSource"):
        continue
    x0, y0, x1, y1 = local[idx]
    m = owner[y0 - GY0:y1 - GY0, x0 - GX0:x1 - GX0] == idx
    f["topRects"] = _rects(m, x0, y0)
    f["topAreaM2"] = round(float(m.sum()) / (U * U), 2)

# ---------------------------------------------------------------- 5b. curved hub-table tops (photo-based shape)
# User rule (2026-12-06): every straight run keeps a perfectly straight 0.6 m-deep front edge (no scoops, nothing
# removed); the ONLY curve is one smooth rounded transition (~0.5 m radius) where two perpendicular runs meet at an
# inside corner. Backs against walls/hub panels stay straight; free run ends stay square. Built as exact vector
# geometry on the straight footprint from step 5.
TABLE_SHAPE = {"insideCornerRadiusM": 0.5, "frontEdges": "straight", "freeEnds": "square",
               "source": "user rule 2026-12-06; corner radius is a working value (not measured)"}


def _trace(mask):
    """Boundary loops of a boolean grid (cell (row i, col j) covers x j..j+1, y i..i+1)."""
    out_edges = defaultdict(list)
    H_, W_ = mask.shape
    pad = np.zeros((H_ + 2, W_ + 2), bool); pad[1:-1, 1:-1] = mask
    ii, jj = np.nonzero(mask)
    for i_, j_ in zip(ii.tolist(), jj.tolist()):
        if not pad[i_, j_ + 1]:   out_edges[(j_ + 1, i_)].append((j_, i_))
        if not pad[i_ + 1, j_]:   out_edges[(j_, i_)].append((j_, i_ + 1))
        if not pad[i_ + 2, j_ + 1]: out_edges[(j_, i_ + 1)].append((j_ + 1, i_ + 1))
        if not pad[i_ + 1, j_ + 2]: out_edges[(j_ + 1, i_ + 1)].append((j_ + 1, i_))
    loops = []
    while out_edges:
        start = next(iter(out_edges))
        loop, cur, prev_d = [start], start, None
        while True:
            cands = out_edges[cur]
            if prev_d is None or len(cands) == 1:
                nxt = cands[0]
            else:
                def rank(q):
                    d_ = (q[0] - cur[0], q[1] - cur[1])
                    return 0 if d_ == (prev_d[1], -prev_d[0]) else 1 if d_ == prev_d else 2
                nxt = min(cands, key=rank)
            cands.remove(nxt)
            if not cands:
                del out_edges[cur]
            prev_d = (nxt[0] - cur[0], nxt[1] - cur[1])
            cur = nxt
            if cur == start:
                break
            loop.append(cur)
        loops.append(loop)
    return loops


def _dp(pts, tol):
    if len(pts) < 3:
        return pts
    a, b = pts[0], pts[-1]
    dx, dy = b[0] - a[0], b[1] - a[1]
    L_ = math.hypot(dx, dy) or 1e-9
    dmax, k = -1, 0
    for i_ in range(1, len(pts) - 1):
        d_ = abs((pts[i_][0] - a[0]) * dy - (pts[i_][1] - a[1]) * dx) / L_
        if d_ > dmax:
            dmax, k = d_, i_
    if dmax <= tol:
        return [a, b]
    return _dp(pts[:k + 1], tol)[:-1] + _dp(pts[k:], tol)


def _simplify_loop(loop, tol):
    if len(loop) < 4:
        return loop
    far = max(range(len(loop)), key=lambda i_: (loop[i_][0] - loop[0][0]) ** 2 + (loop[i_][1] - loop[0][1]) ** 2)
    return _dp(loop[:far + 1], tol)[:-1] + _dp(loop[far:] + [loop[0]], tol)[:-1]


def _area(loop):
    return 0.5 * sum(loop[i_ - 1][0] * loop[i_][1] - loop[i_][0] * loop[i_ - 1][1] for i_ in range(len(loop)))


def _inside(pt, poly_):
    x_, y_ = pt; c_ = False
    for i_ in range(len(poly_)):
        (x1_, y1_), (x2_, y2_) = poly_[i_ - 1], poly_[i_]
        if (y1_ > y_) != (y2_ > y_) and x_ < (x2_ - x1_) * (y_ - y1_) / (y2_ - y1_) + x1_:
            c_ = not c_
    return c_


GX, GY = np.meshgrid(np.arange(GX0, GX1) + 0.5, np.arange(GY0, GY1) + 0.5)
barrier_g = np.zeros(owner.shape, bool)
for w in BARRIER_WALLS:
    barrier_g |= _seg_dist(GX, GY, w["a"], w["b"]) <= max(w.get("thicknessM", 0.1) * U / 2, 0.75)
# Tables that keep a straight box shape (user, 2026-12-06): Alcove, Conference Room, GenAI Head Cabin
# (SindhanAI bench desks and the conference side tables are RECT_TABLES and are never shaped).
STRAIGHT_SPACES = {"alcove", "conference-room", "genai-head-cabin"}
STRAIGHT_IDX = [k for k, f in enumerate(TABLES) if f.get("space") in STRAIGHT_SPACES]
TOP = (owner >= 0) & ~np.isin(owner, STRAIGHT_IDX)
# square open/close (2 cells) removes hairline spikes and notches but keeps every corner square; never fills walls
_sq = lambda m_, k_: [m_ := _dilate(m_) for _ in range(k_)][-1]
_closed = ~_sq(~_sq(TOP, 2), 2) & ~barrier_g & ~np.isin(owner, STRAIGHT_IDX)
TOP = _sq(~_sq(~(TOP | _closed), 2), 2) & (TOP | _closed)


def _cell(pt):
    i_, j_ = int(math.floor(pt[1])) - GY0, int(math.floor(pt[0])) - GX0
    if 0 <= i_ < TOP.shape[0] and 0 <= j_ < TOP.shape[1]:
        return i_, j_
    return None


def _is_top(pt):
    c_ = _cell(pt); return bool(c_ and TOP[c_])


def _is_free(pt):   # open floor: not a table top and not a wall/door/pillar
    c_ = _cell(pt); return bool(c_ and not TOP[c_] and not barrier_g[c_])


R_DU = TABLE_SHAPE["insideCornerRadiusM"] * U


def _rectilinear(raw, step=3.0):
    """Exact axis-aligned outline: drop collinear points, then flatten steps of <= `step` du between parallel edges."""
    pts = [list(map(float, q)) for q in raw]

    def drop_collinear(ps):
        changed = True
        while changed and len(ps) > 4:
            changed = False
            for k in range(len(ps)):
                a, b, c = ps[k - 1], ps[k], ps[(k + 1) % len(ps)]
                if (abs(a[0] - b[0]) < 1e-9 and abs(b[0] - c[0]) < 1e-9) or (abs(a[1] - b[1]) < 1e-9 and abs(b[1] - c[1]) < 1e-9)                         or math.dist(a, b) < 1e-9:
                    ps.pop(k); changed = True; break
        return ps
    pts = drop_collinear(pts)
    changed = True
    while changed and len(pts) > 4:
        changed = False
        n = len(pts)
        for k in range(n):
            v0, v1, v2, v3 = pts[k - 1], pts[k], pts[(k + 1) % n], pts[(k + 2) % n]
            Lk = math.dist(v1, v2)
            if Lk > step:
                continue
            horiz_prev = abs(v0[1] - v1[1]) < 1e-9
            horiz_next = abs(v2[1] - v3[1]) < 1e-9
            if horiz_prev != horiz_next:
                continue
            ax = 1 if horiz_prev else 0          # coordinate that differs across the step
            sp = (v1[1 - ax] - v0[1 - ax]) * (v3[1 - ax] - v2[1 - ax]) > 0   # same direction = a step
            if not sp:
                continue
            if math.dist(v0, v1) >= math.dist(v2, v3):
                v2[ax] = v1[ax]; v3[ax] = v1[ax]
            else:
                v1[ax] = v2[ax]; v0[ax] = v2[ax]
            pts = drop_collinear(pts)
            changed = True
            break
    return [tuple(q) for q in pts]


def _shape_loop(raw):
    """Straight rectilinear loop (du) -> same loop with one circular arc at each inside corner; all else straight."""
    pts = _rectilinear(raw)
    n_ = len(pts)
    if n_ < 3:
        return pts
    unit = lambda a, b: ((b[0] - a[0]) / (math.dist(a, b) or 1e-9), (b[1] - a[1]) / (math.dist(a, b) or 1e-9))
    lens = [math.dist(pts[k], pts[(k + 1) % n_]) for k in range(n_)]
    dirs = [unit(pts[k], pts[(k + 1) % n_]) for k in range(n_)]
    # outward normal of each edge: the side that is not table
    outn = []
    for k in range(n_):
        m_ = ((pts[k][0] + pts[(k + 1) % n_][0]) / 2, (pts[k][1] + pts[(k + 1) % n_][1]) / 2)
        nl = (dirs[k][1], -dirs[k][0])
        outn.append(nl if not _is_top((m_[0] + 1.5 * nl[0], m_[1] + 1.5 * nl[1])) else (-nl[0], -nl[1]))
    front = []
    for k in range(n_):
        m_ = ((pts[k][0] + pts[(k + 1) % n_][0]) / 2, (pts[k][1] + pts[(k + 1) % n_][1]) / 2)
        # a front edge faces open floor; a back edge sits against a wall or (thin) hub panel within ~0.12 m
        front.append(all(_is_free((m_[0] + t_ * outn[k][0], m_[1] + t_ * outn[k][1])) for t_ in (1, 2, 3, 4, 5, 6)))
    # inside (reflex) corners between two front edges get an arc
    reflex = []
    for k in range(n_):
        d1, d2 = dirs[k - 1], dirs[k]
        V = pts[k]
        q = (V[0] + 2 * (-d1[0] + d2[0]), V[1] + 2 * (-d1[1] + d2[1]))
        reflex.append(front[k - 1] and front[k] and abs(d1[0] * d2[1] - d1[1] * d2[0]) > 0.9 and _is_free(q))
    rad = []
    for k in range(n_):
        if not reflex[k]:
            rad.append(0.0); continue
        lin = lens[k - 1] * (0.5 if reflex[k - 1] else 0.9)
        lout = lens[k] * (0.5 if reflex[(k + 1) % n_] else 0.9)
        rad.append(min(R_DU, lin, lout))
    out = []
    for k in range(n_):
        V, d1, d2, r = pts[k], dirs[k - 1], dirs[k], rad[k]
        if r > 1:
            P1 = (V[0] - d1[0] * r, V[1] - d1[1] * r)
            C = (P1[0] + d2[0] * r, P1[1] + d2[1] * r)
            a1 = math.atan2(P1[1] - C[1], P1[0] - C[0])
            P2 = (V[0] + d2[0] * r, V[1] + d2[1] * r)
            a2 = math.atan2(P2[1] - C[1], P2[0] - C[0])
            da = (a2 - a1 + math.pi) % (2 * math.pi) - math.pi
            steps = 16
            for s_ in range(steps + 1):
                a_ = a1 + da * s_ / steps
                out.append((C[0] + r * math.cos(a_), C[1] + r * math.sin(a_)))
        else:
            out.append(V)
    # drop consecutive duplicates
    clean = [out[0]]
    for q in out[1:]:
        if math.dist(q, clean[-1]) > 0.05:
            clean.append(q)
    if math.dist(clean[0], clean[-1]) < 0.05:
        clean.pop()
    return clean


loops = _trace(TOP)
loops = [lp for lp in loops if abs(_area(lp)) >= 4]
shaped = [(lp, _shape_loop([(x_ + GX0, y_ + GY0) for x_, y_ in lp])) for lp in loops]   # absolute du
# group: outer loops (largest-area sign) and holes
sign_outer = math.copysign(1, _area(max(loops, key=lambda lp: abs(_area(lp)))))
assemblies = []
for raw, sh in shaped:
    if math.copysign(1, _area(raw)) == sign_outer:
        assemblies.append({"raw": raw, "outer": sh, "holes": []})
for raw, sh in shaped:
    if math.copysign(1, _area(raw)) != sign_outer:
        pt = (raw[0][0] + GX0 + 0.5, raw[0][1] + GY0 + 0.5)
        for a_ in assemblies:
            if _inside(pt, [(x_ + GX0, y_ + GY0) for x_, y_ in a_["raw"]]):
                a_["holes"].append(sh); break
for f in TABLES:
    f["topPolygons"] = []
    f.pop("topMergedInto", None)
for a_ in assemblies:
    votes = defaultdict(int)
    for x_, y_ in a_["raw"]:
        for dx_ in (-1, 0):
            for dy_ in (-1, 0):
                i_, j_ = y_ + dy_, x_ + dx_
                if 0 <= i_ < owner.shape[0] and 0 <= j_ < owner.shape[1] and owner[i_, j_] >= 0:
                    votes[int(owner[i_, j_])] += 1
    if not votes:
        continue
    host = max(votes, key=votes.get)
    TABLES[host]["topPolygons"].append({"outer": [[round(x_, 2), round(y_, 2)] for x_, y_ in a_["outer"]],
                                        "holes": [[[round(x_, 2), round(y_, 2)] for x_, y_ in h] for h in a_["holes"]]})
    for other in votes:
        if other != host:
            TABLES[other]["topMergedInto"] = TABLES[host]["id"]
for k in STRAIGHT_IDX:   # straight box: the step-5 footprint outline, unshaped
    f = TABLES[k]
    m = owner == k
    ys_, xs_ = np.nonzero(m)
    f.pop("topMergedInto", None)
    if not len(xs_):
        f["topPolygons"] = []; continue
    bx0, by0 = int(xs_.min()), int(ys_.min())
    sub = m[by0:ys_.max() + 1, bx0:xs_.max() + 1]
    f["topPolygons"] = [{"outer": [[x_ + bx0 + GX0, y_ + by0 + GY0] for x_, y_ in _simplify_loop(lp, 0.01)], "holes": []}
                        for lp in _trace(sub) if abs(_area(lp)) >= 4]
for f in TABLES:
    area_ = sum(abs(_area(pg["outer"])) - sum(abs(_area(h)) for h in pg["holes"]) for pg in f["topPolygons"])
    f["topAreaM2"] = round(area_ / (U * U), 2)
    f["topShape"] = ("straight box (user)" if f.get("space") in STRAIGHT_SPACES
                     else "curved: smooth wave front, curved inside corners, square free ends")
for f in RECT_TABLES:
    x0_, y0_, x1_, y1_ = f["bbox"]
    f["topPolygons"] = [{"outer": [[x0_, y0_], [x1_, y0_], [x1_, y1_], [x0_, y1_]], "holes": []}]
g["tableShape"] = TABLE_SHAPE

# ---------------------------------------------------------------- final metadata
for s in g["spaces"]:
    poly = s["polygon"]
    area = abs(sum(poly[i][0] * poly[i - 1][1] - poly[i - 1][0] * poly[i][1] for i in range(len(poly)))) / 2
    s["areaM2"] = round(area / (U * U), 1)
allx = [pt[0] for w in FULL for pt in (w["a"], w["b"])]
ally = [pt[1] for w in FULL for pt in (w["a"], w["b"])]
g["extentsM"] = {"northSouth": round((max(allx) - min(allx)) / U, 1), "eastWest": round((max(ally) - min(ally)) / U, 1)}
g["geometryVersion"] = "final-1 (2026-12-06)"
g["status"] = ("FINAL WORKING PLAN: confirmed by the user against the hand-drawn plan and photos (2026-12-06). "
               "Approximate scale (+/-10%); not a measured survey. Replace calibration when real measurements exist.")
g["polishing"] = ["wall lines within 5 du snapped to one line", "walls axis-aligned; free ends closed onto perpendicular walls",
                  "same-type collinear wall pieces with gaps <= 15 du joined", "doors and windows snapped onto host walls"]
g.pop("pending", None)
g["openItems"] = ["real measurements (calibration)", "door hinge sides (swing direction is known)",
                  "room metadata (room-inventory.draft.csv)", "exact BenQ model numbers (size classes known)"]
with open(OUT_JSON, "w", encoding="utf-8") as f:
    json.dump(g, f, indent=1, ensure_ascii=False)

# ================================================================ render (PNG and SVG from the same primitives)
S = 3.0                      # px per du in the PNG
X0, Y0 = min(allx), min(ally)
MARGIN, TITLE_H, LEGEND_H = 150, 230, 330
W_PX = int((max(allx) - X0) * S + 2 * MARGIN)
H_PX = int((max(ally) - Y0) * S + 2 * MARGIN + TITLE_H + LEGEND_H)
prims = []  # (kind, data...)


def P(pt):
    return ((pt[0] - X0) * S + MARGIN, (pt[1] - Y0) * S + MARGIN + TITLE_H)


def line(a, b, col, w):
    prims.append(("line", P(a), P(b), col, w))


def poly(pts, fill, outline=None, w=1):
    prims.append(("poly", [P(p) for p in pts], fill, outline, w))


def text(xy, s, size, col="#1b2533", anchor="mm", bold=False, raw=False):
    prims.append(("text", xy if raw else P(xy), s, size, col, anchor, bold))


ROOM_FILL = {"room": "#eef3fb", "circulation": "#f6f6f4"}
for s in g["spaces"]:
    poly(s["polygon"], ROOM_FILL[s["kind"]])
for f in g["fixtures"]:
    if f["kind"] == "dais":
        poly(f["polygon"], "#f6dc8c", "#c9a63a", 2)
WALL_STYLE = {"solidExterior": ("#1d1d1d", None), "solid": ("#555555", None), "glazedClear": ("#7fd3ee", "#2b8fb3"),
              "glazedFull": ("#bfe8f8", "#1f6fd1"), "glazedTranslucent": ("#d9c8f0", "#7b4fc2"), "glazedStriped": ("#ffd9b0", "#d9771b")}
for w in FULL:
    fillc, edge = WALL_STYLE[w["construction"]]
    t = (w.get("thicknessM") or 0.15) * U * S
    line(w["a"], w["b"], edge or fillc, t)
    if edge:
        line(w["a"], w["b"], fillc, max(t - 4, 2))
        if w["construction"] == "glazedStriped":
            v = vertical(w); k = 1 if v else 0
            lo, hi = sorted((w["a"][k], w["b"][k]))
            z = lo
            while z < hi:
                p1 = [w["a"][0], z] if v else [z, w["a"][1]]
                p2 = [w["a"][0], min(z + 6, hi)] if v else [min(z + 6, hi), w["a"][1]]
                line(p1, p2, edge, max(t - 4, 2)); z += 12
for w in g["walls"]:
    if w["construction"] == "hubPanel":
        line(w["a"], w["b"], "#2f7d4f", 0.06 * U * S)
    elif w["construction"] in ("deskScreen", "tableBackMarker"):
        line(w["a"], w["b"], "#b0306e", 3)
for f in g["fixtures"]:
    if f["kind"] in ("hubTable", "benchDesk", "sideTable"):
        if f.get("topPolygons"):
            for pg in f["topPolygons"]:
                poly(pg["outer"], "#f1e3cf", "#8a5a2b", 2)
                for hole in pg["holes"]:
                    poly(hole, ROOM_FILL["room"], "#8a5a2b", 2)
        else:
            for a, b in (f.get("outlineSegments") or f["outlineSegmentsAsDrawn"]):
                line(a, b, "#8a5a2b", 3)
    elif f["kind"] == "conferenceTable":
        poly(f["outlinePolygon"], "#f1e3cf", "#8a5a2b", 3)
    elif f["kind"] == "networkRack":
        poly(f["polygon"], "#9aa3ad", "#3b444e", 3)
        text([(f["polygon"][0][0] + f["polygon"][2][0]) / 2, (f["polygon"][0][1] + f["polygon"][2][1]) / 2], "Rack", 22, "#1b2533")
for p in g["pillars"]:
    poly(p["polygon"], "#111111")
for o in g["openings"]:
    a, b = o["a"], o["b"]
    if o["kind"] == "window":
        line(a, b, "#ffffff", 0.23 * U * S + 2)
        line(a, b, "#6d7680", 3)
        horiz = abs(a[1] - b[1]) < 1
        off = 0.07 * U
        for sgn in (-1, 1):
            d = [0, sgn * off] if horiz else [sgn * off, 0]
            line([a[0] + d[0], a[1] + d[1]], [b[0] + d[0], b[1] + d[1]], "#6d7680", 2)
        continue
    line(a, b, "#ffffff", 0.23 * U * S + 4)
    horiz = abs(a[1] - b[1]) < 1
    for e in (a, b):  # jambs
        d = [0, 0.12 * U] if horiz else [0.12 * U, 0]
        line([e[0] - d[0], e[1] - d[1]], [e[0] + d[0], e[1] + d[1]], "#1d1d1d", 3)
    line(a, b, "#19a7b8", 4)
    mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
    into = next((s_ for s_ in g["spaces"] if s_["id"] == o.get("swingInto")), None)
    if into:
        nvec = [0, 1] if horiz else [1, 0]
        probe = [mid[0] + nvec[0] * 12, mid[1] + nvec[1] * 12]
        def inside(pg, x, y):
            c_ = False
            for i_ in range(len(pg)):
                x1_, y1_ = pg[i_ - 1]; x2_, y2_ = pg[i_]
                if (y1_ > y) != (y2_ > y) and x < (x2_ - x1_) * (y - y1_) / (y2_ - y1_) + x1_:
                    c_ = not c_
            return c_
        sgn = 1 if inside(into["polygon"], *probe) else -1
        n_ = [nvec[0] * sgn, nvec[1] * sgn]
        if isinstance(o.get("leaves"), list):  # D12: two leaves with known hinges, drawn open at 90 degrees
            ends = sorted([a, b], key=lambda q: q[1])
            for hinge, leaf in ((ends[0], o["leaves"][0]), (ends[1], o["leaves"][1])):
                r_ = leaf["widthM"] * U
                tip = [hinge[0] + n_[0] * r_, hinge[1] + n_[1] * r_]
                line(hinge, tip, "#19a7b8", 3)
        else:
            tri = [[mid[0] - (0 if not horiz else 8) + n_[0] * 3, mid[1] - (8 if not horiz else 0) + n_[1] * 3],
                   [mid[0] + (0 if not horiz else 8) + n_[0] * 3, mid[1] + (8 if not horiz else 0) + n_[1] * 3],
                   [mid[0] + n_[0] * 14, mid[1] + n_[1] * 14]]
            poly(tri, "#19a7b8")
    text([mid[0] + (0 if horiz else 16), mid[1] + (16 if horiz else 0)], o["id"], 22, "#11707c", "mm")
for d in g["devices"]:
    if d["kind"] == "wallDisplay":
        line(d["a"], d["b"], "#d62828", 10)
        mid = [(d["a"][0] + d["b"][0]) / 2, (d["a"][1] + d["b"][1]) / 2]
        text([mid[0], mid[1] + 14], d["id"] + (" · AD NEXUS" if d.get("role") else ""), 18, "#a11b1b", bold=True)
    elif d["kind"] == "rtxWorkstation":
        poly([[d["a"][0] - 4, d["a"][1]], [d["a"][0] + 4, d["a"][1]], [d["b"][0] + 4, d["b"][1]], [d["b"][0] - 4, d["b"][1]]], "#ff9fc0", "#b0306e", 2)
LABEL_POS = {"common-area": (1300, 785), "annex-passage": (512, 1160), "network-ahc-passage": (1556, 1000),
             "central-corridor": (1092, 420), "network-room": (1380, 1035), "cohort-c": (635, 1140), "genai-head-cabin": (400, 728)}
SHORT = {"common-area": "Common area", "annex-passage": "Passage", "network-ahc-passage": "Passage",
         "central-corridor": "Central corridor"}
for s in g["spaces"]:
    pts = s["polygon"]
    c = LABEL_POS.get(s["id"]) or (sum(p[0] for p in pts) / len(pts), sum(p[1] for p in pts) / len(pts))
    name = SHORT.get(s["id"], s["label"])
    vertical_label = s["id"] in ("annex-passage", "network-ahc-passage", "central-corridor")
    small = s["id"] in ("genai-head-cabin", "alcove", "conference-room")
    text(c, name, (30 if small else 40) if s["kind"] == "room" else 28, "#0f2a4a" if s["kind"] == "room" else "#4b5563",
         bold=s["kind"] == "room")
    if s["kind"] == "room":
        text([c[0], c[1] + 13], f"≈ {s['areaM2']:.0f} m²", 24, "#4b5563")

# title, north arrow, scale bar, legend (pixel space)
text((MARGIN, 60), "AD Space — department floor plan", 46, "#0f2a4a", "lm", True, raw=True)
text((MARGIN, 112), "AI & Data Science Department · final working plan · geometry final-1 (2026-12-06)", 24, "#4b5563", "lm", raw=True)
text((MARGIN, 150), f"Approximate scale (±10%), from the user's hand-drawn plan, photos and corrections; not a measured survey. "
                    f"Overall ≈ {g['extentsM']['northSouth']} m × {g['extentsM']['eastWest']} m.", 22, "#9a3412", "lm", raw=True)
nx, ny = W_PX - MARGIN - 40, 95
prims.append(("line", (nx - 70, ny), (nx + 40, ny), "#0f2a4a", 6))
prims.append(("poly", [(nx + 60, ny), (nx + 30, ny - 18), (nx + 30, ny + 18)], "#0f2a4a", None, 1))
text((nx + 85, ny), "N", 34, "#0f2a4a", "mm", True, raw=True)
text((nx - 20, ny + 40), "top of plan = West", 18, "#4b5563", "mm", raw=True)
by = H_PX - LEGEND_H + 40
bx = MARGIN
for i in range(5):
    prims.append(("poly", [(bx + i * U * S, by), (bx + (i + 1) * U * S, by), (bx + (i + 1) * U * S, by + 14), (bx + i * U * S, by + 14)],
                  "#1d1d1d" if i % 2 == 0 else "#ffffff", "#1d1d1d", 2))
for i in range(6):
    text((bx + i * U * S, by + 34), f"{i} m", 18, "#1d1d1d", "mm", raw=True)
LEG = [("Outer wall (solid)", "#1d1d1d"), ("Inner solid wall", "#555555"), ("Glass on hip-height base", "#2b8fb3"),
       ("Full-height clear glass", "#1f6fd1"), ("Translucent glass", "#7b4fc2"), ("Striped (frosted) glass", "#d9771b"),
       ("Half-height hub wall", "#2f7d4f"), ("Table top", "#8a5a2b"), ("Desk privacy screen", "#b0306e"),
       ("Door (triangle = opens towards)", "#19a7b8"), ("Window (fixed)", "#6d7680"), ("BenQ display", "#d62828"), ("Dais (one step)", "#e0b84a"),
       ("Pillar", "#111111")]
for i, (lab, col) in enumerate(LEG):
    lx = MARGIN + (i % 5) * ((W_PX - 2 * MARGIN) / 5)
    ly = by + 90 + (i // 5) * 52
    prims.append(("poly", [(lx, ly - 9), (lx + 60, ly - 9), (lx + 60, ly + 9), (lx, ly + 9)], col, None, 1))
    text((lx + 75, ly), lab, 22, "#1b2533", "lm", raw=True)

# ---- PNG
img = Image.new("RGB", (W_PX, H_PX), "white")
dr = ImageDraw.Draw(img)
FONTS = {}


def font(size, bold):
    key = (size, bold)
    if key not in FONTS:
        FONTS[key] = ImageFont.truetype("C:/Windows/Fonts/" + ("segoeuib.ttf" if bold else "segoeui.ttf"), size)
    return FONTS[key]


for pr in prims:
    if pr[0] == "line":
        _, a, b, col, w = pr
        dr.line([a, b], fill=col, width=max(1, int(round(w))))
    elif pr[0] == "poly":
        _, pts, fill, outline, w = pr
        dr.polygon(pts, fill=fill, outline=outline, width=int(w) if outline else 1)
    else:
        _, xy, s, size, col, anchor, bold = pr
        dr.text(xy, s, fill=col, font=font(size, bold), anchor=anchor)
img.save(OUT_PNG, dpi=(200, 200))

# ---- SVG
from xml.sax.saxutils import escape

out = [f'<svg xmlns="http://www.w3.org/2000/svg" width="{W_PX}" height="{H_PX}" viewBox="0 0 {W_PX} {H_PX}" '
       f'font-family="Segoe UI, Arial, sans-serif"><rect width="100%" height="100%" fill="white"/>']
ANCH = {"m": "middle", "l": "start", "r": "end"}
BOLD = ' font-weight="bold"'
for pr in prims:
    if pr[0] == "line":
        _, a, b, col, w = pr
        out.append(f'<line x1="{a[0]:.1f}" y1="{a[1]:.1f}" x2="{b[0]:.1f}" y2="{b[1]:.1f}" stroke="{col}" stroke-width="{w:.1f}"/>')
    elif pr[0] == "poly":
        _, pts, fill, outline, w = pr
        ps = " ".join(f"{x:.1f},{y:.1f}" for x, y in pts)
        st = f' stroke="{outline}" stroke-width="{w}"' if outline else ""
        out.append(f'<polygon points="{ps}" fill="{fill}"{st}/>')
    else:
        _, xy, s, size, col, anchor, bold = pr
        out.append(f'<text x="{xy[0]:.1f}" y="{xy[1]:.1f}" font-size="{size}" fill="{col}" text-anchor="{ANCH[anchor[0]]}" '
                   f'dominant-baseline="middle"{BOLD if bold else ""}>{escape(s)}</text>')
out.append("</svg>")
open(OUT_SVG, "w", encoding="utf-8").write("\n".join(out))
print("final:", OUT_JSON, OUT_PNG, img.size, OUT_SVG, "| x-snaps", mx, "| y-snaps", my, "| extents m", g["extentsM"])

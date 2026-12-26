# Trees, flowers and plants for every map, all our own: blender -b --factory-startup -P tools/lands/plants.py -- <out file> [picture.jpg] [names,with,commas]
# Every tree is made twice: near, and "far" for a distance (the game swaps them). kit.py holds the shapes and the file format.
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
MODELS = {}; TAU = 2 * PI; MASS = 10; NEEDLES, SPRAY = METAL, GLASS      # (among the leaves the game reads these two numbers as needles and as sprays of leaves)
SOFT = dict(bevel=0, cut=0, ao=False, smooth=80)
def add(name, fn, **o):
    def f(s): fn(s, random.Random(name))
    f.opts = {**SOFT, **o}; MODELS[name] = f
def V(*a): return Vector(a)

# ---------------------------------------------------------------- what trees are made of
def card(s, p, L, w, c, r, flat=0.0, out=None):
    """One spray of leaves: a small folded diamond, facing up and outwards more or less."""
    n = V(r.gauss(0, 1), r.gauss(0, 1), r.gauss(0.5, 0.8) + flat * 3)
    if out is not None: n = n * 0.6 + out * 1.5
    n.normalize(); u = n.cross(V(r.gauss(0, 1), r.gauss(0, 1), r.gauss(0, 1))).normalized(); v = n.cross(u); lift = n * L * 0.16
    s.add([p - u * L * 0.5, p - v * w * 0.5 + lift, p + u * L * 0.5, p + v * w * 0.5 + lift], [(0, 1, 2), (0, 2, 3)], c, LEAF)
def lump(s, p, R, c, r, n=9, m=5, sq=(1, 1, 0.8)):
    """A mass of leaves in the shade behind the sprays."""
    at = len(s.v); s.ball(R, c, MASS, tuple(p), n, m, sq); o, q = r.uniform(0, 6), r.uniform(2.2, 3.4)
    for v in s.v[at:]: d = v - p; k = 1 + 0.17 * math.sin(d.x * q + o) * math.sin(d.y * q + o) + 0.12 * math.sin(d.z * q * 1.3 + o); v.xyz = p + d * k
def edged(s, vs, ws, fs, c, k):
    """A piece whose surface breaks up into leaves or needles; ws: 1 in its middle, 0 at its ragged edge."""
    o = len(s.v); s.add(vs, fs, c, k)
    for a, w in enumerate(ws): s.limb[o + a] = (s.now[0], w)
def spray(s, p, R, c, r, out, n=6, sag=0.3):
    """A handful of twigs: a shallow cap of leaves. The game cuts it into single leaves (lands.js)."""
    m = (out * 1.25 + V(r.gauss(0, 0.5), r.gauss(0, 0.5), r.gauss(0.1, 0.5))).normalized(); u = m.cross(V(r.gauss(0, 1), r.gauss(0, 1), r.gauss(0, 1))).normalized(); v = m.cross(u); a0 = r.uniform(0, TAU); vs = [p + m * R * 0.08]
    for i in range(n): a = a0 + TAU * i / n; q = R * r.uniform(0.82, 1.2); vs.append(p + u * math.cos(a) * q + v * math.sin(a) * q - m * R * sag * r.uniform(0.6, 1.4))
    edged(s, vs, [1] + [0] * n, [(0, 1 + i, 1 + (i + 1) % n) for i in range(n)], c, SPRAY)
def crown(s, lumps, r, cols, dark, each=70, many=15, core=0.7, size=1.0, n=7, m=4, **_):
    """Masses of leaves: a dark heart, and sprays all round it."""
    for p, R, sq in lumps:
        p = V(*p); lump(s, p, R * core, r.choice(dark), r, n, m, sq); s.heart.append(p - V(0, 0, R * 0.3)); k = max(6, int(many * (0.55 + 0.45 * R * R / 1.7)))
        for i in range(k):
            z = 1 - 1.72 * (i + 0.5) / k; a = i * 2.399 + r.uniform(-0.4, 0.4); e = math.sqrt(max(0, 1 - z * z)); d = V(math.cos(a) * e, math.sin(a) * e, z); q = V(d.x * sq[0], d.y * sq[1], d.z * sq[2]) * R * r.uniform(0.72, 0.98)
            spray(s, p + q, (0.36 * R + 0.24) * r.uniform(0.85, 1.2) * size, r.choice(cols), r, d)
def limb(s, pts, r0, r1, c, n=7): s.tube([V(*p) for p in pts], [r0 + (r1 - r0) * i / (len(pts) - 1) for i in range(len(pts))], c, WOOD, n)
def foot(s, R, h, c, r, n=9):
    """The trunk's foot, spreading into its roots."""
    vs, fs = [], []
    for k, (q, z) in enumerate([(1.75, -0.25), (1.3, 0.12), (1.08, 0.5), (1.0, h)]):
        for j in range(n): a = TAU * j / n; e = R * q * (1 + (0.22 if j % 2 else -0.1) * (1 - k / 3)); vs.append((math.cos(a) * e, math.sin(a) * e, z))
    for k in range(3):
        for j in range(n): a, b = k * n + j, k * n + (j + 1) % n; fs.append((a, b, b + n, a + n))
    s.add(vs, fs, c, WOOD)
def farcrown(s, trunk, H, lumps, cols, bark, dark=None):
    H = max(H, min(p[2] for p, R, sq in lumps) + 0.5)      # the trunk always reaches up into the leaves
    s.cyl(trunk, H, bark, WOOD, (0, 0, -0.2), 7, trunk * 0.5)
    for p, R, sq in lumps[:6]:
        if math.hypot(p[0], p[1]) > 0.7: limb(s, [(0, 0, H * 0.62), (p[0] * 0.5, p[1] * 0.5, H * 0.62 + (p[2] - H * 0.62) * 0.6), p], trunk * 0.45, trunk * 0.12, bark, 4)
    s.now = (7, 0.4); crown(s, lumps, random.Random(3), cols, dark or [shaded(c) for c in cols[:2]], many=8, core=0.74, size=1.25, n=6, m=3)
def shaded(c): return "#" + "".join("%02x" % int(int(c[i:i + 2], 16) * 0.55) for i in (1, 3, 5))
def tree(name, bark, lumps, cols, dark, trunk=0.26, top=3.0, bend=0.25, limbs=True, far=None, farcols=None, **o):
    """A leafy tree: a trunk, a limb to every mass of leaves, the masses and the sprays round them."""
    def near(s, r):
        foot(s, trunk, 0.9, bark, r); P = [(0, 0, 0.7), (bend * 0.4, 0, top * 0.5), (bend, bend * 0.4, top)]; limb(s, P, trunk, trunk * 0.72, bark, 9)
        if limbs:
            for p, R, sq in lumps: m = ((p[0] + bend) * 0.42, (p[1] + bend * 0.4) * 0.42, top + (p[2] - top) * 0.45); limb(s, [(bend * 0.9, bend * 0.35, top - 0.35), m, p], trunk * 0.5, trunk * 0.12, bark, 6)
        s.now = (7, 0.6); crown(s, lumps, r, cols, dark, **o)
    add(name, near); fl = far or [(p, R * 1.06, sq) for p, R, sq in sorted(lumps, key=lambda a: -a[1])[:7]]
    add(name + "far", lambda s, r: farcrown(s, trunk, top + 1, fl, farcols or cols, bark, dark))
def ringof(n, d, z, R, sq=(1, 1, 0.75), turn=0.0, wave=0.0): return [((math.cos(turn + TAU * i / n) * d, math.sin(turn + TAU * i / n) * d, z + wave * math.sin(i * 2.3)), R * (0.9 + 0.2 * ((i * 7) % 5) / 5), sq) for i in range(n)]

# ---------------------------------------------------------------- the leafy trees
tree("oak", "#57483a", ringof(6, 2.5, 4.4, 1.75, wave=0.4) + ringof(4, 1.4, 6.1, 1.7, turn=0.5) + [((0, 0, 7.2), 1.5, (1, 1, 0.8))], ["#4d6a26", "#5b7a2e", "#3f5a20", "#6c8a36"], ["#26381a", "#2c401c"], 0.42, 2.6, 0.2, each=62)
tree("maple", "#665548", ringof(5, 1.7, 4.5, 1.55, wave=0.3) + ringof(4, 1.1, 6.1, 1.4, turn=0.4) + [((0, 0, 7.4), 1.15, (0.9, 0.9, 1.1))], ["#d9622a", "#e8862c", "#c8421e", "#f0a838"], ["#7a2c14", "#8a3a16"], 0.24, 2.8, 0.15, each=78, L=0.4, w=0.36)
tree("greenmaple", "#6b5a4a", ringof(5, 1.6, 4.3, 1.5, wave=0.4) + ringof(4, 1.0, 5.9, 1.35, turn=0.4) + [((0.1, 0, 7.1), 1.1, (0.9, 0.9, 1.1))], ["#86a838", "#9bbd44", "#74962e", "#b2cc58"], ["#3c5420", "#465e24"], 0.24, 2.7, 0.3, each=74, L=0.4, w=0.36)
tree("poplar", "#7d7466", [((0.1 * math.sin(i), 0.1 * math.cos(i), 1.9 + i * 0.95), 1.18 - 0.05 * max(0, i - 5) - 0.22 * (i == 0), (0.9, 0.9, 1.25)) for i in range(12)], ["#6f9438", "#83a846", "#5e8230", "#98b856"], ["#34491f", "#3c5422"], 0.2, 9.0, 0.05, limbs=False, each=60, L=0.32, w=0.26,
     far=[((0, 0, 2.7), 1.25, (0.9, 0.9, 1.5)), ((0, 0, 4.7), 1.35, (0.9, 0.9, 1.6)), ((0, 0, 7.0), 1.35, (0.9, 0.9, 1.6)), ((0, 0, 9.2), 1.25, (0.88, 0.88, 1.6)), ((0, 0, 11.2), 0.95, (0.85, 0.85, 1.7))])
tree("flame", "#7a6a5a", ringof(7, 3.0, 5.2, 1.35, (1.25, 1.25, 0.45), wave=0.25) + ringof(4, 1.4, 5.8, 1.5, (1.2, 1.2, 0.45), turn=0.3), ["#e8421c", "#f05a24", "#d8341a", "#f27a2c", "#5e8a34"], ["#41581f", "#5a2a14"], 0.3, 3.0, 0.4, each=88, L=0.36, w=0.32, flat=0.5)      # a gulmohar, all in red flower
tree("jacarandas", "#6e6052", ringof(6, 2.3, 5.0, 1.45, (1.1, 1.1, 0.7), wave=0.4) + ringof(3, 1.0, 6.3, 1.4, turn=0.5), ["#8a6fd8", "#9d84e4", "#7a5cc8", "#b4a0ee"], ["#4a3a80", "#54448c"], 0.26, 2.9, 0.4, each=84, L=0.36, w=0.3)
tree("rowan", "#6a5c50", ringof(5, 1.25, 3.9, 1.2, wave=0.3) + [((0.1, 0, 5.4), 1.25, (1, 1, 1))], ["#6e8c34", "#86a23e", "#5c7a2c", "#d8341c", "#e04824"], ["#34491f", "#3e5422"], 0.16, 2.3, 0.2, each=96, L=0.32, w=0.2)
tree("eucalypt", "#c9bba6", ringof(4, 1.6, 7.4, 1.25, (1.15, 1.15, 0.6), wave=0.7) + ringof(3, 0.8, 9.3, 1.2, (1.1, 1.1, 0.65), turn=0.8) + [((0.2, 0, 10.4), 0.9, (1, 1, 0.8))], ["#7f9670", "#91a880", "#6c8460", "#a4b890"], ["#43543c", "#4c5e42"], 0.22, 5.6, 0.5, each=80, L=0.42, w=0.16)
tree("acacia", "#5d4c3c", ringof(6, 2.8, 4.9, 1.25, (1.35, 1.35, 0.3), wave=0.12) + ringof(3, 1.2, 5.25, 1.4, (1.3, 1.3, 0.3), turn=0.4), ["#7d8a3a", "#8f9a46", "#6b782e", "#a3a652"], ["#3c4620", "#465024"], 0.22, 2.6, 0.45, each=84, L=0.3, w=0.22, flat=0.8)      # flat on top, as on the plains

def blossom(name, cols, dark, seed, spread, H, droop=0.0):      # a cherry in full flower: dark branching wood, clouds of petals, a few fallen ones
    lumps = ringof(6, spread, H, 1.15, (1.15, 1.15, 0.75), turn=seed, wave=0.45) + ringof(4, spread * 0.5, H + 1.25, 1.2, (1.1, 1.1, 0.8), turn=seed + 0.5) + [((0, 0, H + 2.1), 0.95, (1, 1, 0.8))]
    def near(s, r):
        bark = "#4a3833"; foot(s, 0.21, 0.6, bark, r); limb(s, [(0, 0, 0.5), (0.12, 0.05, 1.1), (0.1, 0.1, 1.7)], 0.21, 0.17, bark, 9); ends = []
        for i in range(6): a = seed + i * TAU / 6; e = V(math.cos(a) * spread, math.sin(a) * spread, H + 0.1); m = V(math.cos(a) * spread * 0.45, math.sin(a) * spread * 0.45, 1.6 + (H - 1.6) * 0.62); limb(s, [(0.1, 0.1, 1.55), m, e], 0.12, 0.03, bark, 6); ends += [(m, e)]
        for m, e in ends:
            for q in range(3): p = m.lerp(e, 0.3 + 0.3 * q); limb(s, [p, p + V(r.uniform(-0.6, 0.6), r.uniform(-0.6, 0.6), r.uniform(0.5, 1.2))], 0.035, 0.01, bark, 4)
        s.now = (7, 0.6); crown(s, lumps, r, cols, dark, each=118, L=0.24, w=0.22)
        if droop:
            for i in range(26):
                a = r.uniform(0, TAU); d = spread * r.uniform(0.75, 1.35); z = H + r.uniform(-0.2, 0.4)
                for k in range(9): card(s, V(math.cos(a) * d * (1 + 0.012 * k), math.sin(a) * d * (1 + 0.012 * k), z - k * droop), 0.2, 0.18, r.choice(cols), r)
        s.now = (0, 0)
        for i in range(60): a, d = r.uniform(0, TAU), (spread + 1.3) * math.sqrt(r.random()); card(s, V(math.cos(a) * d, math.sin(a) * d, 0.09), 0.1, 0.09, r.choice(cols), r, 3)
    add(name, near); add(name + "far", lambda s, r: farcrown(s, 0.2, H, [(p, R * 1.1, sq) for p, R, sq in lumps[4:]] + [((0, 0, H), spread + 0.75, (1, 1, 0.42))], cols, "#4a3833", dark))
blossom("cherry", ["#f7b4cd", "#f29ab8", "#fbd0de", "#ee86aa"], ["#c8708e", "#b8607e"], 0.2, 1.9, 3.3)
blossom("cherrydeep", ["#ec6a9c", "#e0528a", "#f48cb2", "#d8447c"], ["#a03860", "#8c2e54"], 0.9, 1.6, 3.7)
blossom("cherrywhite", ["#fdf6f2", "#f8e6ea", "#ffffff", "#f6d8e0"], ["#c8b0b4", "#b8a0a6"], 1.6, 1.7, 3.4)
blossom("weepingcherry", ["#f6a8c6", "#ee8fb4", "#fac6d8"], ["#bc688a", "#ac5a7a"], 0.5, 2.0, 3.8, 0.27)

def willow(s, r):
    bark = "#6a5a46"; foot(s, 0.34, 0.8, bark, r); limb(s, [(0, 0, 0.6), (0.2, 0.05, 1.8), (0.15, 0.2, 3.0)], 0.34, 0.24, bark, 9); lumps = ringof(6, 1.5, 5.0, 1.3, (1, 1, 0.7), wave=0.3) + [((0, 0, 6.0), 1.4, (1, 1, 0.7))]
    for p, R, sq in lumps: limb(s, [(0.15, 0.2, 2.8), (p[0] * 0.5, p[1] * 0.5, 4.2), p], 0.14, 0.03, bark, 6)
    s.now = (7, 0.7); cols = ["#93ad48", "#a6be58", "#809a3c", "#b8cc6a"]; crown(s, lumps, r, cols, ["#46581f", "#506424"], each=44, L=0.36, w=0.16)
    for i in range(86):
        a = r.uniform(0, TAU); d = r.uniform(1.7, 2.9); z = 5.6 - (d - 1.7) * 0.7 + r.uniform(-0.3, 0.3); n = r.randint(7, 12); ca, sa = math.cos(a), math.sin(a)
        for k in range(n): t = k / n; q = d + 0.45 * math.sin(t * 1.6); y = z - k * 0.4; x_, y_ = ca * q, sa * q; card(s, V(x_ + r.uniform(-0.05, 0.05), y_ + r.uniform(-0.05, 0.05), max(0.35, y)), 0.5, 0.13, r.choice(cols), r, 0, V(ca, sa, 0.1))
add("willow", willow); add("willowfar", lambda s, r: farcrown(s, 0.3, 4, [((0, 0, 5.2), 2.5, (1, 1, 0.62))] + ringof(6, 1.9, 3.4, 1.25, (1, 1, 1.75)), ["#93ad48", "#809a3c", "#a6be58"], "#6a5a46"),)

def baobab(s, r):
    bark = "#8c7a68"; vs = [(1.35, -0.3), (1.12, 0.3), (1.0, 1.4), (1.02, 2.8), (0.86, 4.0), (0.5, 4.7), (0.1, 4.9)]; s.lathe(vs, bark, WOOD, n=13, ribs=13, rib=0.07); lumps = []
    for i in range(9): a = i * TAU / 9; L = r.uniform(1.7, 2.7); e = (math.cos(a) * L, math.sin(a) * L, 5.4 + r.uniform(0, 1.2)); limb(s, [(math.cos(a) * 0.55, math.sin(a) * 0.55, 4.0), (e[0] * 0.55, e[1] * 0.55, 4.9), e], 0.24, 0.05, bark, 6); lumps.append((e, r.uniform(0.6, 0.85), (1.2, 1.2, 0.6)))
    s.now = (7, 0.4); crown(s, lumps, r, ["#6f8a3a", "#829c46", "#5e7830"], ["#3a4a20"], each=130, L=0.3, w=0.22)
add("baobab", baobab); add("baobabfar", lambda s, r: (s.lathe([(1.2, -0.3), (1.0, 1.4), (0.95, 3.4), (0.4, 4.8)], "#8c7a68", WOOD, n=7), farcrown(s, 0.1, 4, ringof(6, 1.9, 5.6, 0.95, (1.2, 1.2, 0.6)), ["#6f8a3a", "#5e7830"], "#8c7a68")),)

# ---------------------------------------------------------------- needles
def fir(name, H, R, layers, cols, bark, droop, seed, gap=0.0, snow=None):
    """A fir of many boughs: every bough a ridge with needles hanging on both sides."""
    def near(s, r):
        limb(s, [(0, 0, -0.2), (0, 0, H * 0.5), (0.03, 0.02, H)], 0.16 + H * 0.008, 0.02, bark, 7); s.now = (7, 0.4)
        for i in range(layers):
            q = i / (layers - 1); z = gap + 0.6 + (H - gap - 1.0) * q ** 0.92; L0 = R * (1 - q) ** 0.8 + 0.22; n = max(5, int(9 - 3 * q)); a0 = i * 1.1
            for j in range(n):
                a = a0 + TAU * j / n + r.uniform(-0.14, 0.14); L = L0 * r.uniform(0.82, 1.12); ca, sa = math.cos(a), math.sin(a); w = L * 0.34 + 0.12; c = r.choice(cols); p = lambda t, e, d: (ca * L * t - sa * e, sa * L * t + ca * e, z + 0.1 - droop * L * t * t + d)
                w *= 1.3; edged(s, [p(0.02, 0, 0.12), p(0.42, 0, 0.12), p(1.06, 0, 0.0), p(0.26, -w, -0.18), p(0.74, -w * 0.8, -0.16), p(0.26, w, -0.18), p(0.74, w * 0.8, -0.16)], [1, 1, 0.15, 0, 0, 0, 0], [(0, 3, 1), (1, 3, 4), (1, 4, 2), (0, 1, 5), (1, 6, 5), (1, 2, 6)], c, NEEDLES)
                if snow and r.random() < 0.8: edged(s, [p(0.12, 0, 0.17), p(0.5, 0, 0.17), p(1.0, 0, 0.06), p(0.5, -w * 0.72, 0.0), p(0.5, w * 0.72, 0.0)], [0.7, 1, 0.2, 0, 0], [(0, 3, 1), (1, 3, 2), (0, 1, 4), (1, 2, 4)], snow, NEEDLES)
        s.add([(0.12, 0, H - 0.5), (-0.06, 0.1, H - 0.5), (-0.06, -0.1, H - 0.5), (0, 0, H + 0.45)], [(0, 1, 3), (1, 2, 3), (2, 0, 3)], cols[0], MASS); s.heart = "axis"
    def far(s, r):
        s.cyl(0.18, H * 0.6, bark, WOOD, (0, 0, -0.2), 4, 0.08); s.now = (7, 0.4)
        s.heart = "axis"; many = 9 if snow is None else 10
        for i in range(many):
            q = i / many; z = gap + 0.45 + (H - gap - 0.4) * q; R0 = (R * (1 - q) ** 0.85 + 0.2) * 1.1; vs = [(0, 0, min(H + 0.4, z + (H - gap) / many * 1.9))]
            for j in range(9): a = TAU * j / 9 + i * 1.3; w = R0 * (1.08 if j % 2 else 0.72); vs.append((math.cos(a) * w, math.sin(a) * w, z - droop * R0 * 0.6))
            edged(s, vs, [1] + [0] * 9, [(0, 1 + j, 1 + (j + 1) % 9) for j in range(9)], snow if snow and i % 2 else cols[i % len(cols)], NEEDLES)
    add(name, near, smooth=25); add(name + "far", far, smooth=25)
fir("spruce", 11.5, 2.2, 15, ["#35503c", "#3f5c46", "#2d4634"], "#5a4636", 0.34, 2)
fir("bluespruce", 8.5, 2.3, 12, ["#7d9ea2", "#8fb0b2", "#6c8c92"], "#665448", 0.12, 5)
fir("snowfir", 10.5, 2.3, 14, ["#3a5246", "#46604f", "#304638"], "#54463a", 0.42, 7, snow="#f2f6fb")
fir("larch", 11.0, 1.9, 14, ["#d8a22c", "#e6b63c", "#c48c22"], "#6a5240", 0.24, 9, 0.5)
fir("cypress", 9.0, 0.78, 20, ["#2f4a2a", "#3a5832", "#264022"], "#5c4a3a", -0.5, 11)

def pine(s, r):                                          # tall and bare, its needles in cushions at the ends of the boughs
    bark = "#8a5638"; limb(s, [(0, 0, -0.2), (0.1, 0.05, 3), (0.0, 0.15, 6.5), (0.15, 0.1, 9.6)], 0.27, 0.09, bark, 9); lumps = []
    for i in range(11): z = 5.4 + i * 0.42; a = i * 2.4; L = 2.3 * (1 - (i / 11) ** 1.6 * 0.72) * r.uniform(0.8, 1.1); e = (math.cos(a) * L, math.sin(a) * L, z + 0.7); limb(s, [(0.06, 0.1, z), (e[0] * 0.5, e[1] * 0.5, z + 0.15), e], 0.07, 0.02, bark, 5); lumps.append((e, r.uniform(0.72, 0.95), (1.15, 1.15, 0.5)))
    lumps.append(((0.15, 0.1, 10.3), 0.9, (1, 1, 0.8))); s.now = (7, 0.4); crown(s, lumps, r, ["#4a6c36", "#587c40", "#3c5a2c"], ["#24381c"], each=120, L=0.4, w=0.09)
add("redpine", pine); add("redpinefar", lambda s, r: farcrown(s, 0.24, 9, ringof(5, 1.6, 7.2, 1.15, (1.1, 1.1, 0.55), wave=0.7) + ringof(3, 0.8, 9.2, 1.1, (1, 1, 0.6), turn=0.5), ["#4a6c36", "#3c5a2c"], "#8a5638"),)

# ---------------------------------------------------------------- warm places
def frond(s, o, a, L, up, fall, cols, r, w=0.42, n=9, hang=0.35):
    """A palm leaf: a bending rib with narrow leaflets down both sides."""
    ca, sa = math.cos(a), math.sin(a); at = lambda t: o + V(ca * L * t * (1 - 0.12 * t), sa * L * t * (1 - 0.12 * t), L * (up * t - fall * t * t)); s.tube([at(t) for t in (0, 0.35, 0.7, 1)], [0.035, 0.028, 0.018, 0.006], "#8a9a4a", WOOD, 4)
    for k in range(1, n + 1):
        t = k / (n + 0.3); p = at(t); W = w * L * 0.42 * math.sin(PI * (0.14 + 0.8 * t)) + 0.08; c = r.choice(cols); step = L / n * 0.62; d = at(min(1, t + 0.08)) - p; d.normalize()
        for e in (-1, 1): q = V(-sa * e, ca * e, 0); s.add([p - d * step * 0.45, p + d * step * 0.45, p + q * W + d * step * 1.1 - V(0, 0, W * hang)], [(0, 1, 2)], c, LEAF)
def palm(name, H, lean, R, L, n, cols, bark, fruit, fat=1.0, up=0.55, fall=1.05):
    def near(s, r):
        pts = [(lean * (t ** 1.7) * H, 0, t * H - 0.2) for t in (0, 0.12, 0.3, 0.5, 0.7, 0.86, 1)]; s.tube([V(*p) for p in pts], [R * 1.5 * fat, R * 1.12 * fat, R, R * 0.92, R * 0.88, R * 0.9, R * 1.05 * fat], bark, WOOD, 9); o = V(*pts[-1])
        for i in range(int(H * 2.1)): t = (i + 1) / (H * 2.1 + 1); s.lathe([(R * 1.07, 0), (R * 1.0, 0.07)], "#6b5a48", WOOD, (lean * (t ** 1.7) * H, 0, t * H - 0.2), 8, cap=False)
        for i in range(fruit[0]): a = i * 2.4; s.ball(fruit[1], fruit[2], WOOD, (o.x + math.cos(a) * R * 1.8, o.y + math.sin(a) * R * 1.8, o.z - 0.25 - 0.1 * (i % 3)), 7, 5)
        s.now = (7, 0.3)
        for i in range(n): q = i / n; frond(s, o, i * 2.399, L * r.uniform(0.86, 1.1), up + 0.75 * (1 - q) - 0.35 * q, fall, cols, r)
    def far(s, r):
        s.tube([V(lean * (t ** 1.7) * H, 0, t * H - 0.2) for t in (0, 0.4, 0.75, 1)], [R * 1.3, R, R, R], bark, WOOD, 5); o = V(lean * H, 0, H - 0.2); s.now = (7, 0.3)
        for i in range(15):                                 # feathered leaves: a rib, and an edge that frays (see NEEDLES)
            a = i * 2.399; u = up + 0.6 - 1.0 * i / 15; ca, sa = math.cos(a), math.sin(a); l = L * 1.04; W = l * 0.2; g = lambda t, e: o + V(ca * l * t * (1 - 0.12 * t) - sa * e, sa * l * t * (1 - 0.12 * t) + ca * e, l * (u * t - fall * t * t) - abs(e) * 0.55)
            T = (0, 0.3, 0.65, 1); vs = [g(t, 0) for t in T] + [g(t, k * W * q) for k in (-1, 1) for t, q in ((0.12, 0.7), (0.45, 1.05), (0.85, 0.75))]; edged(s, vs, [1, 1, 1, 0.2] + [0] * 6, [(0, 4, 1), (1, 4, 5), (1, 5, 2), (2, 5, 6), (2, 6, 3), (0, 1, 7), (1, 8, 7), (1, 2, 8), (2, 9, 8), (2, 3, 9)], cols[i % len(cols)], NEEDLES)
        s.heart = [o - V(0, 0, L * 0.7)]
    add(name, near); add(name + "far", far)
palm("coconut", 9.5, 0.2, 0.17, 3.6, 19, ["#6f9a36", "#82ad42", "#5c852c", "#a3b84c"], "#9a8a74", (8, 0.15, "#7a8a34"))
palm("datepalm", 7.0, 0.02, 0.27, 3.2, 28, ["#7d9468", "#8fa678", "#6b8258"], "#7a6448", (12, 0.09, "#c8742a"), 1.1, 0.75, 1.0)
palm("fanpalm", 5.0, 0.05, 0.15, 2.0, 24, ["#5f8f3a", "#74a546", "#4c7a2e"], "#84725c", (0, 0, ""), 1.0, 0.8, 1.15)
def banana(s, r):
    for k in range(3):
        x, y = math.cos(k * 2.1) * 0.45, math.sin(k * 2.1) * 0.45; H = 2.0 + 0.5 * (k == 0); s.now = (0, 0); s.tube([V(x, y, -0.1), V(x * 1.1, y * 1.1, H * 0.6), V(x * 1.2, y * 1.2, H)], [0.17, 0.13, 0.08], "#8a9a54", WOOD, 8); s.now = (7, 0.7)
        for i in range(7):
            a = i * 2.399 + k; L = r.uniform(1.6, 2.4); w = 0.34; ca, sa = math.cos(a), math.sin(a); o = V(x * 1.2, y * 1.2, H); g = lambda t, e: o + V(ca * L * t - sa * e * w, sa * L * t + ca * e * w, L * (1.0 * t - 0.95 * t * t) - abs(e) * 0.12); ts = [0, 0.18, 0.4, 0.62, 0.82, 1]; ws = [0.1, 0.8, 1, 0.95, 0.7, 0.05]; vs = [v for t, q in zip(ts, ws) for v in (g(t, -q), g(t, 0), g(t, q))]
            s.add(vs, [f for m in range(5) for f in ((m * 3, m * 3 + 3, m * 3 + 4, m * 3 + 1), (m * 3 + 1, m * 3 + 4, m * 3 + 5, m * 3 + 2))], r.choice(["#6fa838", "#84ba46", "#5c942e"]), LEAF)
add("banana", banana)
def bamboo(s, r):
    for k in range(26):
        a, d = r.uniform(0, TAU), 0.85 * math.sqrt(r.random()); H = r.uniform(5.0, 8.2); x, y = math.cos(a) * d, math.sin(a) * d; o = r.uniform(0.6, 1.9); c = r.choice(["#8fa83c", "#a3b84a", "#7c9432", "#b8b45a"]); g = lambda t: V(x + math.cos(a) * o * t ** 2.4, y + math.sin(a) * o * t ** 2.4, H * t - 0.35 * o * t ** 4); s.now = (7, 0.4); s.tube([g(t) for t in (0, 0.3, 0.6, 0.82, 1)], [0.05, 0.045, 0.036, 0.024, 0.006], c, WOOD, 5)
        for i in range(24): t = r.uniform(0.35, 1); p = g(t) + V(r.gauss(0, 0.26), r.gauss(0, 0.26), r.gauss(0, 0.16)); card(s, p, 0.42, 0.09, r.choice(["#7fa836", "#94bc46", "#6a922c"]), r)
add("bamboo", bamboo); add("bamboofar", lambda s, r: ([s.tube([V(math.cos(i) * 0.5, math.sin(i) * 0.5, 0), V(math.cos(i) * 0.7, math.sin(i) * 0.7, 4), V(math.cos(i) * 1.5, math.sin(i) * 1.5, 6.6)], [0.07, 0.06, 0.02], "#8fa83c", WOOD, 3) for i in range(8)], farcrown(s, 0.05, 1, ringof(5, 1.0, 5.2, 0.95, (0.9, 0.9, 1.5)), ["#7fa836", "#6a922c"], "#8fa83c")), smooth=180)
def saguaro(s, r):
    g = "#5a7a48"
    def arm(P, R): s.tube([V(*p) for p in P], [R] * (len(P) - 1) + [R * 0.55], g, WOOD, 12); s.ball(R * 0.9, g, WOOD, P[-1], 10, 6, (0.75, 0.75, 0.8))
    arm([(0, 0, -0.2), (0, 0, 2), (0, 0, 4.2), (0, 0, 5.2)], 0.3); arm([(0.2, 0, 1.9), (0.9, 0, 2.0), (1.1, 0, 2.6), (1.1, 0, 4.0)], 0.2); arm([(-0.2, 0.05, 2.5), (-0.8, 0.1, 2.6), (-0.98, 0.1, 3.1), (-0.98, 0.1, 4.3)], 0.18); arm([(0, 0.2, 3.0), (0.05, 0.62, 3.1), (0.05, 0.75, 3.8)], 0.15)
    for i in range(9): a = i * 0.7; petals(s, 6, 0.09, 0.06, "#f6f0e2", (math.cos(a) * 0.14, math.sin(a) * 0.14, 5.36), 0.6, "#f0c23c")
def joshua(s, r):
    bark = "#7c6a54"; tips = []
    def go(p, d, L, R, k):
        e = p + d * L; s.now = (0, 0); s.tube([p, p.lerp(e, 0.5) + V(r.uniform(-0.05, 0.05), 0, 0), e], [R, R * 0.92, R * 0.85], bark, WOOD, 7)
        if k == 0: tips.append((e, d)); return
        for i in range(2 if k < 3 else 3): a = r.uniform(0, TAU); go(e, (d * 0.7 + V(math.cos(a + i * 2.2) * 0.75, math.sin(a + i * 2.2) * 0.75, 0.42)).normalized(), L * 0.68, R * 0.8, k - 1)
    go(V(0, 0, -0.2), V(0.05, 0, 1), 1.7, 0.2, 3); s.now = (7, 0.2)
    for e, d in tips:
        for i in range(30): a, b = r.uniform(0, TAU), r.uniform(-0.5, 1.4); q = V(math.cos(a) * math.cos(b), math.sin(a) * math.cos(b), math.sin(b)); u = q.cross(V(0.3, 0.2, 1)).normalized() * 0.035; s.add([e - u, e + u, e + q * r.uniform(0.34, 0.5)], [(0, 1, 2)], r.choice(["#7d9050", "#93a45e", "#6a7c42"]), LEAF)
def petals(s, n, r, w, c, at, tilt=0.35, eye=None, layers=1):
    for q in range(layers):
        for j in range(n):
            a = TAU * (j + q * 0.5) / n; ca, sa = math.cos(a), math.sin(a); f = r * (1 - 0.25 * q); up = tilt + q * 0.4; p = lambda d, e: (at[0] + ca * d * f - sa * e * w, at[1] + sa * d * f + ca * e * w, at[2] + d * f * up + 0.004 * q); s.add([p(0.05, 0), p(0.55, -0.5), p(1, -0.28), p(1.03, 0.28), p(0.55, 0.5)], [(0, 1, 2, 3, 4)], c, LEAF)
    if eye: s.ball(r * 0.26, eye, LEAF, (at[0], at[1], at[2] + r * 0.12), 7, 4, (1, 1, 0.7))
add("saguaro", saguaro); add("joshua", joshua)
def snag(s, r):                                          # a tree that died long ago
    bark = "#8f857a"; foot(s, 0.24, 0.7, bark, r)
    def go(p, d, L, R, k):
        e = p + d * L; m = p.lerp(e, 0.5) + V(r.uniform(-0.14, 0.14), r.uniform(-0.14, 0.14), 0) * L * 0.5; s.tube([p, m, e], [R, R * 0.8, R * 0.55], bark, WOOD, 7 if k > 1 else 4)
        if k: [go(p.lerp(e, r.uniform(0.6, 1)), (d * 0.8 + V(r.gauss(0, 0.62), r.gauss(0, 0.62), 0.25)).normalized(), L * r.uniform(0.55, 0.75), R * 0.5, k - 1) for _ in range(3)]
    go(V(0, 0, 0.5), V(0.08, 0.02, 1), 2.6, 0.24, 3)
add("snag", snag)
def silver(s, r):                                        # a silver birch: white bark with dark bands, fine hanging twigs
    limb(s, [(0, 0, -0.2), (0.1, 0.05, 2.4), (0.0, 0.1, 5), (0.15, 0.05, 8)], 0.17, 0.04, "#e6dfd2", 9); lumps = ringof(4, 1.0, 5.0, 1.05, (1, 1, 0.9), wave=0.7) + ringof(3, 0.7, 6.8, 1.0, (0.95, 0.95, 1.0), turn=0.6) + [((0.1, 0, 8.2), 0.8, (0.9, 0.9, 1.1))]
    for i in range(16): z = 0.3 + i * 0.33; a = i * 2.1; s.box(0.13, 0.02, 0.035, "#3c342e", WOOD, (0.04 * z / 2 + math.sin(a) * 0.16, -math.cos(a) * 0.16, z), rz=a)
    for p, R, sq in lumps: limb(s, [(0.05, 0.08, p[2] - 1.5), (p[0] * 0.5, p[1] * 0.5, p[2] - 0.5), p], 0.05, 0.012, "#cfc6b8", 5)
    s.now = (7, 0.8); crown(s, lumps, r, ["#a9bc4a", "#bccb5c", "#93a83c", "#d2cc5a"], ["#5c6c28"], each=104, L=0.26, w=0.2)
add("silverbirch", silver); add("silverbirchfar", lambda s, r: farcrown(s, 0.15, 6, [((0, 0, 5.0), 1.5, (1, 1, 0.95)), ((0.1, 0, 7.2), 1.25, (0.95, 0.95, 1.1))], ["#a9bc4a", "#93a83c"], "#e6dfd2"), smooth=180)

# ---------------------------------------------------------------- flowers
def blade(s, x, y, a, L, w, c, up=0.9, bend=0.5, z=0): ca, sa = math.cos(a), math.sin(a); p = lambda t, e: (x + ca * t * L * 0.6 - sa * e * w, y + sa * t * L * 0.6 + ca * e * w, z + L * (up * t - bend * t * t)); s.add([p(0, 0), p(0.4, -0.5), p(0.4, 0.5), p(1, 0)], [(0, 1, 2), (1, 3, 2)], c, LEAF)
G1, G2, G3 = ["#4f7d2c", "#5d8f34", "#426b27"], ["#7d9a62", "#8fab72", "#6b8852"], ["#6a9438", "#7ca644", "#58802e"]
def bed(name, n, spread, tall, head, leaves=G1, stem="#5a7a34", blades=3, bw=0.05, bl=0.3):
    def f(s, r):
        s.now = (7, 1)
        for i in range(n):
            a, d = r.uniform(0, TAU), spread * math.sqrt(r.random()); x, y, h = math.cos(a) * d, math.sin(a) * d, tall * r.uniform(0.72, 1.15); lx, ly = r.uniform(-0.05, 0.05), r.uniform(-0.05, 0.05); s.tube([V(x, y, 0), V(x + lx * 0.4, y + ly * 0.4, h * 0.6), V(x + lx, y + ly, h)], [0.008, 0.007, 0.004], stem, LEAF, 3); head(s, r, x + lx, y + ly, h)
            for q in range(blades): blade(s, x, y, r.uniform(0, 6.3), bl * r.uniform(0.7, 1.3), bw, r.choice(leaves))
    add(name, f)
def spike(s, r, x, y, h, cols, L, R, n):                 # small bells all the way up a stem
    for i in range(n): t = i / n; a = i * 2.4; q = R * (1 - 0.75 * t); s.add([(x + math.cos(a) * 0.008, y + math.sin(a) * 0.008, h - L + L * t), (x + math.cos(a - 0.5) * q, y + math.sin(a - 0.5) * q, h - L + L * t + 0.02), (x + math.cos(a) * q * 1.25, y + math.sin(a) * q * 1.25, h - L + L * t - 0.015), (x + math.cos(a + 0.5) * q, y + math.sin(a + 0.5) * q, h - L + L * t + 0.02)], [(0, 1, 2), (0, 2, 3)], cols[min(len(cols) - 1, int(t * len(cols)))], LEAF)
def cup(s, x, y, h, c, R=0.055, H=0.11): [s.add([(x, y, h - 0.02), (x + math.cos(a - 0.62) * R, y + math.sin(a - 0.62) * R, h + H * 0.45), (x + math.cos(a) * R * 0.72, y + math.sin(a) * R * 0.72, h + H), (x + math.cos(a + 0.62) * R, y + math.sin(a + 0.62) * R, h + H * 0.45)], [(0, 1, 2), (0, 2, 3)], c, LEAF) for a in (0, 1.05, 2.09, 3.14, 4.19, 5.24)]
bed("tulip", 14, 0.55, 0.42, lambda s, r, x, y, h: cup(s, x, y, h, r.choice(["#e0342c", "#f2b81c", "#e86a9c", "#f6ede2", "#8a3a8c"])), G2, bw=0.07, bl=0.36)
bed("lupin", 9, 0.55, 0.85, lambda s, r, x, y, h: spike(s, r, x, y, h, r.choice([["#6a4fc8", "#8a6fe0", "#b8a8f0"], ["#e0609c", "#f08cb8", "#f8c4d8"], ["#3f6fd0", "#6a94e4", "#b0c8f4"]]), 0.48, 0.075, 34), G3, bw=0.05)
bed("redpoppy", 13, 0.6, 0.46, lambda s, r, x, y, h: petals(s, 4, 0.11, 0.15, r.choice(["#e0301c", "#ee4a24", "#d42418"]), (x, y, h), 0.45, "#1c1614"), G3)
bed("lavender", 26, 0.5, 0.5, lambda s, r, x, y, h: spike(s, r, x, y, h, ["#7a5cc0", "#8f74d2", "#a48ce0"], 0.17, 0.032, 12), G2, "#7d9a62", 2, 0.03, 0.26)
def sunhead(s, r, x, y, h):                              # a sunflower looks sideways, a little upwards; the heads of one clump look all round
    a = math.atan2(y, x) + r.uniform(-0.5, 0.5); n = V(math.cos(a) * 0.9, math.sin(a) * 0.9, 0.42).normalized(); u = V(-math.sin(a), math.cos(a), 0); w = n.cross(u); o = V(x, y, h) + n * 0.05; c = r.choice(["#f6b81a", "#f8c82c"])
    P = lambda q, d, k=0: tuple(o + (u * math.cos(q) + w * math.sin(q)) * d + n * k)
    for ring in (0, 1):
        for j in range(15): q = TAU * (j + ring * 0.5) / 15; L = 0.175 - 0.02 * ring; s.add([P(q, 0.06, 0.004 * ring), P(q - 0.2, L * 0.62, 0.012), P(q, L, 0.03), P(q + 0.2, L * 0.62, 0.012)], [(0, 1, 2, 3)], c, LEAF)
    for d, k, tone in ((0.082, 0.012, "#5a3418"), (0.045, 0.026, "#33200f")): s.add([P(0, 0, k + 0.012)] + [P(TAU * j / 10, d, k) for j in range(10)], [(0, 1 + j, 1 + (j + 1) % 10) for j in range(10)], tone, LEAF)
    s.add([P(0, 0, -0.03)] + [P(TAU * j / 8, 0.075, -0.004) for j in range(8)], [(0, 1 + (j + 1) % 8, 1 + j) for j in range(8)], "#5f8a34", LEAF)
bed("sunflower", 7, 0.5, 1.45, sunhead, G1, "#5f8a34", 5, 0.2, 0.6)
bed("iris", 9, 0.45, 0.62, lambda s, r, x, y, h: (petals(s, 3, 0.1, 0.09, "#5a3fb8", (x, y, h), -0.25), petals(s, 3, 0.09, 0.08, "#8468d8", (x, y, h + 0.02), 1.3, "#f2c83c")), G2, bw=0.05, bl=0.55)
bed("lily", 8, 0.5, 0.75, lambda s, r, x, y, h: petals(s, 6, 0.14, 0.06, r.choice(["#f08a2c", "#f6f0ea", "#ee86a4"]), (x, y, h), 0.6, "#c8641c"), G1, bw=0.05, bl=0.34)
bed("marigold", 15, 0.55, 0.32, lambda s, r, x, y, h: petals(s, 9, 0.075, 0.045, r.choice(["#f58a14", "#f8a81c", "#ee6c12"]), (x, y, h), 0.3, "#d85c10", 3), G1)
bed("foxglove", 7, 0.45, 1.05, lambda s, r, x, y, h: [s.lathe([(0.012, 0), (0.028, 0.045), (0.038, 0.075)], r.choice(["#d066b4", "#e08ac8", "#f0c0de"]), LEAF, (x + math.cos(i * 2.4) * 0.05, y + math.sin(i * 2.4) * 0.05, h - 0.6 + i * 0.042), 5, rx=2.2, rz=i * 2.4) for i in range(14)], G1, bw=0.11, bl=0.4)
bed("allium", 9, 0.5, 0.8, lambda s, r, x, y, h: [petals(s, 5, 0.035, 0.03, r.choice(["#a05cc8", "#b87adc", "#8c48b4"]), (x + 0.075 * d.x, y + 0.075 * d.y, h + 0.05 + 0.075 * d.z), 0.3) for d in (V(r.gauss(0, 1), r.gauss(0, 1), r.gauss(0.2, 1)).normalized() for _ in range(15))], G3, bw=0.05, bl=0.36)
bed("cornflower", 14, 0.55, 0.5, lambda s, r, x, y, h: petals(s, 8, 0.07, 0.04, r.choice(["#3a62dc", "#4f7af0", "#2f4fc0"]), (x, y, h), 0.5, "#3a2a80"), G2)
bed("aster", 14, 0.55, 0.42, lambda s, r, x, y, h: petals(s, 12, 0.07, 0.026, r.choice(["#a884e0", "#c0a0f0", "#e6a0cc"]), (x, y, h), 0.1, "#f2c42c"), G1)
bed("buttercup", 18, 0.6, 0.3, lambda s, r, x, y, h: petals(s, 5, 0.05, 0.055, "#f8d81c", (x, y, h), 0.5, "#e8b010"), G3)
bed("edelweiss", 13, 0.42, 0.18, lambda s, r, x, y, h: petals(s, 8, 0.085, 0.032, "#f0f2ea", (x, y, h), 0.08, "#dcc86a"), G2, "#9aab86")
bed("delphinium", 7, 0.45, 1.2, lambda s, r, x, y, h: spike(s, r, x, y, h, r.choice([["#2f56c8", "#4a78e4", "#8cb0f4"], ["#5a3cb4", "#7a60d0", "#a898ec"]]), 0.68, 0.08, 40), G1, bw=0.12, bl=0.36)
bed("orchid", 9, 0.42, 0.44, lambda s, r, x, y, h: [petals(s, 5, 0.05, 0.042, r.choice(["#d84aa8", "#ea7cc4", "#c03a94"]), (x + math.cos(i * 2.4) * 0.035, y + math.sin(i * 2.4) * 0.035, h - 0.05 * i), 0.4, "#f6e6a8") for i in range(4)], G1, bw=0.08)

# ---------------------------------------------------------------- plants and bushes
def bush(name, R, cols, dark, flowers=None, share=0.4, L=0.2, w=0.13, each=150, sq=(1, 1, 0.8)):
    def f(s, r):
        s.now = (7, 1); lumps = ringof(4, R * 0.42, R * 0.52, R * 0.55, sq) + [((0, 0, R * 0.72), R * 0.6, sq)]
        for p, q, z in lumps:
            p = V(*p); lump(s, p, q * 0.7, r.choice(dark), r, 7, 4, z); s.heart.append(p - V(0, 0, q * 0.3))
            for i in range(9): h = 1 - 1.25 * (i + 0.5) / 9; a = i * 2.399 + r.random(); e = math.sqrt(max(0, 1 - h * h)); d = V(math.cos(a) * e, math.sin(a) * e, h); spray(s, p + V(d.x * z[0], d.y * z[1], d.z * z[2]) * q * 0.86, q * 0.62, r.choice(cols), r, d, 5)
            for i in range(int(each * q * (0.6 if flowers else 0.3))):
                d = V(r.gauss(0, 1), r.gauss(0, 1), r.gauss(0.35, 0.9)).normalized(); e = p + V(d.x * z[0], d.y * z[1], d.z * z[2]) * q * r.uniform(0.9, 1.1)
                if e.z < 0.03: continue
                if flowers and r.random() < share: petals(s, 5, L * 0.42, L * 0.4, r.choice(flowers), tuple(e + d * 0.04), 0.4)
                else: card(s, e, L, w, r.choice(cols), r, 0, d)
    add(name, f)
bush("azalea", 0.95, ["#4a7a34", "#588a3c"], ["#26401c"], ["#ee5a9c", "#f884b4", "#d8407e"], 0.6)
bush("hydrangea", 0.85, ["#5a8a3c", "#4a7a34"], ["#2a441e"], ["#7a94e8", "#a0b4f4", "#c898e0"], 0.62)
bush("roses", 0.8, ["#3f6a2e", "#4c7a36"], ["#223a1a"], ["#d8263c", "#f04a58", "#f8d4da"], 0.32)
bush("goldbush", 0.9, ["#7a9438", "#8ca444"], ["#3e4e1e"], ["#f6cc1c", "#f8dc4c"], 0.6)
bush("juniper", 0.95, ["#5f8078", "#6f9088", "#507068"], ["#2c403a"], L=0.24, w=0.07, each=260, sq=(1.2, 1.2, 0.5))
bush("heather", 0.6, ["#7a6a5c", "#6a7a44"], ["#3c3428"], ["#b468b8", "#c884c8", "#9c50a0"], 0.72, 0.13, 0.08, 260, (1.2, 1.2, 0.6))
def pampas(s, r):
    s.now = (7, 1)
    for i in range(70): blade(s, 0, 0, r.uniform(0, TAU), r.uniform(0.9, 1.5), 0.03, r.choice(["#9aa858", "#aeb868", "#869448"]), 1.05, 0.7)
    for i in range(11):
        a = i * 2.4; o = r.uniform(0.15, 0.45); H = r.uniform(1.5, 2.1); s.tube([V(0, 0, 0), V(math.cos(a) * o, math.sin(a) * o, H)], [0.012, 0.006], "#c8b888", LEAF, 3)
        for k in range(26): t = k / 26; q = 0.11 * math.sin(PI * (0.12 + 0.86 * t)); b = k * 2.4; p = V(math.cos(a) * o * (1 + t * 0.3), math.sin(a) * o * (1 + t * 0.3), H - 0.1 + t * 0.6); card(s, p + V(math.cos(b) * q, math.sin(b) * q, 0), 0.17, 0.07, r.choice(["#f2e8d2", "#e8d8ba", "#f8f2e4"]), r, 0, V(math.cos(b), math.sin(b), 0.6))
def reeds(s, r):
    s.now = (7, 1)
    for i in range(46): a, d = r.uniform(0, TAU), 0.7 * math.sqrt(r.random()); blade(s, math.cos(a) * d, math.sin(a) * d, r.uniform(0, TAU), r.uniform(0.9, 1.6), 0.035, r.choice(["#7d9a44", "#90ac50", "#6a8638"]), 1.05, 0.28)
    for i in range(12): a, d = r.uniform(0, TAU), 0.6 * math.sqrt(r.random()); x, y, h = math.cos(a) * d, math.sin(a) * d, r.uniform(1.1, 1.6); s.tube([V(x, y, 0), V(x, y, h)], [0.01, 0.007], "#8a9a54", LEAF, 3); s.cyl(0.028, 0.19, "#5e3a20", LEAF, (x, y, h - 0.05), 6)
def hosta(s, r):
    s.now = (7, 1)
    for i in range(24):
        a = i * 2.4; L = 0.32 + 0.42 * i / 24; ca, sa = math.cos(a), math.sin(a); w = L * 0.36; g = lambda t, e: (ca * L * t - sa * e * w, sa * L * t + ca * e * w, L * (1.15 * t - 0.95 * t * t) + abs(e) * 0.03); c = r.choice(["#5a9448", "#6ea658", "#8cba6c"])
        s.add([g(0, 0), g(0.4, -1), g(0.4, 0), g(0.4, 1), g(0.75, -0.75), g(0.75, 0), g(0.75, 0.75), g(1, 0)], [(0, 1, 2), (0, 2, 3), (1, 4, 5, 2), (2, 5, 6, 3), (4, 7, 5), (5, 7, 6)], c, LEAF)
def agave(s, r):
    s.now = (0, 0)
    for i in range(30): a = i * 2.399; t = i / 30; L = 0.95 - 0.35 * t; u = 0.25 + 1.5 * t; ca, sa = math.cos(a), math.sin(a); g = lambda q, e: (ca * L * q * math.cos(u) - sa * e, sa * L * q * math.cos(u) + ca * e, 0.05 + L * q * math.sin(u)); s.add([g(0, -0.06), g(0, 0.06), g(0.45, 0.085), g(1, 0), g(0.45, -0.085)], [(0, 1, 2, 3, 4)], r.choice(["#8aa898", "#9ab8a6", "#7a988a"]), LEAF)
def thistle(s, r):
    s.now = (7, 1)
    for i in range(7):
        a, d = r.uniform(0, TAU), 0.32 * math.sqrt(r.random()); x, y, h = math.cos(a) * d, math.sin(a) * d, r.uniform(0.7, 1.15); s.tube([V(x, y, 0), V(x, y, h)], [0.014, 0.008], "#7d9072", LEAF, 4); s.ball(0.05, "#6a7d56", LEAF, (x, y, h), 7, 5); [card(s, V(x + r.gauss(0, 0.02), y + r.gauss(0, 0.02), h + 0.07), 0.12, 0.03, r.choice(["#b04ac0", "#c868d4"]), r, 0, V(r.gauss(0, 0.6), r.gauss(0, 0.6), 0.1)) for _ in range(10)]
        for q in range(6): blade(s, x, y, r.uniform(0, 6.3), 0.34, 0.07, r.choice(["#7d9072", "#8ea082"]), 0.6, 0.4, h * q / 7)
for n, f in dict(pampas=pampas, reeds=reeds, hosta=hosta, agave=agave, thistle=thistle).items(): add(n, f)
def ferny(s, r):
    s.now = (7, 1)
    for i in range(13):
        a = i * 0.483 + r.uniform(-0.1, 0.1); L = r.uniform(0.8, 1.25); up = r.uniform(0.8, 1.2); ca, sa = math.cos(a), math.sin(a)
        for q in range(12):
            t = 0.1 + q * 0.077; z = L * (up * t - 0.8 * t * t); w = 0.24 * (1 - t) + 0.04
            for e in (-1, 1): s.add([(ca * L * t, sa * L * t, z), (ca * L * (t + 0.09), sa * L * (t + 0.09), z), (ca * L * (t + 0.1) - sa * e * w, sa * L * (t + 0.1) + ca * e * w, z - 0.03)], [(0, 1, 2)], ["#4a8232", "#5a953c", "#6ca84a"][q % 3], LEAF)
add("bigfern", ferny)

# ---------------------------------------------------------------- the fish of the lake
def fish(name, c1, c2, spots, tall=1.0):
    def f(s, r):                                         # limb 5: the farther back, the more it swings
        n = 12; prof = [(-0.5, 0.012, 0.014), (-0.44, 0.055, 0.05), (-0.34, 0.1, 0.075), (-0.18, 0.135, 0.09), (0.0, 0.135, 0.085), (0.18, 0.1, 0.06), (0.34, 0.055, 0.032), (0.43, 0.036, 0.014)]; vs, top, low = [], [], []
        for y, h, w in prof:
            for j in range(n): a = TAU * j / n; vs.append((math.sin(a) * w, y, math.cos(a) * h * tall))
        for i in range(7):
            for j in range(n): (top if j in (0, 1, 2, 9, 10, 11) else low).append((i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j))
        def put(v, f_, c, k=METAL):
            o = len(s.v); s.add(v, f_, c, k)
            for i in range(o, len(s.v)): s.limb[i] = (5, min(1, max(0, s.v[i].y + 0.45)))
        put(vs, top, c1); put(vs, low, c2); t = lambda p, c: put(p + [(x + 0.004, y, z) for x, y, z in p], [tuple(range(len(p))), tuple(reversed(range(len(p), 2 * len(p))))], c)
        t([(0, 0.41, 0.03), (0, 0.56, 0.15), (0, 0.51, 0.0), (0, 0.56, -0.15), (0, 0.41, -0.03)], c1); t([(0, -0.14, 0.12 * tall), (0, -0.02, 0.21 * tall), (0, 0.13, 0.165 * tall), (0, 0.15, 0.09 * tall)], c1); t([(0, 0.08, -0.11 * tall), (0, 0.17, -0.18 * tall), (0, 0.24, -0.07 * tall)], c1)
        for x in (-1, 1): put([(x * 0.075, -0.24, -0.05), (x * 0.18, -0.12, -0.11), (x * 0.085, -0.14, -0.04)], [(0, 1, 2), (2, 1, 0)], c1)
        for i in range(spots[1]):
            j = r.randint(0, 5); k = r.choice([0, 1, 2, 3, 8, 9, 10, 11]); q = [Vector(vs[a]) * 1.012 for a in (j * n + k, j * n + (k + 1) % n, (j + 1) * n + (k + 1) % n, (j + 1) * n + k)]; put([tuple(v) for v in q], [(0, 1, 2, 3)], spots[0])
    add(name, f, smooth=70)
fish("koi", "#e8e2d6", "#f4f0e8", ("#e2561c", 13), 0.95); fish("carp", "#d88a24", "#f2cf86", ("#b86a18", 5), 1.15); fish("rohu", "#5f7a86", "#dbe4e6", ("#4c646e", 5))

args = sys.argv[sys.argv.index("--") + 1:]; out = args[0]; pic = args[1] if len(args) > 1 and args[1] != "-" else None; want = args[2].split(",") if len(args) > 2 else list(MODELS); made = []
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
for n in want: s = Shape(n); f = MODELS[n]; f(s); made.append(finish(s, **f.opts))
save(out, made)
if pic:
    pages = [made[i:i + 24] for i in range(0, len(made), 24)]
    for i, p in enumerate(pages): preview(p, pic.replace(".jpg", f"{i + 1}.jpg"))

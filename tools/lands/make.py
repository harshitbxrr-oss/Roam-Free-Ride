# blender -b --factory-startup -P tools/lands/make.py -- <out file> [picture.jpg] [names,with,commas]
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
MODELS = {}
def model(fn): MODELS[fn.__name__] = fn; return fn
rnd = random.Random(11)

# ------------------------------------------------------------------ people
def person(s, skin="#8d5a3b", hair="#17110e", top="#d9d3c4", low="#e8e2d4", kind="trousers", coat=0, head=None, headc="#c8452f", sash=None, shoes="#3a2a20", trim=None, pack=None, basket=False, beard=None, jacket=None, scale=1, bun=False):
    """A grown person 1.72 m tall, facing -y. limb: 1, 2 the arms, 3, 4 the legs."""
    k = scale; L = lambda rings, c, m=CLOTH, n=14, **o: s.loft(rings, c, m, n, sc=k, **o)
    s.now = (0, 0)
    for side, leg in ((-1, 3), (1, 4)):
        s.now = (leg, 1); x = side * 0.095
        s.ball(0.062, shoes, WOOD, (x * k, -0.05 * k, 0.045 * k), 10, 6, (0.8, 1.9, 0.75), sc=k)
        if kind == "trousers": L([(x, 0.01, 0.07, 0.062, 0.07), (x, 0.012, 0.3, 0.075, 0.082), (x, 0, 0.5, 0.082, 0.09), (x * 0.95, 0, 0.75, 0.1, 0.115), (x * 0.85, 0, 0.93, 0.105, 0.125)], low)
        elif kind == "dhoti": L([(x, 0.01, 0.34, 0.095, 0.1), (x, 0.0, 0.42, 0.125, 0.13), (x, 0, 0.62, 0.12, 0.135), (x * 0.85, 0, 0.93, 0.11, 0.13)], low); L([(x, 0.01, 0.06, 0.036, 0.04), (x, 0.02, 0.22, 0.052, 0.058), (x, 0.01, 0.42, 0.05, 0.055)], skin, SKIN, 10)
        else: L([(x, 0.01, 0.05, 0.036, 0.042), (x, 0.012, 0.3, 0.05, 0.055)], skin, SKIN, 10)
    s.now = (0, 0)
    if kind == "skirt":                                   # a sari or a long robe: folds all round, wider at the hem
        vs = []; n = 40
        for z, a, b, f in ((0.05, 0.27, 0.25, 0.09), (0.3, 0.235, 0.215, 0.075), (0.6, 0.2, 0.175, 0.045), (0.85, 0.18, 0.145, 0.02), (1.0, 0.145, 0.108, 0)):
            for j in range(n): t = 2 * PI * j / n; q = 1 + f * math.sin(t * 10) ; vs.append((a * q * math.cos(t), b * q * math.sin(t), z))
        fs = [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for i in range(4) for j in range(n)]; s.add(vs, fs, low, CLOTH, sc=k)
        if trim: L([(0, 0, 0.045, 0.282, 0.262), (0, 0, 0.11, 0.272, 0.25)], trim, CLOTH, 40, cap=False)
    # hips, waist, chest, shoulders
    if coat: L([(0, 0, coat, 0.2, 0.17), (0, 0, 0.8, 0.185, 0.15), (0, 0, 1.0, 0.165, 0.118)], top, CLOTH, 20)
    L([(0, 0, 0.88, 0.172, 0.128), (0, 0, 1.02, 0.155, 0.108), (0, -0.005, 1.2, 0.182, 0.125, 0.9), (0, 0, 1.33, 0.19, 0.118, 0.88), (0, 0.005, 1.4, 0.165, 0.095), (0, 0.01, 1.445, 0.105, 0.075), (0, 0.01, 1.48, 0.06, 0.058)], top, CLOTH, 20)
    if jacket: L([(0, -0.001, 0.93, 0.182, 0.137), (0, -0.006, 1.2, 0.193, 0.136, 0.9), (0, -0.001, 1.34, 0.206, 0.131, 0.85), (0, 0.006, 1.435, 0.16, 0.094)], jacket, CLOTH, 20, cap=False); s.box(0.07 * k, 0.012 * k, 0.4 * k, top, CLOTH, (0, -0.139 * k, 0.98 * k))
    if sash: L([(0, 0, 0.96, 0.178, 0.132), (0, 0, 1.03, 0.172, 0.127)], sash, CLOTH, 20, cap=False)
    if kind == "skirt" and trim:                          # the end of the sari over the shoulder and down the back
        s.tube([(0.15 * k, -0.115 * k, 0.98 * k), (0.03 * k, -0.15 * k, 1.17 * k), (-0.1 * k, -0.125 * k, 1.37 * k), (-0.135 * k, 0.0, 1.46 * k), (-0.13 * k, 0.12 * k, 1.36 * k), (-0.12 * k, 0.165 * k, 1.05 * k), (-0.12 * k, 0.18 * k, 0.62 * k)], [0.05 * k, 0.062 * k, 0.062 * k, 0.05 * k, 0.062 * k, 0.07 * k, 0.075 * k], low, CLOTH, 8)
    for side, arm in ((-1, 1), (1, 2)):
        s.now = (arm, 1); x = side; cuff = jacket or top; bare = kind == "skirt" and trim
        s.tube([(x * 0.135 * k, 0.008 * k, 1.425 * k), (x * 0.198 * k, 0.006 * k, 1.36 * k), (x * 0.232 * k, 0.012 * k, 1.13 * k)] + ([] if bare else [(x * 0.243 * k, -0.02 * k, 0.9 * k)]), [0.034 * k, 0.05 * k, 0.045 * k] + ([] if bare else [0.044 * k]), cuff, CLOTH, 10)
        s.tube([(x * 0.24 * k, 0.012 * k if bare else -0.018 * k, (1.16 if bare else 0.93) * k), (x * 0.246 * k, -0.025 * k, 0.88 * k), (x * 0.247 * k, -0.034 * k, 0.83 * k)], [0.039 * k, 0.029 * k, 0.03 * k], skin, SKIN, 9)
        s.ball(0.045, skin, SKIN, (x * 0.246 * k, -0.04 * k, 0.785 * k), 10, 7, (0.55, 0.85, 1.35), sc=k)
        if bare: s.lathe([(0.036, 0), (0.036, 0.035)], "#d9a032", METAL, (x * 0.246 * k, -0.024 * k, 0.875 * k), 10, sc=k)
    s.now = (0, 0)
    s.tube([(0, 0.012 * k, 1.44 * k), (0, 0.0, 1.55 * k)], [0.055 * k, 0.05 * k], skin, SKIN, 12)
    s.ball(0.1, skin, SKIN, (0, -0.005 * k, 1.63 * k), 20, 14, (0.8, 0.95, 1.18), sc=k); s.ball(0.055, skin, SKIN, (0, -0.045 * k, 1.555 * k), 12, 8, (0.95, 0.9, 0.7), sc=k)
    s.box(0.022 * k, 0.03 * k, 0.045 * k, skin, SKIN, (0, -0.106 * k, 1.6 * k), top=(0.45, 0.3))
    for x in (-1, 1):
        s.ball(0.0125, "#f1ece4", GLASS, (x * 0.033 * k, -0.091 * k, 1.645 * k), 8, 6, (1.2, 0.6, 0.75), sc=k); s.ball(0.0068, "#160e0a", GLASS, (x * 0.033 * k, -0.0985 * k, 1.645 * k), 8, 5, sc=k); s.box(0.036 * k, 0.01 * k, 0.007 * k, hair, WOOD, (x * 0.034 * k, -0.095 * k, 1.665 * k)); s.ball(0.022, skin, SKIN, (x * 0.081 * k, 0.005 * k, 1.625 * k), 8, 6, (0.4, 0.8, 1.35), sc=k)
    s.box(0.044 * k, 0.008 * k, 0.009 * k, "#6d3529", SKIN, (0, -0.094 * k, 1.573 * k))
    if beard: s.ball(0.062, beard, WOOD, (0, -0.05 * k, 1.55 * k), 12, 8, (1.05, 0.95, 0.85), sc=k); s.box(0.06 * k, 0.014 * k, 0.012 * k, beard, WOOD, (0, -0.1 * k, 1.584 * k))
    # hair, turban, cap or hood
    if head != "bald": s.ball(0.107, hair, WOOD, (0, 0.017 * k, 1.655 * k), 18, 10, (0.81, 0.93, 1.02), sc=k)
    else: pass
    if bun: s.ball(0.052, hair, WOOD, (0, 0.12 * k, 1.63 * k), 12, 8, sc=k)
    if head == "turban":
        for i in range(6): a = i * 1.1; s.lathe([(0.076, -0.03), (0.108, -0.022), (0.118, 0.002), (0.108, 0.026), (0.07, 0.034)], headc, CLOTH, (0, 0.006 * k, (1.685 + 0.017 * i) * k), 20, sc=k * (1.0 - 0.045 * i), rx=0.24 * math.cos(a), ry=0.24 * math.sin(a), cap=True)
        s.tube([(0.02 * k, 0.1 * k, 1.68 * k), (0.03 * k, 0.15 * k, 1.5 * k), (0.03 * k, 0.15 * k, 1.2 * k)], [0.03 * k, 0.04 * k, 0.045 * k], headc, CLOTH, 6)
    elif head == "cap":                                   # the round Himachal cap with its bright band
        s.lathe([(0.093, 0), (0.096, 0.07), (0.085, 0.09), (0.02, 0.095)], "#8b8478", CLOTH, (0, 0.006 * k, 1.68 * k), 20, sc=k); s.lathe([(0.099, 0.004), (0.101, 0.055)], headc, CLOTH, (0, 0.006 * k, 1.68 * k), 20, sc=k, cap=False)
    elif head == "wool": s.lathe([(0.095, 0), (0.1, 0.03), (0.092, 0.08), (0.05, 0.125), (0.01, 0.135)], headc, CLOTH, (0, 0.006 * k, 1.665 * k), 18, sc=k); s.ball(0.028, "#f2efe8", CLOTH, (0, 0.006 * k, 1.81 * k), 10, 7, sc=k)
    elif head == "veil": s.loft([(0, 0.02, 1.40, 0.135, 0.12), (0, 0.025, 1.52, 0.112, 0.11), (0, 0.022, 1.64, 0.1, 0.108), (0, 0.02, 1.73, 0.088, 0.098), (0, 0.02, 1.785, 0.03, 0.035)], headc, CLOTH, 18, sc=k) if False else s.add(*veil(), headc, CLOTH, sc=k)
    elif head == "helmet": s.ball(0.142, headc, METAL, (0, 0.004 * k, 1.645 * k), 22, 14, (0.9, 1.05, 1.03), sc=k); s.ball(0.13, "#10151b", GLASS, (0, -0.026 * k, 1.65 * k), 20, 10, (0.83, 0.98, 0.52), sc=k)
    elif head == "hat": s.lathe([(0.24, 0), (0.235, 0.015), (0.105, 0.045), (0.09, 0.13), (0.03, 0.16)], headc, CLOTH, (0, 0, 1.69 * k), 22, sc=k)
    if pack: s.box(0.3 * k, 0.2 * k, 0.5 * k, pack, CLOTH, (0, 0.23 * k, 0.95 * k), top=(0.85, 0.8)); s.box(0.24 * k, 0.09 * k, 0.2 * k, "#2c3a44", CLOTH, (0, 0.36 * k, 1.0 * k)); s.tube([(-0.17 * k, 0.22 * k, 1.5 * k), (0.17 * k, 0.22 * k, 1.5 * k)], 0.055 * k, "#d87f2a", CLOTH, 10)
    if basket: s.lathe([(0.13, 0.86), (0.19, 1.22), (0.2, 1.24), (0.17, 1.2)], "#b98a4b", WOOD, (0, 0.27 * k, 0), 18, sc=k); s.ball(0.17, "#5f9a35", LEAF, (0, 0.27 * k, 1.22 * k), 12, 6, (1, 1, 0.35), sc=k)
def veil():
    vs, fs, n = [], [], 18                                # open at the face
    for z, a, b in ((1.18, 0.21, 0.17), (1.42, 0.17, 0.13), (1.54, 0.108, 0.115), (1.66, 0.1, 0.115), (1.735, 0.085, 0.095), (1.775, 0.04, 0.05)):
        for j in range(n + 1): t = -PI / 2 + 0.62 + (2 * PI - 1.24) * j / n; vs.append((a * math.cos(t), 0.012 + b * math.sin(t), z))
    for i in range(5):
        for j in range(n): p = i * (n + 1) + j; fs.append((p, p + 1, p + n + 2, p + n + 1))
    return vs, fs
P = dict(bevel=0, cut=0, smooth=70)
def folk(name, **o):
    def f(s): person(s, **o)
    f.__name__ = name; f.opts = P; MODELS[name] = f
folk("ladakhi", skin="#a8704c", top="#6b2530", low="#6b2530", kind="skirt", coat=0.5, sash="#d8963a", head="wool", headc="#2d5d78", shoes="#201a18")
folk("monk", skin="#a8704c", top="#7a1f22", low="#701a1e", kind="skirt", sash="#d99a2b", head="bald", shoes="#4a3222")
folk("pahari", skin="#a9734f", top="#7e6f5c", low="#b9ae98", kind="trousers", coat=0.62, jacket="#4a3a2f", head="cap", headc="#b3262e")
folk("rajasthani", skin="#7c4a2e", top="#f0ece2", low="#efe9da", kind="dhoti", coat=0.72, head="turban", headc="#e0662a", beard="#d8d3ca", shoes="#7a4a22")
folk("rajasthani2", skin="#7c4a2e", top="#efe7cf", low="#efe9da", kind="dhoti", coat=0.72, jacket="#7d2230", head="turban", headc="#d43d7a", beard="#1d1512", shoes="#7a4a22")
folk("sari", skin="#8b5637", top="#c23a2e", low="#1f7a6b", kind="skirt", trim="#e0b23c", bun=True)
folk("sari2", skin="#8b5637", top="#e0a42c", low="#b3246a", kind="skirt", trim="#e8c65a", head="veil", headc="#b3246a")
folk("sari3", skin="#744528", top="#f3efe4", low="#f2ead2", kind="skirt", trim="#c8962e", bun=True)
folk("picker", skin="#7a4a2d", top="#3b6fa8", low="#c9562f", kind="skirt", trim="#e4d9b0", head="hat", headc="#d2b06a", basket=True)
folk("lungi", skin="#6f4227", top="#f4f1ea", low="#3f7f9d", kind="skirt", beard=None)
folk("trekker", skin="#b07a55", top="#2f6db0", low="#3c4247", pack="#c23b2c", head="wool", headc="#e0a22a", shoes="#5a3b22")
folk("trekker2", skin="#9d6847", top="#d8662a", low="#30363d", pack="#2f7a55", bun=True, shoes="#5a3b22")
folk("rider", skin="#9d6847", top="#1c1f24", low="#23272d", jacket="#2a2e35", head="helmet", headc="#c9302a", shoes="#17120f")
folk("boy", skin="#8b5637", top="#e3b431", low="#2f4b73", scale=0.72)
folk("tribal", skin="#a06b48", top="#1f1f24", low="#7d1f2b", kind="skirt", trim="#e5e0d0", sash="#e8e2d0", bun=True)

@model
def bike(s):                                             # a big single-cylinder touring motorcycle with panniers
    red, blk, chrome = "#1f3d33", "#16171a", "#c9ccd0"
    for y in (-0.72, 0.72):
        n = 28; s.add(*torus(0.31, 0.055, n, 8), blk, CLOTH, (0, y, 0.365), rz=PI / 2); s.add(*torus(0.255, 0.018, n, 6), chrome, METAL, (0, y, 0.365), rz=PI / 2); s.cyl(0.05, 0.1, chrome, METAL, (-0.05, y, 0.365), 10, ry=PI / 2)
        for j in range(14): a = 2 * PI * j / 14; s.tube([(0.03 * (-1) ** j, y, 0.365), (0, y + 0.25 * math.cos(a), 0.365 + 0.25 * math.sin(a))], 0.004, chrome, METAL, 4)
    s.loft([(0, 0, 0.36, 0.13, 0.24, 0.7), (0, 0, 0.5, 0.15, 0.24, 0.7), (0, -0.03, 0.62, 0.09, 0.14), (0, -0.06, 0.78, 0.085, 0.12)], "#8d9196", METAL, 16)
    for z in range(6): s.box(0.22, 0.26, 0.012, chrome, METAL, (0, -0.05, 0.6 + z * 0.03))
    s.ball(0.2, red, METAL, (0, -0.16, 0.93), 18, 10, (0.75, 1.45, 0.62)); s.box(0.26, 0.62, 0.09, "#3a241a", CLOTH, (0, 0.36, 0.86), top=(0.8, 0.94))
    for x in (-0.1, 0.1): s.tube([(x, -0.72, 0.365), (x, -0.5, 1.0)], 0.022, chrome, METAL, 8); s.tube([(x, 0.72, 0.365), (x, 0.5, 0.84)], 0.018, chrome, METAL, 8)
    s.tube([(0.14, -0.16, 0.6), (0.17, -0.3, 0.42), (0.17, 0.1, 0.33), (0.17, 0.85, 0.38)], [0.025, 0.025, 0.03, 0.042], chrome, METAL, 10); s.tube([(-0.36, -0.36, 1.06), (-0.2, -0.48, 1.08), (0.2, -0.48, 1.08), (0.36, -0.36, 1.06)], 0.013, chrome, METAL, 8)
    s.lathe([(0.02, -0.1), (0.075, -0.05), (0.09, 0.03)], blk, METAL, (0, -0.56, 0.98), 18, rx=PI / 2); s.cyl(0.082, 0.012, "#f4f0dc", GLASS, (0, -0.59, 0.98), 18, rx=PI / 2)
    s.loft([(0, 0.95, 0.73, 0.07, 0.03), (0, 0.72, 0.78, 0.08, 0.2)], red, METAL, 12); s.box(0.07, 0.03, 0.05, "#b3201c", GLASS, (0, 0.96, 0.7))
    for x in (-0.24, 0.24): s.box(0.16, 0.4, 0.3, "#5b4630", CLOTH, (x, 0.52, 0.48), top=0.95)
    s.box(0.34, 0.26, 0.2, "#6d5638", CLOTH, (0, 0.72, 0.95), top=0.9); s.tube([(-0.09, 0.05, 0.35), (-0.24, 0.12, 0.0)], 0.014, blk, METAL, 6)
bike.opts = dict(bevel=0, cut=0, smooth=50)
def torus(R, r, n, m):
    vs, fs = [], []
    for i in range(n):
        for j in range(m): a, b = 2 * PI * i / n, 2 * PI * j / m; q = R + r * math.cos(b); vs.append((q * math.cos(a), r * math.sin(b), q * math.sin(a)))
    for i in range(n):
        for j in range(m): fs.append((i * m + j, i * m + (j + 1) % m, ((i + 1) % n) * m + (j + 1) % m, ((i + 1) % n) * m + j))
    return vs, fs

# ------------------------------------------------------------------ helpers for houses
def window(s, x, y, z, w, h, frame="#5b3a22", glass="#2b3a45", face=0, sill=True, bars=1, deep=0.06):
    """A window in a wall that faces -y (face 0), +x (1), +y (2) or -x (3); x runs along the wall, y is its distance from the middle."""
    r = face * PI / 2; M = Matrix.Rotation(r, 4, 'Z')
    def b(w_, d_, h_, c, k, px, py, pz): p = M @ Vector((px, py, pz)); s.box(w_, d_, h_, c, k, p, rz=r)
    b(w, 0.05, h, glass, GLASS, x, -y + 0.005, z); t = 0.09
    b(w + 2 * t, deep * 2, t, frame, WOOD, x, -y - 0.01, z + h); b(w + 2 * t + (0.16 if sill else 0), deep * (3 if sill else 2), t, frame, WOOD, x, -y - 0.01, z - t)
    for q in (-1, 1): b(t, deep * 2, h, frame, WOOD, x + q * (w / 2 + t / 2), -y - 0.01, z)
    for i in range(bars): b(0.04, deep * 1.6, h, frame, WOOD, x + (i + 1) / (bars + 1) * w - w / 2, -y - 0.005, z)
def door(s, x, y, z, w, h, c="#5a3318", frame="#3b2415", face=0):
    window(s, x, y, z, w, h, frame, c, face, False, 1, 0.07)
def steps(s, w, n, c, y, run=0.32, rise=0.17, k=STONE):
    for i in range(n): s.box(w, run * (n - i), rise, c, k, (0, y - run * (n - i) / 2, i * rise))

# ------------------------------------------------------------------ Ladakh and Spiti
@model
def chorten(s):
    w, g = "#efe9dc", "#d8a02c"
    s.box(4.4, 4.4, 0.5, "#a89c88", STONE); s.box(3.7, 3.7, 0.95, w, WALL, (0, 0, 0.5)); s.box(4.05, 4.05, 0.16, "#b5482f", WALL, (0, 0, 1.45))
    for i in range(4): s.box(3.3 - i * 0.42, 3.3 - i * 0.42, 0.24, w, WALL, (0, 0, 1.61 + i * 0.24))
    s.lathe([(0.78, 0), (0.98, 0.35), (1.16, 0.95), (1.12, 1.3), (0.85, 1.6), (0.5, 1.72)], w, WALL, (0, 0, 2.57), 32); s.box(0.8, 0.8, 0.42, w, WALL, (0, 0, 4.24)); s.box(0.94, 0.94, 0.08, "#b5482f", WALL, (0, 0, 4.66))
    for i in range(11): s.cyl(0.33 - i * 0.021, 0.115, g if i % 2 else "#b5702a", METAL, (0, 0, 4.74 + i * 0.125), 18)
    s.lathe([(0.1, 0), (0.42, 0.03), (0.4, 0.09), (0.08, 0.12)], g, METAL, (0, 0, 6.12), 20); s.lathe([(0.02, 0), (0.17, 0.05), (0.2, 0.17), (0.1, 0.3), (0.02, 0.5)], g, METAL, (0, 0, 6.24), 14)
    for f in range(4): r = f * PI / 2; s.arch(0.6, 0.62, 0.06, "#c8892b", METAL, Vector((0, -1.0, 2.9)) @ Matrix.Rotation(-r, 3, 'Z'), 0.1, ("#b5482f", WALL, 0.1), rz=r)
@model
def gompa(s):                                            # the monastery: battered white walls, a dark red band under each roof, black-framed windows
    w, r, b, wood = "#ece5d6", "#6e1f1c", "#1d1714", "#5b3018"
    def block(x, y, z, a, d, h, rows, cols):
        s.box(a, d, h, w, WALL, (x, y, z), top=0.93); q = 0.94; s.box(a * q + 0.1, d * q + 0.1, 0.75, r, CLOTH, (x, y, z + h)); s.box(a * q + 0.45, d * q + 0.45, 0.14, wood, WOOD, (x, y, z + h + 0.75)); s.box(a * q + 0.2, d * q + 0.2, 0.12, w, WALL, (x, y, z + h + 0.89))
        for i in range(rows):
            zz = z + h * (i + 0.42) / rows; lean = 1 - 0.07 * (zz - z) / h
            for j in range(cols):
                xx = x + (j - (cols - 1) / 2) * a / (cols + 0.35)
                f = y - d / 2 * lean; s.box(1.12, 0.22, 1.5, b, WALL, (xx, f, zz - 0.12), top=(0.8, 1)); s.box(0.72, 0.28, 1.12, "#33434c", GLASS, (xx, f, zz)); s.box(1.25, 0.5, 0.1, wood, WOOD, (xx, f - 0.02, zz + 1.36)); s.box(1.05, 0.36, 0.09, "#c9762c", WOOD, (xx, f - 0.01, zz + 1.26)); s.box(0.05, 0.32, 1.12, wood, WOOD, (xx, f, zz))
            for j in range(max(1, int(d / 3.4))):
                yy = y + (j - (int(d / 3.4) - 1) / 2) * 3
                for q in (-1, 1): e = x + q * a / 2 * lean; s.box(0.22, 1.05, 1.4, b, WALL, (e, yy, zz - 0.1), top=(1, 0.8)); s.box(0.28, 0.66, 1.05, "#33434c", GLASS, (e, yy, zz))
    s.box(25, 14, 1.2, "#a3927a", STONE); s.box(23.5, 12.6, 1.4, w, WALL, (0, 0, 1.2), top=0.97)
    block(-6.4, 0.6, 2.6, 9, 9, 6, 2, 4); block(5.2, 0.4, 2.6, 11.4, 10, 7.2, 2, 5); block(5.2, 1.4, 10.8, 8, 7, 4.6, 1, 3); block(-7.2, 1.4, 9.6, 6, 6, 3.4, 1, 2)
    s.box(3, 0.6, 3.3, r, WOOD, (5.2, -4.9, 2.6)); s.box(1.9, 0.75, 2.6, "#8a4a1e", WOOD, (5.2, -4.95, 2.6)); s.box(3.9, 1.7, 0.2, wood, WOOD, (5.2, -5.4, 5.95)); s.box(3.6, 1.4, 0.16, "#c9762c", WOOD, (5.2, -5.35, 5.8))
    for x in (3.6, 6.8): s.cyl(0.14, 3.2, "#a8332a", WOOD, (x, -6.0, 2.6), 12); s.box(0.7, 0.3, 0.2, "#d8a02c", WOOD, (x, -6.0, 5.6))
    for x, y, z in ((1.6, -2, 16.3), (8.8, -2, 16.3), (-9.6, -1.2, 13.9), (-4.8, -1.2, 13.9)): s.lathe([(0.24, 0), (0.28, 0.1), (0.28, 0.95), (0.18, 1.1), (0.26, 1.2), (0.05, 1.7)], "#d8a02c", METAL, (x, y, z), 14)
    s.lathe([(0.5, 0), (0.52, 0.5), (0.24, 0.7), (0.4, 0.95), (0.05, 1.9)], "#d8a02c", METAL, (5.2, 1.4, 16.3), 18)
gompa.opts = dict(bevel=0.04, cut=3.2)
@model
def flags(s):                                            # prayer flags between two poles: blue, white, red, green, yellow, again and again
    col = ["#2f62b0", "#f1efe8", "#c22f2b", "#2f8a4a", "#e6b629"]; W = 13
    for x in (-W / 2, W / 2): s.cyl(0.055, 5.2, "#7a5a3c", WOOD, (x, 0, 0), 8, r2=0.035); s.lathe([(0.7, 0), (0.6, 0.35), (0.2, 0.6)], "#9d9280", STONE, (x, 0, 0), 9)
    for row, (za, zb, dip) in enumerate(((5.1, 5.1, 1.0), (4.6, 4.2, 1.3))):
        n = 26; at = lambda t: Vector((-W / 2 + W * t, 0, za + (zb - za) * t - dip * 4 * t * (1 - t))); s.tube([at(i / n) for i in range(n + 1)], 0.012, "#d8d2c2", CLOTH, 4)
        for i in range(n):
            a, b = at((i + 0.08) / n), at((i + 0.92) / n); e = 0.12 * math.sin(i * 1.7 + row); h = 0.5; s.now = (6, 1)
            vs = [a, b, b + Vector((0.02, e, -h)), a + Vector((0.02, e * 0.8, -h)), (a + b) / 2 + Vector((0, e * 0.3, -h * 0.5))]; o = Vector((0, 0.012, 0)); fs = [(0, 1, 4), (1, 2, 4), (2, 3, 4), (3, 0, 4)]
            s.add(vs + [v + o for v in vs], fs + [tuple(5 + q for q in reversed(f)) for f in fs], col[(i + row * 2) % 5], CLOTH); s.now = (0, 0)
flags.opts = dict(bevel=0, cut=0, ao=False, smooth=60)
@model
def ladakhhouse(s):
    w, wood = "#e9e0cd", "#6d4326"
    s.box(8.6, 6.4, 0.6, "#8f8069", STONE); s.box(8, 5.8, 5.4, w, WALL, (0, 0, 0.6), top=0.965); s.box(8.1, 5.9, 0.18, wood, WOOD, (0, 0, 6)); s.box(8.0, 5.8, 0.55, "#7d6a4e", LEAF, (0, 0, 6.18)); 
    for i in range(16): s.cyl(0.07, 0.5, wood, WOOD, (-3.7 + i * 0.493, -2.7, 5.86), 8, rx=PI / 2)
    s.box(3.3, 0.9, 0.12, wood, WOOD, (1.6, -3.2, 3.5)); s.box(3.3, 0.06, 0.8, "#9a5a2c", WOOD, (1.6, -3.62, 3.62))
    for x in (-2.6, -0.6): window(s, x, 2.86, 3.9, 1.0, 1.25, "#2a1b14", face=0)
    for x in (0.7, 1.6, 2.5): window(s, x, 2.84, 3.75, 0.72, 1.6, "#9a5a2c", face=0, bars=1)
    for x in (-2.4, 2.4): window(s, x, 2.9, 1.5, 0.9, 1.0, "#2a1b14", face=0)
    door(s, 0.1, 2.92, 0.62, 1.15, 2.05); 
    for f in (1, 3): window(s, -1, 3.93, 3.9, 0.9, 1.1, "#2a1b14", face=f); window(s, 1.2, 3.93, 3.9, 0.9, 1.1, "#2a1b14", face=f)
@model
def camp(s):                                             # a ridge tent, its flap open, and guy ropes
    c = "#e9dfc8"; s.gable(3.6, 3.2, 1.7, c, CLOTH, (0, 0, 1.0), 0.18, thick=0.05); s.box(3.6, 3.2, 1.0, "#ded2b6", CLOTH, (0, 0, 0)); s.add([(-1.81, -1.6, 1), (-1.81, 1.6, 1), (-1.81, 0, 2.65), (1.81, -1.6, 1), (1.81, 1.6, 1), (1.81, 0, 2.65)], [(0, 2, 1), (3, 4, 5)], "#ded2b6", CLOTH)
    s.box(0.03, 1.0, 1.7, "#57432f", CLOTH, (-1.815, 0, 0)); s.box(3.7, 0.06, 0.18, "#b5482f", CLOTH, (0, -1.63, 0.8)); s.box(3.7, 0.06, 0.18, "#b5482f", CLOTH, (0, 1.63, 0.8))
    for x in (-1.7, 1.7):
        for y in (-1, 1): s.tube([(x, y * 1.75, 0.95), (x * 1.15, y * 2.7, 0.0)], 0.012, "#d9d2c0", CLOTH, 4)
camp.opts = dict(bevel=0.01)
@model
def mani(s):                                             # a long low wall of carved stones
    for i in range(3): s.box(6.6 - i * 0.35, 1.3 - i * 0.22, 0.42, ["#8d8172", "#9b8f7e", "#a99c89"][i], STONE, (0, 0, i * 0.42))
    for i in range(24): x = -2.9 + (i % 12) * 0.53; s.box(0.46, 0.09, 0.42 + rnd.random() * 0.22, rnd.choice(["#b3a792", "#9d8d78", "#c0b49e", "#8a7f72"]), STONE, (x, -0.28 if i < 12 else 0.24, 1.2), top=(0.75, 1), rx=-0.25 if i < 12 else 0.25)
    for x in (-2.4, 0, 2.4): s.cyl(0.05, 2.3, "#7a5a3c", WOOD, (x, 0, 1.2), 7); s.box(0.03, 0.42, 1.7, ["#c22f2b", "#2f62b0", "#e6b629"][int(x / 2.4) + 1], CLOTH, (x, 0.24, 1.7))
# ------------------------------------------------------------------ Himachal and Uttarakhand
@model
def woodhouse(s):                                        # stone below, carved deodar and white plaster above, slates on the roof, a balcony all round
    st, wo, dk, pl = "#8b8478", "#8a5a30", "#4e2f1a", "#ece4d3"
    s.box(9, 7, 0.5, "#76706a", STONE); s.box(8, 6, 2.9, st, STONE, (0, 0, 0.5))
    for i in range(4): s.box(8.08, 6.08, 0.13, dk, WOOD, (0, 0, 0.95 + i * 0.72))
    s.box(10.2, 8.2, 0.2, wo, WOOD, (0, 0, 3.4)); s.box(8, 6, 2.7, pl, WALL, (0, 0, 3.6)); s.box(8.1, 6.1, 0.5, wo, WOOD, (0, 0, 3.6)); s.box(8.1, 6.1, 0.22, wo, WOOD, (0, 0, 6.1))
    for y, w_, rz in ((-4.0, 10, 0), (4.0, 10, 0)):
        s.box(w_, 0.09, 0.1, dk, WOOD, (0, y, 4.5)); s.box(w_, 0.07, 0.1, dk, WOOD, (0, y, 3.72))
        for i in range(34): s.box(0.1, 0.05, 0.72, wo, WOOD, (-4.95 + i * 0.3, y, 3.78))
        for i in range(6): s.box(0.16, 0.16, 2.75, dk, WOOD, (-4.9 + i * 1.96, y, 3.6))
    for x in (-5.0, 5.0):
        s.box(0.09, 8, 0.1, dk, WOOD, (x, 0, 4.5))
        for i in range(27): s.box(0.05, 0.1, 0.72, wo, WOOD, (x, -3.9 + i * 0.3, 3.78))
    s.gable(10, 8, 2.9, "#57606a", ROOF, (0, 0, 6.32), 0.7, thick=0.2, ends=(wo, WOOD)); s.box(11.5, 0.3, 0.16, "#3b4148", ROOF, (0, 0, 9.15))
    for x in (-2.7, 0, 2.7): window(s, x, 3.02, 4.35, 1.1, 1.4, wo); window(s, x, 3.02, 4.35, 1.1, 1.4, wo, face=2)
    for x in (-2.6, 2.6): window(s, x, 3.02, 1.5, 1.0, 1.1, dk)
    door(s, 0, 3.02, 0.5, 1.4, 2.2, "#7a4a22", dk); 
    for f in (1, 3): window(s, 0, 4.02, 4.35, 1.2, 1.4, wo, face=f); window(s, 0, 4.02, 1.5, 0.9, 1.0, dk, face=f)
    s.box(0.8, 0.8, 1.8, st, STONE, (2.6, 1.4, 7.6))
woodhouse.opts = dict(bevel=0.02, cut=3)
@model
def temple(s):                                           # a grey stone hill temple: a curving tower, a hall in front, a wooden cap and gold on top
    st, dk, g = "#8f8b84", "#6f6b66", "#dba531"
    s.box(9.5, 14, 0.9, "#7d7973", STONE, (0, -1, 0)); s.box(8.4, 12.8, 0.5, st, STONE, (0, -1, 0.9)); steps(s, 3.2, 5, dk, -7.9, 0.4, 0.27)
    prof = [(3.0, 0), (3.0, 3.0), (3.25, 3.05), (3.25, 3.35), (2.95, 3.4), (2.9, 5.0), (2.65, 6.8), (2.2, 8.6), (1.65, 10.0), (1.25, 10.7)]
    pts = [(-1, -1), (-0.55, -1), (-0.55, -1.12), (0.55, -1.12), (0.55, -1), (1, -1), (1, -0.55), (1.12, -0.55), (1.12, 0.55), (1, 0.55), (1, 1), (0.55, 1), (0.55, 1.12), (-0.55, 1.12), (-0.55, 1), (-1, 1), (-1, 0.55), (-1.12, 0.55), (-1.12, -0.55), (-1, -0.55)]
    n = len(pts); vs = [(x * r, y * r, z) for r, z in prof for x, y in pts]; s.add(vs, [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for i in range(len(prof) - 1) for j in range(n)] + [tuple((len(prof) - 1) * n + j for j in range(n))], st, STONE, (0, 1.6, 1.4))
    for i in range(6): r = 2.96 - i * i * 0.028 - 0.03 * i; z = 5.3 + i * 0.95; s.box(r * 2.36, r * 1.0, 0.14, dk, STONE, (0, 1.6, z)); s.box(r * 1.0, r * 2.36, 0.14, dk, STONE, (0, 1.6, z))
    s.lathe([(1.2, 0), (1.95, 0.15), (2.1, 0.45), (1.9, 0.75), (1.1, 0.9)], st, STONE, (0, 1.6, 12.0), 40, ribs=24, rib=0.07); s.lathe([(0.5, 0), (0.62, 0.25), (0.3, 0.55), (0.45, 0.85), (0.1, 1.2), (0.02, 1.9)], g, METAL, (0, 1.6, 12.85), 16)
    s.box(6.2, 5.6, 3.3, st, STONE, (0, -3.9, 1.4)); s.gable(6.2, 5.6, 1.7, dk, STONE, (0, -3.9, 4.7), 0.4, thick=0.05, ends=(st, STONE), rz=PI / 2 if False else 0)
    s.box(6.7, 6.1, 0.2, dk, STONE, (0, -3.9, 4.55)); s.arch(1.5, 2.5, 0.2, "#1c1612", WALL, (0, -6.74, 1.4), 0.15, (g, METAL, 0.2)); 
    for x in (-1.6, 1.6): s.cyl(0.24, 2.9, st, STONE, (x, -7.3, 1.4), 12); s.box(0.7, 0.7, 0.2, dk, STONE, (x, -7.3, 4.3))
    s.box(4.4, 1.8, 0.24, dk, STONE, (0, -7.2, 4.5)); s.cyl(0.05, 5.5, "#7a5a3c", WOOD, (2.9, 1.6, 9.5), 8); s.now = (6, 1); s.add([(2.9, 1.6, 15), (2.9, 1.62, 13.8), (4.8, 1.75, 14.3)], [(0, 1, 2), (2, 1, 0)], "#e8731e", CLOTH); s.now = (0, 0)
    for x in (-1, 1): s.tube([(x * 0.5, -7.35, 4.4), (x * 0.5, -7.35, 4.0)], 0.01, g, METAL, 4); s.lathe([(0.12, 0), (0.09, 0.08), (0.05, 0.16)], g, METAL, (x * 0.5, -7.35, 3.85), 10)
@model
def dhaba(s):                                            # a tea stall for riders: tin roof, counter, kettle, benches, crisps on strings
    wo, tin = "#7a5330", "#4f7fa3"
    for x in (-2.7, 2.7):
        for y in (-1.7, 1.5): s.cyl(0.07, 2.75 if y < 0 else 3.1, wo, WOOD, (x, y, 0), 8)
    s.box(5.6, 0.12, 2.5, "#c9a24a", WOOD, (0, 1.55, 0.1)); s.box(0.1, 1.7, 2.5, "#c9a24a", WOOD, (-2.7, 0.7, 0.1)); s.box(0.1, 1.7, 2.5, "#c9a24a", WOOD, (2.7, 0.7, 0.1))
    for i in range(26): s.box(0.12, 4.2, 0.05, tin if i % 2 else "#446f90", METAL, (-3.05 + i * 0.244, 0, 2.93 + (0.03 if i % 2 else 0)), rx=0.1)
    s.box(4.2, 0.7, 0.95, wo, WOOD, (0.3, -0.6, 0)); s.box(4.4, 0.85, 0.07, "#a87a48", WOOD, (0.3, -0.6, 0.95)); s.box(4.2, 0.03, 0.6, "#c8372c", CLOTH, (0.3, -0.97, 0.2))
    s.lathe([(0.12, 0), (0.17, 0.06), (0.16, 0.16), (0.07, 0.24), (0.03, 0.28)], "#b8bcc0", METAL, (-0.9, -0.6, 1.02), 14); s.lathe([(0.22, 0), (0.25, 0.12), (0.26, 0.2), (0.23, 0.2)], "#8f9498", METAL, (-0.3, -0.55, 1.02), 16)
    for i in range(6): s.cyl(0.035, 0.09, "#c98a44", GLASS, (0.3 + (i % 3) * 0.13, -0.75 + (i // 3) * 0.13, 1.02), 8)
    for i in range(5): s.cyl(0.09, 0.24, ["#d44a30", "#e5b52c", "#3f8a58", "#c98a44", "#7c3c8c"][i], GLASS, (1.0 + i * 0.24, -0.5, 1.02), 12)
    for i in range(15): s.box(0.2, 0.05, 0.26, ["#d9362b", "#f0c12c", "#2f7f52", "#2f62b0", "#e8731e"][i % 5], CLOTH, (-2.2 + i * 0.31, -1.55, 2.3 - 0.27 * (i % 2)))
    for x in (-1.6, 1.6): s.box(1.9, 0.36, 0.07, "#a87a48", WOOD, (x, -2.4, 0.45)); s.box(0.08, 0.3, 0.45, wo, WOOD, (x - 0.8, -2.4, 0)); s.box(0.08, 0.3, 0.45, wo, WOOD, (x + 0.8, -2.4, 0))
    s.box(3.4, 0.08, 0.62, "#c8372c", METAL, (0, -2.0, 2.98)); s.box(3.1, 0.1, 0.42, "#f4e9cf", METAL, (0, -2.02, 3.08)); s.lathe([(0.02, 0.0), (0.3, 0.3), (0.31, 0.62), (0.2, 0.75)], "#26282b", METAL, (2.0, 0.6, 0.0), 12)
    letters(s, "CHAI", 0, -2.08, 3.14, 0.3, "#7a1f22")
dhaba.opts = dict(bevel=0.008, cut=0)
def letters(s, text, x, y, z, h, c):
    cu = bpy.data.curves.new("t", 'FONT'); cu.body = text; cu.size = h * 1.38; cu.align_x = 'CENTER'; cu.extrude = 0.012; cu.resolution_u = 2; ob = bpy.data.objects.new("t", cu); bpy.context.collection.objects.link(ob); me = ob.to_mesh()
    s.add([(v.co.x, -v.co.z, v.co.y) for v in me.vertices], [tuple(p.vertices) for p in me.polygons], c, WALL, (x, y, z)); ob.to_mesh_clear(); bpy.data.objects.remove(ob)
@model
def suspension(s):                                       # a footbridge on ropes, 26 m, to cross the river
    wo, st = "#8a5f38", "#8b8478"; W = 26; z = lambda t: 1.6 - 4 * 1.0 * t * (1 - t)
    for x in (-W / 2, W / 2):
        s.box(1.6, 3.2, 1.6, st, STONE, (x, 0, 0))
        for y in (-0.9, 0.9): s.box(0.35, 0.35, 5.2, "#b5482f", METAL, (x, y, 1.6))
        s.box(0.35, 2.2, 0.35, "#b5482f", METAL, (x, 0, 6.5))
    for i in range(86): t = (i + 0.5) / 86; s.box(0.27, 1.5, 0.05, ["#8a5f38", "#9a6d43", "#7a5230"][i % 3], WOOD, (-W / 2 + W * t, 0, z(t)))
    for y in (-0.85, 0.85):
        top = lambda t: 6.6 - 4 * 4.4 * t * (1 - t); s.tube([(-W / 2 + W * i / 26, y, top(i / 26)) for i in range(27)], 0.045, "#54585c", METAL, 6); s.tube([(-W / 2 + W * i / 26, y, z(i / 26) - 0.03) for i in range(27)], 0.03, "#54585c", METAL, 5)
        for i in range(1, 26): t = i / 26; s.tube([(-W / 2 + W * t, y, z(t)), (-W / 2 + W * t, y, top(t))], 0.012, "#6b7075", METAL, 4)
suspension.opts = dict(bevel=0, cut=0)
# ------------------------------------------------------------------ the northern plains
@model
def mughal(s):                                           # a white marble tomb with one great dome, four small ones and four towers (our own design in the Mughal manner)
    w, r, d = "#f1ece2", "#c9bfae", "#3a332d"
    s.box(34, 34, 0.5, "#b0553c", STONE); s.box(30, 30, 1.6, w, WALL, (0, 0, 0.5)); steps(s, 4, 9, w, -15, 0.32, 0.23, WALL); z = 2.1; a, c = 9, 3
    s.add([(-a + c, -a, 0), (a - c, -a, 0), (a, -a + c, 0), (a, a - c, 0), (a - c, a, 0), (-a + c, a, 0), (-a, a - c, 0), (-a, -a + c, 0)] + [(q[0], q[1], 9) for q in ((-a + c, -a), (a - c, -a), (a, -a + c), (a, a - c), (a - c, a), (-a + c, a), (-a, a - c), (-a, -a + c))], [tuple(range(8, 16))] + [(i, (i + 1) % 8, (i + 1) % 8 + 8, i + 8) for i in range(8)], w, WALL, (0, 0, z))
    for f in range(4):
        q = f * PI / 2; at = lambda x, y, zz: Vector((x * math.cos(q) - y * math.sin(q), x * math.sin(q) + y * math.cos(q), zz))
        s.box(6.6, 0.8, 10.4, w, WALL, at(0, -a - 0.1, z), rz=q); s.arch(4.2, 7.9, 0.1, r, WALL, at(0, -a - 0.52, z), 0.35, (d, STONE, 0.12), rz=q); s.arch(2.1, 4.0, 0.08, d, GLASS, at(0, -a - 0.6, z), 0.35, (w, WALL, 0.12), rz=q)
        for x in (-4.6, 4.6):
            for zz in (0.4, 4.7): s.arch(1.55, 3.4, 0.08, r, WALL, at(x, -a - 0.03, z + zz), 0.35, (d, STONE, 0.07), rz=q); s.arch(0.8, 2.0, 0.07, d, GLASS, at(x, -a - 0.09, z + zz), 0.35, None, rz=q)
        k = q + PI / 4; m = (a - c / 2) * math.sqrt(2)
        for zz in (0.4, 4.7): s.arch(1.7, 3.4, 0.08, r, WALL, (math.sin(k) * m, -math.cos(k) * m, z + zz), 0.35, (d, STONE, 0.07), rz=k); s.arch(0.85, 2.0, 0.07, d, GLASS, (math.sin(k) * (m + 0.07), -math.cos(k) * (m + 0.07), z + zz), 0.35, None, rz=k)
        for x in (-3.3, 3.3): p = at(x, -a - 0.5, z); s.cyl(0.14, 10.9, w, WALL, p, 10); s.lathe([(0.2, 0), (0.24, 0.2), (0.05, 0.7)], w, WALL, p + Vector((0, 0, 10.9)), 10)
        # the small pavilion over each corner, and the tower at each corner of the terrace
        p = at(5.1, -5.1, z + 9); s.cyl(1.55, 0.3, w, WALL, p, 16); s.ring(8, 1.25, lambda x, y, _: s.cyl(0.11, 1.7, w, WALL, p + Vector((x, y, 0.3)), 8)); s.cyl(1.75, 0.16, w, WALL, p + Vector((0, 0, 2)), 20); s.lathe(dome(1.35, 1.75), w, WALL, p + Vector((0, 0, 2.16)), 20); s.lathe([(0.1, 0), (0.04, 0.6)], "#d8a02c", METAL, p + Vector((0, 0, 3.85)), 8)
        p = at(13.6, -13.6, z); s.lathe([(1.05, 0), (1.0, 5), (1.25, 5.1), (1.25, 5.3), (0.9, 5.35), (0.86, 10), (1.1, 10.1), (1.1, 10.3), (0.78, 10.35), (0.74, 14.4), (1.15, 14.6), (1.15, 14.8)], w, WALL, p, 20); s.ring(8, 0.75, lambda x, y, _: s.cyl(0.08, 1.5, w, WALL, p + Vector((x, y, 14.8)), 7)); s.cyl(1.05, 0.14, w, WALL, p + Vector((0, 0, 16.3)), 18); s.lathe(dome(0.85, 1.15), w, WALL, p + Vector((0, 0, 16.44)), 18); s.cyl(0.04, 0.7, "#d8a02c", METAL, p + Vector((0, 0, 17.5)), 6)
    s.box(18.2, 12.2, 0.35, w, WALL, (0, 0, z + 9)); s.box(12.2, 18.2, 0.35, w, WALL, (0, 0, z + 9)); s.lathe([(4.5, 0), (4.5, 2.6), (4.75, 2.75), (4.6, 2.95)], w, WALL, (0, 0, z + 9.3), 40); s.lathe(dome(4.6, 7.4), w, WALL, (0, 0, z + 12.2), 40)
    s.lathe([(1.2, 0), (1.35, 0.2), (0.6, 0.6), (0.35, 0.9)], w, WALL, (0, 0, z + 19.2), 24, ribs=16, rib=0.08); s.lathe([(0.1, 0), (0.35, 0.4), (0.12, 0.8), (0.24, 1.2), (0.04, 1.6), (0.03, 2.6)], "#d8a02c", METAL, (0, 0, z + 20), 12)
mughal.opts = dict(bevel=0.03, cut=3.4)
def dome(r, h):                                          # an onion dome: out a little, then in to a point
    return [(r * q, h * t) for q, t in ((0.94, 0), (1.04, 0.1), (1.09, 0.22), (1.07, 0.36), (0.97, 0.52), (0.78, 0.68), (0.52, 0.82), (0.26, 0.92), (0.1, 0.98), (0.03, 1))]
@model
def ghat(s):                                             # the river steps: long stone stairs with towers, small temples and parasols
    st, o = "#c9a877", "#c56a3c"; n = 12
    for i in range(n): s.box(34, 0.55 * (n - i), 0.3, st if i % 2 else "#bd9a68", STONE, (0, 4 - 0.55 * (n - i) / 2, i * 0.3))
    s.box(34, 7, 3.6, "#c4a06e", STONE, (0, 7.4, 0))
    for x, h, c in ((-12, 9, "#d6b98a"), (-4.5, 11.5, o), (4, 8.4, "#e2cfa6"), (12, 10.4, "#d98d52")):
        s.box(6.4, 5.4, h, c, WALL, (x, 7.4, 3.6)); s.box(6.8, 5.8, 0.3, "#8a5a34", STONE, (x, 7.4, 3.6 + h)); s.box(6.5, 5.5, 0.6, c, WALL, (x, 7.4, 3.9 + h))
        for i in range(int(h // 3)):
            for q in (-2, 0, 2): s.arch(1.15, 2.1, 0.08, "#33251b", GLASS, (x + q, 4.66, 4.1 + i * 3), 0.25, ("#f0dfba", WALL, 0.12)); s.box(1.5, 0.5, 0.1, "#8a5a34", STONE, (x + q, 4.5, 4.0 + i * 3))
        for q in (-2.6, 2.6): s.ring(4, 0.55, lambda a, b, _: s.cyl(0.08, 1.1, "#f0dfba", WALL, (x + q + a, 5.4 + b, 4.5 + h), 7), PI / 4); s.lathe(dome(0.8, 1.0), "#f0dfba", WALL, (x + q, 5.4, 5.6 + h), 16); s.cyl(0.03, 0.4, "#d8a02c", METAL, (x + q, 5.4, 6.55 + h), 6)
    for x in (-8.2, 0.2, 8.2):
        s.box(2.4, 2.2, 0.4, "#a8432f", STONE, (x, 2.6, 2.6)); s.box(1.9, 1.7, 1.9, o, STONE, (x, 2.6, 3.0)); s.arch(0.8, 1.4, 0.06, "#2a1c14", GLASS, (x, 1.72, 3.0), 0.2, ("#e8c95a", METAL, 0.08))
        s.lathe([(1.25, 0), (1.22, 0.9), (1.0, 2.0), (0.68, 3.0), (0.4, 3.5)], o, STONE, (x, 2.6, 4.9), 4, turn=PI / 4); s.lathe([(0.3, 0), (0.52, 0.12), (0.5, 0.32), (0.2, 0.42), (0.03, 1.2)], "#e8c95a", METAL, (x, 2.6, 8.35), 16)
    for i in range(9): x = -15 + i * 3.7 + rnd.random(); y = -1.6 + (i % 3) * 1.2; b = 0.3 * max(0, int((4 - 0.55 * n - y) / -0.55)); s.tube([(x, y, b), (x + 0.15, y, b + 2.0)], 0.03, "#8a5f38", WOOD, 6); s.lathe([(1.15, 0), (0.7, 0.25), (0.05, 0.45)], ["#d8a24a", "#c8543a", "#e0c27a"][i % 3], CLOTH, (x + 0.14, y, b + 1.75), 14, ry=0.12)
ghat.opts = dict(bevel=0.02, cut=3)
@model
def rowboat(s):
    def hull(k, z0, c, inside=False):
        rings = []
        for i in range(11):
            t = i / 10 * 2 - 1; w = 0.72 * k * (1 - abs(t) ** 2.4) + 0.03; rise = 0.38 * abs(t) ** 3; rings.append([(math.sin(a) * w, t * 2.7 * k, z0 + rise + (0.56 * (1 - math.cos(a) ** 1.0 if abs(a) < 1.571 else 1)) * 1.0) for a in [(-1 + j / 5) * PI / 2 for j in range(11)]])
        vs = [p for r in rings for p in r]; fs = [(i * 11 + j, i * 11 + j + 1, (i + 1) * 11 + j + 1, (i + 1) * 11 + j) for i in range(10) for j in range(10)]; s.add(vs, fs if not inside else [tuple(reversed(f)) for f in fs], c, WOOD)
    hull(1, 0, "#2f7a8c"); hull(0.95, 0.06, "#c9a26a", True)
    for y in (-1.2, 0, 1.2): s.box(1.2, 0.28, 0.05, "#a87a48", WOOD, (0, y, 0.42))
    for x in (-1, 1): s.tube([(x * 0.3, 0.2, 0.7), (x * 2.0, -0.4, 0.1)], 0.025, "#a87a48", WOOD, 6); s.box(0.5, 0.16, 0.03, "#a87a48", WOOD, (x * 2.1, -0.43, 0.06), rz=-x * 0.3)
rowboat.opts = dict(bevel=0, cut=0, smooth=60)
# ------------------------------------------------------------------ Rajasthan and Kutch
@model
def fort(s):                                             # a length of a golden desert fort: round bastions, battlements, a tall gate
    g, d, l = "#d3a45e", "#a8763a", "#e6c385"
    def merlons(x0, x1, y, z):
        n = int((x1 - x0) / 0.95)
        for i in range(n): s.box(0.6, 0.5, 0.95, g, STONE, (x0 + (i + 0.5) * (x1 - x0) / n, y, z), top=(0.55, 0.8))
    for x in (-15.5, 15.5): s.box(23, 3, 9, g, STONE, (x, 1, 0), top=(1, 0.86)); s.box(23, 3.2, 0.3, d, STONE, (x, 1, 9)); merlons(x - 11.5, x + 11.5, -0.4, 9.3); s.box(23, 0.16, 0.4, l, STONE, (x, -0.55, 6.6))
    for x in (-27, -11, 11, 27):
        s.lathe([(3.5, 0), (3.1, 6), (2.95, 10), (3.3, 10.2), (3.3, 10.7), (3.0, 10.75)], g, STONE, (x, 0, 0), 28); s.lathe([(3.06, 7.4), (3.2, 7.45), (3.2, 7.8), (3.03, 7.85)], l, STONE, (x, 0, 0), 28, cap=False); s.ring(14, 3.0, lambda a, b, r: s.box(0.62, 0.45, 1.0, g, STONE, (x + a, b, 10.7), top=(0.55, 0.8), rz=r + PI / 2))
    s.box(16, 5, 12.4, g, STONE, (0, 1.2, 0), top=(0.97, 0.95)); s.arch(5, 8, 0.3, "#5a3a1f", WOOD, (0, -1.42, 0), 0.35, (l, STONE, 0.45)); 
    for i in range(6): s.box(4.6, 0.12, 0.16, "#3a2a1c", METAL, (0, -1.5, 0.7 + i * 1.0))
    for x in range(-2, 3):
        for i in range(5): s.lathe([(0.1, 0), (0.02, 0.18)], "#3a2a1c", METAL, (x * 0.85, -1.5, 1.2 + i), 6, rx=PI / 2)
    for x in (-5.4, 0, 5.4):
        s.box(2.8, 1.5, 0.35, l, STONE, (x, -1.6, 9.2)); s.lathe([(0.3, -0.9), (1.2, 0)], g, STONE, (x, -1.35, 9.2), 12)
        for q in (-1.15, 1.15): s.cyl(0.12, 1.9, l, STONE, (x + q, -2.2, 9.55), 8)
        s.arch(1.9, 1.7, 0.05, "#4a2f1c", GLASS, (x, -1.36, 9.55), 0.3, (l, STONE, 0.12)); s.box(3.1, 1.8, 0.16, d, STONE, (x, -1.65, 11.45)); s.lathe([(1.2, 0), (1.1, 0.35), (0.7, 0.75), (0.1, 1.0)], l, STONE, (x, -1.6, 11.6), 18, deep=0.6)
    merlons(-7.7, 7.7, -1.0, 12.4)
    for x in (-6.3, 6.3): s.ring(6, 1.0, lambda a, b, _: s.cyl(0.1, 1.7, l, STONE, (x + a, 1.6 + b, 12.4), 8)); s.cyl(1.5, 0.16, d, STONE, (x, 1.6, 14.1), 20); s.lathe(dome(1.15, 1.4), l, STONE, (x, 1.6, 14.26), 20); s.cyl(0.04, 0.6, "#d8a02c", METAL, (x, 1.6, 15.6), 6)
fort.opts = dict(bevel=0.03, cut=3.6)
@model
def haveli(s):                                           # a merchant's house: carved balconies, painted walls, a blue door
    g, l, d, b = "#dcae6c", "#f0d6a2", "#a26a34", "#2f6f8f"
    s.box(12, 9, 0.7, d, STONE); s.box(11.4, 8.4, 9.6, g, WALL, (0, 0, 0.7))
    for z in (4.2, 7.6, 10.3): s.box(11.9, 8.9, 0.2, l, STONE, (0, 0, z))
    s.box(11.5, 8.5, 0.8, g, WALL, (0, 0, 10.5)); s.arch(2.0, 3.1, 0.12, b, WOOD, (0, -4.26, 0.72), 0.3, (l, STONE, 0.3)); s.box(0.06, 0.2, 2.6, "#1d4a62", WOOD, (0, -4.3, 0.75))
    for x in (-3.9, 3.9):
        window(s, x, 4.22, 1.7, 1.1, 1.5, l, "#2f3b3a")
        for z in (4.5, 7.8):
            s.box(2.5, 1.1, 0.2, l, STONE, (x, -4.6, z)); s.lathe([(0.2, -0.7), (0.95, 0)], g, STONE, (x, -4.35, z), 12, deep=0.7); s.box(2.4, 0.12, 0.72, l, STONE, (x, -5.08, z + 0.2)); s.arch(1.4, 1.85, 0.06, "#5a3a24", GLASS, (x, -4.26, z + 0.2), 0.3, (l, STONE, 0.14))
            for i in range(9): s.box(0.12, 0.05, 0.4, d, STONE, (x - 1.0 + i * 0.25, -5.16, z + 0.36))
            for q in (-1.12, 1.12): s.cyl(0.08, 1.9, l, STONE, (x + q, -5.02, z + 0.2), 8)
            s.box(2.8, 1.3, 0.12, d, STONE, (x, -4.7, z + 2.1)); s.lathe([(1.15, 0), (1.0, 0.3), (0.5, 0.6), (0.06, 0.7)], l, STONE, (x, -4.6, z + 2.2), 16, deep=0.5)
    for z in (4.9, 8.2):
        for x in (-0.95, 0.95): s.arch(0.85, 1.7, 0.06, "#5a3a24", GLASS, (x, -4.26, z), 0.3, (l, STONE, 0.12))
    for f in (1, 3):
        for x in (-2.4, 0, 2.4):
            for z in (1.8, 5.0, 8.2): window(s, x, 5.72, z, 0.9, 1.4, l, "#2f3b3a", face=f)
    for x in (-4.6, 4.6): s.ring(4, 0.75, lambda a, c, _: s.cyl(0.09, 1.5, l, STONE, (x + a, -3.0 + c, 11.3), 8), PI / 4); s.box(1.9, 1.9, 0.14, d, STONE, (x, -3.0, 12.8)); s.lathe(dome(0.85, 1.05), l, STONE, (x, -3.0, 12.94), 18)
haveli.opts = dict(bevel=0.02, cut=2.8)
@model
def chhatri(s):                                          # a domed pavilion on pillars
    l, g = "#e6c385", "#cf9b55"; s.box(6.2, 6.2, 0.5, "#a8763a", STONE); s.box(5.4, 5.4, 0.5, g, STONE, (0, 0, 0.5)); s.ring(8, 2.1, lambda x, y, _: (s.lathe([(0.26, 0), (0.26, 0.3), (0.17, 0.4), (0.15, 2.6), (0.28, 2.85), (0.28, 3)], l, STONE, (x, y, 1), 12)), PI / 8)
    for j in range(8): a = 2 * PI * (j + 0.5) / 8 - PI / 2 + PI / 8 - PI / 8; s.arch(1.45, 0.95, 0.05, g, STONE, (math.sin(a) * 1.95, -math.cos(a) * 1.95, 3.35), 0.2, (l, STONE, 0.1), rz=a) if False else None
    s.cyl(2.35, 0.35, l, STONE, (0, 0, 4), 32); s.lathe([(2.4, 0), (3.05, -0.22), (3.05, -0.1), (2.4, 0.18)], g, STONE, (0, 0, 4.4), 32); s.lathe(dome(2.05, 2.4), l, STONE, (0, 0, 4.5), 32); s.lathe([(0.3, 0), (0.4, 0.15), (0.12, 0.4), (0.2, 0.7), (0.03, 1.3)], "#d8a02c", METAL, (0, 0, 6.85), 12)
@model
def bhunga(s):                                           # the round mud house of Kutch, white and red mirrorwork, a thatched cone
    s.cyl(3.6, 0.35, "#b08a5e", WALL, n=32); s.cyl(2.9, 2.6, "#b5542f", WALL, (0, 0, 0.35), 40); s.lathe([(2.94, 0.5), (2.94, 1.0)], "#f3ead6", WALL, n=40, cap=False); s.lathe([(2.94, 2.35), (2.94, 2.75)], "#f3ead6", WALL, n=40, cap=False)
    s.ring(26, 2.95, lambda x, y, a: (s.box(0.3, 0.05, 0.3, "#f3ead6", WALL, (x, y, 1.45), rz=a + PI / 2, ry=0), s.box(0.13, 0.08, 0.13, "#7fa6b8", GLASS, (x, y, 1.53), rz=a + PI / 2), s.box(0.16, 0.05, 0.16, "#2f6f8f", WALL, (x, y, 0.67), rz=a + PI / 2)))
    door(s, 0, 2.98, 0.35, 1.0, 1.95, "#2f6f8f", "#f3ead6"); vs = [(3.75, 0), (3.8, 0.12), (2.6, 1.15), (1.3, 2.35), (0.3, 3.25), (0.05, 3.5)]; s.lathe(vs, "#b9955a", ROOF, (0, 0, 2.75), 40, ribs=80, rib=0.025); s.cyl(0.09, 0.7, "#7a5a3c", WOOD, (0, 0, 6.1), 8)
    for a in (-1.1, 1.1, 2.6): x, y = math.sin(a) * 2.9, -math.cos(a) * 2.9; s.box(0.75, 0.12, 0.7, "#3a2a20", GLASS, (x, y, 1.4), rz=a); s.box(0.95, 0.1, 0.9, "#f3ead6", WALL, (x * 0.995, y * 0.995, 1.3), rz=a)
# ------------------------------------------------------------------ the west coast and the south
@model
def church(s):                                           # a white Goan church with two towers
    w, t, b = "#f6f3ea", "#dcd6c6", "#3d6a8c"
    s.box(16, 24, 0.7, "#a89c88", STONE, (0, 2, 0)); steps(s, 6, 4, "#b9ae9a", -10, 0.35, 0.17); s.box(9, 20, 8.6, w, WALL, (0, 3, 0.7)); s.gable(20, 9, 3.4, "#b5543a", ROOF, (0, 3, 9.3), 0.4, 0, ends=(w, WALL), rz=PI / 2)
    s.box(9.4, 1.2, 11, w, WALL, (0, -7.2, 0.7)); s.add([(-4.7, -7.8, 11.7), (4.7, -7.8, 11.7), (3.4, -7.8, 12.6), (1.6, -7.8, 13.0), (0.9, -7.8, 14.2), (-0.9, -7.8, 14.2), (-1.6, -7.8, 13.0), (-3.4, -7.8, 12.6)] + [(q[0], -6.6, q[1]) for q in ((-4.7, 11.7), (4.7, 11.7), (3.4, 12.6), (1.6, 13), (0.9, 14.2), (-0.9, 14.2), (-1.6, 13), (-3.4, 12.6))], [tuple(range(8)), tuple(reversed(range(8, 16)))] + [(i, i + 8, (i + 1) % 8 + 8, (i + 1) % 8) for i in range(8)], w, WALL)
    s.box(0.16, 0.16, 1.7, "#d8a02c", METAL, (0, -7.2, 14.2)); s.box(0.9, 0.16, 0.16, "#d8a02c", METAL, (0, -7.2, 15.2))
    s.arch(2.2, 3.9, 0.12, "#6d4326", WOOD, (0, -7.86, 0.7), 0, (t, STONE, 0.3)); s.arch(1.6, 2.4, 0.1, b, GLASS, (0, -7.86, 7.2), 0, (t, STONE, 0.22))
    for x in (-2.9, 2.9): s.arch(0.95, 2.0, 0.08, b, GLASS, (x, -7.86, 6.6), 0, (t, STONE, 0.16)); s.cyl(0.22, 10.6, t, STONE, (x * 0.62, -7.86, 0.7), 10); s.arch(0.95, 2.0, 0.08, b, GLASS, (x, -7.86, 1.7), 0, (t, STONE, 0.16))
    for z in (5.6, 10.6): s.box(17.4, 1.7, 0.28, t, STONE, (0, -7.2, z))
    for x in (-6.6, 6.6):
        s.box(4, 4, 14.2, w, WALL, (x, -6.2, 0.7)); s.box(4.4, 4.4, 0.3, t, STONE, (x, -6.2, 14.9)); s.lathe([(2.6, 0), (2.35, 0.6), (1.4, 1.6), (0.5, 2.1)], w, WALL, (x, -6.2, 15.2), 4, turn=PI / 4); s.lathe([(0.5, 0), (0.45, 0.8), (0.1, 1.2)], w, WALL, (x, -6.2, 17.2), 10); s.box(0.1, 0.1, 1.0, "#d8a02c", METAL, (x, -6.2, 18.4)); s.box(0.5, 0.1, 0.1, "#d8a02c", METAL, (x, -6.2, 18.95))
        for z, h in ((2, 2.2), (6.8, 2.2), (11.4, 2.7)): s.arch(1.3, h, 0.08, b if z < 11 else "#2a2420", GLASS, (x, -8.26, z), 0, (t, STONE, 0.18)); s.arch(1.3, h, 0.08, b if z < 11 else "#2a2420", GLASS, (x + 2.06 * (1 if x > 0 else -1), -6.2, z), 0, (t, STONE, 0.18), rz=PI / 2 if x > 0 else -PI / 2)
    for f in (1, 3):
        for y in (-2, 2, 6, 10): window(s, y if f == 1 else -y, 4.52, 3.6, 1.1, 2.6, t, b, face=f)
church.opts = dict(bevel=0.03, cut=3.2)
def goahouse(name, wall, trim):
    def f(s):
        s.box(10.6, 8.6, 0.8, "#9a5a40", STONE); s.box(9.6, 6.4, 3.6, wall, WALL, (0, 0.8, 0.8)); s.box(9.7, 6.5, 0.24, trim, WALL, (0, 0.8, 4.2)); s.gable(9.6, 6.4, 2.6, "#b5543a", ROOF, (0, 0.8, 4.4), 0.7, 3.0); s.gable(4.4, 3.0, 1.3, "#b5543a", ROOF, (0, -3.0, 3.75), 0.4, 0, ends=(wall, WALL), rz=0)
        for x in (-2, 2): s.lathe([(0.26, 0), (0.26, 0.4), (0.17, 0.5), (0.15, 2.5), (0.28, 2.7), (0.28, 2.95)], "#f6f3ea", WALL, (x, -4.2, 0.8), 12)
        steps(s, 2.4, 4, "#9a5a40", -4.3, 0.33, 0.2); door(s, 0, 2.42, 0.8, 1.3, 2.4, "#6d4326", trim)
        for x in (-3.4, 3.4): s.arch(1.2, 2.0, 0.08, "#54727f", GLASS, (x, -2.44, 1.6), 0, (trim, WALL, 0.2)); s.box(0.06, 0.12, 1.7, "#f6f3ea", WOOD, (x, -2.47, 1.6))
        for x in (-1, 1): s.box(1.3, 0.12, 0.1, "#f6f3ea", WOOD, (x * 1.6, -4.2, 1.65)); [s.box(0.07, 0.07, 0.8, "#f6f3ea", WOOD, (x * 1.6 - 0.55 + i * 0.22, -4.2, 0.85)) for i in range(6)]
        for q in (1, 3): window(s, -1.6 if q == 1 else 1.6, 4.82, 1.7, 1.0, 1.6, trim, face=q); window(s, 2.2 if q == 1 else -2.2, 4.82, 1.7, 1.0, 1.6, trim, face=q)
    f.__name__ = name; f.opts = dict(bevel=0.02, cut=2.6); MODELS[name] = f
goahouse("goa1", "#e8b43c", "#f6f3ea"); goahouse("goa2", "#4f9aa8", "#f6f3ea"); goahouse("goa3", "#cf5f52", "#f6f3ea")
@model
def keralahouse(s):                                      # a house of laterite and teak under one steep tiled roof with carved gables
    s.box(13, 9.5, 0.6, "#a05a3c", STONE); s.box(10, 6.6, 3.1, "#f2ecdd", WALL, (0, 0.4, 0.6)); s.box(10.06, 6.66, 0.6, "#a05a3c", STONE, (0, 0.4, 0.6))
    for x in (-5.4, -2.7, 0, 2.7, 5.4): 
        for y in (-4.1, 4.3): s.lathe([(0.2, 0), (0.2, 0.3), (0.11, 0.4), (0.1, 2.3), (0.2, 2.5)], "#5a3318", WOOD, (x, y, 0.6), 10)
    s.box(12.2, 0.2, 0.22, "#5a3318", WOOD, (0, -4.1, 3.1)); s.gable(11.4, 8.4, 3.9, "#a8492f", ROOF, (0, 0.1, 3.4), 0.95, 2.6); s.gable(6.6, 3.6, 1.9, "#a8492f", ROOF, (0, 0.1, 5.9), 0.3, 0, ends=("#5a3318", WOOD)); s.box(6.9, 0.2, 0.16, "#7d3422", ROOF, (0, 0.1, 7.75))
    for x in (-1, 1): s.lathe([(0.08, 0), (0.16, 0.2), (0.03, 0.6)], "#d8a02c", METAL, (x * 3.2, 0.1, 7.85), 8)
    door(s, 0, 2.92, 0.62, 1.3, 2.2, "#7a4a22", "#5a3318")
    for x in (-3.2, 3.2): window(s, x, 2.92, 1.5, 1.3, 1.2, "#5a3318", bars=4); window(s, x, 3.72, 1.5, 1.3, 1.2, "#5a3318", bars=4, face=2)
    for f in (1, 3): window(s, 0, 5.02, 1.5, 1.2, 1.2, "#5a3318", face=f, bars=4)
    s.lathe([(0.35, 0), (0.42, 0.1), (0.22, 0.25), (0.22, 0.7), (0.4, 0.85), (0.4, 1.05), (0.3, 1.05)], "#8d8579", STONE, (3.6, -5.6, 0), 14); s.ball(0.3, "#4f8a3a", LEAF, (3.6, -5.6, 1.25), 12, 8)
@model
def houseboat(s):                                        # a rice boat of the backwaters under a woven roof
    rings = []
    for i in range(17): t = i / 16 * 2 - 1; w = 1.9 * (1 - abs(t) ** 3.2) + 0.05; up = 1.5 * max(0, abs(t) - 0.62) ** 1.6 * 4; rings.append([(math.sin(a) * w, t * 8.6, up + 0.95 * (1 - math.cos(a))) for a in [(-1 + j / 5) * PI / 2 for j in range(11)]])
    s.add([p for r in rings for p in r], [(i * 11 + j, i * 11 + j + 1, (i + 1) * 11 + j + 1, (i + 1) * 11 + j) for i in range(16) for j in range(10)], "#3b2618", WOOD); s.box(3.2, 11.6, 0.1, "#a87a48", WOOD, (0, 0, 0.75))
    vs, fs, n, m = [], [], 14, 12
    for i in range(m + 1):
        y = -5.6 + 11.2 * i / m; k = 1 + 0.12 * abs(math.sin(i * PI / 2 * 0.5)); 
        for j in range(n + 1): a = PI * j / n; vs.append((-math.cos(a) * 1.85, y, 1.5 + math.sin(a) * 1.75 * k))
    for i in range(m):
        for j in range(n): a = i * (n + 1) + j; fs.append((a, a + 1, a + n + 2, a + n + 1))
    s.add(vs, fs, "#c39a5c", ROOF); s.add([(x * 0.985, y, 1.48 + (z - 1.5) * 0.98) for x, y, z in vs], [tuple(reversed(f)) for f in fs], "#8a6a3c", ROOF)
    for i in range(5):
        y = -4.6 + i * 2.3
        for x in (-1.86, 1.86): s.box(0.12, 1.5, 0.95, "#4a2f1c", GLASS, (x * 1.0, y, 1.35)); s.box(0.16, 1.7, 0.1, "#d9b678", WOOD, (x, y, 2.3)); s.box(0.16, 1.7, 0.1, "#d9b678", WOOD, (x, y, 1.25))
houseboat.opts = dict(bevel=0, cut=2.4, smooth=50)
@model
def gopuram(s):                                          # the gate tower of a southern temple: storey over storey, each crowded with painted figures
    base, cols = "#b39a7a", ["#d9b27c", "#6fa3a8", "#d98a6a", "#8fb07a", "#d8c06a", "#b98ab0"]; w0, d0 = 13, 8
    s.box(w0 + 1.4, d0 + 1.2, 0.8, base, STONE); s.box(w0, d0, 5.6, base, STONE, (0, 0, 0.8), top=0.98)
    for x in (-5.6, -4.2, -2.8, 2.8, 4.2, 5.6): s.box(0.45, 0.4, 5.0, "#c9b292", STONE, (x, -d0 / 2, 0.9))
    for z in (2.6, 5.9): s.box(w0 + 0.3, d0 + 0.3, 0.26, "#c9b292", STONE, (0, 0, z))
    s.arch(3.2, 4.8, 0.14, "#2a1d14", WOOD, (0, -d0 / 2 - 0.02, 0.8), 0, ("#c9b292", STONE, 0.4)); s.arch(3.2, 4.8, 0.14, "#2a1d14", WOOD, (0, d0 / 2 + 0.02, 0.8), 0, ("#c9b292", STONE, 0.4), rz=PI)
    z, w, d = 6.4, w0 * 0.93, d0 * 0.9
    for t in range(6):
        h = 2.35 - t * 0.17; c = cols[t % 6]; s.box(w, d, h, c, WALL, (0, 0, z), top=(0.95, 0.93)); s.box(w + 0.55, d + 0.55, 0.22, "#e8d9b4", WALL, (0, 0, z + h - 0.1)); s.box(w * 0.2, d + 0.5, h * 0.85, cols[(t + 2) % 6], WALL, (0, 0, z)); s.box(w * 0.11, d + 0.62, h * 0.6, "#3a2a20", GLASS, (0, 0, z + 0.15))
        n = max(5, int(w / 0.82))
        for side in (-1, 1):
            for i in range(n):
                x = (i - (n - 1) / 2) * w * 0.94 / n
                if abs(x) < w * 0.12: continue
                y = side * (d / 2 + 0.12); k = h * 0.36; q = cols[(i * 3 + t) % 6]; skin = ["#c98a5a", "#5f8fb8", "#d9a878"][i % 3]
                s.lathe([(0.13, 0), (0.2, 0.15), (0.13, 0.7), (0.2, 1.05), (0.09, 1.25)], q, CLOTH, (x, y, z + 0.12), 8, sc=k); s.ball(0.16, skin, SKIN, (x, y, z + 0.12 + k * 1.42), 8, 6, sc=k * 1.1); s.lathe([(0.15, 0), (0.1, 0.18), (0.02, 0.36)], "#e0b23c", METAL, (x, y, z + 0.12 + k * 1.5), 7, sc=k)
                for e in (-1, 1): s.tube([(x + e * 0.16 * k, y, z + 0.12 + k * 1.1), (x + e * 0.4 * k, y + side * 0.05, z + 0.12 + k * 0.85), (x + e * 0.42 * k, y + side * 0.05, z + 0.12 + k * (1.25 if (i + t) % 2 else 0.6))], 0.05 * k, skin, SKIN, 5)
                if i % 2 == 0: s.lathe([(0.26, 0), (0.3, 0.1), (0.22, 0.3), (0.03, 0.5)], "#e8d9b4", WALL, (x, side * (d / 2 + 0.12), z + h + 0.1), 8)
            m = max(3, int(d / 1.1))
            for i in range(m): y = (i - (m - 1) / 2) * d * 0.9 / m; k = h * 0.36; s.lathe([(0.13, 0), (0.2, 0.15), (0.13, 0.7), (0.2, 1.05), (0.09, 1.25)], cols[(i + t) % 6], CLOTH, (side * (w / 2 + 0.1), y, z + 0.12), 8, sc=k); s.ball(0.16, "#c98a5a", SKIN, (side * (w / 2 + 0.1), y, z + 0.12 + k * 1.42), 8, 6, sc=k * 1.1)
        z += h; w *= 0.865; d *= 0.84
    r = d * 0.56; n = 16; vs = []
    for x in (-w / 2, w / 2):
        for j in range(n + 1): a = -0.35 + (PI + 0.7) * j / n; vs.append((x, math.cos(a) * r, z + 0.55 + math.sin(a) * r * 1.15))
    s.add(vs, [(j, j + 1, j + n + 2, j + n + 1) for j in range(n)] + [tuple(range(n + 1)), tuple(reversed(range(n + 1, 2 * n + 2)))], "#d9b27c", ROOF); s.box(w * 0.98, d * 0.95, 0.7, "#6fa3a8", WALL, (0, 0, z - 0.05))
    for i in range(7): s.lathe([(0.1, 0), (0.22, 0.2), (0.2, 0.42), (0.07, 0.55), (0.12, 0.65), (0.02, 1.1)], "#e0b23c", METAL, ((i - 3) * w * 0.88 / 6, 0, z + 0.55 + r * 1.13), 10)
gopuram.opts = dict(bevel=0, cut=3.4, smooth=45)
@model
def fisher(s):                                           # a painted fishing boat drawn up on the sand
    rings = []
    for i in range(15): t = i / 14 * 2 - 1; w = 1.15 * (1 - abs(t) ** 2.6) + 0.04; up = 0.9 * abs(t) ** 3.2; rings.append([(math.sin(a) * w, t * 4.4, up + 0.95 * (1 - math.cos(a))) for a in [(-1 + j / 5) * PI / 2 for j in range(11)]])
    f = [(i * 11 + j, i * 11 + j + 1, (i + 1) * 11 + j + 1, (i + 1) * 11 + j) for i in range(14) for j in range(10)]; low = [q for q in f if 2 <= q[0] % 11 <= 7]; hi = [q for q in f if not 2 <= q[0] % 11 <= 7]; vs = [p for r in rings for p in r]
    s.add(vs, low, "#2f6fae", WOOD); s.add(vs, hi, "#e0b23c", WOOD); s.add([(x * 0.95, y * 0.97, z + 0.05) for x, y, z in vs], [tuple(reversed(q)) for q in f], "#c98f5a", WOOD)
    for y in (-2.4, -0.8, 0.8, 2.4): s.box(2.0, 0.3, 0.06, "#c23a2e", WOOD, (0, y, 0.72))
    s.cyl(0.05, 3.6, "#8a5f38", WOOD, (0, -1.6, 0.5), 8); s.now = (6, 1); s.box(0.03, 0.9, 0.55, "#e8731e", CLOTH, (0, -1.15, 3.4)); s.now = (0, 0); s.ball(0.55, "#3c8a78", CLOTH, (0, 1.6, 0.85), 12, 7, (1, 1.2, 0.5))
fisher.opts = dict(bevel=0, cut=0, smooth=50)
@model
def lighthouse(s):
    prof = [(2.3, 0), (2.25, 0.5), (1.95, 0.6)]; s.lathe(prof, "#8d8579", STONE, n=28)
    for i in range(6): a, b = 1.95 - i * 0.13, 1.95 - (i + 1) * 0.13; s.lathe([(a, 0), (b, 2.6)], "#c23a2e" if i % 2 else "#f5f1e6", WALL, (0, 0, 0.6 + i * 2.6), 28, cap=False)
    s.lathe([(1.2, 0), (1.75, 0.3), (1.75, 0.45)], "#f5f1e6", WALL, (0, 0, 16.2), 28); s.ring(16, 1.65, lambda x, y, _: s.cyl(0.03, 0.9, "#3a3f44", METAL, (x, y, 16.65), 5)); s.add(*torus(1.65, 0.035, 28, 5), "#3a3f44", METAL, (0, 0, 17.55), rx=PI / 2); s.cyl(0.95, 1.8, "#a9c6cf", GLASS, (0, 0, 16.65), 16); s.lathe([(1.15, 0), (0.9, 0.5), (0.1, 1.1)], "#c23a2e", METAL, (0, 0, 18.45), 20); s.cyl(0.04, 0.9, "#3a3f44", METAL, (0, 0, 19.5), 5); door(s, 0, 2.02, 0.6, 1.0, 2.0)
    for z in (5.5, 10.5): s.box(0.6, 0.3, 0.95, "#2b3a45", GLASS, (0, -1.95 + z * 0.05, z))
# ------------------------------------------------------------------ the east
@model
def toytrain(s):                                         # the little blue steam engine of the tea hills, with two coaches, on its rails
    b, r, k, br = "#22558c", "#b3262e", "#1b1d20", "#c9973a"
    for x in (-0.38, 0.38): s.box(0.07, 19, 0.1, "#7a6a5c", METAL, (x, 0, 0.14))
    for i in range(34): s.box(1.35, 0.2, 0.12, "#5a4431", WOOD, (0, -9.2 + i * 0.56, 0.03))
    def wheel(x, y, q, c=r): s.cyl(q, 0.1, c, METAL, (x - 0.05, y, 0.24 + q), 16, ry=PI / 2); s.cyl(q * 0.35, 0.14, br, METAL, (x - 0.07, y, 0.24 + q), 10, ry=PI / 2)
    s.box(1.5, 4.6, 0.16, k, METAL, (0, -6.4, 0.75)); s.lathe([(0.52, 0), (0.52, 2.7)], b, METAL, (0, -5.6, 1.45), 22, rx=PI / 2); s.lathe([(0.54, 0), (0.54, 0.08), (0.3, 0.16)], k, METAL, (0, -8.3, 1.45), 22, rx=PI / 2)
    for y in (-8.0, -7.0, -6.1): s.lathe([(0.535, 0), (0.535, 0.07)], br, METAL, (0, y, 1.45), 22, rx=PI / 2, cap=False)
    s.lathe([(0.15, 0), (0.14, 0.6), (0.22, 0.75), (0.2, 0.8)], k, METAL, (0, -7.8, 1.9), 14); s.lathe([(0.2, 0), (0.2, 0.25), (0.05, 0.42)], br, METAL, (0, -6.8, 1.9), 14); s.box(1.55, 1.5, 1.75, b, METAL, (0, -4.9, 0.9)); s.box(1.75, 1.8, 0.1, k, METAL, (0, -4.9, 2.65)); s.box(1.58, 0.7, 0.7, "#cfd8dc", GLASS, (0, -4.9, 1.75)); s.box(0.9, 1.53, 0.5, "#cfd8dc", GLASS, (0, -4.9, 1.95)); s.cyl(0.16, 0.2, br, METAL, (0, -8.35, 2.05), 12, rx=PI / 2); s.box(1.5, 0.14, 0.3, r, METAL, (0, -8.75, 0.6))
    for x in (-0.62, 0.62):
        for y in (-7.8, -6.7, -5.6): wheel(x, y, 0.32)
        s.box(0.06, 2.4, 0.09, "#c9ccd0", METAL, (x * 1.13, -6.7, 0.5))
    for y0 in (-1.3, 5.0):
        s.box(1.6, 5.4, 0.2, k, METAL, (0, y0, 0.7)); s.box(1.62, 5.4, 0.95, b, METAL, (0, y0, 0.9)); s.box(1.64, 5.42, 0.12, "#f1ead8", METAL, (0, y0, 1.72)); s.box(1.5, 5.2, 0.72, "#2b3a45", GLASS, (0, y0, 1.85)); s.lathe([(0.92, 0), (0.75, 0.16), (0.3, 0.26)], "#f1ead8", METAL, (0, y0, 2.6), 4, turn=PI / 4, wide=1.32, deep=4.35)
        for i in range(8):
            for x in (-0.79, 0.79): s.box(0.06, 0.12, 0.75, "#f1ead8", METAL, (x, y0 - 2.6 + i * 0.743, 1.84))
        for y in (-1.8, 1.8): wheel(-0.62, y0 + y, 0.24, k); wheel(0.62, y0 + y, 0.24, k)
    s.box(0.2, 1.2, 0.12, k, METAL, (0, -4.1, 0.75)); s.box(0.2, 1.1, 0.12, k, METAL, (0, 1.85, 0.75))
toytrain.opts = dict(bevel=0.012, cut=0)
@model
def passgate(s):                                         # the painted gate of a high eastern pass
    cols = ["#b3262e", "#2f62b0", "#e0a42c", "#2f8a4a"]
    for x in (-3.4, 3.4):
        s.box(2.2, 2.2, 0.5, "#8d8579", STONE, (x, 0, 0)); s.box(1.7, 1.7, 5.2, "#c23a2e", WALL, (x, 0, 0.5))
        for i in range(5): s.box(1.78, 1.78, 0.24, cols[(i + 1) % 4], WALL, (x, 0, 1.0 + i * 1.05)); s.box(0.7, 1.84, 0.5, "#f2e7c8", WALL, (x, 0, 1.36 + i * 1.05))
    for i, (w, h) in enumerate(((9.6, 0.5), (9.2, 0.4), (9.9, 0.3))): s.box(w, 2.2 + i * 0.2, h, cols[i], WALL, (0, 0, 5.7 + [0, 0.5, 0.9][i]))
    for i in range(16): s.box(0.34, 2.75, 0.26, cols[i % 4], WOOD, (-4.6 + i * 0.614, 0, 6.6))
    s.gable(9.8, 2.8, 1.3, "#d8a02c", ROOF, (0, 0, 7.0), 0.8, 1.2); s.box(3.6, 2.0, 0.9, "#c23a2e", WALL, (0, 0, 7.9)); s.gable(3.8, 2.2, 1.1, "#d8a02c", ROOF, (0, 0, 8.8), 0.6, 0.9); s.lathe([(0.25, 0), (0.3, 0.2), (0.12, 0.4), (0.22, 0.65), (0.03, 1.3)], "#e8b93c", METAL, (0, 0, 9.85), 12)
    s.lathe([(0.02, 0), (0.45, 0.04), (0.45, 0.1), (0.02, 0.14)], "#e8b93c", METAL, (0, -1.35, 6.1), 20, rx=PI / 2)
@model
def bamboohouse(s):                                      # a Khasi / Naga house on posts
    b, d, t = "#c9a35e", "#8a6436", "#a08250"
    for x in (-3.4, -1.1, 1.1, 3.4):
        for y in (-2.6, 0, 2.6): s.cyl(0.12, 1.5, d, WOOD, (x, y, 0), 8)
    s.box(8, 7.4, 0.16, d, WOOD, (0, -0.6, 1.5))
    for i in range(33): x = -3.5 + i * 0.219; s.cyl(0.095, 2.5, b if i % 2 else "#bd9650", WOOD, (x, -2.5, 1.66), 7); s.cyl(0.095, 2.5, b if i % 2 else "#bd9650", WOOD, (x, 2.5, 1.66), 7)
    for i in range(24): y = -2.5 + i * 0.217; [s.cyl(0.095, 2.5, b if i % 2 else "#bd9650", WOOD, (x, y, 1.66), 7) for x in (-3.5, 3.5)]
    door(s, 0, 2.62, 1.66, 1.1, 1.95, "#5a3a20", d); [window(s, x, 2.62, 2.4, 0.9, 0.9, d) for x in (-2.2, 2.2)]
    s.gable(8.2, 6.6, 3.0, t, ROOF, (0, -0.1, 4.05), 0.95, 0, 0.32, (b, WOOD)); [s.tube([(x, 0.3, 6.6), (x, -0.5, 7.9)], 0.07, d, WOOD, 6) for x in (-4.9, 4.9)]
    for i in range(6): s.box(1.3, 0.3, 0.08, d, WOOD, (0, -4.4 - i * 0.28, 1.4 - i * 0.25))
    for x in (-3.8, 3.8): s.box(0.08, 0.08, 0.9, d, WOOD, (x, -4.2, 1.6)); 
    for x in (-2.3, 2.3): s.box(3.1, 0.08, 0.08, d, WOOD, (x, -4.2, 2.45))
bamboohouse.opts = dict(bevel=0.012, cut=2.6)
# ------------------------------------------------------------------ by any road
@model
def milestone(s):                                        # the round-headed stone with a yellow cap
    n = 14; a = 0.36; prof = [(-a, 0), (-a, 0.62)] + [(-a * math.cos(PI * i / n), 0.62 + a * math.sin(PI * i / n)) for i in range(1, n)] + [(a, 0.62), (a, 0)]
    def slab(p, c, y0, y1): m = len(p); s.add([(x, y0, z) for x, z in p] + [(x, y1, z) for x, z in p], [tuple(range(m)), tuple(reversed(range(m, 2 * m)))] + [(i, (i + 1) % m, (i + 1) % m + m, i + m) for i in range(m)], c, WALL)
    slab(prof, "#f4f1e6", -0.11, 0.11); slab([(x * 1.02, z if z > 0.62 else 0.62) for x, z in prof[1:-1]], "#e6b01f", -0.12, 0.12); s.box(0.95, 0.5, 0.12, "#8d8579", STONE)
    letters(s, "KM", 0, -0.12, 0.36, 0.14, "#1b1d20"); letters(s, "0", 0, -0.12, 0.14, 0.17, "#1b1d20")
@model
def truck(s):                                            # a painted Indian lorry, parked
    o, b, y, k = "#d8622a", "#2a5fa0", "#e6b629", "#17181b"
    s.box(2.3, 7.6, 0.25, k, METAL, (0, 0.2, 0.75)); s.box(2.4, 1.9, 1.5, o, METAL, (0, -2.9, 0.95), top=(0.97, 0.94)); s.box(2.3, 1.6, 0.85, "#2c3b46", GLASS, (0, -2.8, 2.35), top=(0.93, 0.86)); s.box(2.36, 1.7, 0.6, y, METAL, (0, -2.75, 3.15), top=(0.95, 0.9)); s.box(2.0, 0.08, 0.42, b, METAL, (0, -3.62, 3.22))
    for x in (-1.16, 1.16): s.box(0.1, 0.12, 0.95, o, METAL, (x, -3.52, 2.32)); s.box(0.1, 0.12, 0.95, o, METAL, (x, -2.0, 2.32)); s.cyl(0.17, 0.08, "#f4f0dc", GLASS, (x * 0.72, -3.82, 1.35), 14, rx=PI / 2); s.box(0.08, 0.3, 0.45, k, METAL, (x * 1.17, -3.7, 2.4))
    s.box(1.5, 0.1, 0.6, "#c9ccd0", METAL, (0, -3.84, 1.55)); s.box(2.45, 0.2, 0.3, "#c9ccd0", METAL, (0, -3.95, 0.7)); [s.box(1.4, 0.13, 0.05, k, METAL, (0, -3.85, 1.62 + i * 0.12)) for i in range(4)]
    s.box(2.45, 5.6, 0.2, "#7a4a22", WOOD, (0, 1.2, 1.0)); 
    for x in (-1.2, 1.2):
        s.box(0.08, 5.6, 1.7, "#b8482c", WOOD, (x, 1.2, 1.2)); [s.box(0.12, 0.14, 1.85, y, METAL, (x, -1.5 + i * 0.9, 1.15)) for i in range(7)]; [s.box(0.11, 0.42, 0.42, [b, "#f4f1e6", "#2f8a4a"][i % 3], METAL, (x * 1.01, -1.05 + i * 0.9, 1.8), rx=PI / 4 if False else 0) for i in range(6)]; s.box(0.13, 5.6, 0.12, b, METAL, (x, 1.2, 1.45))
    s.box(2.4, 0.08, 1.7, "#b8482c", WOOD, (0, 4.0, 1.2)); s.box(2.4, 0.08, 1.9, "#b8482c", WOOD, (0, -1.6, 1.2)); s.box(1.7, 0.12, 0.5, y, METAL, (0, 4.03, 1.6)); letters(s, "HORN OK", 0, 0, 0, 0.001, k) if False else None
    s.loft([(0, 1.2, 2.6, 1.14, 2.7, 0.35), (0, 1.2, 3.1, 1.05, 2.5, 0.4), (0, 1.2, 3.35, 0.6, 2.0, 0.5)], "#8a8f6a", CLOTH, 24)
    for x in (-0.98, 0.98):
        for y_ in (-2.8, 1.9, 3.0): s.add(*torus(0.36, 0.15, 20, 8), k, CLOTH, (x, y_, 0.5), rz=PI / 2); s.cyl(0.24, 0.22, "#b8482c", METAL, (x - 0.11, y_, 0.5), 14, ry=PI / 2)
truck.opts = dict(bevel=0.02, cut=0)
@model
def oxcart(s):                                           # hay stack by the field
    s.lathe([(1.6, 0), (1.9, 0.6), (1.7, 1.6), (1.1, 2.6), (0.4, 3.3), (0.08, 3.7)], "#c7a24e", ROOF, n=26, ribs=52, rib=0.03); s.cyl(0.05, 0.6, "#7a5a3c", WOOD, (0, 0, 3.5), 6)
MODELS["haystack"] = MODELS.pop("oxcart"); MODELS["haystack"].__name__ = "haystack"
def stone(name, seed):                                   # river stones set in the rough road beside the water
    def f(s):
        q = random.Random(seed); s.ball(0.5, "#ffffff", 9, (0, 0, 0), 12, 8); a, b, c = [q.uniform(0, 6) for _ in range(3)]
        for v in s.v: w = 1 + 0.13 * math.sin(v.x * 7 + a) * math.sin(v.y * 6 + b) + 0.09 * math.sin(v.z * 9 + c + v.x * 5); v *= w; v.z *= 0.62; v.y *= 0.82
    f.__name__ = name; f.opts = dict(bevel=0, cut=0, smooth=48); MODELS[name] = f
stone("stone1", 1); stone("stone2", 5); stone("stone3", 9)
@model
def cairn(s):
    z = 0
    for i, (r, h) in enumerate(((0.62, 0.34), (0.5, 0.28), (0.42, 0.24), (0.3, 0.2), (0.21, 0.17), (0.12, 0.13))): s.ball(1, ["#8d8579", "#9d9484", "#7f786d"][i % 3], STONE, (rnd.uniform(-0.05, 0.05), rnd.uniform(-0.05, 0.05), z + h / 2), 10, 6, (r, r * 0.85, h * 0.62)); z += h
cairn.opts = dict(bevel=0, cut=0, smooth=30)
# ------------------------------------------------------------------ plants, flowers and fish
def petals(s, n, r, w, c, at, tilt=0.35, k=LEAF, eye=None, layers=1):
    for q in range(layers):
        for j in range(n):
            a = 2 * PI * (j + q * 0.5) / n; ca, sa = math.cos(a), math.sin(a); f = r * (1 - 0.25 * q); up = tilt + q * 0.4; p = lambda d, e: (at[0] + ca * d * f - sa * e * w, at[1] + sa * d * f + ca * e * w, at[2] + d * f * up + 0.004 * q)
            s.add([p(0.05, 0), p(0.55, -0.5), p(1, -0.28), p(1.03, 0.28), p(0.55, 0.5)], [(0, 1, 2, 3, 4)], c, k)
    if eye: s.ball(r * 0.26, eye, k, (at[0], at[1], at[2] + r * 0.12), 7, 4, (1, 1, 0.7))
def leaf(s, x, y, a, L, w, c, up=0.5, z=0, bend=0.5):
    ca, sa = math.cos(a), math.sin(a); p = lambda t, e: (x + ca * t * L - sa * e * w, y + sa * t * L + ca * e * w, z + L * (up * t - bend * t * t) + abs(e) * w * 0.25); vs = [p(0, 0), p(0.3, -0.42), p(0.3, 0), p(0.3, 0.42), p(0.68, -0.4), p(0.68, 0), p(0.68, 0.4), p(1, 0)]; fs = [(0, 1, 2), (0, 2, 3), (1, 4, 5, 2), (2, 5, 6, 3), (4, 7, 5), (5, 7, 6)]
    s.add(vs, fs, c, LEAF)                                 # (the game draws leaves from both sides)
FL = dict(bevel=0, cut=0, ao=False, smooth=80)
def bloom(name, fn):
    def f(s): r = random.Random(name); s.now = (7, 1); fn(s, r)
    f.__name__ = name; f.opts = FL; MODELS[name] = f
def patch(n, spread, stem, leafc, head, tall=0.5):
    def f(s, r):
        for i in range(n):
            a, d = r.uniform(0, 2 * PI), spread * math.sqrt(r.random()); x, y, h = math.cos(a) * d, math.sin(a) * d, tall * r.uniform(0.7, 1.15); lx, ly = r.uniform(-0.06, 0.06), r.uniform(-0.06, 0.06)
            s.tube([(x, y, 0), (x + lx * 0.4, y + ly * 0.4, h * 0.6), (x + lx, y + ly, h)], [0.007, 0.006, 0.004], stem, LEAF, 3); head(s, r, x + lx, y + ly, h)
            for q in range(3): leaf(s, x, y, r.uniform(0, 6.3), r.uniform(0.14, 0.26), 0.09, r.choice(leafc), 0.9)
    return f
G1 = ["#4f7d2c", "#5d8f34", "#426b27"]
bloom("primula", patch(11, 0.5, "#6a8a3c", G1, lambda s, r, x, y, h: [petals(s, 5, 0.05, 0.05, r.choice(["#6a4fc0", "#7c5fd0", "#8f6fd8"]), (x + 0.045 * math.cos(q * 1.26), y + 0.045 * math.sin(q * 1.26), h + 0.02 * (q % 2)), 0.3, eye="#f0d458") for q in range(5)], 0.34))
bloom("geranium", patch(12, 0.6, "#5a7a34", G1, lambda s, r, x, y, h: petals(s, 5, 0.085, 0.085, r.choice(["#b0329a", "#c24aa8", "#9a2f8c"]), (x, y, h), 0.25, eye="#f2e6f0"), 0.46))
bloom("bluepoppy", patch(8, 0.5, "#6a8a4c", G1, lambda s, r, x, y, h: petals(s, 4, 0.12, 0.14, r.choice(["#3f7fd8", "#5a95e4", "#3569c4"]), (x, y, h), 0.4, eye="#f0c23c", layers=1), 0.62))
bloom("daisy", patch(12, 0.6, "#5a7a34", G1, lambda s, r, x, y, h: petals(s, 10, 0.075, 0.032, "#f6f4ee", (x, y, h), 0.12, eye="#f0b91c"), 0.38))
bloom("anemone", patch(12, 0.55, "#5a7a34", G1, lambda s, r, x, y, h: petals(s, 6, 0.07, 0.06, r.choice(["#fbfaf4", "#f3e9f2"]), (x, y, h), 0.35, eye="#e8c83c"), 0.36))
bloom("potentilla", patch(13, 0.6, "#5a7a34", G1, lambda s, r, x, y, h: petals(s, 5, 0.07, 0.075, r.choice(["#f2c21c", "#f0a81c", "#e2502c"]), (x, y, h), 0.25, eye="#8a4a1c"), 0.36))
bloom("knotweed", patch(12, 0.6, "#7a5a3c", G1, lambda s, r, x, y, h: s.lathe([(0.012, 0), (0.026, 0.04), (0.024, 0.11), (0.006, 0.16)], r.choice(["#e0708c", "#d85878", "#eb92a8"]), LEAF, (x, y, h - 0.03), 6), 0.5))
bloom("cobra", patch(5, 0.4, "#6a8a4c", G1, lambda s, r, x, y, h: s.lathe([(0.05, 0), (0.06, 0.12), (0.03, 0.2)], "#6d2f4a", LEAF, (x, y, h - 0.06), 7), 0.5))
bloom("balsam", patch(12, 0.65, "#8a4a4c", G1, lambda s, r, x, y, h: [s.ball(0.045, r.choice(["#e88ab4", "#d8609a", "#f0aac8"]), LEAF, (x + r.uniform(-0.08, 0.08), y + r.uniform(-0.08, 0.08), h - q * 0.09), 6, 4, (1, 0.7, 1.2)) for q in range(4)], 0.95))
def broadplant(s, r):
    for i in range(13): a = i * 2.4; leaf(s, 0, 0, a, 0.45 + 0.35 * (i / 13), 0.3, r.choice(["#4f8a34", "#5f9a3e", "#3f7429"]), 1.0 - 0.04 * i, 0.0, 0.7)
bloom("broadplant", broadplant)
def fernlike(s, r):
    for i in range(12):
        a = i * 0.53 + r.uniform(-0.1, 0.1); L = r.uniform(0.65, 0.95); up = r.uniform(0.7, 1.1)
        for q in range(11): t = 0.12 + q * 0.08; x, y, z = math.cos(a) * L * t, math.sin(a) * L * t, L * (up * t - 0.75 * t * t); [leaf(s, x, y, a + e * 1.15, 0.2 * (1 - t) + 0.05, 0.055, ["#4a8232", "#5a953c"][q % 2], 0.2, z, 0.3) for e in (-1, 1)]
bloom("fernbush", fernlike)
def rhodo(s, r):                                         # a rhododendron bush in flower
    for i in range(7): a = r.uniform(0, 6.3); d = r.uniform(0.3, 0.8); s.tube([(0, 0, 0), (math.cos(a) * d * 0.5, math.sin(a) * d * 0.5, 0.6), (math.cos(a) * d, math.sin(a) * d, 1.2)], [0.05, 0.035, 0.015], "#6b4c36", WOOD, 5)
    for i in range(62):
        a, t = r.uniform(0, 6.3), r.uniform(0.05, 1.45); q = r.uniform(0.86, 1.02); x, y, z = math.cos(a) * math.sin(t) * 1.15 * q, math.sin(a) * math.sin(t) * 1.15 * q, 0.45 + math.cos(t) * 1.15 * q
        for j in range(5): leaf(s, x, y, a + j * 1.26, 0.3, 0.13, r.choice(["#35602a", "#427434", "#2d5224"]), 0.35, z, 0.3)
        if r.random() < 0.52: c = r.choice(["#c22a48", "#d8405c", "#b01f3c"]); [petals(s, 5, 0.075, 0.075, c, (x * 1.05 + 0.07 * math.cos(j * 2.1), y * 1.05 + 0.07 * math.sin(j * 2.1), z + 0.09), 0.7) for j in range(3)]
bloom("rhodobush", rhodo)
def tea(s, r):                                           # a stretch of clipped tea bushes, flat on top
    for i in range(105):
        x = r.uniform(-1, 1); y = r.uniform(-1, 1); e = max(abs(x), abs(y)); q = (1 - e ** 5) ; z = 0.35 + 0.5 * max(0, q); a = r.uniform(0, 6.3); [leaf(s, x * 1.0, y * 0.62, a + j * 1.57, 0.26, 0.13, r.choice(["#4c8f2c", "#5fa336", "#3d7a26", "#6fb23e"]) , 0.75, z - 0.1, 0.35) for j in range(4)]
    s.loft([(0, 0, 0, 0.75, 0.45, 0.5), (0, 0, 0.3, 0.98, 0.6, 0.4), (0, 0, 0.68, 0.9, 0.55, 0.45)], "#2c5a20", LEAF, 16)
bloom("teabush", tea)
def fish(name, c1, c2, spots):
    def f(s):                                            # limb 5: the farther back, the more it swings
        n = 12; prof = [(-0.5, 0.012, 0.014), (-0.44, 0.055, 0.05), (-0.34, 0.1, 0.075), (-0.18, 0.135, 0.09), (0.0, 0.135, 0.085), (0.18, 0.1, 0.06), (0.34, 0.055, 0.032), (0.43, 0.036, 0.014)]; vs, top, low = [], [], []
        for y, h, w in prof:
            for j in range(n): a = 2 * PI * j / n; vs.append((math.sin(a) * w, y, math.cos(a) * h))
        for i in range(7):
            for j in range(n): (top if j in (0, 1, 2, 9, 10, 11) else low).append((i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j))
        def put(v, f_, c, k=METAL):
            o = len(s.v); s.add(v, f_, c, k)
            for i in range(o, len(s.v)): s.limb[i] = (5, min(1, max(0, s.v[i].y + 0.45)))
        put(vs, top, c1); put(vs, low, c2); t = lambda p, c: put(p + [(x + 0.004, y, z) for x, y, z in p], [tuple(range(len(p))), tuple(reversed(range(len(p), 2 * len(p))))], c)
        t([(0, 0.41, 0.03), (0, 0.56, 0.15), (0, 0.51, 0.0), (0, 0.56, -0.15), (0, 0.41, -0.03)], c1); t([(0, -0.14, 0.125), (0, -0.02, 0.215), (0, 0.13, 0.17), (0, 0.15, 0.095)], c1); t([(0, 0.08, -0.115), (0, 0.17, -0.19), (0, 0.24, -0.075)], c1)
        for x in (-1, 1): put([(x * 0.075, -0.24, -0.05), (x * 0.18, -0.12, -0.11), (x * 0.085, -0.14, -0.04)], [(0, 1, 2), (2, 1, 0)], c1); put(*ballm(0.016, (x * 0.047, -0.4, 0.028)), "#101214", GLASS)
        r = random.Random(4)
        for i in range(spots): y, a, x = r.uniform(-0.3, 0.32), r.uniform(0.25, 1.3), r.choice((-1, 1)); q = np.interp(y, [p[0] for p in prof], [p[1] for p in prof]); w = np.interp(y, [p[0] for p in prof], [p[2] for p in prof]); put(*ballm(0.009, (x * math.sin(a) * w, y, math.cos(a) * q)), "#2a2320")
    f.__name__ = name; f.opts = dict(bevel=0, cut=0, ao=False, smooth=70); MODELS[name] = f
def ballm(r, at):
    q = Shape("q"); q.ball(r, "#000000", 0, at, 6, 4); return [tuple(v) for v in q.v], q.f
fish("trout", "#6b6a3c", "#d8c9a0", 22); fish("mahseer", "#c9862c", "#f0c97a", 0); fish("silverfish", "#5f7f92", "#dfe8ec", 0)
@model
def birch(s):                                            # a mountain birch: white peeling bark, small light leaves
    r = random.Random(3); s.now = (0, 0); tips = []
    trunk = [(0, 0, 0), (0.1, 0.05, 1.6), (0.02, 0.12, 3.2), (0.2, 0.05, 4.8), (0.15, 0.0, 6.4), (0.22, 0.05, 7.6)]; s.tube(trunk, [0.2, 0.16, 0.13, 0.095, 0.055, 0.02], "#e4dccd", WOOD, 9)
    for i in range(24): t = r.uniform(0.3, 0.98); q = t * 5; k = min(4, int(q)); p = Vector(trunk[k]).lerp(Vector(trunk[k + 1]), q - k); a = i * 2.4; L = r.uniform(0.9, 2.1) * (1.25 - t); e = p + Vector((math.cos(a) * L, math.sin(a) * L, L * 0.7)); s.tube([p, p.lerp(e, 0.5) + Vector((0, 0, 0.12)), e], [0.045 * (1.2 - t), 0.028 * (1.2 - t), 0.008], "#cfc3b2", WOOD, 5); tips += [p.lerp(e, 0.55), e, p.lerp(e, 0.8)]
    for i in range(12): z = r.uniform(0.3, 5); s.box(0.12, 0.02, 0.03, "#4a4038", WOOD, (0.05 * math.sin(z), -0.19 + 0.022 * z, z))
    s.now = (7, 1)
    for p in tips:
        for j in range(8): d = Vector((r.gauss(0, 0.3), r.gauss(0, 0.3), r.gauss(0, 0.24))); leaf(s, p.x + d.x, p.y + d.y, r.uniform(0, 6.3), 0.27, 0.17, r.choice(["#7fae3c", "#8fbd48", "#6f9c34", "#a3c454"]), r.uniform(-0.3, 0.6), p.z + d.z, 0.3)
birch.opts = dict(bevel=0, cut=0, ao=False, smooth=60)
def deodar(name, layers, n, seed):                         # a tall mountain cedar: tiers of drooping branches; the second one is for far slopes
    def f(s):
        r = random.Random(seed); s.cyl(0.24, 10.6, "#5a4433", WOOD, (0, 0, 0), 6 if n > 10 else 4, 0.05); s.now = (7, 0.4); H = 12.5
        for i in range(layers):
            q = i / layers; z = 1.5 + (H - 1.5) * q; R0 = 3.1 * (1 - q) ** 0.85 + 0.25; up = (H - 1.5) / layers * 1.75 + 0.3; vs = [(0, 0, min(H + 0.6, z + up))]; a0 = r.uniform(0, 6)
            for j in range(n): a = a0 + j / n * math.tau; w = R0 * (r.uniform(0.86, 1.14) if j % 2 == 0 else r.uniform(0.5, 0.64)); vs.append((math.cos(a) * w, math.sin(a) * w, z - (0.34 if j % 2 == 0 else -0.12) * R0 * 0.55 + r.uniform(-0.1, 0.1)))
            s.add(vs, [(0, 1 + j, 1 + (j + 1) % n) for j in range(n)], ["#3c5230", "#445a34", "#4c6238", "#364a2c"][i % 4], 10)
            if n > 10: s.add([(0, 0, z + 0.35 * R0)] + vs[1:], [(0, 1 + (j + 1) % n, 1 + j) for j in range(n)], "#202c1a", 10)
    f.__name__ = name; f.opts = dict(bevel=0, cut=0, smooth=25); MODELS[name] = f
deodar("deodar", 9, 18, 4); deodar("deodarfar", 4, 8, 6)
def shadetree(name, blobs, n, m, seed):                   # a round leafy hill tree
    def f(s):
        r = random.Random(seed); s.cyl(0.26, 4.6, "#6b5642", WOOD, (0, 0, 0), 7 if n > 8 else 4, 0.13); s.now = (7, 0.4); at = len(s.v)
        for i in range(blobs): a = i * 2.4; q = i / max(1, blobs - 1); d = (1.9 if blobs > 4 else 1.2) * math.sqrt(1 - abs(q - 0.35)) * (0 if i == blobs - 1 else 1); s.ball(r.uniform(1.45, 2.0) if blobs > 4 else 2.2, ["#5a6e34", "#66793a", "#4f6430", "#74843e"][i % 4], 10, (math.cos(a) * d, math.sin(a) * d, 4.1 + q * 3.3), n, m)
        for v in s.v[at:]: w = 0.16 * math.sin(v.x * 3.1 + seed) * math.sin(v.y * 2.7) + 0.13 * math.sin(v.z * 4.1 + v.x * 2); v.x *= 1 + w; v.y *= 1 + w; v.z += w
    f.__name__ = name; f.opts = dict(bevel=0, cut=0, smooth=180); MODELS[name] = f
shadetree("shadetree", 11, 11, 7, 3); shadetree("shadetreefar", 4, 8, 5, 5)
@model
def tea(s):                                              # a clipped tea bush, light enough for whole gardens of them
    s.ball(1.0, "#ffffff", 10, (0, 0, 0.1), 8, 5)
    for v in s.v: w = 0.08 * math.sin(v.x * 5 + 1) * math.sin(v.y * 4.3); v.x *= 0.82 + w; v.y *= 0.95 + w; v.z = max(-0.1, min(0.74, v.z * 0.95) + w * 0.5)
tea.opts = dict(bevel=0, cut=0, ao=False, smooth=180)
@model
def banyan(s):                                           # a broad shade tree with hanging roots
    r = random.Random(8); tips = []
    for i in range(6): a = i * 1.05; s.tube([(math.cos(a) * 1.0, math.sin(a) * 1.0, -0.1), (math.cos(a) * 0.45, math.sin(a) * 0.45, 0.8), (math.cos(a) * 0.32, math.sin(a) * 0.32, 2.6)], [0.22, 0.38, 0.3], "#7d6a56", WOOD, 8)
    for i in range(10): a = i * 0.63; L = r.uniform(3.6, 5.6); p = Vector((math.cos(a) * 0.3, math.sin(a) * 0.3, 2.5)); m = Vector((math.cos(a) * L * 0.5, math.sin(a) * L * 0.5, 4.2 + (i % 3) * 0.6)); e = Vector((math.cos(a) * L, math.sin(a) * L, 5.0 + (i % 3) * 1.0)); s.tube([p, m, e], [0.27, 0.17, 0.05], "#7d6a56", WOOD, 7); tips += [m.lerp(e, q) for q in (0.2, 0.6, 1)]; [s.tube([m.lerp(e, q), Vector((m.lerp(e, q).x, m.lerp(e, q).y, r.uniform(0.6, 2.2)))], 0.018, "#6b5a48", WOOD, 4) for q in (0.1, 0.4)]
    tips += [Vector((math.cos(i) * 1.6, math.sin(i) * 1.6, 6.4)) for i in range(7)] + [Vector((0, 0, 6.9))]; s.now = (7, 1)
    for p in tips:
        for j in range(34): d = Vector((r.gauss(0, 0.62), r.gauss(0, 0.62), r.gauss(0, 0.42))); leaf(s, p.x + d.x, p.y + d.y, r.uniform(0, 6.3), 0.48, 0.3, r.choice(["#3f7429", "#4f8a34", "#35632a", "#5f9a3e"]), r.uniform(-0.2, 0.6), p.z + d.z, 0.3)
banyan.opts = dict(bevel=0, cut=0, ao=False, smooth=60)

args = sys.argv[sys.argv.index("--") + 1:]; out = args[0]; pic = args[1] if len(args) > 1 and args[1] != "-" else None; want = args[2].split(",") if len(args) > 2 else list(MODELS); made = []
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
import time; t0 = time.time()
for n in want:
    s = Shape(n); f = MODELS[n]; f(s); made.append(finish(s, **getattr(f, "opts", {})))
save(out, made); print("TIME", round(time.time() - t0, 1), flush=True)
if pic:
    pages = [made[i:i + 24] for i in range(0, len(made), 24)]
    for i, p in enumerate(pages): preview(p, pic.replace(".jpg", f"{i + 1}.jpg"))

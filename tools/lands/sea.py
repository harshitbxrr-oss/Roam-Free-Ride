# The great bridges' towers, the ships that sail beneath them, and the whales, dolphins and sharks:
#   blender -b -P tools/lands/sea.py -- <out file> [picture] [names]
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
MODELS = {}
def model(**o):
    def put(fn): fn.opts = o; MODELS[fn.__name__] = fn; return fn
    return put
V = Vector
def rgb(h): return [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
def lerp(a, b, t): return [x + (y - x) * t for x, y in zip(a, b)]
def step(a, b, x): t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t)

# ---------------------------------------------------------------- the animals: nose towards -y, back up, the waterline of a resting animal near z = 0
def curve(prof, m):
    """The profile's rows at m + 1 places from nose to tail, without corners."""
    P = np.array(prof, np.float64); t = 1 - np.cos(np.linspace(0, 1, m + 1) * PI / 2); t = 0.35 * t + 0.65 * np.linspace(0, 1, m + 1); x = P[:, 0]; out = [t]
    for c in range(1, P.shape[1]):
        y = P[:, c]; d = np.gradient(y, x); i = np.clip(np.searchsorted(x, t, side="right") - 1, 0, len(x) - 2); h = x[i + 1] - x[i]; q = (t - x[i]) / h
        out.append(np.maximum((2 * q ** 3 - 3 * q ** 2 + 1) * y[i] + (q ** 3 - 2 * q ** 2 + q) * h * d[i] + (-2 * q ** 3 + 3 * q ** 2) * y[i + 1] + (q ** 3 - q ** 2) * h * d[i + 1], 0.0015) if c < 4 else np.interp(t, x, y))
    return np.stack(out, 1)
def trunk(s, L, prof, c, m=64, n=36, k=SKIN):
    """prof: (0 nose to 1 tail, half width, height above the middle line, depth below it[, how far the middle line lies up]) as shares of the length"""
    R = curve([list(p) + [0] * (5 - len(p)) for p in prof], m); vs, fs = [], []
    for t, w, up, low, mid in R:
        for j in range(n): a = 2 * PI * j / n; q, e = math.sin(a), math.cos(a); vs.append((q * w * L, (t - 0.45) * L, (mid + e * (up if e > 0 else low)) * L))
    for i in range(m):
        for j in range(n): a, b = i * n + j, i * n + (j + 1) % n; fs.append((a, b, b + n, a + n))
    fs.append(tuple(reversed(range(n)))); fs.append(tuple(m * n + j for j in range(n))); s.add(vs, fs, c, k); s.R = R; return R
def at(s, L, t): return [float(np.interp(t, s.R[:, 0], s.R[:, c])) * L for c in range(1, 5)]
def fin(s, secs, c, k=SKIN, n=10):
    """A fin or a fluke: sections (front edge, back edge, thickness) from the root to the tip."""
    vs, fs = [], []; S = [(V(a), V(b), th) for a, b, th in secs]
    for i, (a, b, th) in enumerate(S):
        d = b - a; along = S[min(i + 1, len(S) - 1)][0] - S[max(i - 1, 0)][0]; nr = d.cross(along); nr = nr.normalized() if nr.length > 1e-9 else V((0, 0, 1))
        for j in range(n): q = 2 * PI * j / n; u = 0.5 - 0.5 * math.cos(q); vs.append(a + d * u + nr * th * 0.5 * math.sin(q) * (1.25 - 0.75 * u))
    for i in range(len(S) - 1):
        for j in range(n): a, b = i * n + j, i * n + (j + 1) % n; fs.append((a, b, b + n, a + n))
    fs.append(tuple(reversed(range(n)))); fs.append(tuple((len(S) - 1) * n + j for j in range(n))); s.add(vs, fs, c, k)
def flukes(s, L, span, chord, c, z=0.0, y0=0.94):
    for x in (-1, 1):
        secs = []
        for i in range(11):
            q = i / 10; lead = 0.085 * span / 0.3 * q ** 1.15 * 1.35; ch = chord * (1 - q ** 2.2) * (1 + 0.25 * math.sin(q * PI)) + 0.004; y = y0 - 0.45 + lead; back = 0.012 * math.exp(-q * 9)
            secs.append(((x * q * span / 2 * L, (y) * L, (z + 0.012 * q * q) * L), (x * q * span / 2 * L, (y + ch - back) * L, (z + 0.012 * q * q) * L), 0.017 * L * (1 - q) ** 0.8 + 0.0016 * L))
        fin(s, secs, c)
def finish_animal(s, L, kind):
    s.limb = [(kind, min(1, max(0, (v.y / L + 0.45 - 0.28) / 0.72))) for v in s.v]
def eyes(s, L, t, h, r, out=0.93):
    w, up, low, mid = at(s, L, t)
    for x in (-1, 1): s.ball(r * L, "#0b0d10", GLASS, (x * w * out, (t - 0.45) * L, mid + h * (up if h > 0 else low)), 10, 6)
def speck(p, f, own=0.0):
    a = [float(v) * f * 0.8 + own for v in p]; i = [math.floor(v) for v in a]; u = [(v - k) ** 2 * (3 - 2 * (v - k)) for v, k in zip(a, i)]; out = 0
    for n in range(8):
        d = (n & 1, n >> 1 & 1, n >> 2); q = math.sin((i[0] + d[0]) * 127.1 + (i[1] + d[1]) * 311.7 + (i[2] + d[2]) * 74.7) * 43758.5453; out += (q - math.floor(q)) * math.prod(u[k] if d[k] else 1 - u[k] for k in range(3))
    return min(1, max(0, 0.5 + (out - 0.5) * 1.5))

HUMP = [(0, .010, .010, .014), (.03, .032, .022, .040), (.08, .052, .034, .066), (.15, .068, .046, .092), (.24, .084, .064, .112), (.34, .091, .080, .114), (.45, .087, .085, .100), (.57, .069, .075, .076), (.69, .047, .056, .054), (.80, .027, .037, .036), (.89, .0145, .023, .023), (.96, .0095, .013, .013), (1, .004, .005, .005)]
@model(bevel=0, cut=0, ao=False, smooth=70)
def humpback(s):
    L = 14.0; trunk(s, L, HUMP, "#2c343b", 84, 44); flukes(s, L, 0.32, 0.075, "#2b3238", 0.0, 0.93); r = random.Random(4)
    for x in (-1, 1):                                    # the long white arms, their front edge knobbly
        secs = []
        for i in range(17):
            q = i / 16; knob = 0.012 * math.sin(q * 26) * (1 - q) ** 0.3 * (q > 0.05); px = 0.078 + q * 0.21; y = 0.275 - 0.45 + 0.13 * q ** 1.3 - knob; ch = 0.074 * (1 - 0.62 * q ** 1.4) * (1 if q < 0.93 else 0.55); secs.append(((x * px * L, y * L, (-0.045 - 0.135 * q - 0.03 * q * q) * L), (x * px * L, (y + ch + knob) * L, (-0.05 - 0.135 * q - 0.03 * q * q) * L), (0.017 - 0.012 * q) * L))
        fin(s, secs, "#e6eaec")
    fin(s, [((0, (.60 - .45) * L, .066 * L), (0, (.73 - .45) * L, .046 * L), .02 * L), ((0, (.645 - .45) * L, .092 * L), (0, (.715 - .45) * L, .070 * L), .014 * L), ((0, (.685 - .45) * L, .105 * L), (0, (.71 - .45) * L, .097 * L), .006 * L)], "#262d33")
    for i in range(34):                                  # the bumps on its head
        t = r.uniform(.015, .17); side = r.choice((-1, 1)); a = r.choice((r.uniform(0.0, 0.35), r.uniform(1.05, 1.7))); w, up, low, mid = at(s, L, t); s.ball(0.0065 * L, "#59636a", SKIN, (side * math.sin(a) * w, (t - .45) * L, math.cos(a) * (up if math.cos(a) > 0 else low)), 8, 5, (1, 1, 0.8))
    eyes(s, L, .185, -0.18, .0055, .97)
    def paint(p, tab):
        x, y, z = p; t = y / L + .45; ax = abs(x) / L
        if tab[3] == GLASS: return None
        if ax > .105 and t < .5 and z < 0: top = 0.35 * step(.12, .10, ax); w = 0.75 + 0.25 * speck(p, 2.2); return [*lerp([.80 * w, .84 * w, .86 * w], [.12, .15, .18], top), 0.15]
        w, up, low, mid = at(s, L, min(1, max(0, t))); h = z / (up if z > 0 else low + 1e-6); dark, pale = [.135, .165, .19], [.74, .77, .79]; belly = step(-.38, -.62, h + .16 * (speck(p, 1.3) - .5)) * step(.63, .5, t); c = lerp(dark, pale, belly * (.75 + .25 * speck(p, 3))); jaw = math.exp(-((h + .22 - .5 * max(0, .1 - t)) / .07) ** 2) * step(.2, .17, t); c = lerp(c, [.05, .06, .07], jaw * .8)
        if t > .92 and ax > .02: c = lerp(c, pale, .55 * step(-.0, -.02, z) * speck(p, 3))
        return [*c, .6 + .4 * step(.0, -.25, h) * step(.58, .5, t) * step(.03, .07, t) if h < -.12 and t < .56 and z < 0 else .22]
    s.paint = paint; finish_animal(s, L, 0)
@model(bevel=0, cut=0, ao=False, smooth=70)
def bluewhale(s):
    L = 23.0; trunk(s, L, [(0, .012, .008, .010), (.03, .026, .015, .022), (.09, .039, .021, .038), (.17, .049, .029, .055), (.26, .056, .041, .066), (.38, .058, .052, .064), (.5, .053, .053, .055), (.63, .041, .046, .043), (.76, .026, .034, .031), (.87, .0125, .020, .019), (.95, .0068, .010, .010), (1, .003, .004, .004)], "#5c7f9c", 90, 40); flukes(s, L, 0.235, 0.05, "#547691", 0.0, 0.94)
    for x in (-1, 1): fin(s, [((x * (.05 + q * .085) * L, (.27 - .45 + .075 * q ** 1.2) * L, (-.032 - .055 * q) * L), (x * (.05 + q * .085) * L, (.27 - .45 + .075 * q ** 1.2 + .046 * (1 - q ** 2.4) + .004) * L, (-.034 - .055 * q) * L), (.011 - .008 * q) * L) for q in [i / 9 for i in range(10)]], "#5a7d99")
    fin(s, [((0, (.74 - .45) * L, .034 * L), (0, (.785 - .45) * L, .028 * L), .008 * L), ((0, (.765 - .45) * L, .05 * L), (0, (.79 - .45) * L, .040 * L), .004 * L)], "#4f708b"); eyes(s, L, .175, -.12, .0034, .97)
    def paint(p, tab):
        x, y, z = p; t = y / L + .45
        if tab[3] == GLASS: return None
        w, up, low, mid = at(s, L, min(1, max(0, t))); h = z / (up if z > 0 else low + 1e-6); c = lerp([.24, .36, .47], [.42, .55, .64], step(.3, -.8, h)); c = lerp(c, [.55, .66, .73], .55 * (speck(p, 1.9) > .74) * step(.2, .4, t)); jaw = math.exp(-((h + .05) / .07) ** 2) * step(.19, .16, t); c = lerp(c, [.08, .12, .16], jaw * .7)
        return [*c, .6 + .4 * step(-.05, -.3, h) * step(.58, .5, t) * step(.03, .07, t) if h < -.18 and t < .56 and abs(x) < w else .30]
    s.paint = paint; finish_animal(s, L, 0)
@model(bevel=0, cut=0, ao=False, smooth=70)
def graywhale(s):
    L = 13.0; trunk(s, L, [(0, .010, .010, .012), (.04, .030, .024, .032), (.10, .044, .036, .050), (.18, .059, .049, .068), (.28, .077, .066, .086), (.4, .086, .078, .092), (.52, .079, .075, .082), (.64, .060, .060, .062), (.76, .036, .042, .041), (.87, .0175, .025, .025), (.95, .0105, .013, .013), (1, .004, .005, .005)], "#666d70", 80, 40); flukes(s, L, 0.29, 0.075, "#61696c", 0.0, 0.93)
    for x in (-1, 1): fin(s, [((x * (.066 + q * .12) * L, (.27 - .45 + .07 * q ** 1.2) * L, (-.045 - .05 * q) * L), (x * (.066 + q * .12) * L, (.27 - .45 + .07 * q ** 1.2 + .082 * (1 - .75 * q ** 2) + .003) * L, (-.05 - .055 * q) * L), (.016 - .011 * q) * L) for q in [i / 9 for i in range(10)]], "#5d6568")
    for i in range(9): t = .69 + i * .024; w, up, low, mid = at(s, L, t); s.ball(.0125 * L * (1 - i * .06), "#5b6366", SKIN, (0, (t - .45) * L, up - .004 * L), 10, 6, (.55, 1.0, .75))
    eyes(s, L, .165, -.12, .005, .97)
    def paint(p, tab):
        x, y, z = p; t = y / L + .45
        if tab[3] == GLASS: return None
        w, up, low, mid = at(s, L, min(1, max(0, t))); h = z / (up if z > 0 else low + 1e-6); q = speck(p, 2.4); c = lerp([.27, .30, .315], [.70, .72, .70], .85 * (q > .70) * (.5 + .5 * speck(p, 5.1))); c = lerp(c, [.72, .56, .34], .8 * (speck(p, 3.7, 9) > .8) * step(.2, .1, t) * step(0, .3, h)); jaw = math.exp(-((h + .15) / .07) ** 2) * step(.17, .14, t); return [*lerp(c, [.08, .09, .1], jaw * .8), .55]
    s.paint = paint; finish_animal(s, L, 0)
@model(bevel=0, cut=0, ao=False, smooth=70)
def orca(s):
    L = 7.6; trunk(s, L, [(0, .010, .012, .012), (.03, .034, .036, .034), (.08, .056, .058, .056), (.16, .080, .080, .078), (.27, .100, .098, .098), (.4, .105, .106, .104), (.53, .090, .094, .092), (.66, .063, .070, .068), (.78, .037, .046, .044), (.88, .018, .027, .026), (.95, .011, .014, .014), (1, .004, .005, .005)], "#0b0d10", 80, 44); flukes(s, L, 0.25, 0.072, "#0c0e11", 0.0, 0.93)
    for x in (-1, 1): fin(s, [((x * (.085 + q * .085) * L, (.23 - .45 + .06 * q) * L, (-.05 - .045 * q) * L), (x * (.085 + q * .085) * L, (.23 - .45 + .06 * q + .080 * math.sqrt(max(0.0, 1 - q ** 3)) + .004) * L, (-.055 - .048 * q) * L), (.02 - .014 * q) * L) for q in [i / 9 for i in range(10)]], "#0b0d10")
    fin(s, [((0, (.40 - .45 + .085 * q) * L, (.095 + .105 * q) * L), (0, (.40 - .45 + .085 * q + .115 * (1 - q ** 1.7) ** .8 * (1 - .28 * math.sin(q * PI)) + .006) * L, (.088 + .105 * q) * L), (.024 - .019 * q) * L) for q in [i / 9 for i in range(10)]], "#0b0d10"); eyes(s, L, .115, .05, .006, .96)
    def paint(p, tab):
        x, y, z = p; t = y / L + .45; ax = abs(x)
        if tab[3] == GLASS: return None
        w, up, low, mid = at(s, L, min(1, max(0, t))); h = z / (up if z > 0 else low + 1e-6); dark, white, on = [.035, .04, .048], [.88, .89, .88], 0
        if ax <= w * 1.03:
            on = step(-.50, -.62, h + (.35 * math.exp(-((t - .06) / .07) ** 2)) - .25 * math.exp(-((t - .27) / .07) ** 2)) * step(.72, .66, t)
            on = max(on, step(1.15, .85, math.hypot((t - .145 - .02 * (h - .3)) / .038, (h - .30) / .17)) * (ax > .3 * w)); on = max(on, step(1.15, .85, math.hypot((t - .60 - .10 * (h + .35)) / .075, (h + .33) / .24)) * (ax > .2 * w))
            sad = step(1.2, .7, math.hypot((t - .60) / .055, (h - .82) / .24)); dark = lerp(dark, [.32, .34, .36], sad * .8)
        elif t > .9 and z < -.0: on = .8
        return [*lerp(dark, white, on), 0.05]
    s.paint = paint; finish_animal(s, L, 0)
def dolphin(name, L, beak, paint_):
    def f(s):
        b = beak; trunk(s, L, [(0, .008, .007, .006, -.018), (.025, .0145, .011, .010, -.018), (b * .8, .0185, .015, .013, -.017), (b, .030, .024, .020, -.012), (b + .05, .053, .056, .046, -.004), (b + .13, .073, .076, .073), (.36, .086, .092, .091), (.48, .083, .091, .087), (.6, .065, .074, .070), (.72, .043, .054, .050), (.84, .021, .033, .031), (.94, .0095, .015, .015), (1, .004, .005, .005)], "#4a5058", 84, 40); flukes(s, L, 0.25, 0.062, "#3b4148", 0.0, 0.935)
        for x in (-1, 1): fin(s, [((x * (.066 + q * .075) * L, (.27 - .45 + .105 * q ** 1.15) * L, (-.05 - .085 * q) * L), (x * (.066 + q * .075) * L, (.27 - .45 + .105 * q ** 1.15 + .062 * (1 - q ** 1.8) + .004) * L, (-.055 - .09 * q) * L), (.014 - .010 * q) * L) for q in [i / 9 for i in range(10)]], "#33383e")
        fin(s, [((0, (.44 - .45 + .115 * q ** 1.1) * L, (.082 + .070 * q ** .85) * L), (0, (.44 - .45 + .115 * q ** 1.1 + .105 * (1 - q ** 1.4) ** .8 * (1 - .3 * math.sin(q * PI)) + .005) * L, (.080 + .070 * q ** .85) * L), (.018 - .014 * q) * L) for q in [i / 9 for i in range(10)]], "#3b4148"); eyes(s, L, b + .062, -.02, .0075, .95)
        def paint(p, tab):
            x, y, z = p; t = y / L + .45
            if tab[3] == GLASS: return None
            w, up, low, mid = at(s, L, min(1, max(0, t))); h = (z - mid) / (up if z > mid else low + 1e-6); body = abs(x) <= w * 1.04 and abs(h) < 1.06; c = paint_(t, h, body, b, p); lip = math.exp(-((h + .05) / .16) ** 2) * step(b + .045, b + .02, t) * (body); return [*lerp(c, [.05, .055, .06], lip * .8), .08]
        s.paint = paint; finish_animal(s, L, 0)
    f.__name__ = name; f.opts = dict(bevel=0, cut=0, ao=False, smooth=70); MODELS[name] = f
def common(t, h, body, b, p):                            # dark back, a yellow and a grey field on its flank, crossing under the fin
    dark, tan, grey, white = [.115, .125, .14], [.71, .61, .43], [.42, .45, .48], [.86, .87, .86]
    if not body: return [.13, .14, .155]
    dip = .52 - .62 * math.exp(-((t - .50) / .13) ** 2); c = dark
    if h < dip: c = lerp(dark, tan if t < .5 else grey, step(dip, dip - .1, h) * step(b, b + .06, t))
    c = lerp(c, white, step(-.42, -.6, h + .2 * step(.55, .75, t))); eye = math.exp(-(((t - b - .062) / .02) ** 2 + ((h + .02) / .16) ** 2)); return lerp(c, [.05, .055, .06], eye * .9)
def spinner(t, h, body, b, p):                           # soft greys over a rosy belly
    if not body: return [.27, .29, .32]
    c = lerp([.36, .39, .43], [.60, .62, .65], step(.45, -.05, h)); return lerp(c, [.86, .72, .73], step(-.2, -.6, h))
dolphin("commondolphin", 2.4, .115, common); dolphin("bottlenose", 2.8, .085, spinner)
@model(bevel=0, cut=0, ao=False, smooth=70)
def greatwhite(s):
    L = 5.6; trunk(s, L, [(0, .004, .005, .005, .012), (.03, .022, .017, .018, .008), (.07, .040, .031, .034, .004), (.14, .063, .052, .058), (.24, .084, .076, .082), (.35, .092, .090, .092), (.47, .083, .085, .083), (.6, .062, .067, .062), (.73, .037, .043, .039), (.84, .019, .023, .021), (.9, .014, .014, .013), (.96, .010, .011, .010), (1, .004, .006, .005)], "#7d858a", 84, 40); G = "#737b80"
    for up, l, sw in ((1, .120, .085), (-1, .088, .058)): fin(s, [((0, (.905 - .45 + sw * q) * L, up * (.006 + l * q) * L), (0, (.905 - .45 + sw * q + .085 * (1 - q ** 1.8) ** .8 * (1 - .4 * math.sin(q * PI)) + .006) * L, up * (.004 + l * q) * L), (.013 - .009 * q) * L) for q in [i / 9 for i in range(10)]], G)
    fin(s, [((0, (.38 - .45 + .105 * q) * L, (.083 + .092 * q) * L), (0, (.38 - .45 + .105 * q + .12 * (1 - q ** 1.5) ** .85 * (1 - .26 * math.sin(q * PI)) + .006) * L, (.078 + .092 * q) * L), (.018 - .013 * q) * L) for q in [i / 9 for i in range(10)]], G); fin(s, [((0, (.775 - .45) * L, .032 * L), (0, (.80 - .45) * L, .028 * L), .005 * L), ((0, (.795 - .45) * L, .047 * L), (0, (.812 - .45) * L, .042 * L), .002 * L)], G)
    for x in (-1, 1):
        fin(s, [((x * (.075 + .145 * q) * L, (.27 - .45 + .13 * q) * L, (-.035 - .075 * q) * L), (x * (.075 + .145 * q) * L, (.27 - .45 + .13 * q + .125 * (1 - q ** 1.7) ** .85 * (1 - .2 * math.sin(q * PI)) + .006) * L, (-.04 - .078 * q) * L), (.016 - .012 * q) * L) for q in [i / 9 for i in range(10)]], G); fin(s, [((x * .04 * L, (.63 - .45) * L, -.045 * L), (x * .04 * L, (.69 - .45) * L, -.045 * L), .008 * L), ((x * .085 * L, (.675 - .45) * L, -.075 * L), (x * .085 * L, (.70 - .45) * L, -.075 * L), .003 * L)], G)
        for i in range(12): a = -.9 + i * .15; s.add([(x * .0, 0, 0), (x * .012 * L * .5, 0, 0), (x * .003 * L, .001 * L, -.009 * L)], [(0, 1, 2), (2, 1, 0)], "#f4f2ea", GLASS, (x * (.006 + .030 * (i / 11) ** .7) * L, (.055 + .042 * (i / 11) ** 1.6 - .45) * L, (-.024 - .014 * (i / 11)) * L))
    eyes(s, L, .085, .22, .0065, .93)
    def paint(p, tab):
        x, y, z = p; t = y / L + .45; ax = abs(x)
        if tab[3] == GLASS: return None
        w, up, low, mid = at(s, L, min(1, max(0, t))); h = (z - mid) / (up if z > mid else low + 1e-6); grey, white = [.34, .375, .40], [.87, .88, .87]
        if ax > w * 1.08 or abs(h) > 1.08: return [*(lerp(grey, white, .8 * step(-.0, -.02, z + ax * .4)) if ax > w * 1.08 else grey), .1]
        c = lerp(grey, white, step(-.16, -.30, h + .16 * (speck(p, 5) - .5) * .8 + .06 * math.sin(t * 40)))
        for g in range(5): c = lerp(c, [.13, .15, .165], .85 * math.exp(-((t - .205 - g * .0145 - .012 * h) / .0032) ** 2) * step(.62, .4, abs(h + .08)))
        return [*lerp(c, [.35, .09, .09], .85 * math.exp(-((h + .55 + (t - .06) * 4) / .10) ** 2) * step(.105, .085, t) * step(.035, .05, t)), .1]
    s.paint = paint; finish_animal(s, L, 1)

# ---------------------------------------------------------------- the ships: bow towards -y, keel at z = 0
def hull(s, L, B, D, wl, c, under="#7a2018", flare=0.16, band="#e9e6de", full=0.62, sheer=1.2, stern=0.86, rows=13, cols=48):
    """The skin of a ship: L long, B broad, D from keel to deck, wl the waterline."""
    zs = sorted(set([0, .12 * wl, .4 * wl, wl * .97, wl * 1.12] + [wl * 1.12 + (D - wl * 1.12) * i / (rows - 6) for i in range(1, rows - 5)])); deck = lambda t: D + sheer * (max(0, .35 - t) / .35) ** 2 + .35 * sheer * (max(0, t - .8) / .2) ** 2
    def half(t, u):                                      # t 0 bow to 1 stern, u height share 0 keel to 1 deck
        t0 = .075 * (1 - u) ** 1.2 + (.012 if u > .3 else 0); e = max(0, (t - t0) / max(1e-6, .30 - .07 * u)); bow = 1 if e >= 1 else math.sin(e * PI / 2) ** (.75 - flare * u); f = max(0, (t - .80) / .20); aft = 1 - (1 - (stern if u > .35 else stern * (.35 + u * 1.6))) * f ** 2; keel = min(1, (.55 + full * 1.3 * u ** .5)) if u < .35 else 1; return max(.012, B / 2 * min(1, bow) * aft * keel)
    rowsz = len(zs)
    for x in (-1, 1):
        groups = {}
        for j in range(rowsz - 1):
            col = under if zs[j + 1] <= wl * 1.0 else band if zs[j + 1] <= wl * 1.13 else c; vs = []
            for i in range(cols + 1):
                t = i / cols
                for z in (zs[j], zs[j + 1]): u = z / D; zz = z if z <= wl * 1.2 else wl * 1.12 + (z - wl * 1.12) / (D - wl * 1.12) * (deck(t) - wl * 1.12); vs.append((x * half(t, u), (t - .5) * L, zz))
            fs = [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(cols)]; s.add(vs, fs if x > 0 else [f[::-1] for f in fs], col, METAL)
    for i in range(cols):                                # the deck and the bottom
        a, b = i / cols, (i + 1) / cols; s.add([(-half(a, 1), (a - .5) * L, deck(a) - .02), (half(a, 1), (a - .5) * L, deck(a) - .02), (half(b, 1), (b - .5) * L, deck(b) - .02), (-half(b, 1), (b - .5) * L, deck(b) - .02)], [(0, 1, 2, 3)], "#5e6b60" if c != "#f2f2ee" else "#8c6f4c", WOOD if c == "#f2f2ee" else METAL)
        s.add([(-half(a, 0), (a - .5) * L, 0), (half(a, 0), (a - .5) * L, 0), (half(b, 0), (b - .5) * L, 0), (-half(b, 0), (b - .5) * L, 0)], [(3, 2, 1, 0)], under, METAL)
    s.add([p for z in zs for p in ((-half(1, z / D), .5 * L, z if z < D else deck(1)), (half(1, z / D), .5 * L, z if z < D else deck(1)))], [(2 * j, 2 * j + 1, 2 * j + 3, 2 * j + 2) for j in range(rowsz - 1)], c, METAL); return half, deck
def rails(s, L, half, deck, a, b, c="#e8e8e4", every=1.6, tall=1.05, inn=.12):
    n = max(2, int((b - a) * L / every)); T = [a + (b - a) * i / n for i in range(n + 1)]
    for x in (-1, 1):
        for z in (.55, tall): s.tube([(x * (half(t, 1) - inn), (t - .5) * L, deck(t) + z) for t in T], .03, c, METAL, 4)
        for t in T: s.cyl(.03, tall, c, METAL, (x * (half(t, 1) - inn), (t - .5) * L, deck(t)), 4)
def windows(s, w, d, z, h, n, m, c="#22313c", at=(0, 0), pad=.35, frame="#dfe3e4"):
    """Rows of panes on all four sides of a cabin w by d."""
    for i in range(n):
        x = (i - (n - 1) / 2) * w / n
        for f in (-1, 1): s.box(w / n - pad, .06, h, c, GLASS, (at[0] + x, at[1] + f * (d / 2 + .01), z))
    for i in range(m):
        y = (i - (m - 1) / 2) * d / m
        for f in (-1, 1): s.box(.06, d / m - pad, h, c, GLASS, (at[0] + f * (w / 2 + .01), at[1] + y, z))
def crate(s, x, y, z, c, L=6.06, W=2.38, H=2.5):
    """A freight container, its sides folded."""
    n = 9; vs, fs = [], []
    for i in range(n * 2 + 1):
        q = -L / 2 + .12 + (L - .24) * i / (2 * n); e = W / 2 - (.09 if (i // 1) % 2 else .02)
        for a in (-1, 1): vs += [(a * e, q, .1), (a * e, q, H - .1)]
    for i in range(n * 2): k = i * 4; fs += [(k, k + 4, k + 5, k + 1), (k + 2, k + 3, k + 7, k + 6)]
    s.add(vs, fs, c, METAL, (x, y, z)); s.box(W - .06, L - .06, .1, c, METAL, (x, y, z + H - .1)); 
    for a in (-1, 1): s.box(W - .1, .05, H - .1, c, METAL, (x, y + a * (L / 2 - .06), z)); [s.box(.1, .1, H, c, METAL, (x + b * (W / 2 - .05), y + a * (L / 2 - .05), z)) for b in (-1, 1)]; s.box(.1, L, .13, c, METAL, (x + a * (W / 2 - .05), y, z)); s.box(.1, L, .13, c, METAL, (x + a * (W / 2 - .05), y, z + H - .13))
def words(s, text, at_, h, c, rz):
    cu = bpy.data.curves.new("t", 'FONT'); cu.body = text; cu.size = h; cu.align_x = 'CENTER'; cu.resolution_u = 2; cu.extrude = .02; ob = bpy.data.objects.new("t", cu); bpy.context.collection.objects.link(ob); me = bpy.data.meshes.new_from_object(ob.evaluated_get(bpy.context.evaluated_depsgraph_get())); s.add([v.co[:] for v in me.vertices], [tuple(p.vertices) for p in me.polygons], c, METAL, at_, rx=PI / 2, rz=rz); bpy.data.objects.remove(ob)
@model(bevel=0, cut=0, smooth=30)
def cargoship(s):
    L, B, D, wl = 86, 14.4, 7.6, 2.7; half, deck = hull(s, L, B, D, wl, "#16324f"); r = random.Random(11); cols = ["#b5402c", "#2f6f9f", "#d08a2a", "#3d7a4d", "#8a9299", "#7a3550", "#c9b48a", "#1f4e79", "#a83a30"]
    rails(s, L, half, deck, .02, .985)
    for i in range(6): s.box(B - 2.2, 7.6, 1.1, "#7c6a55" if i % 2 else "#6f5f4d", METAL, (0, -28 + i * 9.0, D - .1))      # hatches
    for bay in range(12):                                # two containers' lengths to each hatch
        y = -30.15 + (bay // 2) * 9.0 + (bay % 2) * 0 + (bay % 2) * 0; y = -28 + (bay // 2) * 9.0 + (-1 if bay % 2 == 0 else 1) * 0
        if bay % 2: continue
        tall = [2, 3, 3, 3, 3, 2][bay // 2]
        for row in range(5):
            for k in range(tall - (1 if r.random() < .28 else 0)): crate(s, (row - 2) * 2.5, y, D + 1.02 + k * 2.55, r.choice(cols), 7.6)
        for x in (-6.6, 6.6): s.box(.28, .5, 1.0 + tall * 2.55, "#9aa3a8", METAL, (x, y + 4.45, D)); 
        s.box(13.4, .4, .3, "#9aa3a8", METAL, (0, y + 4.45, D + 1.0 + tall * 2.55))
    y0 = 30.2; W = "#eceae2"                             # the house aft, with the bridge right across it
    for i, (w, d) in enumerate([(13, 11.5), (12.4, 10.5), (11.6, 9.6), (11.6, 8.6)]): s.box(w, d, 2.55, W, WALL, (0, y0, D + i * 2.6)); s.box(w + .7, d + .7, .14, "#c9c7bf", METAL, (0, y0, D + i * 2.6 + 2.5)); windows(s, w, d, D + i * 2.6 + 1.05, .75, 7, 5, at=(0, y0), pad=.9)
    z = D + 10.4; s.box(15.6, 5.2, 2.5, W, WALL, (0, y0 - 1.4, z)); windows(s, 15.6, 5.2, z + 1.05, 1.0, 13, 4, "#1c2a34", (0, y0 - 1.4), .16); s.box(16.2, 5.8, .18, "#c9c7bf", METAL, (0, y0 - 1.4, z + 2.5))
    s.lathe([(1.5, 0), (1.45, 3.6), (1.2, 4.1)], "#16324f", METAL, (0, y0 + 3.2, z), 18, 1, 1.5); s.lathe([(1.56, 1.3), (1.56, 2.3)], "#e2a52c", METAL, (0, y0 + 3.2, z), 18, 1, 1.5)
    s.cyl(.16, 4.6, "#e9e7df", METAL, (0, y0 - 1.6, z + 2.6), 8, .08); s.box(3.4, .12, .12, "#e9e7df", METAL, (0, y0 - 1.6, z + 5.2)); s.box(2.4, .2, .3, "#d8d8d4", METAL, (0, y0 - 1.75, z + 4.4)); s.ball(.5, "#f0f0ec", WALL, (3.4, y0 - 1.2, z + 3.2), 12, 7); s.ball(.35, "#f0f0ec", WALL, (-3.4, y0 - 1.2, z + 3.0), 10, 6)
    for x in (-1, 1): s.ball(1, "#e0641c", METAL, (x * 6.9, y0 + 2.6, D + 6.2), 12, 7, (.9, 2.6, .95)); s.tube([(x * 6.2, y0 + .8, D + 5.2), (x * 7.3, y0 + .8, D + 7.6)], .1, "#e9e7df", METAL, 5); s.tube([(x * 6.2, y0 + 4.4, D + 5.2), (x * 7.3, y0 + 4.4, D + 7.6)], .1, "#e9e7df", METAL, 5)
    s.cyl(.22, 7.6, "#e9e7df", METAL, (0, -36.5, D + .8), 8, .12); s.box(2.2, .1, .1, "#e9e7df", METAL, (0, -36.5, D + 7.0))
    for x in (-1.5, 1.5): s.cyl(.5, .8, "#3a4248", METAL, (x, -37.4, D + .9), 10); s.box(.5, .9, .7, "#2b3136", METAL, (x * 1.6, -39.4, 5.6)); 
    for x in (-1, 1): words(s, "SAGAR RANI", (x * (B / 2 + .05), 21.5, 5.0), 1.5, "#f0eee6", x * PI / 2); words(s, "INDIAN STAR LINE", (x * (B / 2 + .05), -5, 4.3), 1.9, "#e9e6de", x * PI / 2)
@model(bevel=0, cut=0, smooth=30)
def ferry(s):
    L, B, D, wl = 58, 12, 5.4, 2.0; half, deck = hull(s, L, B, D, wl, "#f2f2ee", "#1d3b5c", .1, "#1f6fae", sheer=1.0, stern=.94)
    for x in (-1, 1): s.box(.05, L * .78, .5, "#1f6fae", METAL, (x * (B / 2 + .02), 3, 4.3))
    W = "#f4f3ee"; lv = [(11.4, 44, 2.0), (10.6, 38, 3.2), (9.4, 27, 4.2)]
    for i, (w, d, y) in enumerate(lv): z = D + i * 2.75; s.box(w, d, 2.6, W, WALL, (0, y, z)); windows(s, w, d, z + .75, 1.2, 6, 22 - 4 * i, "#1c3a4e", (0, y), .5); s.box(w + 1.3, d + 1.6, .16, "#e2ded2", WOOD, (0, y, z + 2.6))
    for i, (w, d, y) in enumerate(lv):
        z = D + i * 2.75 + 2.76; n = int(d / 1.5)
        for x in (-1, 1):
            s.tube([(x * (w / 2 + .55), y - d / 2 - .7, z + 1), (x * (w / 2 + .55), y + d / 2 + .7, z + 1)], .035, "#f6f6f2", METAL, 4); s.tube([(x * (w / 2 + .55), y - d / 2 - .7, z + .5), (x * (w / 2 + .55), y + d / 2 + .7, z + .5)], .025, "#f6f6f2", METAL, 4)
            for k in range(n + 1): s.cyl(.03, 1.0, "#f6f6f2", METAL, (x * (w / 2 + .55), y - d / 2 - .7 + (d + 1.4) * k / n, z), 4)
    z = D + 8.4; s.box(8.6, 5, 2.4, W, WALL, (0, -6.4, z)); windows(s, 8.6, 5, z + .85, 1.1, 8, 4, "#16303f", (0, -6.4), .14); s.box(9.6, 6, .16, "#1f6fae", METAL, (0, -6.4, z + 2.4)); s.cyl(.14, 4, "#f6f6f2", METAL, (0, -6, z + 2.5), 8, .07); s.box(2.4, .12, .24, "#d8d8d4", METAL, (0, -6.1, z + 4.4))
    for y in (6.5, 11.5): s.lathe([(1.25, 0), (1.15, 3.0), (.95, 3.4)], "#1f6fae", METAL, (0, y, z), 18, 1, 1.5, rx=0); s.lathe([(1.27, 1.0), (1.22, 1.9)], "#f2b233", METAL, (0, y, z), 18, 1, 1.5)
    for x in (-1, 1):
        for y in (-3, 4, 11, 18): s.ball(1, "#e0641c", METAL, (x * 6.35, y, D + 6.4), 10, 6, (.75, 2.3, .8))
        words(s, "JAL PARI", (x * (B / 2 + .06), -5.5, 2.55), 1.15, "#1d3b5c", x * PI / 2)
    r = random.Random(3); rails(s, L, half, deck, .02, .2)
    for i in range(46): x, y = r.uniform(-4.3, 4.3), r.uniform(-4, 15.5); y = y if abs(y - 6.5) > 2.4 and abs(y - 11.5) > 2.4 else 16.4; c = r.choice(["#c8402f", "#2f6fae", "#e0b13a", "#f0efe8", "#3b7a4c", "#8a3f7a"]); s.lathe([(.16, 0), (.22, .5), (.26, 1.1), (.12, 1.4)], c, CLOTH, (x, y, z + .02), 7); s.ball(.13, "#7a5038", SKIN, (x, y, z + 1.56), 7, 5)
@model(bevel=0, cut=0, smooth=32)
def trawler(s):
    L, B, D, wl = 21, 6.0, 3.0, 1.2; half, deck = hull(s, L, B, D, wl, "#1f7fa6", "#8c2f22", .22, "#f0c53a", sheer=1.6, stern=.8, cols=34); rails(s, L, half, deck, .03, .97, "#f0c53a", 1.3, .8)
    s.box(3.6, 5.2, 2.4, "#f1efe6", WALL, (0, 3.6, D - .1)); windows(s, 3.6, 5.2, D + 1.1, .75, 3, 4, "#1c3a4e", (0, 3.6), .3); s.box(4.2, 5.9, .16, "#d8452e", METAL, (0, 3.6, D + 2.3)); s.box(2.8, 2.6, 1.7, "#f1efe6", WALL, (0, 3.0, D + 2.45)); windows(s, 2.8, 2.6, D + 3.0, .8, 4, 3, "#1c3a4e", (0, 3.0), .16); s.box(3.3, 3.1, .14, "#d8452e", METAL, (0, 3.0, D + 4.15))
    s.cyl(.13, 8.2, "#e8e2d0", WOOD, (0, -1.4, D), 8, .08); s.cyl(.11, 5.4, "#e8e2d0", WOOD, (0, 8.0, D), 8, .07); s.tube([(0, -1.4, D + 1.6), (0, -8.4, D + 5.6)], .09, "#e8e2d0", WOOD, 6); s.tube([(0, -1.4, D + 8), (0, -8.4, D + 5.6)], .025, "#2b2b2b", METAL, 3); s.tube([(0, -1.4, D + 8), (0, 8.0, D + 5.2)], .025, "#2b2b2b", METAL, 3); s.tube([(0, -1.4, D + 8), (0, -10.2, D + 1.8)], .025, "#2b2b2b", METAL, 3)
    r = random.Random(5); flags = ["#e0452e", "#f0c53a", "#2f8f5a", "#f2f0e8", "#2f6fae"]
    for i in range(12): q = (i + .5) / 12; y = -1.4 + 9.4 * q; z = D + 8 - 2.8 * q - .1; s.add([(0, y - .22, z), (0, y + .22, z - .06), (0, y, z - .55)], [(0, 1, 2), (2, 1, 0)], flags[i % 5], CLOTH)
    s.ball(1.2, "#3f8f7a", CLOTH, (0, -4.6, D + .5), 12, 7, (1.2, 1.5, .55)); [s.ball(.2, "#e0641c", WALL, (r.uniform(-1.4, 1.4), -4.6 + r.uniform(-1.6, 1.6), D + 1.0), 8, 5) for _ in range(14)]
    for i in range(5): s.box(.8, .6, .45, ["#2f6fae", "#d8452e", "#e8e2d0"][i % 3], WOOD, (-1.4 + (i % 3) * 1.1, -1.2 + (i // 3) * .9 - .8, D))
    for x, y in ((-1.7, -7), (1.5, -2.6), (0.4, 8.8)): s.lathe([(.17, 0), (.24, .55), (.27, 1.1), (.12, 1.42)], r.choice(flags), CLOTH, (x, y, D + (.5 if y < -6 else 0)), 8); s.ball(.14, "#6e4630", SKIN, (x, y, D + 1.58 + (.5 if y < -6 else 0)), 8, 6)
    for x in (-1, 1):
        for i in range(5): s.lathe([(.12, -.12), (.33, -.12), (.33, .12), (.12, .12)], "#17191b", LEAF, (x * (B / 2 + .02), -3 + i * 2.6, 2.2), 12, ry=PI / 2, cap=False)

# ---------------------------------------------------------------- the bridges' towers: the road's surface is DOWN metres above the foot, x across the road
DOWN = 100
def legs(s, prof, c, k, n=4, turn=PI / 4, deep=1.0):
    """Both legs through (height, how far out, half width) from the foot up."""
    for x in (-1, 1): s.loft([(x * o, 0, z, w, w * deep, .35 if n == 4 else 1) for z, o, w in prof], c, k, 24 if n != 4 else 20)
def beam(s, z, w, d, h, c, k=METAL, bow=0):
    n = 8; vs = []
    for i in range(n + 1): x = (i / n - .5) * w; b = bow * (2 * x / w) ** 2; vs += [(x, -d / 2, z - b), (x, d / 2, z - b), (x, d / 2, z + h), (x, -d / 2, z + h)]
    s.add(vs, [f for i in range(n) for a in [i * 4] for f in ((a, a + 4, a + 5, a + 1), (a + 1, a + 5, a + 6, a + 2), (a + 2, a + 6, a + 7, a + 3), (a + 3, a + 7, a + 4, a))] + [(0, 1, 2, 3), (n * 4 + 3, n * 4 + 2, n * 4 + 1, n * 4)], c, k)
def ladder(s, x, y, z0, z1, c="#d9d9d4"):
    for a in (-.25, .25): s.tube([(x + a, y, z0), (x + a, y, z1)], .04, c, METAL, 4)
    for i in range(int((z1 - z0) / 1.6)): s.box(.5, .05, .05, c, METAL, (x, y, z0 + i * 1.6))
@model(bevel=.05, cut=0, smooth=40)
def towerred(s):                                         # two red round legs, ringed all the way up, with pale cross beams
    H = 68; R, out = "#b3201c", lambda z: 19.6 - 3.0 * step(DOWN - 20, DOWN + H, z)
    legs(s, [(0, out(0), 2.5), (DOWN - 12, out(DOWN - 12), 2.4), (DOWN, out(DOWN), 2.3), (DOWN + H, out(DOWN + H), 1.95)], R, METAL, 16)
    for i in range(41):
        z = DOWN - 90 + i * 3.9; q = 2.55 - .45 * step(DOWN, DOWN + H, z)
        if z < DOWN + H - 1:
            for x in (-1, 1): s.lathe([(q, 0), (q + .16, .06), (q + .16, .4), (q, .46)], "#8e1916", METAL, (x * out(z), 0, z), 24, cap=False)
    for z, h in ((DOWN - 9, 3.2), (DOWN + 25, 3.0), (DOWN + 47, 3.0), (DOWN + H - 5, 3.2)): beam(s, z, 2 * out(z) - 3.4, 2.6, h, "#d9d6cc", METAL, .0); [s.box(3.0, 5.2, h + 1.2, "#cfccc2", METAL, (x * out(z), 0, z - .6), top=.96) for x in (-1, 1)]
    for x in (-1, 1): s.box(5.4, 7.2, 1.0, "#c9c6bc", METAL, (x * out(DOWN + H), 0, DOWN + H)); s.lathe([(1.4, 0), (1.7, .8), (1.2, 2.0), (.2, 2.5)], R, METAL, (x * out(DOWN + H), 0, DOWN + H + 1), 16); s.cyl(.1, 6, "#d9d9d4", METAL, (x * out(DOWN + H), 0, DOWN + H + 3.2), 6, .04); ladder(s, x * (out(DOWN) + 2.5), 0, DOWN - 24, DOWN + H)
    beam(s, DOWN + H + .9, 2 * out(DOWN + H), 1.6, 1.4, "#d9d6cc")
@model(bevel=.05, cut=0, smooth=34)
def towerteal(s):                                        # tall slim green-blue legs with cross beams, in the way of the great gorge bridges
    H = 62; T, out = "#1f9c94", lambda z: 19.8 - 3.2 * step(DOWN - 40, DOWN + H, z)
    legs(s, [(0, out(0), 2.7), (DOWN - 30, out(DOWN - 30), 2.5), (DOWN, out(DOWN), 2.2), (DOWN + H, out(DOWN + H), 1.6)], T, METAL, 4, deep=1.35)
    for i in range(24):
        z = DOWN - 88 + i * 6.4; w = 2.55 - .75 * step(DOWN - 30, DOWN + H, z)
        if z < DOWN + H - 1:
            for x in (-1, 1): s.box(2 * w + .24, 2 * w * 1.35 + .24, .35, "#187f79", METAL, (x * out(z), 0, z))
    for z, h in ((DOWN - 8.5, 3), (DOWN + 24, 2.6), (DOWN + 44, 2.4), (DOWN + H - 3.4, 3)): beam(s, z, 2 * out(z) - 3, 3.2, h, T, METAL, 1.6 if z > DOWN else 0)
    for a, b in ((DOWN + 26.6, DOWN + 42.6), (DOWN + 46.4, DOWN + H - 5)):      # crossed ties between the beams
        for x in (-1, 1): s.tube([(x * (out(a) - 1.6), 0, a), (-x * (out(b) - 1.6), 0, b)], .42, T, METAL, 6)
    for x in (-1, 1): s.box(4.6, 6.4, 1.0, "#2fb3aa", METAL, (x * out(DOWN + H), 0, DOWN + H)); s.lathe([(1.2, 0), (1.2, 1.6), (.3, 2.2)], T, METAL, (x * out(DOWN + H), 0, DOWN + H + 1), 12); ladder(s, x * (out(DOWN) + 2.3), 0, DOWN - 20, DOWN + H)
@model(bevel=.12, cut=0, smooth=30)
def toweryellow(s):                                      # broad yellow gate towers under a red beam
    H = 56; Y, out = "#eba81a", lambda z: 21.6 - 5.0 * step(DOWN - 70, DOWN + H + 10, z)
    legs(s, [(0, out(0), 3.4), (DOWN, out(DOWN), 2.7), (DOWN + H, out(DOWN + H), 2.3)], Y, WALL, 4, deep=1.5)
    beam(s, DOWN - 9.5, 2 * out(DOWN - 9) - 3, 4.4, 4.2, Y, WALL); beam(s, DOWN + 25, 2 * out(DOWN + 25) - 3, 4.0, 5.0, Y, WALL, 2.6); beam(s, DOWN + H - 6.5, 2 * out(DOWN + H) - 3, 4.4, 5.6, "#b32a22", WALL, 1.8)
    beam(s, DOWN + H, 2 * out(DOWN + H) + 6.6, 8.0, 1.5, "#b32a22", WALL); beam(s, DOWN + H + 1.5, 2 * out(DOWN + H) + 5.0, 6.2, 1.1, "#f2efe6", WALL)
    for z in (DOWN - 30, DOWN - 55): beam(s, z, 2 * out(z) - 4, 4.0, 4.2, Y, WALL)
    for x in (-1, 1): s.box(2.6, 4.4, 2.4, "#b32a22", WALL, (x * out(DOWN + H), 0, DOWN + H + 2.6), top=.8); [s.box(.3, .3, 34, "#c98d12", WALL, (x * (out(DOWN + 12) + b), a * 3.9, DOWN + 2)) for a in (-1, 1) for b in (-1.2, 1.2)]
@model(bevel=.06, cut=0, smooth=36)
def pylon(s):                                            # a white needle on two legs that meet over the road: the stays hang from it in a fan
    H = 74; W = "#e9ecee"
    for x in (-1, 1): s.loft([(x * 19.6, 0, 0, 2.6, 3.6, .4), (x * 19.0, 0, DOWN - 14, 2.3, 3.2, .4), (x * 19.2, 0, DOWN, 1.9, 2.9, .4), (x * 15.6, 0, DOWN + 14, 1.55, 2.6, .4), (x * 8.2, 0, DOWN + 30, 1.35, 2.3, .4), (x * 2.2, 0, DOWN + 42, 1.45, 2.1, .4), (x * 1.0, 0, DOWN + 47, 1.6, 2.0, .4)], W, WALL, 20)
    s.loft([(0, 0, DOWN + 41, 2.7, 2.1, .4), (0, 0, DOWN + 50, 2.2, 1.95, .4), (0, 0, DOWN + H - 3, 1.1, 1.3, .4), (0, 0, DOWN + H, .5, .7, .4)], W, WALL, 20); beam(s, DOWN - 8.5, 36, 5, 3.6, W, WALL)
    for i in range(12): s.box(2.2 + (12 - i) * .16, .5, .9, "#7f8a92", METAL, (0, 0, DOWN + 47 + i * 1.95)); s.box(3.4 - i * .1, 3.5 - i * .1, .12, "#cfd5d8", METAL, (0, 0, DOWN + 47.6 + i * 1.95))
    s.cyl(.1, 5, "#c8372c", METAL, (0, 0, DOWN + H), 6, .05)
@model(bevel=.06, cut=0, smooth=36)
def viapylon(s):                                         # the pair of slim masts of the long low bridge
    H = 52; W = "#e4e2d8"; out = lambda z: 19.2 - 2.4 * step(DOWN, DOWN + H, z)
    legs(s, [(0, out(0), 2.2), (DOWN, out(DOWN), 1.9), (DOWN + H, out(DOWN + H), 1.05)], W, WALL, 4, deep=1.35); beam(s, DOWN - 7.5, 36, 4, 3.2, W, WALL); beam(s, DOWN + 30, 2 * out(DOWN + 30) - 2, 2.2, 2.2, W, WALL, .8)
    for x in (-1, 1): s.lathe([(1.0, 0), (.7, 1.5), (.06, 6.5)], "#c9cdd0", METAL, (x * out(DOWN + H), 0, DOWN + H), 10)
@model(bevel=.05, cut=0, smooth=36)
def pier(s):                                             # a pier of the approaches: its head opens to carry the road
    C = "#c4c0b4"; s.loft([(0, 0, 0, 3.0, 1.7, .5), (0, 0, 82, 3.0, 1.7, .5), (0, 0, 90, 4.0, 1.8, .5), (0, 0, 95.6, 9.4, 1.9, .5), (0, 0, 96.6, 9.8, 2.0, .5)], C, WALL, 24)
    for x in (-1, 1): s.box(1.0, 1.5, .5, "#50565a", METAL, (x * 6.4, 0, 96.5))
@model(bevel=.08, cut=0, smooth=30)
def towerfoot(s):                                        # the island a tower stands on, its top 0 to 3 m over the water
    for x in (-1, 1): s.lathe([(8.6, -9), (8.6, 1.6), (7.9, 2.6), (6.2, 2.7)], "#b9ad94", STONE, (x * 19.5, 0, 0), 8, turn=PI / 8); s.lathe([(8.75, .1), (8.75, 1.0)], "#d58f1c", METAL, (x * 19.5, 0, 0), 8, turn=PI / 8, cap=False)
    s.box(28, 7, 2.1, "#b9ad94", STONE, (0, 0, 0)); s.box(28, 7, 9, "#8b8370", STONE, (0, 0, -9))
    for x in (-1, 1): s.cyl(.09, 3.2, "#d9d9d4", METAL, (x * 26.4, 0, 2.6), 6); s.ball(.26, "#ffd98a", GLASS, (x * 26.4, 0, 5.9), 8, 6)
@model(bevel=.06, cut=0, smooth=34)
def pierfoot(s): s.lathe([(6.6, -9), (6.6, 1.1), (5.8, 1.9), (3.4, 2.0)], "#aba595", STONE, (0, 0, 0), 8, 1.15, .62, turn=PI / 8); s.lathe([(6.7, -.6), (6.7, .3)], "#5e6250", STONE, (0, 0, 0), 8, 1.15, .62, turn=PI / 8, cap=False)
@model(bevel=.02, cut=0, smooth=40, ao=False)
def bridgelamp(s):                                       # its arm reaches over the edge of the road (towards -x), high above it
    G = "#c9ced1"; s.box(.5, .5, .35, G, METAL); s.tube([(0, 0, .3), (0, 0, 8.2), (-.5, 0, 9.4), (-2.6, 0, 9.8)], [.13, .1, .08, .06], G, METAL, 8); s.box(1.3, .42, .16, G, METAL, (-3.0, 0, 9.72)); s.box(1.1, .34, .06, "#fff1cf", GLASS, (-3.0, 0, 9.66))
@model(bevel=.03, cut=0, smooth=30)
def gantry(s):                                           # the sign over the road, on posts outside the barriers
    G = "#c4c9cc"
    for x in (-1, 1): s.cyl(.3, 8.6, G, METAL, (x * 13.9, 0, 0), 12)
    for z in (7.4, 8.6):
        for y in (-.5, .5): s.tube([(-13.9, y, z), (13.9, y, z)], .1, G, METAL, 6)
    for i in range(18): x = -13.9 + i * 27.8 / 17; s.tube([(x, -.5, 7.4), (x + (1.6 if i < 17 else 0), -.5, 8.6)], .05, G, METAL, 4); s.box(.08, 1, .08, G, METAL, (x, 0, 7.4))
    for x in (-6.6, 6.6): s.box(7.4, .14, 2.7, "#12633f", METAL, (x, .62, 6.7)); s.box(7.1, .02, .07, "#f0efe8", METAL, (x, .7, 6.85)); s.box(7.1, .02, .07, "#f0efe8", METAL, (x, .7, 9.2))

args = sys.argv[sys.argv.index("--") + 1:]; out = args[0]; pic = args[1] if len(args) > 1 and args[1] != "-" else None; want = args[2].split(",") if len(args) > 2 else list(MODELS); made = []
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
import time; t0 = time.time()
for n in want: s = Shape(n); f = MODELS[n]; f(s); made.append(finish(s, **f.opts))
save(out, made); print("TIME", round(time.time() - t0, 1), flush=True)
if pic: preview(made, pic, cols=min(5, len(made)), size=(1900, max(700, 480 * math.ceil(len(made) / 5))))

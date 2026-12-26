# Our own models for the two new maps, made in Blender: blender -b -P tools/lands/make.py -- <out file> [names]
# kit.py: the shapes everything is put together from, light and shade worked out per corner, and the file the game reads (lands.js).
import bpy, math, random, struct, json, zlib
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree
import numpy as np
PI = math.pi
# what a surface is (the game's shader gives each its grain): plain wall, dressed stone, wood, metal, window, leaf, cloth and skin, roof
WALL, STONE, WOOD, METAL, GLASS, LEAF, CLOTH, ROOF, SKIN = range(9)

class Shape:
    def __init__(s, name): s.name, s.v, s.f, s.m, s.mats, s.limb, s.now, s.paint, s.heart = name, [], [], [], [], [], (0, 0), None, []
    def mat(s, c, k):
        key = (c, k)
        if key not in s.mats: s.mats.append(key)
        return s.mats.index(key)
    def add(s, vs, fs, c, k=WALL, at=(0, 0, 0), rz=0, rx=0, ry=0, sc=1):
        M = Matrix.Translation(at) @ Matrix.Rotation(rz, 4, 'Z') @ Matrix.Rotation(ry, 4, 'Y') @ Matrix.Rotation(rx, 4, 'X')
        o, i = len(s.v), s.mat(c, k)
        for p in vs: s.v.append(M @ Vector((p[0] * sc, p[1] * sc, p[2] * sc))); s.limb.append(s.now)
        for f in fs: s.f.append(tuple(o + a for a in f)); s.m.append(i)
    def box(s, w, d, h, c, k=WALL, at=(0, 0, 0), top=None, **o):
        """w across, d deep, h tall, standing on at; top: how wide the upper face is (share)."""
        t = top if top is not None else 1; tx, ty = t if isinstance(t, tuple) else (t, t); a, b = w / 2, d / 2
        s.add([(-a, -b, 0), (a, -b, 0), (a, b, 0), (-a, b, 0), (-a * tx, -b * ty, h), (a * tx, -b * ty, h), (a * tx, b * ty, h), (-a * tx, b * ty, h)],
              [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], c, k, at, **o)
    def lathe(s, prof, c, k=WALL, at=(0, 0, 0), n=24, wide=1, deep=1, ribs=0, rib=0.06, turn=0, cap=True, **o):
        """A turned shape: prof is [(radius, height)...] from the bottom up."""
        vs, fs = [], []
        for r, z in prof:
            for j in range(n):
                a = 2 * PI * j / n + turn; q = r * (1 + (rib * abs(math.sin(a * ribs / 2)) if ribs else 0)); vs.append((math.cos(a) * q * wide, math.sin(a) * q * deep, z))
        for i in range(len(prof) - 1):
            for j in range(n): a, b = i * n + j, i * n + (j + 1) % n; fs.append((a, b, b + n, a + n))
        if cap: fs.append(tuple(reversed(range(n)))); fs.append(tuple((len(prof) - 1) * n + j for j in range(n)))
        s.add(vs, fs, c, k, at, **o)
    def cyl(s, r, h, c, k=WALL, at=(0, 0, 0), n=16, r2=None, **o): s.lathe([(r, 0), (r if r2 is None else r2, h)], c, k, at, n, **o)
    def ball(s, r, c, k=WALL, at=(0, 0, 0), n=16, m=9, sq=(1, 1, 1), **o):
        vs, fs = [], []
        for i in range(m + 1):
            t = PI * i / m
            for j in range(n): a = 2 * PI * j / n; vs.append((r * sq[0] * math.sin(t) * math.cos(a), r * sq[1] * math.sin(t) * math.sin(a), -r * sq[2] * math.cos(t)))
        for i in range(m):
            for j in range(n): a, b = i * n + j, i * n + (j + 1) % n; fs.append((a, b, b + n, a + n))
        s.add(vs, fs, c, k, at, **o)
    def loft(s, rings, c, k=CLOTH, n=18, cap=True, **o):
        """Rings (x, y, z, half width, half depth[, squareness]) joined from first to last: bodies, sleeves, drapes."""
        vs, fs = [], []
        for R in rings:
            x, y, z, a, b = R[:5]; p = R[5] if len(R) > 5 else 1
            for j in range(n):
                t = 2 * PI * j / n; q, w = math.cos(t), math.sin(t); vs.append((x + a * math.copysign(abs(q) ** p, q), y + b * math.copysign(abs(w) ** p, w), z))
        for i in range(len(rings) - 1):
            for j in range(n): a, b = i * n + j, i * n + (j + 1) % n; fs.append((a, b, b + n, a + n))
        if cap: fs.append(tuple(reversed(range(n)))); fs.append(tuple((len(rings) - 1) * n + j for j in range(n)))
        s.add(vs, fs, c, k, **o)
    def tube(s, pts, r, c, k=WOOD, n=8, **o):
        """A round bar through the points; r is one radius or one for each point."""
        P = [Vector(p) for p in pts]; vs, fs = [], []; side = None
        for i, p in enumerate(P):
            d = (P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]).normalized(); u = (side - d * side.dot(d)) if side else d.cross(Vector((0.13, 0.29, 1)) if abs(d.z) < 0.9 else Vector((1, 0.1, 0))); u.normalize(); side = u; w = d.cross(u)
            q = r[i] if isinstance(r, (list, tuple)) else r
            for j in range(n): t = 2 * PI * j / n; vs.append(p + u * math.cos(t) * q + w * math.sin(t) * q)
        for i in range(len(P) - 1):
            for j in range(n): a, b = i * n + j, i * n + (j + 1) % n; fs.append((a, b, b + n, a + n))
        fs.append(tuple(reversed(range(n)))); fs.append(tuple((len(P) - 1) * n + j for j in range(n)))
        s.add(vs, fs, c, k, **o)
    def gable(s, w, d, h, c, k=ROOF, at=(0, 0, 0), over=0.5, hip=0, thick=0.16, ends=None, **o):
        """A pitched roof, ridge along x; hip: how much shorter the ridge is; ends: colour of the gable walls."""
        a, b = w / 2 + over, d / 2 + over; dz = h * over / (d / 2); r = a - hip; vs = [(-a, -b, -dz), (a, -b, -dz), (r, 0, h), (-r, 0, h), (-a, b, -dz), (a, b, -dz)]; low = [(x, y, z - thick) for x, y, z in vs]
        s.add(vs + low, [(0, 1, 2, 3), (5, 4, 3, 2), (9, 8, 7, 6), (8, 9, 10, 11), (1, 0, 6, 7), (4, 5, 11, 10), (0, 3, 9, 6), (3, 4, 10, 9), (2, 1, 7, 8), (5, 2, 8, 11)], c, k, at, **o)
        if hip: s.add(vs, [(1, 5, 2), (4, 0, 3)], c, k, at, **o)
        elif ends:
            q = w / 2 - 0.02; s.add([(-q, -d / 2, 0), (-q, d / 2, 0), (-q, 0, h - thick), (q, -d / 2, 0), (q, d / 2, 0), (q, 0, h - thick)], [(0, 2, 1), (3, 4, 5)], ends[0], ends[1], at, **o)
    def arch(s, w, h, deep, c, k=GLASS, at=(0, 0, 0), point=0.25, frame=None, n=7, **o):
        """A pointed (point > 0) or round arch panel facing -y, h to the crown, with a raised frame round it."""
        a = w / 2; spring = h - a * (1 + point); prof = [(-a, 0), (-a, spring)]
        for i in range(1, 2 * n): t = PI * (1 - i / (2 * n)); prof.append((a * math.cos(t), spring + a * math.sin(t) * (1 + point * abs(math.sin(t)) ** 3)))
        prof += [(a, spring), (a, 0)]; m = len(prof)
        s.add([(x, 0, z) for x, z in prof] + [(x, deep, z) for x, z in prof], [tuple(range(m))[::-1]] + [(i, i + 1, m + i + 1, m + i) for i in range(m - 1)], c, k, at, **o)
        if frame:
            fc, fk, fw = frame; out = [(x * (1 + fw / a), z if i in (0, m - 1) else spring + (z - spring) * (1 + fw / a) if z > spring else z) for i, (x, z) in enumerate(prof)]; e = -0.07
            vs = [(x, e, z) for x, z in prof] + [(x, e, z) for x, z in out] + [(x, 0.05, z) for x, z in out] + [(x, 0.05, z) for x, z in prof]
            s.add(vs, [q for i in range(m - 1) for q in ((i, m + i, m + i + 1, i + 1), (m + i, 2 * m + i, 2 * m + i + 1, m + i + 1), (3 * m + i, i, i + 1, 3 * m + i + 1))], fc, fk, at, **o)
    def ring(s, n, r, fn, turn=0):
        for j in range(n): a = 2 * PI * j / n + turn; fn(math.cos(a) * r, math.sin(a) * r, a)

def shade(mesh, tall, rays=40, reach=5.0):
    """How much open sky each corner sees: what makes eaves, niches and steps look deep."""
    vs = [v.co.copy() for v in mesh.vertices]; tree = BVHTree.FromPolygons(vs, [tuple(p.vertices) for p in mesh.polygons]); rnd = random.Random(5); dirs = []
    while len(dirs) < rays:
        d = Vector((rnd.uniform(-1, 1), rnd.uniform(-1, 1), rnd.uniform(-1, 1)))
        if 0.05 < d.length < 1: dirs.append(d.normalized())
    out = np.ones(len(mesh.loops), np.float32); seen = {}
    for p in mesh.polygons:
        for li in p.loop_indices:
            vi = mesh.loops[li].vertex_index; n = mesh.corner_normals[li].vector; key = (vi, round(n.x, 1), round(n.y, 1), round(n.z, 1))
            if key not in seen:
                co = vs[vi].lerp(p.center, 0.04) + p.normal * 0.02; hit = tot = 0.0
                for d in dirs:
                    q = d.dot(n)
                    if q < 0: d = -d; q = -q
                    tot += q
                    if co.z + d.z * reach < -0.05 and d.z < -0.05: hit += q * 0.45; continue
                    if tree.ray_cast(co, d, reach)[0] is not None: hit += q
                seen[key] = 1 - 0.82 * hit / tot if tot else 1.0
            out[li] = seen[key]
    return out

def finish(s, bevel=0.03, cut=2.2, smooth=38, ao=True, thin=0):
    me = bpy.data.meshes.new(s.name); me.from_pydata([tuple(v) for v in s.v], [], s.f)
    for c, k in s.mats: me.materials.append(bpy.data.materials.new(f"{c}|{k}"))
    me.polygons.foreach_set("material_index", s.m); L = me.attributes.new("limb", 'FLOAT_VECTOR', 'POINT'); L.data.foreach_set("vector", [q for a in s.limb for q in (a[0], a[1], 0)])
    ob = bpy.data.objects.new(s.name, me); bpy.context.collection.objects.link(ob)
    import bmesh
    bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if cut:
        for _ in range(5):
            long = [e for e in bm.edges if e.calc_length() > cut]
            if not long: break
            bmesh.ops.subdivide_edges(bm, edges=long, cuts=1, use_grid_fill=True)
    bm.to_mesh(me); bm.free()
    if bevel: b = ob.modifiers.new("b", 'BEVEL'); b.width = bevel; b.segments = 1; b.limit_method = 'ANGLE'; b.angle_limit = math.radians(50); b.use_clamp_overlap = True; b.harden_normals = False
    if thin: d = ob.modifiers.new("d", 'DECIMATE'); d.ratio = thin
    ob.modifiers.new("t", 'TRIANGULATE')
    dg = bpy.context.evaluated_depsgraph_get(); m2 = bpy.data.meshes.new_from_object(ob.evaluated_get(dg)); m2.shade_smooth(); m2.set_sharp_from_angle(angle=math.radians(smooth))
    return pack(s, m2, ao)

def pack(s, me, ao):
    n = len(me.loops); vi = np.empty(n, np.int32); me.loops.foreach_get("vertex_index", vi); co = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get("co", co); co = co.reshape(-1, 3)[vi]
    nr = np.array([c.vector[:] for c in me.corner_normals], np.float32); lt = shade(me, 0) if ao else np.ones(n, np.float32); mi = np.empty(len(me.polygons), np.int32); me.polygons.foreach_get("material_index", mi); mi = np.repeat(mi, 3)
    ro = np.empty(n, np.int32); me.polygons.foreach_get("loop_start", st := np.empty(len(me.polygons), np.int32)); order = (st[:, None] + np.arange(3)).ravel()
    lb = np.empty(len(me.vertices) * 3, np.float32); me.attributes["limb"].data.foreach_get("vector", lb); lb = lb.reshape(-1, 3)[vi]
    tab = np.array([[int(c[i:i + 2], 16) for i in (1, 3, 5)] + [k] for c, k in s.mats], np.float32)[mi]; co, nr, lt, lb = co[order], nr[order], lt[order], lb[order]
    extra = np.zeros(len(lt), np.float32)
    if len(s.heart):                                     # sprays of leaves are lit as the round crown they belong to, and are darker below
        on = np.isin(tab[:, 3].round().astype(int), (METAL, GLASS)); c3 = co[on]
        if s.heart == "axis": d = c3 * np.array([1, 1, 0]); d[:, 2] = np.linalg.norm(d, axis=1) * 0.45 + 0.05
        else: H = np.array([h[:] for h in s.heart], np.float32); near = np.linalg.norm(c3[:, None] - H[None], axis=2).argmin(1); mid = H.mean(0); d = c3 - H[near]; e = c3 - mid; d = d / (np.linalg.norm(d, axis=1, keepdims=True) + 1e-6) + 0.8 * e / (np.linalg.norm(e, axis=1, keepdims=True) + 1e-6)
        nr[on] = d / (np.linalg.norm(d, axis=1, keepdims=True) + 1e-6)
        if on.any(): z = c3[:, 2]; lt[on] = 0.5 + 0.5 * np.clip((z - z.min()) / max(0.1, (z.max() - z.min()) * 0.75), 0, 1)
    if s.paint:                                          # colours worked out for every corner from where it is, instead of one for each face
        for i in range(len(co)):
            p = s.paint(co[i], tab[i])
            if p: tab[i, :3], extra[i] = [255 * a for a in p[:3]], p[3]
    pos = np.stack([co[:, 0], co[:, 2], -co[:, 1]], 1); nor = np.stack([nr[:, 0], nr[:, 2], -nr[:, 1]], 1); lo, hi = pos.min(0), pos.max(0); size = float((hi - lo).max()); q = np.round((pos - lo) / size * 65535).astype(np.uint16)
    col = np.concatenate([np.clip(tab[:, :3], 0, 255), tab[:, 3:] * 25], 1).round().astype(np.uint8); nn = np.round(np.clip(nor, -1, 1) * 127).astype(np.int8); more = np.stack([np.clip(lt * 255, 0, 255), lb[:, 0] * 20, lb[:, 1] * 255, np.clip(extra * 255, 0, 255)], 1).round().astype(np.uint8)
    row = np.concatenate([q.view(np.uint8).reshape(-1, 6), np.zeros((len(q), 2), np.uint8), nn.view(np.uint8), np.zeros((len(q), 1), np.uint8), col, more], 1); u, inv = np.unique(row, axis=0, return_inverse=True)
    # nearest corners together in the file, so it packs small
    first = np.full(len(u), len(inv), np.int64); np.minimum.at(first, inv, np.arange(len(inv))); od = np.argsort(first); back = np.empty_like(od); back[od] = np.arange(len(od)); tri = back[inv].reshape(-1, 3); tri = tri[(tri[:, 0] != tri[:, 1]) & (tri[:, 1] != tri[:, 2]) & (tri[:, 0] != tri[:, 2])]
    return dict(name=s.name, rows=u[od], idx=tri.ravel().astype(np.uint32), lo=lo.tolist(), hi=hi.tolist(), size=size)

def save(path, models):
    blobs, head, at = [], [], 0
    def put(b):
        nonlocal at
        b += b"\0" * (-len(b) % 4); blobs.append(b); o = at; at += len(b); return o
    for m in models:
        r, n = m["rows"], len(m["rows"]); wide = n > 65535; ix = m["idx"].astype(np.uint32 if wide else np.uint16)
        head.append(dict(name=m["name"], n=n, i=len(ix), lo=[round(a, 4) for a in m["lo"]], hi=[round(a, 4) for a in m["hi"]], size=m["size"], p=put(r[:, 0:8].tobytes()), nn=put(r[:, 8:12].tobytes()), c=put(r[:, 12:16].tobytes()), b=put(r[:, 16:20].tobytes()), f=put(ix.tobytes()), w=int(wide)))
        print("MADE", m["name"], n, "corners", len(ix) // 3, "triangles", [round(b - a, 1) for a, b in zip(m["lo"], m["hi"])], flush=True)
    h = json.dumps(head).encode(); h += b" " * (-len(h) % 4); raw = b"RFRL" + struct.pack("<I", len(h)) + h + b"".join(blobs); z = zlib.compress(raw, 9); open(path, "wb").write(z); print("FILE", len(raw), "->", len(z), flush=True)

def preview(models, path, cols=6, size=(1800, 1200), pick=None):
    """One picture of everything made, to look at."""
    sc = bpy.context.scene
    for o in list(sc.objects): bpy.data.objects.remove(o)
    mt = bpy.data.materials.new("p"); mt.use_nodes = True; nt = mt.node_tree; a = nt.nodes.new("ShaderNodeVertexColor"); a.layer_name = "Col"; nt.links.new(a.outputs[0], nt.nodes["Principled BSDF"].inputs["Base Color"]); nt.nodes["Principled BSDF"].inputs["Roughness"].default_value = 0.7
    rows = math.ceil(len(models) / cols)
    for i, m in enumerate(models):
        r = m["rows"]; p = r[:, 0:6].copy().view(np.uint16).astype(np.float32) / 65535 * m["size"] + np.array(m["lo"]); c = r[:, 12:15].astype(np.float32) / 255; c = c ** 2.2 * (r[:, 16:17].astype(np.float32) / 255) ** 1.2; big = max(m["hi"][0] - m["lo"][0], (m["hi"][1] - m["lo"][1]) * 1.15, (m["hi"][2] - m["lo"][2]) * 0.8); k = 8.6 / big
        me = bpy.data.meshes.new(m["name"]); me.from_pydata([(q[0] * k, -q[2] * k, (q[1] - m["lo"][1]) * k) for q in p], [], m["idx"].reshape(-1, 3).tolist()); at = me.color_attributes.new("Col", 'FLOAT_COLOR', 'POINT'); at.data.foreach_set("color", np.concatenate([c, np.ones((len(c), 1), np.float32)], 1).ravel()); me.materials.append(mt); me.shade_smooth()
        o = bpy.data.objects.new(m["name"], me); o.location = ((i % cols) * 10, 0, -(i // cols) * 10.6); o.rotation_euler = (math.radians(14), 0, math.radians(-28)); sc.collection.objects.link(o)
    cam = bpy.data.objects.new("c", bpy.data.cameras.new("c")); sc.collection.objects.link(cam); sc.camera = cam; cam.data.type = 'ORTHO'; cam.data.ortho_scale = max(cols * 10.2, rows * 10.8 * size[0] / size[1]); cam.location = ((cols - 1) * 5, -80, -(rows - 1) * 5.3 + 4); cam.rotation_euler = (PI / 2, 0, 0)
    su = bpy.data.objects.new("s", bpy.data.lights.new("s", 'SUN')); su.data.energy = 3.4; su.rotation_euler = (0.75, 0.2, -0.6); sc.collection.objects.link(su); sc.world = sc.world or bpy.data.worlds.new("w"); sc.world.use_nodes = True; bg = sc.world.node_tree.nodes.get("Background"); bg.inputs[0].default_value = (0.55, 0.66, 0.8, 1); bg.inputs[1].default_value = 0.65
    sc.render.engine = 'CYCLES'; sc.cycles.samples = 10; sc.cycles.use_denoising = False
    sc.render.resolution_x, sc.render.resolution_y = size; sc.render.image_settings.file_format = 'JPEG'; sc.view_settings.view_transform = 'Standard'; sc.render.filepath = path; bpy.ops.render.render(write_still=True)

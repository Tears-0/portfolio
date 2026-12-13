"""
The room's objects (Act III), modelled in Blender for the toon 3D room:

    node scripts/build-room.ts        runs this, then packs the result into room.glb

Everything is placed in the room's own frame (src/scenes/room/model.ts): metres, x right, y up,
z toward the viewer, so the models drop in where the plain boxes stood. A part is an object named
`<model>/<part>`; its colours are materials named by their hex code, with `|plain` after it for a
face that takes no dark edge line (small details, which the line would swallow). No textures and
no words: the room is drawn in two flat tones.
"""
import math
import random
import sys

import bmesh
import bpy
from mathutils import Vector

# --- The room's measurements (model.ts) ---------------------------------------------------
DESK = dict(left=-1.25, right=0.75, top=0.74, back=0.02, front=0.72)
SCREEN = dict(x=-0.25, y=1.06, z=0.315, w=0.58, h=0.33)
WINDOW_LEFT = -1.0
WINDOW_RIGHT = 0.5
PINS = [(1.03, 1.78), (1.27, 1.8), (1.52, 1.76), (1.05, 1.42), (1.3, 1.38), (1.54, 1.44)]

WOOD, WOOD_HI, WOOD_LO = '#b98a5e', '#cfa276', '#8a6a48'
SHELF, SHELF_HI = '#a8784d', '#bd8d61'
TAU = math.tau


# --- A small mesh builder -----------------------------------------------------------------
class Part:
    """Collects faces in room coordinates; each face has a colour and may be smooth."""

    def __init__(self, name):
        self.name, self.v, self.f, self.c, self.s = name, [], [], [], []
        self.move = lambda p: p

    def add(self, verts, faces, colours, smooth=False):
        base = len(self.v)
        self.v += [self.move(p) for p in verts]
        for i, face in enumerate(faces):
            self.f.append([base + k for k in face])
            self.c.append(colours if isinstance(colours, str) else colours[i])
            self.s.append(smooth)

    def turned(self, angle, cx, cz, dx=0.0, dz=0.0):
        """Everything added from now on is turned about the vertical through (cx, cz), then moved."""
        c, s = math.cos(angle), math.sin(angle)

        def move(p):
            x, z = p[0] - cx, p[2] - cz
            return (cx + x * c + z * s + dx, p[1], cz - x * s + z * c + dz)

        self.move = move
        return self

    def box(self, lo, hi, colour, r=0.0, segments=1, edge=None):
        """A box with every edge rounded off; the rounding can have its own, lighter colour."""
        bm = bmesh.new()
        bmesh.ops.create_cube(bm, size=1.0)
        for v in bm.verts:
            v.co = Vector([(lo[k] + hi[k]) / 2 + v.co[k] * (hi[k] - lo[k]) for k in range(3)])
        if r > 0:
            bmesh.ops.bevel(bm, geom=list(bm.edges), offset=r, segments=segments,
                            profile=0.5, affect='EDGES', clamp_overlap=True)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        bm.normal_update()
        bm.verts.index_update()
        colours = []
        for f in bm.faces:
            flat = max(abs(f.normal.x), abs(f.normal.y), abs(f.normal.z)) > 0.999
            colours.append(colour if flat or not edge or f.normal.y < -0.1 else edge)
        self.add([tuple(v.co) for v in bm.verts],
                 [[v.index for v in f.verts] for f in bm.faces], colours)
        bm.free()

    def loft(self, rings, colour, bands=None, caps=(True, True), smooth=False, cap_colours=None):
        """A skin through rings of equally many points; `bands` colours each strip between them."""
        n = len(rings[0])
        verts = [p for ring in rings for p in ring]
        faces, colours = [], []
        for i in range(len(rings) - 1):
            for k in range(n):
                a, b = i * n + k, i * n + (k + 1) % n
                faces.append([a, b, b + n, a + n])
                colours.append(bands[i] if bands else colour)
        # Wind it so the faces point out: by the signed volume, caps included.
        first, last = list(range(n)), list(range((len(rings) - 1) * n, len(rings) * n))
        centre = sum((Vector(p) for p in verts), Vector()) / len(verts)
        volume = 0.0
        for face in faces + [first[::-1], last]:
            p = [Vector(verts[k]) - centre for k in face]
            for j in range(1, len(p) - 1):
                volume += p[0].dot(p[j].cross(p[j + 1]))
        low, high = cap_colours or (colour, colour)
        if caps[0]:
            faces.append(first[::-1])
            colours.append(low)
        if caps[1]:
            faces.append(last)
            colours.append(high)
        if volume < 0:
            faces = [f[::-1] for f in faces]
        self.add(verts, faces, colours, smooth)

    def lathe(self, x, z, profile, colour, n=24, bands=None, caps=(True, True), smooth=True,
              cap_colours=None):
        """Turned about a vertical axis: the profile is (radius, height) pairs."""
        rings = [[(x + r * math.cos(k / n * TAU), y, z + r * math.sin(k / n * TAU))
                  for k in range(n)] for r, y in profile]
        self.loft(rings, colour, bands, caps, smooth, cap_colours)

    def tube(self, path, radius, colour, n=8, caps=(True, True)):
        """A round tube along a path of points."""
        pts = [Vector(p) for p in path]
        rings = []
        side = None
        for i, p in enumerate(pts):
            along = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized()
            ref = side or (Vector((0, 1, 0)) if abs(along.y) < 0.9 else Vector((0, 0, 1)))
            side = (ref - along * ref.dot(along)).normalized()
            other = along.cross(side)
            rings.append([tuple(p + radius * (math.cos(k / n * TAU) * side
                                              + math.sin(k / n * TAU) * other)) for k in range(n)])
        self.loft(rings, colour, caps=caps, smooth=True)

    def build(self):
        me = bpy.data.meshes.new(self.name)
        # Room (x, y up, z toward us) to Blender (x, depth, z up).
        me.from_pydata([(x, -z, y) for x, y, z in self.v], [], self.f)
        names = sorted(set(self.c))
        for name in names:
            me.materials.append(bpy.data.materials.get(name) or bpy.data.materials.new(name))
        for poly, colour, smooth in zip(me.polygons, self.c, self.s):
            poly.material_index = names.index(colour)
            poly.use_smooth = smooth
        me.update()
        if any(self.s):
            me.set_sharp_from_angle(angle=math.radians(38))
        ob = bpy.data.objects.new(self.name, me)
        bpy.context.scene.collection.objects.link(ob)
        return ob


def circle(cx, cy, r, z, n=16):
    """A circle upright, facing the viewer."""
    return [(cx + r * math.cos(k / n * TAU), cy + r * math.sin(k / n * TAU), z) for k in range(n)]


def rounded(w, h, r, n=4):
    """A rounded rectangle's outline about the origin, counter-clockwise."""
    out = []
    for cx, cy, start in ((w / 2 - r, h / 2 - r, 0), (-w / 2 + r, h / 2 - r, 90),
                          (-w / 2 + r, -h / 2 + r, 180), (w / 2 - r, -h / 2 + r, 270)):
        for k in range(n + 1):
            a = math.radians(start + 90 * k / n)
            out.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    return out


def lying(outline, x, y, z, scale=1.0):
    return [(x + a * scale, y, z + b * scale) for a, b in outline]


def facing(outline, x, y, z):
    return [(x + a, y + b, z) for a, b in outline]


def slab(p, w, d, r, x, y0, y1, z, colour, edge=None, chamfer=0.0015, n=4):
    """A thin rounded slab lying flat, its top edge softened."""
    full, inner = rounded(w, d, r, n), rounded(w - 2 * chamfer, d - 2 * chamfer, r - chamfer, n)
    p.loft([lying(full, x, y0, z), lying(full, x, y1 - chamfer, z), lying(inner, x, y1, z)],
           colour, bands=[colour, edge or colour], caps=(False, True))


def sheet_faces(columns, rows):
    """The faces of a thin two-sided sheet: its front, its back, then the rim that joins them."""
    n, size = columns + 1, (columns + 1) * (rows + 1)
    front, back, rim = [], [], []
    for j in range(rows):
        for i in range(columns):
            a = j * n + i
            front.append([a, a + n, a + n + 1, a + 1])
            back.append([size + a + 1, size + a + n + 1, size + a + n, size + a])
    edge = (list(range(columns)) + [j * n + columns for j in range(rows)]
            + [rows * n + columns - i for i in range(columns)] + [(rows - j) * n for j in range(rows)])
    for k, a in enumerate(edge):
        b = edge[(k + 1) % len(edge)]
        rim.append([a, b, size + b, size + a])
    return front, back, rim


parts = []


def part(name):
    p = Part(name)
    parts.append(p)
    return p


# --- The desk -----------------------------------------------------------------------------
def desk():
    d = DESK
    p = part('desk/top')
    p.box((d['left'], d['top'] - 0.032, d['back']), (d['right'], d['top'], d['front']),
          WOOD, r=0.006, segments=2, edge=WOOD_HI)
    p = part('desk/grain')
    for z, x0, x1 in ((0.16, -1.1, -0.62), (0.2, 0.1, 0.42), (0.665, -0.95, -0.3), (0.69, 0.05, 0.6)):
        p.add([(x0, d['top'] + 0.0005, z), (x0 + 0.02, d['top'] + 0.0005, z + 0.0035),
               (x1 - 0.03, d['top'] + 0.0005, z + 0.0035), (x1, d['top'] + 0.0005, z + 0.001)],
              [[0, 1, 2, 3]], '#aa7c52|plain')
    p = part('desk/apron')
    p.box((d['left'] + 0.06, d['top'] - 0.1, d['back'] + 0.05),
          (d['right'] - 0.06, d['top'] - 0.032, d['front'] - 0.06), '#a67a51', r=0.002)
    # A drawer at either end, each with a round pull.
    z = d['front'] - 0.06
    for i, (x0, x1) in enumerate(((d['left'] + 0.1, -0.62), (0.12, d['right'] - 0.1))):
        p = part(f'desk/drawer-{i}')
        p.box((x0, d['top'] - 0.092, z - 0.004), (x1, d['top'] - 0.04, z + 0.008), WOOD, r=0.003,
              edge=WOOD_HI)
        cx, cy = (x0 + x1) / 2, d['top'] - 0.066
        p.loft([circle(cx, cy, r, z + dz, 20) for r, dz in
                ((0.006, 0.008), (0.006, 0.016), (0.012, 0.02), (0.011, 0.027))],
               '#4b3a2a', caps=(False, True), smooth=True)
    for i, x in enumerate((d['left'] + 0.05, d['right'] - 0.05)):
        for j, z in enumerate((d['back'] + 0.05, d['front'] - 0.06)):
            p = part(f'desk/leg-{i}{j}')
            p.loft([lying(rounded(0.036, 0.036, 0.006, 2), x, 0, z),
                    lying(rounded(0.056, 0.056, 0.008, 2), x, d['top'] - 0.034, z)], WOOD_LO,
                   caps=(False, False))


# --- The monitor --------------------------------------------------------------------------
def monitor():
    s = SCREEN
    x, y, z, t = s['x'], s['y'], s['z'], DESK['top']
    shell, light, dark = '#2b2d33', '#4a4e57', '#1b1c21'
    rim, chin = 0.011, 0.012  # the frame round the screen, and what the chin adds below it
    w, h = s['w'] + 2 * rim, s['h'] + 2 * rim + chin
    cy = y - chin / 2
    bottom = cy - h / 2
    opening = []  # as many points as the outline, so the two join cleanly
    for sx, sy in ((1, 1), (-1, 1), (-1, -1), (1, -1)):
        opening += [(sx * s['w'] / 2, sy * s['h'] / 2 + chin / 2)] * 5
    p = part('monitor/bezel')
    p.loft([facing(rounded(w - 0.03, h - 0.03, 0.02), x, cy, z - 0.052),
            facing(rounded(w, h, 0.012), x, cy, z - 0.026),
            facing(rounded(w, h, 0.012), x, cy, z + 0.001),
            facing(rounded(w - 0.005, h - 0.005, 0.01), x, cy, z + 0.004),
            facing(opening, x, cy, z + 0.004), facing(opening, x, cy, z - 0.004)],
           shell, bands=[dark, shell, light, shell, dark], caps=(True, False))
    p = part('monitor/details')
    front = z + 0.0044
    for x0, x1, colour in ((x - 0.012, x + 0.012, '#8b909b'), (x + w / 2 - 0.03, x + w / 2 - 0.025, '#7fe3ff')):
        p.add([(x0, bottom + 0.008, front), (x1, bottom + 0.008, front), (x1, bottom + 0.0097, front),
               (x0, bottom + 0.0097, front)], [[0, 1, 2, 3]], colour + '|plain')
    # The stand: a round foot, and a neck leaning back to the hinge.
    p = part('monitor/foot')
    p.lathe(x, 0.225, [(0.112, t), (0.112, t + 0.006), (0.107, t + 0.0095)], '#3a3d44', n=36,
            bands=['#3a3d44', '#5a5f6a'], caps=(False, True))
    p = part('monitor/neck')
    sections = [(0.2, t + 0.0095, 0.052, 0.024), (0.2, t + 0.05, 0.044, 0.02),
                (0.222, bottom + 0.03, 0.04, 0.018), (0.25, bottom + 0.08, 0.04, 0.018)]
    p.loft([lying(rounded(sw, sd, 0.008, 3), x, sy, sz) for sz, sy, sw, sd in sections], '#4a4e57',
           caps=(False, True))


# --- The PC: a white tower, its near side a window on the parts ------------------------------
def pc():
    floor = DESK['top']
    x0, x1, z0, z1, y0, y1 = 0.47, 0.68, 0.1, 0.56, floor + 0.012, floor + 0.46
    white, hi, grey = '#e8e6e1', '#ffffff', '#cfccc4'
    p = part('pc/case')
    # Roof, floor, far side, back and front: the near side is open.
    p.box((x0, y1 - 0.02, z0), (x1, y1, z1), white, r=0.005, segments=2, edge=hi)
    p.box((x0, y0, z0), (x1, y0 + 0.02, z1), white, r=0.003, edge=hi)
    p.box((x1 - 0.008, y0 + 0.01, z0 + 0.004), (x1, y1 - 0.01, z1 - 0.004), white)
    p.box((x0, y0 + 0.01, z0), (x1, y1 - 0.01, z0 + 0.02), white)
    p.box((x0, y0 + 0.01, z1 - 0.032), (x1, y1 - 0.01, z1), white, r=0.004, segments=2, edge=hi)
    p = part('pc/feet')
    for x in (x0 + 0.03, x1 - 0.03):
        for z in (z0 + 0.05, z1 - 0.05):
            p.lathe(x, z, [(0.014, floor), (0.014, y0 + 0.002)], '#2b2d33|plain', n=10, caps=(False, False))
    # The front: a vent with slats, a power button and a strip of light.
    p = part('pc/front')
    p.box((x0 + 0.022, y0 + 0.035, z1), (x1 - 0.022, y1 - 0.075, z1 + 0.003), '#34373e', r=0.001)
    for k in range(13):
        y = y0 + 0.045 + k * (y1 - y0 - 0.13) / 12
        p.box((x0 + 0.027, y - 0.0065, z1 + 0.003), (x1 - 0.027, y + 0.0065, z1 + 0.0065), grey + '|plain')
    p = part('pc/panel')
    p.loft([circle(x0 + 0.036, y1 - 0.042, 0.011, z1), circle(x0 + 0.036, y1 - 0.042, 0.0105, z1 + 0.003)],
           grey, caps=(False, True))
    p.box((x0 + 0.062, y1 - 0.0445, z1), (x1 - 0.03, y1 - 0.0395, z1 + 0.0015), '#7fe3ff|plain')
    # Inside, seen through the open side: the board, the supply, the graphics card, the cooler.
    far = x1 - 0.008
    p = part('pc/inside')
    p.box((far - 0.006, y0 + 0.02, z0 + 0.02), (far, y1 - 0.02, z1 - 0.032), '#2c3138|plain')
    p.box((far - 0.012, y0 + 0.13, z0 + 0.04), (far - 0.006, y1 - 0.035, z0 + 0.27), '#3f5a52|plain')
    p.box((x0 + 0.03, y0 + 0.02, z0 + 0.03), (far - 0.006, y0 + 0.085, z0 + 0.2), '#454a53|plain')
    for k in range(4):  # memory
        z = z0 + 0.205 + k * 0.012
        p.box((far - 0.04, y0 + 0.25, z), (far - 0.012, y0 + 0.37, z + 0.006), '#b5523b|plain')
    p = part('pc/graphics')
    p.box((x0 + 0.045, y0 + 0.145, z0 + 0.025), (far - 0.012, y0 + 0.187, z0 + 0.335), '#565c67',
          r=0.004, edge='#8b93a1')
    p.box((x0 + 0.0435, y0 + 0.16, z0 + 0.05), (x0 + 0.045, y0 + 0.168, z0 + 0.29), '#7fe3ff|plain')
    p = part('pc/cooler')
    p.box((x0 + 0.04, y0 + 0.245, z0 + 0.11), (far - 0.014, y0 + 0.375, z0 + 0.165), '#9aa1ac', r=0.002)
    for k in range(6):
        y = y0 + 0.262 + k * 0.019
        p.box((x0 + 0.0385, y, z0 + 0.112), (x0 + 0.04, y + 0.006, z0 + 0.163), '#6d747f|plain')
    p.box((x0 + 0.036, y0 + 0.243, z0 + 0.168), (far - 0.014, y0 + 0.377, z0 + 0.193), '#34373e', r=0.003,
          edge='#5a5f6a')
    # The glass itself is two streaks of light across the opening.
    p = part('pc/glass')
    x = x0 + 0.002
    for a, b in ((0.34, 0.385), (0.4, 0.412)):
        p.add([(x, y1 - 0.03, a), (x, y0 + 0.2, a - 0.185), (x, y0 + 0.2, b - 0.185), (x, y1 - 0.03, b)],
              [[0, 1, 2, 3]], '#f2f6fa|plain')


# --- Keyboard and mouse -------------------------------------------------------------------
def keyboard():
    t = DESK['top']
    cx, cz, w, d = -0.25, 0.525, 0.44, 0.15
    p = part('keyboard/base')
    slab(p, w, d, 0.01, cx, t, t + 0.012, cz, '#3a3d44', edge='#5a5f6a', chamfer=0.002)
    p = part('keyboard/keys')
    unit, gap, depth = (w - 0.02) / 15, 0.0022, (d - 0.02) / 5
    rows = [[1] * 13 + [2], [1.5] + [1] * 12 + [1.5], [1.75] + [1] * 11 + [2.25],
            [2.25] + [1] * 10 + [2.75], [1.25, 1.25, 1.25, 6.25, 1.25, 1.25, 1.25, 1.25]]
    for j, row in enumerate(rows):
        x, z = cx - w / 2 + 0.01, cz - d / 2 + 0.01 + (j + 0.5) * depth
        for i, u in enumerate(row):
            if (j, i) in ((0, 0), (2, 12)):
                body, top = '#b07a10', '#ffc857'
            elif 1 < u < 6:
                body, top = '#454a53', '#6b717d'
            else:
                body, top = '#8b8f97', '#e8e6e1'
            a0, a1 = x + gap / 2, x + u * unit - gap / 2
            b0, b1 = z - depth / 2 + gap / 2, z + depth / 2 - gap / 2
            m = 0.0022
            p.loft([[(a0, t + 0.012, b0), (a1, t + 0.012, b0), (a1, t + 0.012, b1), (a0, t + 0.012, b1)],
                    [(a0 + m, t + 0.0185, b0 + m * 0.5), (a1 - m, t + 0.0185, b0 + m * 0.5),
                     (a1 - m, t + 0.0185, b1 - m * 1.4), (a0 + m, t + 0.0185, b1 - m * 1.4)]],
                   body + '|plain', caps=(False, True), cap_colours=(body + '|plain', top + '|plain'))
            x += u * unit
    mx, mz = 0.085, 0.53
    # The mouse, as sections from its buttons back: low in front, humped under the palm.
    long, wide, high = 0.108, 0.029, 0.034

    def back_at(v, a):
        """On its back: `v` from the buttons (0) to the heel (1), `a` across from right to left."""
        plan = (1 - abs(2 * v - 1) ** 3.2) ** (1 / 2.6)
        rise = math.sin(math.pi * min(1, 0.16 + 0.84 * v) ** 0.82) ** 0.6
        return (mx + wide * (0.94 + 0.06 * v) * plan * math.copysign(abs(math.cos(a)) ** 0.75, math.cos(a)),
                t + 0.002 + high * plan ** 0.5 * rise * math.sin(a) ** 0.7, mz + (v - 0.5) * long)

    p = part('mouse/body')
    p.loft([[back_at(0.5 - 0.5 * math.cos((0.04 + 0.92 * k / 12) * math.pi), q / 12 * math.pi) for q in range(13)]
            for k in range(13)], '#e8e6e1', smooth=True)
    # The seams round its two buttons, and the wheel between them.
    p = part('mouse/seams')
    above = lambda v, a: (back_at(v, a)[0], back_at(v, a)[1] + 0.0002, back_at(v, a)[2])
    p.tube([above(0.02 + 0.4 * k / 6, math.pi / 2) for k in range(7)], 0.0007, '#8b8f97|plain', n=4)
    p.tube([above(0.42 + 0.05 * math.cos(q / 10 * math.pi) ** 2, (0.04 + 0.92 * q / 10) * math.pi) for q in range(11)],
           0.0007, '#8b8f97|plain', n=4)
    x, y, z = back_at(0.22, math.pi / 2)
    p.box((x - 0.0032, y - 0.004, z - 0.009), (x + 0.0032, y + 0.003, z + 0.009), '#3a3d44|plain', r=0.0015)


# --- What lies on the desk -----------------------------------------------------------------
def notebook():
    t = DESK['top']
    cx, cz, w, d, turn = -1.04, 0.51, 0.17, 0.225, 0.12
    x0, x1, z0, z1 = cx - w / 2, cx + w / 2, cz - d / 2, cz + d / 2
    p = part('notebook/cover').turned(turn, cx, cz)
    slab(p, w, d, 0.008, cx, t, t + 0.0025, cz, '#4c6d92')
    p = part('notebook/pages').turned(turn, cx, cz)
    p.box((x0 + 0.004, t + 0.0025, z0 + 0.004), (x1 - 0.004, t + 0.0155, z1 - 0.004), '#f6f1e6|plain')
    for k in range(3):
        y = t + 0.005 + k * 0.0035
        p.box((x0 + 0.005, y, z1 - 0.0041), (x1 - 0.005, y + 0.0009, z1 - 0.0036), '#cdbfa6|plain')
    p = part('notebook/front').turned(turn, cx, cz)
    slab(p, w, d, 0.008, cx, t + 0.0155, t + 0.0185, cz, '#5b7fa6', edge='#86a7cb')
    p.box((x0 + 0.001, t + 0.001, z0 + 0.006), (x0 + 0.013, t + 0.0189, z1 - 0.006), '#3f5c7d|plain')
    p.box((x1 - 0.028, t + 0.0185, z0 - 0.0004), (x1 - 0.021, t + 0.0193, z1 + 0.0004), '#2d3f55|plain')
    p.box((cx - 0.035, t + 0.0185, cz - 0.075), (cx + 0.035, t + 0.019, cz - 0.045), '#f6f1e6|plain')
    p.box((cx - 0.02, t + 0.012, z1 - 0.01), (cx - 0.014, t + 0.0135, z1 + 0.022), '#d64545|plain')
    # A pen lying across it.
    p = part('notebook/pen')
    a, b = Vector((-1.09, t + 0.0235, 0.575)), Vector((-0.985, t + 0.0235, 0.5))
    along = b - a
    p.tube([a, a + along * 0.72], 0.0046, '#2b2d33', n=10)
    p.tube([a + along * 0.72, a + along * 0.78], 0.0049, '#ffc857', n=10)
    p.tube([a + along * 0.78, a + along * 0.9], 0.0032, '#8b909b', n=10)


def resume():
    t = DESK['top']
    cx, cz, w, d = -0.785, 0.46, 0.2, 0.28
    front, back, rim = sheet_faces(8, 8)

    def sheet(name, angle, y, colour, dx=0.0, dz=0.0, curl=0.0):
        """A sheet of paper, its near right corner lifting a little."""
        p = part(name).turned(angle, cx, cz, dx, dz)
        top = []
        for j in range(9):
            for i in range(9):
                lift = curl * max(0.0, i / 8 + j / 8 - 1.35) ** 2
                top.append((cx - w / 2 + i / 8 * w, y + 0.0012 + lift, cz - d / 2 + j / 8 * d))
        p.add(top + [(x, yy - 0.0011, z) for x, yy, z in top], front + back + rim, colour)

    sheet('resume/under', -0.12, t, '#ece7dc', dx=-0.004, dz=0.004)
    sheet('resume/sheet', -0.18, t + 0.0016, '#ffffff', curl=0.05)
    # What is printed on it: a heading, rules and lines, as plain bars.
    p = part('resume/print').turned(-0.18, cx, cz)
    y, left = t + 0.0032, cx - w / 2 + 0.02

    def bar(x, z, width, height, colour):
        p.add([(x, y, z), (x, y, z + height), (x + width, y, z + height), (x + width, y, z)],
              [[0, 1, 2, 3]], colour + '|plain')

    bar(left, cz - 0.118, 0.085, 0.011, '#3b3026')
    bar(left, cz - 0.101, 0.12, 0.0035, '#9a9086')
    rng = random.Random(7)
    z = cz - 0.086
    for _ in range(3):
        bar(left, z, 0.045, 0.005, '#2f6db5')
        bar(left, z + 0.0075, 0.16, 0.0012, '#c9c2b6')
        for line in range(4):
            bar(left, z + 0.0125 + line * 0.0072, 0.1 + 0.055 * rng.random(), 0.0032, '#b8b0a5')
        z += 0.049


def phone():
    t = DESK['top']
    cx, cz = 0.2875, 0.5775
    p = part('phone/body').turned(0.3, cx, cz)
    slab(p, 0.076, 0.157, 0.012, cx, t, t + 0.009, cz, '#22252b', edge='#5a5f6a', chamfer=0.0018)
    p = part('phone/screen').turned(0.3, cx, cz)
    outline = rounded(0.067, 0.148, 0.009)
    p.loft([lying(outline, cx, t + 0.009, cz), lying(outline, cx, t + 0.0094, cz)], '#0d1222|plain',
           caps=(False, True))
    y = t + 0.0099
    # Light lying across the glass, and the camera's pinhole.
    p.add([(cx - 0.0335, y, cz - 0.02), (cx - 0.0335, y, cz + 0.012), (cx + 0.0335, y, cz - 0.042),
           (cx + 0.0335, y, cz - 0.066)], [[0, 1, 2, 3]], '#34466b|plain')
    p.lathe(cx, cz - 0.069, [(0.0022, y - 0.0003), (0.0022, y + 0.0002)], '#4a4e57|plain', n=10,
            caps=(False, True), smooth=False)


def mug():
    t = DESK['top']
    x, z = 0.28, 0.33
    coral, hi, inner = '#e86a4a', '#f7957a', '#f4ece0'
    p = part('mug/body')
    p.lathe(x, z, [(0.033, t), (0.038, t + 0.004), (0.0415, t + 0.02), (0.0425, t + 0.06),
                   (0.0425, t + 0.096), (0.0412, t + 0.0985), (0.0385, t + 0.0975), (0.038, t + 0.08)],
            coral, n=32, bands=[coral, coral, coral, coral, hi, hi, inner], caps=(False, True),
            cap_colours=(coral, '#4a2f20'))
    p = part('mug/handle')
    bend = [math.radians(-80 + 160 * k / 12) for k in range(13)]
    p.tube([(x + 0.0395 + 0.026 * math.cos(a), t + 0.052 + 0.029 * math.sin(a), z + 0.002) for a in bend],
           0.0055, coral, n=10, caps=(False, False))


def card():
    """The student card, a keepsake, on a lanyard hung from the monitor's corner."""
    s = SCREEN
    right, top, low = s['x'] + s['w'] / 2, s['y'] + s['h'] / 2 + 0.012, s['y'] - s['h'] / 2
    cx = right + 0.041
    blue, pale = '#2f6db5', '#5b93d6'

    def strap(name, path, colour, width=0.0105):
        """A ribbon along a path, as wide across the view all the way."""
        pts = [Vector(q) for q in path]
        rings = []
        for i, q in enumerate(pts):
            along = pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]
            across = Vector((along.y, -along.x, 0))
            across = (across if across.length > 1e-4 else Vector((1, 0, 0))).normalized() * width / 2
            if across.x < 0:
                across = -across
            out = across.cross(along).normalized() * 0.0008
            rings.append([tuple(q - across - out), tuple(q + across - out), tuple(q + across + out),
                          tuple(q - across + out)])
        part(name).loft(rings, colour)

    # One end comes over the top of the monitor and down its frame; the other hangs behind it.
    over = right + 0.0055
    end = (cx, low - 0.026, 0.3265)
    fall = [(over + (cx - over) * t ** 1.5, low + 0.03 - (0.056 * t), 0.3205 + 0.006 * t)
            for t in (0.25, 0.5, 0.75)]
    strap('card/strap-a', [(over, top - 0.02, 0.285), (over, top + 0.0018, 0.291), (over, top + 0.0018, 0.316),
                           (over, top - 0.004, 0.3203), (over, top - 0.12, 0.3203), (over, low + 0.03, 0.3205),
                           *fall, end], blue)
    strap('card/strap-b', [(over + 0.004, top - 0.004, 0.285), (over + 0.02, top - 0.03, 0.292)]
          + [(over + 0.02 + (cx - over - 0.02) * t ** 2 + 0.022 * math.sin(t * math.pi),
              top - 0.03 + (low - 0.026 - top + 0.03) * t, 0.292 + 0.0335 * t)
             for t in (0.15, 0.3, 0.45, 0.6, 0.75, 0.9, 1)], '#285e9e')
    p = part('card/clip')
    p.box((cx - 0.007, low - 0.036, 0.3235), (cx + 0.007, low - 0.02, 0.3295), '#8b909b', r=0.0015)
    p.tube([(cx, low - 0.034, 0.3265), (cx, low - 0.05, 0.3265)], 0.0022, '#b4b9c2', n=8)
    # The card: a colour band, a head-and-shoulders outline and three lines.
    w, h, cy, z = 0.07, 0.092, low - 0.096, 0.324
    p = part('card/holder')
    outer = rounded(w, h, 0.006, 3)
    p.loft([facing(outer, cx, cy, z), facing(outer, cx, cy, z + 0.003),
            facing(rounded(w - 0.002, h - 0.002, 0.005, 3), cx, cy, z + 0.004)], '#ffffff',
           caps=(False, True))
    p = part('card/print')
    f = z + 0.0044

    def flat(points, colour, lift=0.0):
        p.add([(cx + a, cy + b, f + lift) for a, b in points], [list(range(len(points)))], colour + '|plain')

    def bar(x0, y0, x1, y1, colour):
        flat([(x0, y0), (x1, y0), (x1, y1), (x0, y1)], colour)

    bar(-0.034, 0.02, 0.034, 0.037, blue)
    bar(-0.034, 0.0175, 0.034, 0.0195, '#ffc857')
    bar(-0.028, -0.024, 0.0, 0.011, '#d5e3f3')
    flat([(-0.014 + 0.0062 * math.cos(k / 12 * TAU), 0.0005 + 0.0072 * math.sin(k / 12 * TAU))
          for k in range(12)], pale, 0.0003)
    flat([(-0.014 + 0.0118 * math.cos(k / 8 * math.pi), -0.024 + 0.0145 * math.sin(k / 8 * math.pi))
          for k in range(9)], pale, 0.0003)
    for k, length in enumerate((0.024, 0.019, 0.022)):
        bar(0.006, 0.004 - k * 0.0095, 0.006 + length, 0.008 - k * 0.0095, '#9a9086')
    bar(-0.028, -0.037, 0.028, -0.031, '#c9c2b6')


# --- The photo board --------------------------------------------------------------------------
def board():
    x0, x1, y0, y1, rim = 0.88, 1.68, 1.12, 2.02, 0.032
    p = part('board/cork')
    p.box((x0 + 0.01, y0 + 0.01, 0), (x1 - 0.01, y1 - 0.01, 0.018), '#c99a62|plain')
    rng = random.Random(3)
    for _ in range(70):
        a, b = rng.uniform(x0 + 0.05, x1 - 0.05), rng.uniform(y0 + 0.05, y1 - 0.05)
        r, z = rng.uniform(0.0015, 0.0035), 0.0186
        p.add([(a - r, b, z), (a, b - r * 0.7, z), (a + r, b, z), (a, b + r * 0.7, z)],
              [[0, 1, 2, 3]], ('#b5854f' if rng.random() < 0.7 else '#dcb27c') + '|plain')

    def ring(inset, z):
        return [(x1 - inset, y1 - inset, z), (x0 + inset, y1 - inset, z), (x0 + inset, y0 + inset, z),
                (x1 - inset, y0 + inset, z)]

    # The frame: one moulding, mitred at the corners.
    p = part('board/frame')
    p.loft([ring(0, 0), ring(0, 0.022), ring(0.005, 0.027), ring(rim - 0.006, 0.027), ring(rim, 0.018)],
           WOOD_LO, bands=[WOOD_LO, '#a5835d', WOOD_LO, '#6f5439'], caps=(False, False))
    # A pin for every photo.
    profile = [(0.0022, 0.028), (0.0028, 0.034), (0.006, 0.036), (0.0078, 0.041), (0.0066, 0.046),
               (0.003, 0.0485)]
    for i, (x, y) in enumerate(PINS):
        p = part(f'pins/{i}')
        p.loft([circle(x, y + 0.058, r, z, 10) for r, z in profile],
               ('#d64545', '#2f6db5', '#e0a526')[i % 3] + '|plain', caps=(False, True), smooth=True)


# --- The bookshelf ------------------------------------------------------------------------------
BOOKS = [('#7a3b3b', '#d9b36a'), ('#3b5f7a', '#dfe7ee'), ('#c9a227', '#5d4a10'), ('#4f7a3b', '#e6dfb8'),
         ('#8a5a9c', '#e9d9ef'), ('#d2691e', '#fbe3c8'), ('#2e4a62', '#d9b36a'), ('#b5523b', '#f3dcc9'),
         ('#e3dccb', '#7a3b3b'), ('#2f6f6a', '#d7ebe6')]


def book(name, back, z, base, thick, tall, deep, pair, lean=0.0):
    """A book with a rounded spine, two bands across it, and its pages showing on top."""
    cover, band = pair
    p = part(name)
    if lean:  # turned in the plane of the shelf, about its foot
        c, s = math.cos(lean), math.sin(lean)
        p.move = lambda q: (q[0], base + (q[1] - base) * c - (q[2] - z) * s, z + (q[2] - z) * c + (q[1] - base) * s)
    h, front, t = thick / 2, back - deep, 0.0028
    outer = [(front + 0.006, -h), (front + 0.0015, -h * 0.6), (front, 0), (front + 0.0015, h * 0.6),
             (front + 0.006, h), (back, h), (back, -h)]
    inner = [(front + 0.008, -h + t), (front + 0.0075, -h * 0.5), (front + 0.007, 0), (front + 0.0075, h * 0.5),
             (front + 0.008, h - t), (back, h - t), (back, -h + t)]
    at = lambda plan, y: [(a, y, z + h + b) for a, b in plan]
    stops = [0, tall * 0.14, tall * 0.17, tall * 0.78, tall * 0.86, tall]
    p.loft([at(outer, base + y) for y in stops], cover, bands=[cover, band, cover, band, cover],
           caps=(False, False))
    y1 = base + tall
    p.loft([at(outer, y1), at(inner, y1), at(inner, y1 - 0.005)], cover, bands=[cover, '#cdbfa6'],
           caps=(False, True), cap_colours=(cover, '#f1e8d6'))


def shelf():
    x0, x1, z0, z1, top = 1.68, 2.0, 0.35, 1.25, 1.95
    levels = [0.04, 0.5, 0.96, 1.42, 1.92]
    p = part('shelf/back')
    p.box((x1 - 0.012, 0, z0 + 0.01), (x1, top - 0.01, z1 - 0.01), WOOD_LO + '|plain')
    for i, z in enumerate((z0, z1 - 0.028)):
        p = part(f'shelf/side-{i}')
        p.box((x0, 0, z), (x1, top - 0.03, z + 0.028), SHELF, r=0.004, edge=SHELF_HI)
    for i, y in enumerate(levels):
        p = part(f'shelf/level-{i}')
        if i == len(levels) - 1:  # the top board overhangs
            p.box((x0 - 0.012, y, z0 - 0.012), (x1, y + 0.03, z1 + 0.012), SHELF, r=0.004, edge=SHELF_HI)
        else:
            p.box((x0 + 0.004, y, z0 + 0.026), (x1 - 0.004, y + 0.028, z1 - 0.026), SHELF, r=0.004, edge=SHELF_HI)
    rng = random.Random(600)
    count = 0
    for s in range(len(levels) - 1):
        base, z = levels[s] + 0.028, z0 + 0.034
        room = levels[s + 1] - base
        while z < z1 - 0.075:
            if rng.random() < 0.1 and z > z0 + 0.2:  # a few lying flat, in a stack
                width, y = rng.uniform(0.16, 0.2), base
                if z + width > z1 - 0.04:
                    break
                for _ in range(rng.choice((2, 3))):
                    thick, pair = rng.uniform(0.022, 0.036), rng.choice(BOOKS)
                    w = width - rng.uniform(0, 0.025)
                    p = part(f'shelf/book-{count}')
                    p.box((x1 - 0.255, y, z), (x1 - 0.04, y + thick, z + w), pair[0], r=0.002)
                    p.box((x1 - 0.2558, y + 0.005, z + 0.03), (x1 - 0.255, y + thick - 0.005, z + w - 0.03),
                          pair[1] + '|plain')
                    y += thick
                    count += 1
                z += width + 0.012
                continue
            thick, tall = rng.uniform(0.024, 0.052), min(rng.uniform(0.25, 0.37), room - 0.03)
            lean = -0.14 if rng.random() < 0.08 else 0.0
            if lean:  # it leans back on the book before it
                z += 0.14 * tall
            if z + thick > z1 - 0.035:
                break
            book(f'shelf/book-{count}', x1 - 0.03, z, base, thick, tall, rng.uniform(0.2, 0.245),
                 rng.choice(BOOKS), lean)
            count += 1
            z += thick + 0.0025


# --- The curtain (it sways, so it is packed apart) and its rod ---------------------------------
def curtain():
    y, z = 2.395, 0.085
    a, b = WINDOW_LEFT - 0.47, WINDOW_RIGHT + 0.42
    p = part('rod/pole')
    p.tube([(a, y, z), (b, y, z)], 0.0125, WOOD_LO, n=12)
    for i, (x, out) in enumerate(((a, -1), (b, 1))):
        p = part(f'rod/end-{i}')
        p.loft([[(x + out * dx, y + r * math.cos(k / 20 * TAU), z + r * math.sin(k / 20 * TAU)) for k in range(20)]
                for dx, r in ((0, 0.017), (0.008, 0.017), (0.0081, 0.012), (0.016, 0.0135), (0.024, 0.0215),
                              (0.036, 0.025), (0.048, 0.0215), (0.057, 0.0125), (0.061, 0.004))], '#6f5439', smooth=True)
        bx = x - out * 0.06
        p = part(f'rod/bracket-{i}')
        p.box((bx - 0.008, y - 0.035, 0), (bx + 0.008, y + 0.02, 0.012), '#6f5439', r=0.002)
        p.box((bx - 0.005, y - 0.018, 0.01), (bx + 0.005, y - 0.011, z + 0.006), '#6f5439|plain')
    # The cloth: gathered folds, tighter at the top, fuller and a little uneven at the hem.
    left, right, hem, head = WINDOW_LEFT - 0.4, WINDOW_LEFT + 0.1, 0.88, 2.372
    folds, rows = 6, 7
    n = folds * 8

    def cloth_at(u, v):
        full = 0.55 + 0.45 * v
        phase = u * folds * TAU + 0.5 * math.sin(3.1 * u + 2.2 * v)
        wave = math.cos(phase) + 0.18 * math.cos(2 * phase + 1.0)
        return (left + u * (right - left) * (0.97 + 0.05 * v) + 0.02 * full * math.sin(phase),
                head + (hem - head) * v + 0.008 * v ** 8 * math.sin(phase + 0.6),
                0.12 + 0.034 * full * wave)

    def at(i, j, side):
        """Front or lining: the cloth's line, moved off it to either side by half its thickness."""
        u, v = i / n, j / rows
        (x, y0, z0), a, b = cloth_at(u, v), cloth_at(u - 1e-3, v), cloth_at(u + 1e-3, v)
        dx, dz = b[0] - a[0], b[2] - a[2]
        off = side * 0.0028 / math.hypot(dx, dz)
        return (x - dz * off, y0, z0 + dx * off)

    front, back, rim = sheet_faces(n, rows)
    cloth, lining = '#ead8b4', '#d8c293'
    p = part('curtain/cloth')
    p.add([at(i, j, side) for side in (1, -1) for j in range(rows + 1) for i in range(n + 1)],
          front + back + rim, [cloth] * len(front) + [lining] * (len(back) + len(rim)), smooth=True)
    for k in range(folds + 1):  # the rings it hangs from
        x = left + (right - left) * 0.97 * k / folds
        p = part(f'curtain/ring-{k}')
        p.tube([(x, y + 0.019 * math.cos(q / 12 * TAU), z + 0.019 * math.sin(q / 12 * TAU)) for q in range(13)],
               0.0028, '#c9a66b|plain', n=4, caps=(False, False))


# --- The edge of the bed ------------------------------------------------------------------------
def bed():
    p = part('bed/frame')
    p.box((-2, 0.06, 1.3), (-0.95, 0.3, 3.6), WOOD_LO, r=0.008, edge='#a5835d')
    p = part('bed/board')
    p.box((-2, 0, 1.25), (-0.93, 0.66, 1.3), WOOD_LO, r=0.012, segments=2, edge='#a5835d')
    p = part('bed/mattress')
    p.box((-1.98, 0.3, 1.31), (-0.965, 0.5, 3.58), '#f4f1ea', r=0.035, segments=4)
    power = lambda v, e: math.copysign(abs(v) ** e, v)
    # The pillow: square corners in plan, round in section.
    p = part('bed/pillow').turned(0.04, -1.5, 1.6)
    n, rows = 28, 9
    rings = []
    for j in range(rows + 1):
        tilt = -math.pi / 2 + math.pi * j / rows
        flat = max(power(math.cos(tilt), 0.62), 0.02)
        rings.append([(-1.5 + 0.35 * flat * power(math.cos(k / n * TAU), 0.5),
                       0.565 + 0.085 * power(math.sin(tilt), 1.15),
                       1.6 + 0.22 * flat * power(math.sin(k / n * TAU), 0.5)) for k in range(n)])
    p.loft(rings, '#ffffff', smooth=True)
    # The blanket: a soft slab with long folds, its turned-back edge paler.
    p = part('bed/blanket')
    n, rings = 44, []
    for j in range(13):
        z, ring = 1.95 + j * (3.61 - 1.95) / 12, []
        for k in range(n):
            cx, sx = math.cos(k / n * TAU), math.sin(k / n * TAU)
            x = -1.46 + 0.545 * power(cx, 0.28)
            y = 0.44 + 0.1 * power(sx, 0.35)
            if sx > 0:
                y += 0.012 * math.sin(7 * x + 1.3 * z) + 0.007 * math.sin(17 * x - 5 * z)
            ring.append((x, y, z + 0.012 * math.sin(5 * x)))
        rings.append(ring)
    p.loft(rings, '#6f8fb3', bands=['#dbe6f2'] * 2 + ['#6f8fb3'] * 10, smooth=True)


def main():
    args = sys.argv[sys.argv.index('--') + 1:]
    bpy.ops.wm.read_factory_settings(use_empty=True)
    for make in (desk, monitor, pc, keyboard, notebook, resume, phone, mug, card, board, shelf, curtain, bed):
        make()
    for p in parts:
        p.build()
    bpy.ops.export_scene.gltf(filepath=args[0], export_format='GLB', export_yup=True, export_normals=True,
                              export_texcoords=False, export_animations=False, export_materials='EXPORT')
    if len(args) > 1:  # also keep the scene, to look at in Blender
        bpy.ops.wm.save_as_mainfile(filepath=args[1])
    print(f'ROOM {len(parts)} parts, {sum(len(p.f) for p in parts)} faces')


main()

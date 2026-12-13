"""
Act IV's cartridge, the rack's bay and the deck, modelled and rendered as pictures. Run through
`npm run models:cartridges` (scripts/build-cartridges.ts):

  blender -b --factory-startup -P scripts/models/cartridges.py -- <folder> [scene.blend]

All three are seen the same way (no perspective, from a little above) and framed the same size, so
on the page a cartridge moves from bay to deck by whole frames (src/scenes/act-1999/rack.ts holds
the same measurements). x runs right, y away from the viewer, z up. Nothing is written on them:
the label and the number are the page's own text.
"""

import math
import sys

import bmesh
import bpy
from mathutils import Vector

WIDE, TALL = 11.6, 3.7  # the frame, in the scene's units
PIXELS = 60  # per unit: 696 × 222
TILT = math.radians(12)
#: Where the middle of each frame looks, as height in the picture (rack.ts).
MIDDLE = {'cart': 1.17, 'bay': 1.17, 'deck': -0.92}


# --- Materials -----------------------------------------------------------------------------

def rgb(hexa):
    c = [int(hexa[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return [v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4 for v in c] + [1]


def material(name, colour, rough=0.45, metal=0.0, grain=0.0, grain_size=40.0, coat=0.0, glow=None):
    """`grain` is how deep the surface's fine texture is: moulded plastic is never quite smooth."""
    m = bpy.data.materials.new(name)
    tree = m.node_tree
    shader = next(n for n in tree.nodes if n.type == 'BSDF_PRINCIPLED')
    shader.inputs['Base Color'].default_value = rgb(colour)
    shader.inputs['Roughness'].default_value = rough
    shader.inputs['Metallic'].default_value = metal
    shader.inputs['Coat Weight'].default_value = coat
    if glow:
        shader.inputs['Emission Color'].default_value = rgb(glow[0])
        shader.inputs['Emission Strength'].default_value = glow[1]
    if grain:
        where = tree.nodes.new('ShaderNodeTexCoord')
        noise = tree.nodes.new('ShaderNodeTexNoise')
        noise.inputs['Scale'].default_value = grain_size
        noise.inputs['Detail'].default_value = 3
        bump = tree.nodes.new('ShaderNodeBump')
        bump.inputs['Strength'].default_value = grain
        bump.inputs['Distance'].default_value = 0.02
        spread = tree.nodes.new('ShaderNodeMapRange')
        spread.inputs['To Min'].default_value = rough - 0.08
        spread.inputs['To Max'].default_value = rough + 0.1
        tree.links.new(where.outputs['Object'], noise.inputs['Vector'])
        tree.links.new(noise.outputs['Fac'], bump.inputs['Height'])
        tree.links.new(bump.outputs['Normal'], shader.inputs['Normal'])
        tree.links.new(noise.outputs['Fac'], spread.inputs['Value'])
        tree.links.new(spread.outputs['Result'], shader.inputs['Roughness'])
    return m


# --- Shapes --------------------------------------------------------------------------------

def rounded(x0, z0, x1, z1, r, n=6):
    """A rectangle with round corners, as points in the picture's plane."""
    out = []
    for cx, cz, a in ((x1 - r, z1 - r, 0), (x0 + r, z1 - r, 1), (x0 + r, z0 + r, 2), (x1 - r, z0 + r, 3)):
        for k in range(n + 1):
            t = (a + k / n) * math.pi / 2
            out.append((cx + r * math.cos(t), cz + r * math.sin(t)))
    return out


def prism(name, outline, y0, y1, mat, bevel=0.05, cuts=(), level=False):
    """
    The outline given depth from y0 to y1 (or, `level`, an outline in x and y given height), with
    `cuts` taken out of it and every edge rounded off by `bevel`.
    """
    mesh = bpy.data.meshes.new(name)
    bm = bmesh.new()
    place = (lambda p, d: (p[0], p[1], d)) if level else (lambda p, d: (p[0], d, p[1]))
    front = bm.faces.new([bm.verts.new(place(p, y0)) for p in outline])
    moved = bmesh.ops.extrude_face_region(bm, geom=[front])['geom']
    by = Vector((0, 0, y1 - y0)) if level else Vector((0, y1 - y0, 0))
    bmesh.ops.translate(bm, vec=by, verts=[v for v in moved if isinstance(v, bmesh.types.BMVert)])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    for f in bm.faces:
        f.smooth = True
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    if mat:
        mesh.materials.append(mat)
    for cut in cuts:
        m = obj.modifiers.new('cut', 'BOOLEAN')
        m.operation, m.object, m.solver = 'DIFFERENCE', cut, 'EXACT'
        cut.hide_render = True
    if bevel:
        m = obj.modifiers.new('bevel', 'BEVEL')
        m.width, m.segments, m.limit_method, m.angle_limit = bevel, 3, 'ANGLE', math.radians(40)
        m.harden_normals = True
    return obj


def box(name, lo, hi, mat, bevel=0.03, cuts=()):
    return prism(name, [(lo[0], lo[2]), (hi[0], lo[2]), (hi[0], hi[2]), (lo[0], hi[2])], lo[1], hi[1], mat, bevel, cuts)


def disc(name, x, z, r, y0, y1, mat, bevel=0.02, n=32):
    points = [(x + r * math.cos(k / n * math.tau), z + r * math.sin(k / n * math.tau)) for k in range(n)]
    return prism(name, points, y0, y1, mat, bevel)


def screw(x, z, y, r, steel, dark):
    disc('screw', x, z, r, y - 0.05, y + 0.1, steel, r * 0.25)
    for a, b in ((r * 0.6, r * 0.14), (r * 0.14, r * 0.6)):
        box('cross', (x - a, y - 0.054, z - b), (x + a, y + 0.02, z + b), dark, 0)


# --- The three of them -----------------------------------------------------------------------

def cartridge(m):
    """Its shell stands on z = 0, with the contacts below; its face is at y = 0."""
    top, half = 2.45, 5.0
    shell = [(-half, 0), (half, 0), (half, top - 0.34), (half - 0.34, top), (-half + 0.34, top), (-half, top - 0.34)]
    label = prism('cut-label', rounded(-4.17, 0.5, 2.77, 2.02, 0.12), -0.5, 0.07, None, 0)
    number = prism('cut-number', rounded(3.02, 0.5, 4.38, 2.02, 0.12), -0.5, 0.1, None, 0)
    hold = prism('cut-hold', [(-1.2, top + 0.1), (1.2, top + 0.1), (0.95, top - 0.13), (-0.95, top - 0.13)], -0.5, 0.55, None, 0)
    prism('shell', shell, 0, 1.4, m['shell'], 0.07, cuts=(label, number, hold))
    prism('sticker', rounded(-4.1, 0.57, 2.7, 1.95, 0.08), 0.035, 0.08, m['label'], 0.008)
    # What is printed on the sticker, clear of the words: a rule along the top and the bottom.
    box('rule', (-4.1, 0.03, 1.83), (2.7, 0.07, 1.95), m['print'], 0)
    box('rule', (-4.1, 0.03, 0.57), (2.7, 0.07, 0.63), m['print'], 0)
    prism('window', rounded(3.09, 0.57, 4.31, 1.95, 0.08), 0.06, 0.12, m['glass'], 0.01)
    # Ridges to grip it by, at either end.
    for x0, x1 in ((-4.86, -4.36), (4.56, 4.86)):
        for k in range(7):
            z = 0.5 + k * 0.235
            box('ridge', (x0, -0.06, z), (x1, 0.1, z + 0.12), m['shell'], 0.035)
    # The board's edge and its gold contacts, between two guards.
    box('board', (-4.1, 0.55, -0.42), (4.1, 0.7, 0.3), m['board'], 0.01)
    for k in range(20):
        x = -3.9 + k * 0.4
        box('contact', (x, 0.52, -0.38), (x + 0.24, 0.6, 0.2), m['gold'], 0.01)
    for x0, x1 in ((-4.75, -4.3), (4.3, 4.75)):
        box('guard', (x0, 0.25, -0.45), (x1, 1.0, 0.2), m['shell'], 0.06)


def bay(m):
    """One bay of the rack: a frame as tall as the picture, so that six of them stack."""
    half, span = WIDE / 2, TALL / math.cos(TILT)
    mid = (MIDDLE['bay'] - 1.5 * math.sin(TILT)) / math.cos(TILT)  # the frame's face is at y = 1.5
    low, high = mid - span / 2, mid + span / 2
    hollow = prism('cut-hollow', rounded(-5.2, low + 0.26, 5.2, high - 0.26, 0.16), 0, 3.1, None, 0)
    box('frame', (-half, 1.5, low + 0.012), (half, 3.6, high - 0.012), m['rack'], 0.04, cuts=(hollow,))
    # The socket at the back, and the guides either side.
    box('socket', (-4.4, 2.5, low + 0.2), (4.4, 3.2, low + 0.72), m['dark'], 0.05)
    box('mouth', (-4.1, 2.46, low + 0.36), (4.1, 2.8, low + 0.54), m['black'], 0)
    for side in (-1, 1):
        x = side * 5.06
        box('guide', (x - 0.1, 1.9, low + 0.2), (x + 0.1, 3.2, high - 0.2), m['dark'], 0.03)
        for z in (mid - 1.2, mid + 1.2):
            screw(side * 5.5, z, 1.5, 0.15, m['steel'], m['black'])


def deck(m):
    """Its top is at z = 0, with the slot where the cartridge comes down (y from 0 to 1.4)."""
    half = 5.7
    slot = prism('cut-slot', [(x, y - 0.15) for x, y in rounded(-5.14, 0, 5.14, 1.7, 0.14)], -1.6, 0.5, None, 0, level=True)
    panel = prism('cut-panel', rounded(-5.35, -1.98, 5.35, -0.32, 0.14), -2, -1.08, None, 0)
    box('body', (-half, -1.2, -2.3), (half, 3.2, 0), m['deck'], 0.11, cuts=(slot, panel))
    # The dark inside the slot, below its lip.
    box('inside', (-5.13, 1.3, -1.58), (5.13, 1.54, -0.16), m['black'], 0)
    # The front: a lamp, a run of vents, and the button that lets the cartridge go.
    disc('bezel', -4.75, -1.15, 0.3, -1.16, -1.0, m['dark'], 0.03)
    disc('lamp', -4.75, -1.15, 0.2, -1.22, -1.0, m['lamp'], 0.06)
    for k in range(17):
        x = -2.2 + k * 0.28
        prism('vent', [(x, -1.7), (x + 0.12, -1.7), (x + 0.3, -0.6), (x + 0.18, -0.6)], -1.1, -1.0, m['black'], 0)
    box('button', (3.3, -1.3, -1.6), (4.95, -1.0, -0.72), m['button'], 0.08)
    box('arrow', (3.86, -1.306, -1.36), (4.39, -1.25, -1.28), m['print'], 0)
    prism('arrow', [(3.86, -1.2), (4.39, -1.2), (4.125, -0.94)], -1.306, -1.25, m['print'], 0)
    for x in (-5.2, 5.2):
        box('foot', (x - 0.35, -0.9, -2.46), (x + 0.35, 0.2, -2.25), m['black'], 0.04)


# --- The studio ------------------------------------------------------------------------------

def lamp(name, at, target, size, power, colour):
    data = bpy.data.lights.new(name, 'AREA')
    data.shape, data.size, data.size_y = 'RECTANGLE', *size
    data.energy, data.color = power, rgb(colour)[:3]
    obj = bpy.data.objects.new(name, data)
    obj.location = at
    obj.rotation_euler = (Vector(target) - Vector(at)).to_track_quat('-Z', 'Y').to_euler()
    bpy.context.collection.objects.link(obj)


def studio(what):
    scene = bpy.context.scene
    middle = MIDDLE[what]
    forward = Vector((0, math.cos(TILT), -math.sin(TILT)))
    up = Vector((0, math.sin(TILT), math.cos(TILT)))
    data = bpy.data.cameras.new('camera')
    data.type, data.ortho_scale = 'ORTHO', WIDE
    camera = bpy.data.objects.new('camera', data)
    camera.location = up * middle - forward * 20
    camera.rotation_euler = (math.pi / 2 - TILT, 0, 0)
    bpy.context.collection.objects.link(camera)
    scene.camera = camera

    eye = tuple(up * middle)
    # A wide soft light above and to the left, the screen's green along the right, pink from below.
    lamp('key', (-6, -9, 10), eye, (9, 4), 2100, '#f6fff9')
    lamp('fill', (3, -14, 3), eye, (14, 6), 1050, '#f0faf4')
    lamp('green', (11, -1.5, 3), eye, (1.5, 7), 420, '#39ff7a')
    lamp('pink', (-11, -3, -3), eye, (1.5, 6), 380, '#ff3ec9')
    world = bpy.data.worlds.new('room')
    scene.world = world
    background = next(n for n in world.node_tree.nodes if n.type == 'BACKGROUND')
    background.inputs['Color'].default_value = rgb('#31463c')
    background.inputs['Strength'].default_value = 0.5

    render = scene.render
    render.engine = 'CYCLES'
    render.resolution_x, render.resolution_y = round(WIDE * PIXELS), round(TALL * PIXELS)
    render.resolution_percentage = 100
    render.film_transparent = True
    render.image_settings.file_format, render.image_settings.color_mode = 'WEBP', 'RGBA'
    render.image_settings.quality = 88
    scene.cycles.samples = 384
    scene.cycles.use_denoising = True
    scene.cycles.seed = 1999
    scene.view_settings.view_transform = 'Standard'


def main():
    args = sys.argv[sys.argv.index('--') + 1:]
    for what, make in (('cart', cartridge), ('bay', bay), ('deck', deck)):
        bpy.ops.wm.read_factory_settings(use_empty=True)
        make({
            'shell': material('shell', '#4b5650', 0.5, grain=0.35, grain_size=26),
            'rack': material('rack', '#27302c', 0.5, metal=0.4, grain=0.2, grain_size=30),
            'deck': material('deck', '#39433e', 0.48, grain=0.3, grain_size=24),
            'dark': material('dark', '#151b18', 0.5, grain=0.15),
            'black': material('black', '#040605', 0.7),
            'button': material('button', '#5f6d66', 0.42, grain=0.2),
            'label': material('label', '#ffb000', 0.6, grain=0.1, grain_size=60, glow=('#ffa000', 0.22)),
            'print': material('print', '#7a4d00', 0.6),
            'glass': material('glass', '#050a07', 0.12, coat=1),
            'board': material('board', '#0c3d24', 0.4, coat=0.5),
            'gold': material('gold', '#f0c050', 0.3, metal=0.8, glow=('#e0a030', 0.3)),
            'steel': material('steel', '#9aa5a0', 0.35, metal=1),
            'lamp': material('lamp', '#0d3a1f', 0.15, coat=1),
        })
        studio(what)
        bpy.context.scene.render.filepath = f'{args[0]}/{what}.webp'
        if len(args) > 1:
            bpy.ops.wm.save_as_mainfile(filepath=args[1].replace('.blend', f'-{what}.blend'))
        bpy.ops.render.render(write_still=True)


main()

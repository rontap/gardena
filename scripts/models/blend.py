"""Runs inside Blender: makes the .glb files, reads them back, draws the sheet cells. Started by build.py.

blender --background --factory-startup --python blend.py -- <out_dir> <cells_dir or -> <report.json> <name>...
"""
import json
import math
import os
import sys
import tempfile

import bpy
from mathutils import Matrix, Vector

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import RGB, TILE, flip, rim, rnd, write_png  # noqa: E402
from models import MODELS  # noqa: E402
from moving import Machine  # noqa: E402

EYE = 1.6
AWAY = 2


def empty():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    return bpy.context.scene


def material(m, png):
    mat = bpy.data.materials.new(m.name)
    mat.use_backface_culling = True
    mat.use_nodes = True
    t = mat.node_tree
    bsdf = next(n for n in t.nodes if n.type == 'BSDF_PRINCIPLED')
    bsdf.inputs['Roughness'].default_value = 1
    bsdf.inputs['Metallic'].default_value = 0
    tex = t.nodes.new('ShaderNodeTexImage')
    tex.image = bpy.data.images.load(png)
    tex.image.name = m.name
    tex.image.pack()
    tex.interpolation = 'Closest'
    tex.extension = 'EXTEND'
    t.links.new(tex.outputs['Color'], bsdf.inputs['Base Color'])
    if m.cut:  # the exporter reads Round as a cut-out at 0.5
        cut = t.nodes.new('ShaderNodeMath')
        cut.operation = 'ROUND'
        t.links.new(tex.outputs['Alpha'], cut.inputs[0])
        t.links.new(cut.outputs[0], bsdf.inputs['Alpha'])
    return mat


def export(m, path):
    empty()
    img, at = m.atlas()
    h, w = img.shape[:2]
    with tempfile.TemporaryDirectory() as tmp:
        png = os.path.join(tmp, 'texture.png')
        write_png(png, img)
        mat = material(m, png)
        for node, faces in m.nodes.items():
            verts, polys, uvs, normals = [], [], [], []
            hub = flip(m.pivots.get(node, (0, 0, 0)))
            for pts, region, uv, n in faces:
                polys.append(range(len(verts), len(verts) + len(pts)))
                verts += [tuple((p - hub) / TILE) for p in pts]
                x, y = at[region]
                uvs += [((x + a) / w, 1 - (y + b) / h) for a, b in uv]
                normals += [tuple(n)] * len(pts)
            mesh = bpy.data.meshes.new(node)
            mesh.from_pydata(verts, [], polys)
            mesh.uv_layers.new(name='uv').data.foreach_set('uv', [c for q in uvs for c in q])
            mesh.materials.append(mat)
            mesh.normals_split_custom_set(normals)
            o = bpy.data.objects.new(node, mesh)
            o.location = hub / TILE
            bpy.context.scene.collection.objects.link(o)
        bpy.ops.export_scene.gltf(
            filepath=path, export_format='GLB', export_yup=True, export_image_format='AUTO',
            export_materials='EXPORT', export_vertex_color='NONE', export_normals=True, export_texcoords=True,
            export_tangents=False, export_animations=False, export_skins=False, export_morph=False,
            export_cameras=False, export_lights=False, export_extras=False)


def check(m, path):
    """Reads the file back into an empty scene and compares it with the model."""
    empty()
    bpy.ops.import_scene.gltf(filepath=path)
    obs = {o.name: o for o in bpy.data.objects}
    assert set(obs) == set(m.nodes), (path, sorted(obs), sorted(m.nodes))
    img = next(i for i in bpy.data.images if i.type == 'IMAGE' and i.size[0])
    out = {'texture': list(img.size), 'packed': bool(img.packed_file), 'bytes': os.path.getsize(path), 'nodes': {}}
    fw, fd = m.footprint
    for name in m.nodes:
        o = obs[name]
        hub = Vector(flip(m.pivots.get(name, (0, 0, 0))) / TILE)
        assert o.parent is None and (o.matrix_world.translation - hub).length < 1e-6 and o.matrix_world.to_3x3() == Matrix.Identity(3), (name, o.matrix_world)
        o.data.calc_loop_triangles()
        lo = [round(min(v.co[a] for v in o.data.vertices) + hub[a], 3) for a in range(3)]
        hi = [round(max(v.co[a] for v in o.data.vertices) + hub[a], 3) for a in range(3)]
        west, north = (fw / 2, fd / 2) if m.centre else (0, 0)
        at = lambda v: v.co + hub + Vector((west, -north, 0))
        out_by = lambda v: max(-at(v).x, at(v).x - fw, at(v).y, -fd - at(v).y)
        if m.name.startswith('crop-'):  # leaves reach a little over the next tile, stems a little into the soil
            inside = lo[2] >= -.1 and all(out_by(v) <= (.08 if v.co.z > .3 else 0) for v in o.data.vertices)
        elif m.name.endswith('-tree'):  # a crown reaches over the next tile above the gardener's head
            inside = lo[2] >= -.1 and all(out_by(v) <= (.451 if v.co.z > 1.8 else 0) for v in o.data.vertices)
        else:
            inside = lo[2] >= -m.sunk and all(out_by(v) <= 1e-6 for v in o.data.vertices)
        out['nodes'][name] = {'min': lo, 'max': hi, 'triangles': len(o.data.loop_triangles), 'inside': inside}
    return out


def flat(name, c):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = next(n for n in mat.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    lin = [(v / 255 / 12.92 if v / 255 <= .04045 else ((v / 255 + .055) / 1.055) ** 2.4) for v in RGB[c]]
    bsdf.inputs['Base Color'].default_value = (*lin, 1)
    bsdf.inputs['Roughness'].default_value = 1
    return mat


def ground(x0, y0, x1, y1, z, mat):
    me = bpy.data.meshes.new('ground')
    me.from_pydata([(x0, y0, z), (x1, y0, z), (x1, y1, z), (x0, y1, z)], [], [(0, 1, 2, 3)])
    me.materials.append(mat)
    o = bpy.data.objects.new('ground', me)
    bpy.context.scene.collection.objects.link(o)
    return o


def cells(m, out):
    """One PNG per node and view, drawn from the imported file. Continues in the scene check left."""
    s = bpy.context.scene
    s.render.engine = 'BLENDER_EEVEE'
    s.eevee.taa_render_samples = 16
    s.view_settings.view_transform = 'Standard'
    s.world = bpy.data.worlds.new('sky')
    s.world.use_nodes = True
    sky = next(n for n in s.world.node_tree.nodes if n.type == 'BACKGROUND')
    sky.inputs['Color'].default_value = (.62, .74, .86, 1)
    sky.inputs['Strength'].default_value = .75
    sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN'))
    sun.data.energy = 2.4
    sun.rotation_euler = (math.radians(42), 0, math.radians(-38))
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
    for o in (sun, cam):
        s.collection.objects.link(o)
    s.camera = cam
    fw, fd = m.footprint
    crop = m.name.startswith('crop-')
    ground(-30, -30, 30, 30, -.004, flat('land', 'g' if not crop else 'd'))
    ground(0, -fd, fw, 0, -.002, flat('tile', 'G' if not crop else 'D'))
    nodes = {n: bpy.data.objects[n] for n in m.nodes}
    if m.centre:
        for o in nodes.values():
            o.location = (fw / 2, -fd / 2, 0)
    bpy.context.view_layer.update()
    tall = max(max(v.co.z + o.location.z for v in o.data.vertices) for o in nodes.values()) + .15
    k = 4 if max(fw, fd, tall) < 2.2 else 2
    mid = Vector((fw / 2, -fd / 2, 0))

    def shot(node, view):
        s.render.filepath = os.path.join(out, f'{m.name}.{node}.{view}.png')
        bpy.ops.render.render(write_still=True)

    def look(at, target):
        cam.location = at
        cam.rotation_euler = (Vector(target) - Vector(at)).to_track_quat('-Z', 'Y').to_euler()

    for name, o in nodes.items():
        for q in nodes.values():
            q.hide_render = q is not o
        cam.data.type = 'ORTHO'
        cam.data.sensor_fit = 'AUTO'  # the perspective views of the node before left it on height
        for view, d in (('south', (0, -1)), ('east', (1, 0)), ('north', (0, 1)), ('west', (-1, 0))):
            wide = (fw if d[0] == 0 else fd) + 2 * rim(m.name)
            s.render.resolution_x = round(wide * TILE * k)
            s.render.resolution_y = round(tall * TILE * k)
            cam.data.ortho_scale = max(wide, tall)
            look((mid.x + d[0] * 20, mid.y + d[1] * 20, tall / 2), (mid.x, mid.y, tall / 2))
            shot(name, view)
        s.render.resolution_x, s.render.resolution_y = (round((c + 2 * rim(m.name)) * TILE * k) for c in (fw, fd))
        cam.data.ortho_scale = max(fw, fd) + 2 * rim(m.name)
        cam.location, cam.rotation_euler = (mid.x, mid.y, 20), (0, 0, 0)
        shot(name, 'above')
        cam.data.type = 'PERSP'
        cam.data.sensor_fit = 'VERTICAL'
        s.render.resolution_x, s.render.resolution_y = 520, 400
        top = max(v.co.z + o.location.z for v in o.data.vertices)
        cam.data.angle = math.radians(48 if top < 1.6 else 80)
        look((mid.x - .35, -fd - AWAY, EYE), (mid.x, mid.y, max(top / 2, EYE - 1.1 if top < 1.6 else 0)))
        shot(name, 'eye')
        if fd == 1 and fw == 1 or 'tree' in m.name:
            more = []
            for x in range(-4, 5):
                for y in range(-6, 2):
                    if (x, y) != (0, 0):
                        c = bpy.data.objects.new('more', o.data)
                        turn = Matrix.Rotation(math.pi / 2 * int(rnd(x, y) * 4), 4, 'Z') if crop else Matrix()
                        c.matrix_world = Matrix.Translation((x * fw, y * -fd, 0)) @ Matrix.Translation(mid) @ turn @ Matrix.Translation(-mid) @ o.matrix_world
                        s.collection.objects.link(c)
                        more.append(c)
            cam.data.sensor_fit = 'VERTICAL'
            look((mid.x - .35, -fd * 2 - 1, EYE), (mid.x, -fd * 2 + 3, .55 if fd == 1 else 1.6))
            shot(name, 'field')
            for c in more:
                bpy.data.objects.remove(c)


def machine(m, path, sheets):
    """The same three steps for a machine with a clip, and the frames of its loop."""
    import motion
    motion.export(m, path, empty, material)
    facts, joined = motion.check(m, path, empty)
    if sheets != '-':
        motion.swap(joined)
        cells(m, sheets)
        if m.frames:
            motion.frames(m, path, sheets, empty, flat, ground)
    return facts


def main():
    out, sheets, report, *names = sys.argv[sys.argv.index('--') + 1:]
    result = {}
    for name in names:
        m = MODELS[name]()
        path = os.path.join(out, name + '.glb')
        if isinstance(m, Machine):
            result[name] = machine(m, path, sheets)
            continue
        export(m, path)
        result[name] = check(m, path)
        if sheets != '-':
            cells(m, sheets)
    with open(report, 'w') as f:
        json.dump(result, f)


main()

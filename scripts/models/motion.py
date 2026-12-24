"""The Blender side of moving.py: writes a Machine, reads it back, draws frames of its clip. Used by blend.py."""
import math
import os
import tempfile

import bpy
from mathutils import Matrix, Vector

from kit import TILE, write_png
from moving import FPS, read_clip, write_clip
from rig import REACH

EYE = 1.6


def unlit(mat):
    """A second material for the parts that glow; write_clip gives it the same texture, unlit."""
    glow = mat.copy()
    glow.name = mat.name + '-glow'
    t = glow.node_tree
    tex = next(n for n in t.nodes if n.type == 'TEX_IMAGE')
    out = next(n for n in t.nodes if n.type == 'OUTPUT_MATERIAL')
    shine = t.nodes.new('ShaderNodeEmission')
    t.links.new(tex.outputs['Color'], shine.inputs['Color'])
    t.links.new(shine.outputs[0], out.inputs['Surface'])
    return glow


def export(m, path, empty, material):
    empty()
    img, at = m.atlas()
    h, w = img.shape[:2]

    def add(name, faces, pivot, mat, parent=None):
        data = None
        if faces:
            verts, polys, uvs, normals = [], [], [], []
            for pts, region, uv, n in faces:
                polys.append(range(len(verts), len(verts) + len(pts)))
                verts += [((p[0] - pivot[0]) / TILE, (p[1] + pivot[1]) / TILE, (p[2] - pivot[2]) / TILE) for p in pts]
                x, y = at[region]
                uvs += [((x + a) / w, 1 - (y + b) / h) for a, b in uv]
                normals += [tuple(n)] * len(pts)
            data = bpy.data.meshes.new(name)
            data.from_pydata(verts, [], polys)
            data.uv_layers.new(name='uv').data.foreach_set('uv', [c for q in uvs for c in q])
            data.materials.append(mat)
            data.normals_split_custom_set(normals)
        o = bpy.data.objects.new(name, data)
        o.parent = parent
        bpy.context.scene.collection.objects.link(o)
        return o

    with tempfile.TemporaryDirectory() as tmp:
        png = os.path.join(tmp, 'texture.png')
        write_png(png, img)
        mat = material(m, png)
        glow = unlit(mat) if any(p.glow for p in m.parts.values()) else None
        for name, pivot in m.rest.items():
            add(name, m.nodes[name], pivot, mat).location = (pivot[0] / TILE, -pivot[1] / TILE, pivot[2] / TILE)
        root = add(m.clip, [], (0, 0, 0), None)
        obs = {}
        for name, p in m.parts.items():
            o = obs[name] = add(name, p.faces, p.at, glow if p.glow else mat, obs[p.under.name] if p.under else root)
            pos, r, s = m.local(p, 0)
            o.matrix_basis = Matrix.LocRotScale(Vector(pos / TILE), Matrix(r.tolist()), Vector(s))
        for name, (pos, under) in m.fx.items():
            base = pos - (under.at if under else 0)
            add(name, [], (0, 0, 0), None, obs[under.name] if under else root).location = (base[0] / TILE, -base[1] / TILE, base[2] / TILE)
        bpy.ops.export_scene.gltf(
            filepath=path, export_format='GLB', export_yup=True, export_image_format='AUTO',
            export_materials='EXPORT', export_vertex_color='NONE', export_normals=True, export_texcoords=True,
            export_tangents=False, export_animations=False, export_skins=False, export_morph=False,
            export_cameras=False, export_lights=False, export_extras=False)
    if m.frames:
        write_clip(path, m.clip, m.tracks())


def merged(name, root):
    """The parts under root as they stand on this frame, as one mesh in the scene."""
    dg = bpy.context.evaluated_depsgraph_get()
    verts, polys, uvs, mats, slots = [], [], [], [], []
    for o in (root, *root.children_recursive):
        if o.type != 'MESH':
            continue
        w = o.evaluated_get(dg).matrix_world.copy()
        if abs(w.determinant()) < 1e-4:
            continue
        base = len(verts)
        verts += [w @ v.co for v in o.data.vertices]
        uv = o.data.uv_layers[0].data
        for p in o.data.polygons:
            polys.append([base + v for v in p.vertices])
            uvs += [tuple(uv[k].uv) for k in p.loop_indices]
            if o.data.materials[0] not in mats:
                mats.append(o.data.materials[0])
            slots.append(mats.index(o.data.materials[0]))
    data = bpy.data.meshes.new(name)
    data.from_pydata(verts, [], polys)
    data.uv_layers.new(name='uv').data.foreach_set('uv', [c for q in uvs for c in q])
    for mat in mats:
        data.materials.append(mat)
    data.polygons.foreach_set('material_index', slots)
    return data


def check(m, path, empty):
    """Reads the file back and compares it with the machine. Leaves each root node as one mesh in the scene."""
    empty()
    s = bpy.context.scene
    s.render.fps = FPS
    bpy.ops.import_scene.gltf(filepath=path)
    obs = {o.name: o for o in bpy.data.objects}
    names = {*m.rest, m.clip, *m.parts, *m.fx}
    assert set(obs) == names, (path, sorted(set(obs) ^ names))
    img = next(i for i in bpy.data.images if i.type == 'IMAGE' and i.size[0])
    out = {'texture': list(img.size), 'packed': bool(img.packed_file), 'bytes': os.path.getsize(path), 'nodes': {}}
    if m.frames:
        name, seconds, moving, gap = read_clip(path)
        assert name == m.clip and gap == 0 and abs(seconds - m.frames / FPS) < 1e-3, (path, name, seconds, gap)
        out['clip'] = {'name': name, 'seconds': seconds, 'moving': moving, 'gap': gap}
    s.frame_set(m.still)
    bpy.context.view_layer.update()
    root = lambda o: root(o.parent) if o.parent else o
    fw, fd = m.footprint
    joined = {}
    for node in (*m.rest, m.clip):
        joined[node] = merged(node, obs[node])
        tris = 0
        for o in obs.values():
            if o.type == 'MESH' and root(o) is obs[node]:
                o.data.calc_loop_triangles()
                tris += len(o.data.loop_triangles)
        if node == m.clip and m.frames:
            lo, hi = m.reach()
        else:
            v = [p.co for p in joined[node].vertices]
            lo = [round(min(c), 3) for c in ([p.x for p in v], [-p.y for p in v], [p.z for p in v])]
            hi = [round(max(c), 3) for c in ([p.x for p in v], [-p.y for p in v], [p.z for p in v])]
        inside = min(lo) >= 0 and hi[0] <= fw and hi[1] <= fd
        if m.centre:  # a vehicle, whose tow hitch reaches a little further
            inside = lo[2] >= 0 and max(-lo[0], hi[0]) <= fw / 2 + REACH and max(-lo[1], hi[1]) <= fd / 2
        out['nodes'][node] = {'min': lo, 'max': hi, 'triangles': tris, 'inside': inside}
    return out, joined


def swap(joined):
    """Puts the merged meshes in place of the imported nodes, for the still sheet."""
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o)
    for name, data in joined.items():
        bpy.context.scene.collection.objects.link(bpy.data.objects.new(name, data))


def stage(m, flat, ground):
    """The light, land and camera of the still sheet."""
    s = bpy.context.scene
    s.render.engine = 'BLENDER_EEVEE'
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
    ground(-300, -300, 300, 300, -.004, flat('land', 'g'))
    ground(0, -m.footprint[1], m.footprint[0], 0, -.002, flat('tile', 'G'))
    return cam


def frames(m, path, out, empty, flat, ground):
    """The clip from the file: every frame at eye height from m.away tiles, then 16 of them as dark shapes."""
    empty()
    s = bpy.context.scene
    s.render.fps = FPS
    bpy.ops.import_scene.gltf(filepath=path)
    for n in m.rest:
        bpy.data.objects[n].hide_render = True
    cam = stage(m, flat, ground)
    fw, fd = m.footprint
    cam.data.type = 'PERSP'
    cam.data.sensor_fit = 'VERTICAL'
    away = m.away
    top = min(1.15 * away, m.reach()[1][2]) + .15 * (away - 2)
    at = Vector((fw / 2 - .8, -fd - away, EYE))
    wide, tall = (560, 560) if fw == 1 else (760, 560)
    high, low = math.atan2(top + .1 - EYE, away + fd / 2), math.atan2(-EYE, away - .1)
    across = 2 * math.atan2(fw / 2 + .45, away + .3)
    cam.data.angle = max(high - low, 2 * math.atan(math.tan(across / 2) * tall / wide))
    cam.location = at
    cam.rotation_euler = (math.pi / 2 + (high + low) / 2, 0, -math.atan2(.8, away + fd / 2))
    s.render.resolution_x, s.render.resolution_y = wide, tall
    s.eevee.taa_render_samples = 8

    def shot(f, kind):
        s.frame_set(f)
        s.render.filepath = os.path.join(out, f'{m.name}.{kind}.{f:03}.png')
        bpy.ops.render.render(write_still=True)

    for f in range(m.frames):
        shot(f, 'loop')
    dark = bpy.data.materials.new('dark')
    dark.use_nodes = True
    t = dark.node_tree
    e = t.nodes.new('ShaderNodeEmission')
    e.inputs[0].default_value = (0, 0, 0, 1)
    t.links.new(e.outputs[0], next(n for n in t.nodes if n.type == 'OUTPUT_MATERIAL').inputs['Surface'])
    for o in bpy.data.objects:
        if o.name.startswith('ground'):
            o.hide_render = True
        elif o.type == 'MESH':
            for slot in o.material_slots:
                slot.material = dark
    for k in range(16):
        shot(round(k * m.frames / 16), 'dark')

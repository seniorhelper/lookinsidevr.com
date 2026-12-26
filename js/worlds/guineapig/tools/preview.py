# Quick Blender (Eevee) pictures of a cavy model file, to judge shape and coat without starting the ride. Test tool, not published.
#   bash blender.sh preview.py <model.bin> <outDir> <hair.png> [jaw degrees]
import bpy, sys, os, math, numpy as np; from mathutils import Vector, Matrix
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import cavybin
A = sys.argv[sys.argv.index('--') + 1:]; h, d = cavybin.read(A[0]); out = A[1]; os.makedirs(out, exist_ok=True); jaw = float(A[3]) if len(A) > 3 else 0
bpy.ops.wm.read_factory_settings(use_empty=True); P = d['P'].copy(); k = d['M'][:, 0]
if jaw:
    j = next(i for i, b in enumerate(h['bones']) if b['n'] == 'jaw'); w = ((d['SI'] == j) * d['SW']).sum(1) / 255.0; c = np.array(h['bones'][j]['v']); a = math.radians(jaw); q = P - c; y, z = q[:, 1] * math.cos(a) - q[:, 2] * math.sin(a), q[:, 1] * math.sin(a) + q[:, 2] * math.cos(a); P = P + (np.stack([q[:, 0], y, z], 1) + c - P) * w[:, None]
B = np.stack([P[:, 0], -P[:, 2], P[:, 1]], 1); me = bpy.data.meshes.new('m'); me.from_pydata(B.tolist(), [], d['I'].tolist()); N = np.stack([d['N'][:, 0], -d['N'][:, 2], d['N'][:, 1]], 1); me.polygons.foreach_set('use_smooth', [True] * len(me.polygons)); me.normals_split_custom_set_from_vertices(N.tolist())
uv = me.uv_layers.new(name='uv'); li = np.zeros(len(me.loops), int); me.loops.foreach_get('vertex_index', li); uv.data.foreach_set('uv', np.stack([d['U'][li, 0], 1 - d['U'][li, 1]], 1).ravel())
ish = (k == 20) | ((k < 12)); wh = d['M'][:, 2] / 255.0; rnd = d['M'][:, 1] / 255.0; q = (rnd * 7.7) % 1; w = np.clip((wh + (q - .5) * .5 - .22) / .56, 0, 1); w = w * w * (3 - 2 * w); lin = (d['C'][:, :3] / 255.0) ** 2.2; bare = np.clip(np.where(k < 12, k / 12.0, 0) + d['M'][:, 3] / 255.0, 0, 1)
col = np.array([.0104, .0101, .0103]) * (1 - w[:, None]) + np.array([.47, .41, .335]) * w[:, None]; col = np.where(ish[:, None], col * (1 - bare[:, None]) + lin * bare[:, None], lin) * (0.35 + 0.65 * d['C'][:, 3:4] / 255.0); col = np.where((k == 80)[:, None], .004, col)
ca = me.color_attributes.new('col', 'FLOAT_COLOR', 'POINT'); ca.data.foreach_set('color', np.concatenate([col, np.ones((len(col), 1))], 1).ravel())
def mat(name, rough, hair=False):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']; b.inputs['Roughness'].default_value = rough; a = nt.nodes.new('ShaderNodeAttribute'); a.attribute_name = 'col'
    if hair:
        t = nt.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(os.path.abspath(A[2]), check_existing=True); t.image.colorspace_settings.name = 'Non-Color'; s = nt.nodes.new('ShaderNodeSeparateColor'); nt.links.new(t.outputs[0], s.inputs[0]); mr = nt.nodes.new('ShaderNodeMath'); mr.operation = 'GREATER_THAN'; mr.inputs[1].default_value = .4; nt.links.new(s.outputs[0], mr.inputs[0]); nt.links.new(mr.outputs[0], b.inputs['Alpha'])
        mx = nt.nodes.new('ShaderNodeVectorMath'); mx.operation = 'SCALE'; ma = nt.nodes.new('ShaderNodeMath'); ma.operation = 'MULTIPLY_ADD'; ma.inputs[1].default_value = 1.2; ma.inputs[2].default_value = .3; nt.links.new(s.outputs[1], ma.inputs[0]); nt.links.new(ma.outputs[0], mx.inputs['Scale']); nt.links.new(a.outputs['Color'], mx.inputs[0]); nt.links.new(mx.outputs[0], b.inputs['Base Color']); b.inputs['Specular IOR Level'].default_value = .15
    else: nt.links.new(a.outputs['Color'], b.inputs['Base Color'])
    return m
for m in [mat('skin', .6), mat('hair', .42, True), mat('eye', .05), mat('wet', .3)]: me.materials.append(m)
fk = k[d['I'][:, 0]]; me.polygons.foreach_set('material_index', np.where(fk == 20, 1, np.where(fk == 80, 2, np.where(fk == 52, 3, 0))).tolist()); me.update(); ob = bpy.data.objects.new('m', me); S = bpy.context.scene; S.collection.objects.link(ob)
wd = bpy.data.worlds.new('w'); S.world = wd; wd.use_nodes = True; wd.node_tree.nodes['Background'].inputs[0].default_value = (.8, .77, .72, 1); wd.node_tree.nodes['Background'].inputs[1].default_value = .7
for r, e, sz in [((-1.6, -.9, 1.5), 40, 1.2), ((1, 1.2, 1.6), 30, 1)]: l = bpy.data.lights.new('l', 'AREA'); l.energy = e; l.size = sz; o = bpy.data.objects.new('l', l); o.location = r; o.rotation_euler = (Vector((0, 0, .25)) - Vector(r)).to_track_quat('-Z', 'Y').to_euler(); S.collection.objects.link(o)
bpy.ops.mesh.primitive_plane_add(size=6, location=(0, 0, -.005)); pm = bpy.data.materials.new('p'); pm.use_nodes = True; pm.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (.35, .27, .2, 1); bpy.context.object.data.materials.append(pm)
cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); S.collection.objects.link(cam); S.camera = cam; cam.data.angle = math.radians(26); S.render.engine = 'BLENDER_EEVEE_NEXT'; S.eevee.taa_render_samples = 24; S.render.resolution_x = S.render.resolution_y = 720; S.view_settings.view_transform = 'Standard'; S.view_settings.exposure = .6
# name, azimuth (0 = front, + = his left side), elevation, distance, look-at (model units)
V = [('front', 0, 6, 1.15, (0, .25, .36)), ('tq', 38, 12, 1.2, (0, .25, .32)), ('tqR', -40, 12, 1.2, (0, .25, .32)), ('top', 0, 58, 1.35, (0, .28, .28)), ('sideL', 90, 6, 2.5, (0, .23, 0)), ('sideR', -90, 22, 2.5, (0, .23, 0)), ('mouth', 12, -6, .62, (0, .2, .43)), ('head90', 90, 4, 1.1, (0, .25, .32))]
only = A[4].split(',') if len(A) > 4 else None
for n, az, el, D, at in V:
    if only and n not in only: continue
    a, e = math.radians(az), math.radians(el); t = Vector((at[0], -at[2], at[1])); cam.location = t + Vector((math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e))) * D; cam.rotation_euler = (t - cam.location).to_track_quat('-Z', 'Y').to_euler(); S.render.filepath = os.path.join(out, n + '.png'); bpy.ops.render.render(write_still=True)

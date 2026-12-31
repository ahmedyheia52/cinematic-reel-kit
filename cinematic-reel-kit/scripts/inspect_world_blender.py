"""Optional Blender inspection of CPU mesh exports (NOT the actual browser composite).
Run: blender -b --python scripts/inspect_world_blender.py -- EXPORT_DIR OUT_DIR tree_storm seed_grow
Approximate native material/lighting translations; no canvas textures, particles, typography or compositing.
Requires Blender and its bundled NumPy.
"""
import bpy, json, math, sys, numpy as np, pathlib
from mathutils import Matrix,Vector
folder=pathlib.Path(sys.argv[sys.argv.index('--')+1]);out=pathlib.Path(sys.argv[sys.argv.index('--')+2]);out.mkdir(exist_ok=True)
names=sys.argv[sys.argv.index('--')+3:]
def mat4(v):return Matrix(np.array(v).reshape((4,4),order='F').tolist())
def make_mat(k,m):
    mat=bpy.data.materials.new(k);mat.use_nodes=True;n=mat.node_tree.nodes;l=mat.node_tree.links;b=n.get('Principled BSDF')
    b.inputs['Base Color'].default_value=(*m['color'],1);b.inputs['Roughness'].default_value=m['roughness'];b.inputs['Metallic'].default_value=m['metalness']
    if m['basic']:
        b.inputs['Emission Color'].default_value=(*m['color'],1);b.inputs['Emission Strength'].default_value=1.1
        if m['vertexColors']:
            attr=n.new('ShaderNodeVertexColor');attr.layer_name='color';l.new(attr.outputs['Color'],b.inputs['Emission Color']);l.new(attr.outputs['Color'],b.inputs['Base Color'])

    else:
        tex=n.new('ShaderNodeTexNoise');tex.inputs['Scale'].default_value=20;tex.inputs['Detail'].default_value=4
        bump=n.new('ShaderNodeBump');bump.inputs['Strength'].default_value=min(.30,m['bump']*2);bump.inputs['Distance'].default_value=.075
        l.new(tex.outputs['Fac'],bump.inputs['Height']);l.new(bump.outputs['Normal'],b.inputs['Normal'])
        if m['vertexColors']:
            attr=n.new('ShaderNodeVertexColor');attr.layer_name='color';l.new(attr.outputs['Color'],b.inputs['Base Color'])
    if m.get('transparent') and m.get('opacity',1)<.999:
        out=n.get('Material Output');mix=n.new('ShaderNodeMixShader');transparent=n.new('ShaderNodeBsdfTransparent')
        mix.inputs[0].default_value=m['opacity'];l.new(transparent.outputs[0],mix.inputs[1]);l.new(b.outputs[0],mix.inputs[2]);l.new(mix.outputs[0],out.inputs['Surface'])
    return mat
def mesh(name,vs,polys,mat,colors=None):
    me=bpy.data.meshes.new(name);me.from_pydata(vs.tolist(),[],polys.tolist());me.update();me.materials.append(mat)
    me.polygons.foreach_set('use_smooth',np.ones(len(me.polygons),dtype=bool))
    if colors is not None:
        a=me.color_attributes.new(name='color',type='FLOAT_COLOR',domain='POINT');rgba=np.ones((len(colors),4),dtype=np.float32);rgba[:,:3]=colors;a.data.foreach_set('color',rgba.reshape(-1))
    return me
def render(name):
    bpy.ops.wm.read_factory_settings(use_empty=True);d=json.loads((folder/(name+'.json')).read_text());scene=bpy.context.scene
    ma={k:make_mat(k,m) for k,m in d['materials'].items()};cache={}
    for j,o in enumerate(d['objects']):
        geom=d['geos'][o['g']];verts=np.array(geom['p'],np.float32).reshape(-1,3);fs=np.array(geom['faces'] if geom['faces'] is not None else np.arange(len(verts)),np.int32)
        if geom['drawCount'] is not None:fs=fs[:geom['drawCount']]
        fs=fs.reshape(-1,3);cols=np.array(geom['colors'],np.float32).reshape(-1,3) if geom['colors'] is not None else None
        if 'instances' in o:
            ims=np.array(o['instances'],np.float32).reshape(-1,4,4).transpose((0,2,1));n=len(ims)
            # Thin leaves and small rocks share their meshes; merge all instances per batch for render.
            vs=np.einsum('nij,vj->nvi',ims[:,:3,:3],verts)+ims[:,:3,3,None].transpose(0,2,1)
            polys=fs[None,:,:]+np.arange(n)[:,None,None]*len(verts)
            me=mesh(str(j),vs.reshape(-1,3),polys.reshape(-1,3),ma[o['m']])
        else:
            key=(o['g'],o['m'])
            me=cache.get(key)
            if me is None:me=mesh(str(j),verts,fs,ma[o['m']],cols);cache[key]=me
        ob=bpy.data.objects.new(str(j),me);scene.collection.objects.link(ob);ob.matrix_world=mat4(o['matrix'])
        if o.get('sky'):
            ob.visible_shadow=False;ob.visible_diffuse=False;ob.visible_glossy=False;ob.visible_transmission=False;ob.visible_volume_scatter=False
    for li in d['lights']:
        if li['type'] not in ['DirectionalLight','PointLight'] or li['intensity']<=0:continue
        typ='SUN' if li['type']=='DirectionalLight' else 'POINT';da=bpy.data.lights.new(typ,typ);da.color=li['color'];da.energy=li['intensity']*.65 if typ=='SUN' else li['intensity']*14
        ob=bpy.data.objects.new(typ,da);scene.collection.objects.link(ob);ob.location=li['position']
        if typ=='SUN':ob.rotation_euler=(Vector(li.get('target',[0,0,0]))-ob.location).to_track_quat('-Z','Y').to_euler();da.angle=.12
        else:da.shadow_soft_size=.15
    da=bpy.data.cameras.new('portrait camera');cam=bpy.data.objects.new('camera',da);scene.collection.objects.link(cam);cam.matrix_world=mat4(d['camera']['matrix']);da.sensor_fit='VERTICAL';da.sensor_height=24;da.lens=12/math.tan(math.radians(d['camera']['fov'])/2);scene.camera=cam
    scene.world=bpy.data.worlds.new('sky');scene.world.use_nodes=True;bg=scene.world.node_tree.nodes.get('Background');bg.inputs[0].default_value=(*d['background'],1);bg.inputs[1].default_value=.65
    # Neutral ambient light approximates Three.js' room-environment PMREM.
    # Keep the authored dark sky on camera rays, not the ambient fill color.
    wn=scene.world.node_tree.nodes;wl=scene.world.node_tree.links;ambient=wn.new('ShaderNodeBackground');ambient.inputs[0].default_value=(.44,.47,.48,1);ambient.inputs[1].default_value=.65
    path=wn.new('ShaderNodeLightPath');mix=wn.new('ShaderNodeMixShader');wl.new(path.outputs['Is Camera Ray'],mix.inputs[0]);wl.new(ambient.outputs[0],mix.inputs[1]);wl.new(bg.outputs[0],mix.inputs[2]);wl.new(mix.outputs[0],wn.get('World Output').inputs['Surface'])
    scene.render.engine='CYCLES';scene.cycles.samples=32;scene.cycles.use_denoising=False;scene.cycles.max_bounces=4;scene.render.resolution_x=360;scene.render.resolution_y=640;scene.render.resolution_percentage=100
    scene.render.image_settings.file_format='JPEG';scene.render.image_settings.quality=94;scene.render.filepath=str(out/(name+'.jpg'));scene.render.threads_mode='FIXED';scene.render.threads=8
    scene.view_settings.view_transform='AgX';bpy.ops.render.render(write_still=True)
    print('SAVED',name,flush=True)
for n in names:render(n)

"""Use Blender in background mode to render both original GLB models as lightweight transparent assets."""
from pathlib import Path
from math import sin,cos
import bpy
from mathutils import Vector
root=Path(__file__).resolve().parents[2]
dst=root/'photo'
dst.mkdir(exist_ok=True)
for name,yaw,tilt in [('goat',.6,.11),('fir',.14,.08)]:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s=bpy.context.scene
    s.render.engine='CYCLES'
    s.cycles.samples=14
    s.cycles.use_denoising=True
    s.cycles.max_bounces=3
    s.render.film_transparent=True
    s.view_settings.view_transform='Khronos PBR Neutral'
    s.render.resolution_percentage=100
    s.render.image_settings.file_format='PNG'
    s.render.image_settings.color_mode='RGBA'
    s.render.image_settings.color_depth='8'
    s.render.image_settings.compression=75
    bpy.ops.import_scene.gltf(filepath=str(root/'winter'/'models'/(name+'.glb')))
    bpy.context.view_layer.update()
    graph=bpy.context.evaluated_depsgraph_get()
    verts=[]
    for o in s.objects:
        # Blender's glTF importer creates a tiny hidden display mesh for bones.
        if o.type!='MESH' or o.hide_render or len(o.data.vertices)<100:continue
        m=o.evaluated_get(graph)
        verts.extend(m.matrix_world@v.co for v in m.data.vertices)
    view=Vector((-sin(yaw)*cos(tilt),-cos(yaw)*cos(tilt),sin(tilt)))
    rot=(-view).to_track_quat('-Z','Y')
    projected=[rot.inverted()@v for v in verts]
    coords=[sorted(p[i] for p in projected) for i in range(3)]
    lo=Vector([v[0] for v in coords])
    hi=Vector([v[-1] for v in coords])
    middle=rot@((hi+lo)*.5)
    dx,dy,dz=hi-lo
    unit=max(dx,dy)
    bpy.ops.object.camera_add(location=middle+view*unit*4)
    cam=s.camera=bpy.context.object
    cam.rotation_euler=rot.to_euler()
    cam.data.type='ORTHO'
    cam.data.ortho_scale=unit*1.029
    cam.data.clip_start=.001
    cam.data.clip_end=unit*100
    resolution=1280 if name=='fir' else 1024
    s.render.resolution_x=round(resolution*dx/unit)
    s.render.resolution_y=round(resolution*dy/unit)
    s.world=bpy.data.worlds.new('Daylight')
    s.world.color=(.49,.55,.66)
    for offset,strength,hue,radius in [
        ((-1.6,2.4,2.5),157,(1,.90,.774),2.1),
        ((2,.8,1.9),68,(.78,.91,1),1.8),
        ((.8,1.9,-1.4),117,(1,.78,.51),1.3)]:
        loc=middle+rot@Vector(offset)*unit
        bpy.ops.object.light_add(type='AREA',location=loc)
        lamp=bpy.context.object
        lamp.rotation_euler=(middle-loc).to_track_quat('-Z','Y').to_euler()
        lamp.data.energy=strength*unit**2
        lamp.data.color=hue
        lamp.data.shape='DISK'
        lamp.data.size=radius*unit
    s.render.filepath=str(dst/(name+'.png'))
    bpy.ops.render.render(write_still=True)

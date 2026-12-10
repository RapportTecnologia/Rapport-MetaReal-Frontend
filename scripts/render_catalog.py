"""Gera maquetes do catálogo com Blender 4 em CPU. Rode na raiz do frontend.
blender -b -P scripts/render_catalog.py
"""
import bpy, math, random
from mathutils import Vector
from pathlib import Path
from math import sin, cos, pi
random.seed(28)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
def mat(name, rgb, rough=.65, metallic=0):
    m=bpy.data.materials.new(name)
    m.diffuse_color=(*rgb,1)
    m.use_nodes=True
    p=m.node_tree.nodes.get("Principled BSDF")
    p.inputs['Base Color'].default_value=(*rgb,1)
    p.inputs['Roughness'].default_value=rough
    p.inputs['Metallic'].default_value=metallic
    return m
stone=mat("Calcário claro",(.73,.65,.50))
white=mat("Concreto marfim",(.86,.82,.70))
wood=mat("Madeira",(.34,.17,.068))
darkwood=mat("Ripado",(.17,.085,.052))
glass=mat("Vidro e céu",(.11,.20,.20),.16,.48)
metal=mat("Esquadrias",(.035,.047,.044),.35,.35)
grass=mat("Grama",(.23,.34,.15))
leaves=[mat("Vegetação "+str(i),c) for i,c in enumerate([(.11,.26,.12),(.21,.36,.15),(.22,.31,.12),(.10,.22,.12),(.34,.42,.19)])]
water=mat("Água",(.095,.45,.45),.16,.34)
sky=bpy.data.worlds.new("Céu")
sky.use_nodes=True
sky.node_tree.nodes['Background'].inputs['Color'].default_value=(.72,.85,.91,1)
sky.node_tree.nodes['Background'].inputs['Strength'].default_value=.65
scene.world=sky
def cube(name, p, size, m):
    bpy.ops.mesh.primitive_cube_add(size=1, location=p)
    o=bpy.context.object; o.name=name; o.dimensions=size
    o.data.materials.append(m); return o
def rod(a,b,r,m):
    a,b=Vector(a),Vector(b); d=b-a
    bpy.ops.mesh.primitive_cone_add(vertices=9, radius1=r, radius2=r*.86, depth=d.length, location=(a+b)/2)
    o=bpy.context.object; o.rotation_euler=d.to_track_quat('Z','Y').to_euler(); o.data.materials.append(m); return o
def mesh(name,v,f,m):
    me=bpy.data.meshes.new(name); me.from_pydata(v,[],f); me.materials.append(m)
    ob=bpy.data.objects.new(name,me); bpy.context.collection.objects.link(ob)
def palm(x,y,h):
    top=Vector((x+.45,y+.15,h))
    rod((x,y,0),top,.20,wood)
    for k in range(12):
        a=k*2*pi/12+random.random()*.24
        forward=Vector((cos(a),sin(a),0)); side=Vector((-sin(a),cos(a),0))
        length=random.uniform(2.5,4.7); lift=random.uniform(1.0,2.2)
        v=[]; f=[]
        def point(t): return top+forward*length*t+Vector((0,0,lift*sin(pi*t)-.66*t*t))
        for j in range(20):
            t=j/20; p=point(t)
            half=.55*sin(pi*(t+.04))+.04
            for sign in [-1,1]:
                tip=p+side*sign*half+forward*.32+Vector((0,0,-half*.58))
                v.extend([p,point(t+.055),tip]); f.append(tuple(range(len(v)-3,len(v))))
        mesh('Folha de palmeira',v,f,random.choice(leaves))
def bush(x,y,h):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=1,location=(x,y,h*.5))
    o=bpy.context.object; o.scale=(h*.67,h*.58,h*.58); o.data.materials.append(random.choice(leaves))
cube("Jardim",(0,0,-.22),(320,320,.4),grass)
cube("Base",(-.7,-.3,.02),(16.2,9.7,.24),stone)
cube("Térreo",(-.7,.45,1.67),(15,7.5,3.12),white)
def windowwall(x0,x1,y,z,h):
    cube("Panorama",((x0+x1)/2,y,z),(x1-x0,.15,h),glass)
    n=max(2,round((x1-x0)/1.4))
    for i in range(n+1): cube("Perfil",(x0+(x1-x0)*i/n,y-.09,z),(.048,.07,h+.03),metal)
    cube("Travessa",((x0+x1)/2,y-.10,z-h/2+.1),(x1-x0,.06,.065),metal)
windowwall(-6.9,4.9,-3.34,1.65,2.85)
cube("Laje flutuante",(-.4,-.12,3.37),(17.1,9.2,.43),white)
cube("Piso superior",(-2.4,1.35,4.93),(12,6.5,2.8),wood)
windowwall(-7.9,-2.10,-1.95,4.93,2.50)
windowwall(-.95,3.30,-1.95,4.93,2.50)
for j in range(22): cube('Brise',(-2.15+j*.124,-2.10,4.94),(.062,.28,2.7),wood)
for j in range(31): cube('Brise lateral',(3.66,-1.79+j*.209,4.94),(.17,.09,2.7),wood)
cube("Cobertura",(-2.35,1.15,6.52),(13.3,7.3,.36),white)
cube("Platibanda",(-2.35,1.15,6.75),(12.5,6.45,.14),stone)
cube("Terraço",(5.65,-.60,3.64),(4.0,5.6,.13),wood)
for x in [4.0,7.2]: cube('Pilar varanda',(x,-3.90,1.6),(.24,.26,3.2),stone)
for x in [4.2,7.45]: cube('Pilar pérgola',(x,-3.02,4.75),(.13,.14,2.36),darkwood)
for j in range(18): cube('Pérgola',(4.05+j*.21,-.31,5.96),(.11,5.65,.16),wood)
cube("Deck",(-.4,-6.0,.05),(16.5,4.0,.21),wood)
cube("Borda da piscina",(1.4,-8.5,.13),(12.0,3.65,.27),white)
cube("Lâmina de água",(1.4,-8.5,.287),(11.64,3.33,.035),water)
for j in range(8):
    cube("Pedras do caminho",(-10.6+j*.02,-1.5-j*1.10,.03),(1.9,.84,.12),stone)
for x,y,h in [(-10,3,8.6),(9,3.6,8.3),(10.7,8.7,9.2),(-12,-4.4,7.3),(-8,12,9.8),(13,-6.5,6.1)]: palm(x,y,h)
for i in range(82):
    x=random.uniform(-38,38); y=random.uniform(7.0,29.0)
    bush(x,y,random.uniform(2.0,6.5))
for i in range(33):
    x=random.choice([-1,1])*random.uniform(8.8,12); y=random.uniform(-9.8,6.2)
    bush(x,y,random.uniform(.42,1.5))
# Camas do solário.
for x in [-5.5,-3.9]:
    cube("Espreguiçadeira",(x,-6.15,.38),(.95,1.85,.22),white)
    q=cube("Encosto",(x,-5.47,.56),(.94,.65,.18),stone); q.rotation_euler[0]=.42
bpy.ops.object.light_add(type='SUN',rotation=(math.radians(32),math.radians(-24),math.radians(-32)))
bpy.context.object.data.energy=3.5; bpy.context.object.data.angle=math.radians(10)
bpy.ops.object.camera_add()
cam=bpy.context.object; scene.camera=cam
scene.render.engine='CYCLES'; scene.cycles.samples=24; scene.cycles.use_denoising=False
scene.render.threads_mode='FIXED'; scene.render.threads=5
scene.render.image_settings.file_format='WEBP'; scene.render.image_settings.quality=88
scene.view_settings.view_transform='AgX'
out=Path('public/assets'); out.mkdir(parents=True,exist_ok=True)
for name,loc,tgt,lens,w,h in [
    ('residencia',(18,-29,10.5),(-.6,-1.2,2.5),41,1200,840),
    ('garden',(-16,-25,12),(0,-1.2,2.05),39,850,490),
    ('ocean',(13,-21,6.3),(0,-1.2,2.55),34,850,490)]:
    if name=='ocean':
        wood.node_tree.nodes.get('Principled BSDF').inputs['Base Color'].default_value=(.48,.32,.21,1)
        stone.node_tree.nodes.get('Principled BSDF').inputs['Base Color'].default_value=(.80,.78,.65,1)
    cam.location=loc; cam.rotation_euler=(Vector(tgt)-cam.location).to_track_quat('-Z','Y').to_euler(); cam.data.lens=lens
    scene.render.resolution_x=w; scene.render.resolution_y=h; scene.render.resolution_percentage=100
    scene.render.filepath=str(out/(name+'.webp')); bpy.ops.render.render(write_still=True)

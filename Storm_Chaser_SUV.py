"""Storm Chaser SUV | procedural rigid vehicle asset | Blender 4.3+
Run from Blender's Scripting workspace or: blender -b -t 4 --python Storm_Chaser_SUV.py
The script CLEARS the active scene. Dimensions in meters; forward = -Y, up = Z.
Outputs a packed .blend and GLB in an output folder next to this script.
No add-ons or downloaded assets. Generated textures are original approximations.
"""
import bpy, bmesh, math, os, random, sys
from mathutils import Vector, Matrix, Quaternion
from math import sin, cos, pi, sqrt
import numpy as np

# -------------------- configuration --------------------
SCRIPT_DIR = os.path.dirname(os.path.abspath(globals().get('__file__') or bpy.data.filepath or os.path.join(os.path.expanduser('~'), 'Storm_Chaser_SUV.py')))
OUT = os.path.join(SCRIPT_DIR, 'Storm_Chaser_Output')
EXPORT_GLB = True
SAVE_BLEND = True
RENDER_PREVIEW = False  # toggle for optional Eevee beauty preview
TREAD_ROWS = 40
WHEEL_SEGMENTS = 48
BODY_COLOR = (0.46, 0.355, 0.235, 1.0) # linear warm sand metallic paint
random.seed(19)
os.makedirs(OUT, exist_ok=True)
if bpy.context.object and bpy.context.object.mode != 'OBJECT': bpy.ops.object.mode_set(mode='OBJECT')
bpy.ops.object.select_all(action='SELECT'); bpy.ops.object.delete(use_global=False)
for m in list(bpy.data.materials):
    if not m.users: bpy.data.materials.remove(m)
scene = bpy.context.scene
scene.unit_settings.system = 'METRIC'
scene.unit_settings.length_unit = 'METERS'
asset = bpy.data.collections.new('STORM CHASER | asset'); scene.collection.children.link(asset)
controls = bpy.data.collections.new('Pivots'); asset.children.link(controls)
meshes = bpy.data.collections.new('Render Meshes'); asset.children.link(meshes)
helpers = bpy.data.collections.new('Engineering guides (not exported)'); scene.collection.children.link(helpers)

# -------------------- PBR materials and packed textures --------------------
def image_from_array(name, rgba):
    h,w=rgba.shape[:2]; img=bpy.data.images.new(name,width=w,height=h,alpha=True)
    img.pixels.foreach_set(np.asarray(rgba,dtype=np.float32).ravel()); img.update(); img.pack()
    return img

def grain(name, rgb, amount, fabric=False):
    n=256; rng=np.random.default_rng(54 if fabric else 65)
    noise=rng.normal(0,1,(n,n))*amount
    if fabric:
        y,x=np.mgrid[:n,:n]; noise+=amount*.8*(np.sin(x*pi/2)*np.sin(y*pi/2))
    rgba=np.ones((n,n,4),dtype=np.float32)
    rgba[:,:,:3]=np.clip(np.array(rgb)[None,None,:]+noise[:,:,None],0,1)
    return image_from_array(name,rgba)

def radar_image():
    w,h=1024,640; y,x=np.mgrid[0:h,0:w]; X=x/w; Y=y/h
    rng=np.random.default_rng(32); rgba=np.ones((h,w,4),np.float32)
    rgba[:,:,:3]=[.022,.038,.055]
    # map roads and regional grid, then simulated reflectivity echoes
    grid=(np.mod(x,100)<1)|(np.mod(y,80)<1)
    rgba[grid,:3]=[.10,.14,.18]
    for i in range(13):
        a,b=rng.uniform(-1,1),rng.uniform(0,1); line=abs(Y-a*(X-.5)-b)<.0015
        rgba[line,:3]=[.15,.19,.21]
    e=np.zeros((h,w));
    for k in range(27):
        t=rng.uniform(0,1); cx=.27+.44*t+rng.normal(0,.04); cy=.24+.55*t+rng.normal(0,.055)
        e+=rng.uniform(.3,1.1)*np.exp(-((X-cx)/rng.uniform(.025,.075))**2-((Y-cy)/rng.uniform(.035,.10))**2)
    e+=.12*np.sin(X*87+Y*36)*np.sin(Y*61)
    palette=[(.25,(.02,.29,.39)),(.48,(.025,.43,.135)),(.85,(.12,.68,.15)),(1.35,(.85,.78,.035)),(1.85,(.96,.32,.025)),(2.45,(.80,.035,.055)),(3.25,(.71,.09,.64))]
    for threshold,rgb in palette: rgba[e>threshold,:3]=rgb
    rgba[:42,:,:3]=[.035,.07,.105]; rgba[-39:,:,:3]=[.035,.07,.105]
    for j,(_,rgb) in enumerate(palette): rgba[12:28,38+j*66:99+j*66,:3]=rgb
    for i in range(5): rgba[-27:-15,30+i*126:108+i*126,:3]=[.12,.25,.32]
    # location crosshair
    cx,cy=int(w*.55),int(h*.44); rgba[cy-1:cy+2,cx-18:cx+19,:3]=[.95,.95,.95]; rgba[cy-18:cy+19,cx-1:cx+2,:3]=[.95,.95,.95]
    return image_from_array('Radar | synthetic storm reflectivity',rgba)

def mat(name,col,metal=0,rough=.5,alpha=1,emission=0,texture=None):
    m=bpy.data.materials.new(name); m.use_nodes=True; m.diffuse_color=(*col[:3],alpha)
    p=m.node_tree.nodes.get('Principled BSDF'); p.inputs['Base Color'].default_value=(*col[:3],1)
    p.inputs['Metallic'].default_value=metal; p.inputs['Roughness'].default_value=rough; p.inputs['Alpha'].default_value=alpha
    if emission: p.inputs['Emission Color'].default_value=(*col[:3],1); p.inputs['Emission Strength'].default_value=emission
    if texture:
        t=m.node_tree.nodes.new('ShaderNodeTexImage'); t.image=texture; t.interpolation='Linear'; t.extension='REPEAT'
        m.node_tree.links.new(t.outputs['Color'],p.inputs['Base Color'])
        if emission: m.node_tree.links.new(t.outputs['Color'],p.inputs['Emission Color'])
    if alpha<1:
        if hasattr(m,'surface_render_method'): m.surface_render_method='DITHERED'
        elif hasattr(m,'blend_method'): m.blend_method='BLEND'
        m.use_backface_culling=False
    return m
M={}
M['paint']=mat('01 | Sand metallic clearcoat',BODY_COLOR,.48,.31)
M['paint'].node_tree.nodes.get('Principled BSDF').inputs['Coat Weight'].default_value=.3
M['black']=mat('02 | Textured charcoal plastic',(.028,.032,.034),.03,.66,texture=grain('Charcoal polymer micrograin',(.16,.17,.18),.018))
M['rubber']=mat('03 | Tire rubber',(.025,.027,.028),0,.87,texture=grain('Rubber micrograin',(.095,.10,.105),.013))
M['tread']=mat('04 | Raised tread',(.028,.031,.033),0,.83)
M['metal']=mat('05 | Powder coated steel',(.065,.078,.085),.75,.4)
M['silver']=mat('06 | Machined steel',(.48,.52,.55),.88,.27)
M['dark']=mat('07 | Deep recess and gaskets',(.012,.015,.017),0,.7)
M['glass']=mat('08 | Transparent automotive glazing',(.76,.88,.95),0,.12,alpha=.085)
M['cloth']=mat('09 | Woven graphite upholstery',(.085,.09,.095),0,.92,texture=grain('Seat fabric weave',(.24,.25,.26),.025,True))
M['stitch']=mat('10 | Upholstery seam',(.18,.19,.19),0,.85)
M['white']=mat('11 | Headlight lens',(.91,.95,1),.05,.2,emission=.35)
M['red']=mat('12 | Tail lamp lens',(.63,.014,.021),.12,.25,emission=.25)
M['amber']=mat('13 | Amber lens',(.97,.26,.025),.1,.24,emission=.3)
M['screen']=mat('14 | Radar display',(.1,.2,.27),0,.35,emission=.7,texture=radar_image())
M['mirror']=mat('15 | Mirror reflective metal',(.72,.78,.83),1,.075)
M['floor']=mat('16 | Rubber cabin floor',(.037,.04,.04),0,.92)
M['dial']=mat('17 | Gauge faces',(.025,.035,.04),0,.55)
M['mark']=mat('18 | Gauge markings',(.72,.81,.83),0,.5,emission=.15)

# -------------------- pivot hierarchy --------------------
pivots={}; groups={}
def pivot(name,pos,parent=None,axis=None):
    o=bpy.data.objects.new(name,None); controls.objects.link(o); o.empty_display_type='PLAIN_AXES'; o.empty_display_size=.12
    o.location=(-pos[0],pos[1],pos[2]) # reflect design into true left-hand drive, looking along -Y
    if parent:
        bpy.context.view_layer.update(); w=o.matrix_world.copy(); o.parent=pivots[parent]; o.matrix_world=w
    if axis: o['motion_axis_local']=axis
    pivots[name]=o; groups[name]=[]; return name
root=pivot('SUV_ROOT',(0,0,0)); body=pivot('CHASSIS',(0,0,0),root)
# Body-local mesh batches keep interactive parts separated and avoid thousands of draw calls.
def part(group,verts,faces,material,smooth=False,uv=None):
    groups[group].append((list(map(Vector,verts)),faces,material,smooth,uv))

def xform(v,center,rot=None): return (rot@Vector(v) if rot is not None else Vector(v))+Vector(center)

def box(g,c,dim,ma,bevel=.02,rot=None):
    dx,dy,dz=[d/2 for d in dim]; bm=bmesh.new()
    bmesh.ops.create_cube(bm,size=2)
    for v in bm.verts: v.co.x*=dx; v.co.y*=dy; v.co.z*=dz
    if bevel>0:
        bmesh.ops.bevel(bm,geom=list(bm.edges),offset=min(bevel,min(dx,dy,dz)*.85),segments=2,affect='EDGES')
    bm.normal_update(); bm.verts.index_update(); vs=[xform(v.co,c,rot) for v in bm.verts]; fs=[tuple(v.index for v in f.verts) for f in bm.faces]
    part(g,vs,fs,ma); bm.free()

def cylinder(g,c,r,depth,ma,axis=(0,0,1),n=24,r2=None):
    r2=r if r2 is None else r2; q=Vector(axis).normalized().to_track_quat('Z','Y'); vs=[]
    for z,rr in [(-depth/2,r),(depth/2,r2)]:
        vs.extend([Vector(c)+q@Vector((rr*cos(2*pi*i/n),rr*sin(2*pi*i/n),z)) for i in range(n)])
    fs=[tuple(reversed(range(n))),tuple(range(n,2*n))]+[(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)]
    part(g,vs,fs,ma,True)

def rod(g,a,b,r,ma,n=12,r2=None):
    a,b=Vector(a),Vector(b); d=b-a
    if d.length>1e-5: cylinder(g,(a+b)/2,r,d.length,ma,d,n,r2)

def ring(g,c,major,minor,ma,axis=(0,0,1),n=40,k=10):
    q=Vector(axis).normalized().to_track_quat('Z','Y'); vs=[]; fs=[]
    for i in range(n):
        a=2*pi*i/n
        for j in range(k):
            b=2*pi*j/k; vs.append(Vector(c)+q@Vector(((major+minor*cos(b))*cos(a),(major+minor*cos(b))*sin(a),minor*sin(b))))
    for i in range(n):
        for j in range(k): fs.append((i*k+j,((i+1)%n)*k+j,((i+1)%n)*k+(j+1)%k,i*k+(j+1)%k))
    part(g,vs,fs,ma,True)

def panel(g,points,thick,axis,ma):
    # points in 3D in counterclockwise outline; extrude along specified axis.
    n=len(points); v=Vector(axis).normalized()*thick/2; vs=[Vector(p)-v for p in points]+[Vector(p)+v for p in points]
    fs=[tuple(reversed(range(n))),tuple(range(n,2*n))]+[(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)]
    part(g,vs,fs,ma)

def bar(g,a,b,width,depth,ma):
    a,b=Vector(a),Vector(b); d=b-a; q=d.normalized().to_track_quat('Z','Y').to_matrix(); box(g,(a+b)/2,(width,depth,d.length),ma,.008,q)

def outline(g,pts,r,ma):
    for a,b in zip(pts,pts[1:]+pts[:1]): rod(g,a,b,r,ma,10)

def side_panel(g,x,yz,ma,th=.055): panel(g,[(x,y,z) for y,z in yz],th,(1,0,0),ma)

def window(g,pts,axis,frame=.036):
    outline(g,pts,frame,'dark'); part(g,pts,[tuple(range(len(pts)))],'glass')

# -------------------- chassis, silhouette, doors --------------------
# SUV length ~4.8, width 1.90 excluding flares, wheelbase 2.95, roof 2.03.
box(body,(0,0,.61),(1.44,4.05,.20),'metal',.06)
for s in (-1,1):
    box(body,(s*.61,0,.48),(.12,4.30,.16),'metal',.025)
    box(body,(s*.93,0,.69),(.15,2.25,.15),'black',.024)
    box(body,(s*1.025,0,.63),(.15,2.30,.085),'metal',.02)
    for j in range(20): box(body,(s*1.025,-1.01+j*.106,.679),(.13,.022,.016),'rubber',.004)
box(body,(0,.12,.82),(1.75,2.74,.13),'floor',.025)
box(body,(0,-1.65,.81),(1.30,1.15,.15),'metal',.025)
box(body,(0,1.85,.80),(1.63,.8,.15),'floor',.025)
# bulkhead and rear cargo floor; open cabin (never a solid cuboid)
box(body,(0,-.95,1.14),(1.69,.105,.66),'black',.025)
box(body,(0,1.65,.96),(1.70,.9,.12),'floor',.015)
# front & rear profiles around wheel openings
for s in (-1,1):
    x=s*.89
    # front fender: contour above arch, no panel through tire.
    a=[(-2.30,.76),(-2.30,1.40),(-2.13,1.48),(-.89,1.48),(-.89,.76)]
    for i in range(15):
        t=.32+i*(pi-.64)/14; a.append((-1.48+.58*cos(t),.56+.58*sin(t)))
    side_panel(body,x,a,'paint',.07)
    # rear quarter arch
    a=[(.86,.76),(.86,1.47),(2.26,1.47),(2.30,1.34),(2.30,.76),(2.04,.76)]
    for i in range(15):
        t=.32+i*(pi-.64)/14; a.append((1.48+.58*cos(t),.56+.58*sin(t)))
    # polygon path rear -> front along opening (positive cosine to negative)
    side_panel(body,x,a,'paint',.07)
    # flared fender ribbons: polygonal molded arch, from vertical ends to crown.
    for yy in (-1.48,1.48):
        vv=[]; ff=[]; n=20
        for i in range(n+1):
            t=.16+i*(pi-.32)/n; base=Vector((s*.89,yy,.56));
            for xx,rr in [(s*.88,.61),(s*1.10,.625),(s*1.12,.53),(s*.91,.51)]: vv.append((xx,yy+rr*cos(t),.56+rr*sin(t)))
        for i in range(n):
            for j in range(4): ff.append((4*i+j,4*(i+1)+j,4*(i+1)+(j+1)%4,4*i+(j+1)%4))
        ff += [(0,3,2,1),(4*n,4*n+1,4*n+2,4*n+3)]
        part(body,vv,ff,'black',True)
    # rocker and fixed roof rails
    box(body,(x,.02,.86),(.075,1.84,.18),'paint',.016)
    box(body,(s*.83,.55,1.99),(.13,2.99,.14),'black',.035)
    # A/B/C/D pillars, fixed structure; windshield leans slightly aft as it rises.
    for a,b,w in [((s*.85,-.91,1.39),(s*.77,-.66,1.98),.10),((s*.87,.10,1.37),(s*.80,.10,1.99),.095),((s*.87,1.09,1.38),(s*.82,1.12,1.99),.12),((s*.86,2.21,1.38),(s*.82,2.16,1.99),.14)]:
        bar(body,a,b,w,.095,'black')
    # rear cargo side window
    q=[(s*.875,1.18,1.49),(s*.875,2.10,1.49),(s*.825,2.06,1.92),(s*.825,1.17,1.92)]
    window(body,q,(s,0,0),.038)
    # four individually hinged doors
    for key,y0,y1 in [('FRONT',-.90,.075),('REAR',.125,1.07)]:
        g=pivot(f'DOOR_{key}_{"L" if s<0 else "R"}',(s*.90,y0,1.15),body,'Z yaw')
        # lower panel, rear door follows the wheel arch edge
        yz=[(y0,.89),(y1,.89 if key=='FRONT' else 1.22),(y1,1.43),(y0,1.43)]
        if key=='REAR': yz=[(y0,.89),(.80,.89),(.98,1.13),(y1,1.25),(y1,1.43),(y0,1.43)]
        side_panel(g,s*.89,yz,'paint',.09)
        side_panel(g,s*.825,[(y,z+.013) for y,z in yz],'black',.045)
        # exterior beltline, inset door panel, pull handle and two visible hinges
        box(g,(s*.943,(y0+y1)/2,1.415),(.045,y1-y0-.04,.06),'dark',.014)
        box(g,(s*.954,y1-.18,1.29),(.058,.20,.052),'black',.016)
        box(g,(s*.80,(y0+y1)/2,1.13),(.085,.55,.09),'black',.025)
        box(g,(s*.775,y0+.15,1.27),(.035,.17,.045),'silver',.008)
        for z in (1.04,1.35):
            box(g,(s*.952,y0+.045,z),(.066,.105,.09),'paint',.011); cylinder(g,(s*.985,y0+.012,z),.025,.10,'metal')
        ytop=y0+.16 if key=='FRONT' else y0+.035
        pts=[(s*.893,y0+.035,1.49),(s*.893,y1-.035,1.49),(s*.821,y1-.035,1.94),(s*.795,ytop,1.94)]
        window(g,pts,(s,0,0),.036)
        if key=='FRONT':
            box(g,(s*1.045,y0+.15,1.51),(.23,.13,.1),'black',.025)
            box(g,(s*1.15,y0+.18,1.55),(.26,.19,.17),'black',.035)
            box(g,(s*1.15,y0+.282,1.55),(.211,.012,.133),'mirror',.019)
# hood with seams, vents, hinges and latch
hood=pivot('HOOD',(0,-.96,1.43),body,'X pitch')
box(hood,(0,-1.65,1.47),(1.67,1.28,.13),'paint',.057)
box(hood,(0,-1.58,1.557),(1.15,1.02,.045),'paint',.02)
for s in (-1,1):
    box(hood,(s*.64,-1.60,1.545),(.12,.36,.024),'dark',.015)
    for j in range(6): box(hood,(s*.64,-1.75+j*.06,1.567),(.11,.018,.018),'black',.005)
    box(body,(s*.82,-1.96,1.44),(.065,.16,.09),'black',.012)
    box(body,(s*.66,-1.03,1.50),(.22,.10,.045),'metal',.009)
box(body,(0,-1.65,1.03),(1.30,1.15,.32),'metal',.04) # simplified engine bay
for x in (-.29,.28): box(body,(x,-1.60,1.24),(.38,.63,.12),'black',.025)
# windshield, cowl, roof shell and headliner
wind=[(-.84,-.91,1.46),(.84,-.91,1.46),(.76,-.66,1.99),(-.76,-.66,1.99)]
window(body,wind,(0,-1,.35),.048)
box(body,(0,-.92,1.435),(1.69,.18,.09),'black',.025)
box(body,(0,.75,2.05),(1.74,2.91,.14),'black',.055)
box(body,(0,.75,1.976),(1.57,2.68,.045),'cloth',.015)
for x in (-.58,.58): box(body,(x,-.43,1.935),(.52,.20,.045),'black',.018)
box(body,(0,-.45,1.944),(.22,.13,.06),'black',.015)
box(body,(0,-.52,1.86),(.27,.065,.085),'mirror',.02)
# separate front fascia with seven slots and round headlamps
box(body,(0,-2.235,1.216),(1.80,.14,.47),'paint',.045)
for i in range(7):
    x=(i-3)*.124; box(body,(x,-2.317,1.25),(.099,.035,.38),'silver',.026); box(body,(x,-2.338,1.25),(.073,.026,.34),'dark',.024)
    for j in range(5): box(body,(x,-2.353,1.11+j*.065),(.064,.012,.009),'metal',.002)
for s in (-1,1):
    x=s*.65
    cylinder(body,(x,-2.31,1.27),.20,.09,'dark',(0,-1,0),40)
    ring(body,(x,-2.365,1.27),.171,.014,'silver',(0,1,0),40,8)
    cylinder(body,(x,-2.37,1.27),.155,.016,'white',(0,1,0),40)
    cylinder(body,(x,-2.382,1.27),.071,.013,'dark',(0,1,0),24)
    cylinder(body,(x,-2.392,1.27),.047,.010,'white',(0,1,0),24)
    box(body,(s*.90,-2.20,1.09),(.27,.15,.10),'amber',.014)
# bumpers, integrated recovery hardware and lower mesh
for y in (-2.38,2.36):
    box(body,(0,y,.85),(1.92,.34,.29),'black',.07)
    box(body,(0,y+(-.18 if y<0 else .18),.84),(.79,.12,.16),'dark',.022)
    for s in (-1,1):
        box(body,(s*.57,y+(-.18 if y<0 else .18),.86),(.16,.08,.12),'metal',.022)
        ring(body,(s*.57,y+(-.245 if y<0 else .245),.82),.064,.019,'silver',(0,1,0),24,8)
        if y<0: cylinder(body,(s*.77,y-.18,.84),.065,.022,'white',(0,1,0))
box(body,(0,2.46,.62),(.15,.22,.15),'metal',.015)
# tailgate, rear lighting and glass
back=pivot('TAILGATE',(.82,2.27,1.16),body,'Z yaw')
box(back,(0,2.27,1.17),(1.66,.095,.51),'paint',.025)
box(back,(0,2.31,1.40),(1.64,.075,.08),'black',.018)
q=[(-.75,2.25,1.49),(.75,2.25,1.49),(.72,2.16,1.95),(-.72,2.16,1.95)]
window(back,q,(0,1,.12),.045)
box(back,(0,2.22,1.98),(1.48,.15,.09),'black',.02)
box(back,(0,2.31,1.98),(.27,.025,.05),'red',.008)
box(back,(-.61,2.34,1.29),(.17,.06,.055),'black',.013)
for s in (-1,1):
    box(body,(s*.85,2.30,1.23),(.19,.15,.31),'dark',.028)
    box(body,(s*.85,2.385,1.24),(.138,.027,.22),'red',.019)
    box(body,(s*.85,2.403,1.17),(.097,.012,.054),'white',.006)
# ---------- wheels with true tire sidewall profile / tread / rim ----------
def wheel(g,c,axis=(1,0,0),side=1):
    # axis along local X (or Y spare). tire radial profile in local XY plane.
    q=Vector(axis).normalized().to_track_quat('Z','Y'); c=Vector(c); n=WHEEL_SEGMENTS
    profile=[(-.188,.263),(-.20,.31),(-.199,.385),(-.172,.433),(-.115,.452),(.115,.452),(.172,.433),(.199,.385),(.20,.31),(.188,.263)]
    vs=[]; fs=[]
    for z,r in profile:
        for i in range(n): a=2*pi*i/n; vs.append(c+q@Vector((r*cos(a),r*sin(a),z)))
    for j in range(len(profile)):
        jj=(j+1)%len(profile)
        for i in range(n): fs.append((j*n+i,j*n+(i+1)%n,jj*n+(i+1)%n,jj*n+i))
    part(g,vs,fs,'rubber',True)
    # four staggered tread rows: modelled blocks, not excessively dense.
    for i in range(TREAD_ROWS):
        for j in range(4):
            a=2*pi*(i+(.5 if j%2 else 0))/TREAD_ROWS
            z=(j-1.5)*.093; r=.445 if j in (0,3) else .453
            p=c+q@Vector((r*cos(a),r*sin(a),z))
            # local box x tangential, y axle, z radial
            R=Matrix((Vector((-sin(a),cos(a),0)),Vector((0,0,1)),Vector((cos(a),sin(a),0)))).transposed()
            R=q.to_matrix()@R@Matrix.Rotation(((-1)**j)*.17,3,'Z')
            box(g,p,(.060,.082,.036),'tread',.005,R)
    ax=Vector(axis).normalized(); outer=c+ax*.205
    cylinder(g,c,.255,.35,'metal',axis,40)
    ring(g,outer,.248,.014,'silver',axis,40,8)
    cylinder(g,outer,.223,.032,'dark',axis,40)
    cylinder(g,outer+ax*.013,.070,.05,'metal',axis,24)
    for i in range(8):
        a=2*pi*i/8; r1=.075; r2=.222
        A=outer+q@Vector((r1*cos(a),r1*sin(a),.024)); B=outer+q@Vector((r2*cos(a+.12),r2*sin(a+.12),.024))
        bar(g,A,B,.041,.037,'metal')
    for i in range(5):
        a=2*pi*i/5; p=outer+q@Vector((.049*cos(a),.049*sin(a),.048)); cylinder(g,p,.011,.025,'silver',axis,6)
    for off in (-.19,.19): ring(g,c+ax*off,.354,.005,'tread',axis,48,6)

for s in (-1,1):
    side='L' if s<0 else 'R'
    for label,y in [('F',-1.48),('R',1.48)]:
        pos=(s*1.00,y,.476); sus=pivot('SUSP_'+label+side,pos,body,'Z travel')
        steering=pivot('STEER_'+label+side,pos,sus,'Z yaw') if label=='F' else sus
        g=pivot('WHEEL_'+label+side,pos,steering,'X spin')
        wheel(g,pos,(s,0,0))
        rod(body,(s*.61,y,.72),(s*.91,y,.46),.045,'silver')
        rod(body,(s*.65,y,.76),(s*.82,y,.51),.074,'metal')
        for j in range(6): ring(body,(s*.65+(s*.17)*j/6,y,.76-.25*j/6),.088,.012,'dark',(s*.17,0,-.25),16,5)
for y in (-1.48,1.48): rod(body,(-.94,y,.47),(.94,y,.47),.045,'metal')
rod(body,(0,-1.48,.43),(0,1.48,.43),.055,'metal')
wheel(back,(0,2.53,1.34),(0,1,0))
# -------------------- interior --------------------
# Actual room for player camera, dashboard does not block windshield.
box(body,(0,-.76,1.27),(1.64,.44,.28),'black',.07)
box(body,(0,-.69,1.43),(1.50,.27,.10),'black',.036)
box(body,(0,-.52,1.22),(.43,.16,.37),'metal',.035)
box(body,(0,-.419,1.30),(.30,.022,.16),'dial',.012)
for x in (-.67,-.23,.23,.67):
    cylinder(body,(x,-.50,1.34),.087,.05,'silver',(0,1,0),28)
    cylinder(body,(x,-.468,1.34),.074,.025,'dark',(0,1,0),28)
    for j in range(4): box(body,(x,-.45,1.296+j*.029),(.11,.015,.009),'metal',.003)
for i in range(3):
    x=(i-1)*.096; cylinder(body,(x,-.412,1.15),.034,.028,'black',(0,1,0),20)
    box(body,(x,-.392,1.168),(.006,.004,.018),'mark',.001)
for i in range(6): box(body,((i-2.5)*.054,-.411,1.06),(.038,.027,.024),'dark',.005)
box(body,(.48,-.51,1.16),(.53,.052,.19),'black',.025)
box(body,(.48,-.476,1.20),(.12,.018,.025),'metal',.005)
# gauge cluster
box(body,(-.47,-.51,1.43),(.48,.19,.19),'black',.056)
for x in (-.59,-.36):
    c=(x,-.402,1.43); cylinder(body,c,.085,.014,'dial',(0,1,0),32); ring(body,(x,-.393,1.43),.080,.006,'silver',(0,1,0),32,6)
    for i in range(11):
        a=pi*.18+i*pi*1.64/10; p=(x+.066*cos(a),-.391,1.43+.066*sin(a)); box(body,p,(.008,.008,.012),'mark',.002)
    rod(body,(x,-.387,1.43),(x+.052,-.387,1.455),.005,'red',8)
# steerable steering wheel, steering axis not vehicle yaw
st=pivot('STEERING_WHEEL',(-.46,-.29,1.35),body,'local Y steering (tilted visual wheel)')
axis=Vector((0,1,.30)).normalized(); cen=Vector((-.46,-.29,1.35)); rod(body,(-.46,-.56,1.28),cen,.072,'black')
ring(st,cen,.157,.022,'rubber',axis,48,10); cylinder(st,cen,.070,.075,'black',axis,28)
Q=axis.to_track_quat('Z','Y')
for i in range(3):
    a=2*pi*i/3+.4; bar(st,cen,cen+Q@Vector((.144*cos(a),.144*sin(a),0)),.048,.026,'metal')
for x in (-.64,-.48):
    bar(body,(x,-.74,.93),(x,-.56,1.02),.025,.035,'metal'); box(body,(x,-.55,.99),(.105,.065,.045),'rubber',.009)
box(body,(0,.12,1.02),(.36,1.04,.27),'black',.055)
box(body,(0,.42,1.19),(.34,.43,.12),'cloth',.055)
for y in (.02,.22):
    cylinder(body,(0,y,1.165),.075,.025,'dark'); ring(body,(0,y,1.184),.074,.009,'metal',(0,0,1),32,6)
for x,y,h in [(0,-.27,.18),(.11,-.38,.10)]:
    g=pivot('GEAR_SELECTOR' if x==0 else 'TRANSFER_LEVER',(x,y,1.14),body,'X pitch')
    box(body,(x,y,1.14),(.16,.16,.075),'rubber',.025); rod(g,(x,y,1.17),(x,y+.035,1.17+h),.025,'metal'); box(g,(x,y+.035,1.17+h),(.09,.075,.085),'black',.028)
# detailed separate front seat assemblies and rear bench
for s in (-1,1):
    x=s*.49; name='DRIVER' if s<0 else 'PASSENGER'; g=pivot('SEAT_'+name,(x,.13,.96),body,'Y slide')
    for off in (-.19,.19): box(body,(x+off,.15,.94),(.085,.70,.095),'metal',.018)
    box(g,(x,.15,1.015),(.56,.65,.15),'black',.06)
    box(g,(x,.08,1.13),(.51,.57,.20),'cloth',.08)
    for off in (-.225,.225): box(g,(x+off,.08,1.145),(.13,.56,.18),'cloth',.05)
    for off in (-.15,.15): rod(g,(x+off,-.15,1.231),(x+off,.28,1.231),.004,'stitch',8)
    recl=pivot('BACKREST_'+name,(x,.32,1.12),g,'X recline')
    R=Matrix.Rotation(-.13,3,'X')
    box(recl,(x,.385,1.42),(.54,.19,.62),'cloth',.078,R)
    for off in (-.22,.22): box(recl,(x+off,.31,1.42),(.13,.13,.55),'cloth',.05,R)
    for off in (-.13,.13): rod(recl,(x+off,.43,1.68),(x+off,.45,1.81),.014,'silver')
    box(recl,(x,.46,1.83),(.32,.20,.23),'cloth',.07)
    box(g,(x-s*.31,.26,1.13),(.055,.08,.12),'dark',.01); box(g,(x-s*.31,.26,1.20),(.044,.056,.023),'red',.005)
box(body,(0,1.16,1.10),(1.43,.60,.23),'cloth',.09)
box(body,(0,1.49,1.39),(1.43,.20,.60),'cloth',.075,Matrix.Rotation(-.12,3,'X'))
for x in (-.48,0,.48): box(body,(x,1.56,1.78),(.28,.17,.20),'cloth',.06)
for s in (-1,1): box(body,(s*.78,1.74,1.12),(.21,.71,.31),'black',.045)
# rear equipment box, radio, floor mats, heater grooves
box(body,(.42,1.96,1.19),(.55,.37,.32),'black',.035)
for x in (-.47,.47):
    box(body,(x,-.37,.90),(.55,.68,.035),'floor',.022)
    for j in range(9): box(body,(x,-.64+j*.06,.925),(.49,.018,.012),'rubber',.004)
box(body,(0,-.42,1.00),(.28,.10,.09),'metal',.014)
for i in range(7): box(body,(-.11+i*.035,-.36,1.02),(.018,.013,.020),'black',.003)
# -------------------- articulated radar monitor --------------------
# floor-mounted beside driver; pedestal independent from shifter and seat.
base=(.24,.10,.92); cylinder(body,base,.105,.038,'metal',n=32)
for i in range(4):
    a=i*pi/2; cylinder(body,(base[0]+.077*cos(a),base[1]+.077*sin(a),.945),.014,.02,'silver',n=6)
rod(body,(.24,.10,.94),(.24,.10,1.26),.048,'metal',24)
tele=pivot('MONITOR_TELESCOPE',(.24,.10,1.20),body,'Z slide')
rod(tele,(.24,.10,1.16),(.24,.10,1.43),.033,'silver',24)
cylinder(tele,(.24,.10,1.27),.058,.085,'metal',n=24)
rod(tele,(.24,.10,1.27),(.325,.10,1.27),.017,'black'); cylinder(tele,(.332,.10,1.27),.027,.026,'black',(1,0,0),16)
P1=(.24,.10,1.43); P2=(.37,-.085,1.43); P3=(.13,-.27,1.48)
a1=pivot('MONITOR_SWING_1',P1,tele,'Z yaw'); cylinder(a1,P1,.062,.085,'metal',n=24); bar(a1,P1,P2,.092,.048,'metal'); bar(a1,Vector(P1)+Vector((0,0,.027)),Vector(P2)+Vector((0,0,.027)),.052,.012,'silver')
a2=pivot('MONITOR_SWING_2',P2,a1,'Z yaw'); cylinder(a2,P2,.056,.086,'silver',n=24); bar(a2,P2,P3,.08,.052,'metal'); cylinder(a2,P3,.043,.06,'metal',n=24)
tilt=pivot('MONITOR_TILT',P3,a2,'X tilt'); rod(tilt,P3,(.13,-.285,1.58),.038,'metal'); box(tilt,(.13,-.305,1.64),(.14,.05,.13),'metal',.014)
# monitor facing occupant (+Y), turned slightly toward left driver
R=Matrix.Rotation(-.26,3,'Z')@Matrix.Rotation(.11,3,'X'); C=Vector((.13,-.30,1.65))
box(tilt,C,(.405,.066,.267),'black',.027,R)
box(tilt,C+R@Vector((0,.038,0)),(.365,.018,.228),'dark',.014,R)
vs=[C+R@Vector(p) for p in [(-.169,.048,-.101),(.169,.048,-.101),(.169,.048,.101),(-.169,.048,.101)]]
# screen faces +Y; explicit UVs map the image exactly once.
part(tilt,vs,[(3,2,1,0)],'screen',False,[[(0,1),(1,1),(1,0),(0,0)]])
for x in (-.182,.182):
    for z in (-.113,.113): cylinder(tilt,C+R@Vector((x,.048,z)),.010,.012,'silver',R@Vector((0,1,0)),12)
for i in range(4): box(tilt,C+R@Vector((-.09+i*.06,.048,-.123)),(.033,.008,.009),'metal',.002,R)
# cable segments follow the links and telescope, separate so movement works.
rod(tele,(.265,.12,1.17),(.265,.12,1.42),.008,'rubber'); rod(a1,Vector(P1)+Vector((0,0,-.04)),Vector(P2)+Vector((0,0,-.04)),.008,'rubber'); rod(a2,Vector(P2)+Vector((0,0,-.035)),Vector(P3)+Vector((0,0,-.035)),.008,'rubber')
# -------------------- roof rack, weather station, wipers --------------------
for s in (-1,1):
    for y in (-.43,.37,1.26,1.94): box(body,(s*.69,y,2.16),(.11,.17,.10),'metal',.017)
    rod(body,(s*.73,-.54,2.235),(s*.73,2.03,2.235),.036,'metal',16)
    rod(body,(s*.73,-.54,2.295),(s*.73,2.03,2.295),.025,'metal',16)
for y in (-.54,-.08,.39,.86,1.33,1.80,2.03): rod(body,(-.73,y,2.235),(.73,y,2.235),.028,'metal',16)
for y in (-.54,2.03): rod(body,(-.73,y,2.295),(.73,y,2.295),.025,'metal',16)
for s in (-1,1):
    for y in (-.54,.39,1.33,2.03): rod(body,(s*.73,y,2.235),(s*.73,y,2.295),.025,'metal',12)
wx,wy=.37,1.43
box(body,(wx,wy,2.32),(.29,.30,.08),'metal',.018)
rod(body,(wx,wy,2.36),(wx,wy,2.85),.032,'silver',24)
for j in range(7): cylinder(body,(wx-.17,wy,2.46+j*.034),.068,.018,'white',n=24,r2=.082)
rod(body,(wx-.17,wy,2.40),(wx-.17,wy,2.69),.023,'metal')
windg=pivot('ANEMOMETER',(wx,wy,2.86),body,'Z spin'); cylinder(windg,(wx,wy,2.86),.033,.10,'metal',n=20)
for i in range(3):
    a=i*2*pi/3; p=Vector((wx+.165*cos(a),wy+.165*sin(a),2.89)); rod(windg,(wx,wy,2.89),p,.013,'metal')
    # open hemispherical cups with wall thickness
    axis=Vector((-sin(a),cos(a),0)); Q=axis.to_track_quat('Z','Y'); verts=[]; faces=[]; N=20; K=5
    for r in (.055,.048):
        for j in range(K+1):
            t=(j/K)*(pi/2-.015)
            for k in range(N): u=2*pi*k/N; verts.append(p+Q@Vector((r*cos(t)*cos(u),r*cos(t)*sin(u),-r*sin(t))))
    L=(K+1)*N
    for layer in (0,L):
        for j in range(K):
            for k in range(N): faces.append(tuple(layer+v for v in [j*N+k,j*N+(k+1)%N,(j+1)*N+(k+1)%N,(j+1)*N+k]))
    for k in range(N): faces.append((k,(k+1)%N,L+(k+1)%N,L+k))
    part(windg,verts,faces,'black',True)
for s,y,h in [(-1,-1.91,.62),(1,1.94,.38)]:
    cylinder(body,(s*.80,y,1.51 if y<0 else 2.20),.033,.07,'metal')
    z=1.54 if y<0 else 2.23; rod(body,(s*.80,y,z),(s*.80,y+.05,z+h),.006,'metal',10,r2=.003)
for i,x in enumerate((-.54,.24)):
    g=pivot('WIPER_'+str(i+1),(x,-.96,1.48),body,'X/Y sweep (windshield plane)')
    rod(g,(x,-.96,1.48),(x+.31,-.90,1.54),.015,'metal'); rod(g,(x+.09,-.91,1.54),(x+.50,-.87,1.60),.013,'rubber')

# -------------------- mesh batching, UVs and normals --------------------
def build_mesh(group,parts):
    if not parts: return
    verts=[]; faces=[]; fmat=[]; smooth=[]; face_uv=[]
    # bake world coordinates into the corresponding pivot local coordinate system.
    inv=pivots[group].matrix_world.inverted()
    for pv,pf,ma,sm,uv in parts:
        off=len(verts); verts.extend([inv@Vector((-v.x,v.y,v.z)) for v in pv]); faces.extend([tuple(off+i for i in reversed(f)) for f in pf]); fmat.extend([ma]*len(pf)); smooth.extend([sm]*len(pf)); face_uv.extend([[(1-u,v) for u,v in reversed(face)] for face in uv] if uv is not None else [None]*len(pf))
    me=bpy.data.meshes.new(group+'_mesh'); me.from_pydata(verts,[],faces); me.update(); o=bpy.data.objects.new(group+'_GEO',me); meshes.objects.link(o); o.parent=pivots[group]
    mats=list(dict.fromkeys(fmat)); indexes={m:i for i,m in enumerate(mats)}
    for m in mats: me.materials.append(M[m])
    uv=me.uv_layers.new(name='UVMap')
    for p,ma,sm,custom in zip(me.polygons,fmat,smooth,face_uv):
        p.material_index=indexes[ma]; p.use_smooth=sm and len(p.vertices)==4
        if custom:
            for li,st in zip(p.loop_indices,custom): uv.data[li].uv=st
        else:
            # Per-face planar UVs in meter scale; repeatable packed detail tiles.
            n=p.normal; ax=max(range(3),key=lambda i:abs(n[i])); a,b=[i for i in range(3) if i!=ax]
            for li in p.loop_indices:
                co=me.vertices[me.loops[li].vertex_index].co; uv.data[li].uv=(co[a]*5,co[b]*5)
    # Recalculate consistently oriented normals on each connected closed shell.
    bm=bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces)); bm.to_mesh(me); bm.free(); me.update()
    o['rig_part']=group; return o
bpy.context.view_layer.update()
for g,parts in groups.items(): build_mesh(g,parts)
# collision proxy guide intentionally hidden and excluded from export (engine builds real wheel colliders)
def guide(name,loc,scale):
    o=bpy.data.objects.new(name,None); helpers.objects.link(o); o.empty_display_type='CUBE'; o.empty_display_size=1; o.location=loc; o.scale=scale; o.hide_render=True; o.hide_set(True)
    o['purpose']='reference for engine collision proxy, not actual collision'; return o
guide('COLLISION_GUIDE_CHASSIS',(0,0,1.10),(.86,2.21,.48))
for s in (-1,1):
    for y in (-1.48,1.48): guide('WHEEL_COLLIDER_GUIDE',(s*1.0,y,.476),(.20,.476,.476))
# custom metadata for engine setup
pivots[root]['vehicle_forward']='-Y'; pivots[root]['wheel_radius_m']=.476; pivots[root]['wheelbase_m']=2.96; pivots[root]['track_m']=2.0
pivots[root]['rig']='Rigid node hierarchy: translate suspension/seat/telescope; rotate steering, wheels, doors, links.'
for name in ('DOOR_FRONT_L','DOOR_REAR_L'): pivots[name]['open_rotation_degrees']=-75.0
for name in ('DOOR_FRONT_R','DOOR_REAR_R'): pivots[name]['open_rotation_degrees']=75.0
# simple sample keys on NONE by default, interactive controls can be posed directly.
scene.frame_start=1; scene.frame_end=120
# Default viewport
for a in bpy.context.screen.areas if bpy.context.screen else []:
    if a.type=='VIEW_3D':
        a.spaces.active.region_3d.view_distance=7.5; a.spaces.active.region_3d.view_location=(0,0,1.2); a.spaces.active.shading.color_type='MATERIAL'
        a.spaces.active.region_3d.view_rotation=Quaternion((.82,.42,.18,.33)).normalized()
bpy.ops.object.select_all(action='DESELECT'); pivots[root].select_set(True); bpy.context.view_layer.objects.active=pivots[root]
# count evaluated triangles and save/export only the asset hierarchy
triangles=0
for o in meshes.objects:
    o.data.calc_loop_triangles(); triangles+=len(o.data.loop_triangles)
print('STORM_CHASER_STATS:',len(meshes.objects),'mesh objects,',len(pivots),'rig nodes,',triangles,'triangles')
if SAVE_BLEND: bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT,'Storm_Chaser_SUV.blend'))
if EXPORT_GLB:
    bpy.ops.object.select_all(action='DESELECT')
    for o in list(controls.objects)+list(meshes.objects): o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT,'Storm_Chaser_SUV.glb'),export_format='GLB',use_selection=True,export_extras=True,export_animations=False)
if RENDER_PREVIEW:
    # optional preview added after asset save/export, does not contaminate game model
    scene.render.engine='BLENDER_EEVEE_NEXT'; scene.render.resolution_x=1200; scene.render.resolution_y=900; scene.render.resolution_percentage=100
    scene.world.color=(.35,.35,.35)
    def area(name,loc,power,size):
        d=bpy.data.lights.new(name,'AREA'); o=bpy.data.objects.new(name,d); scene.collection.objects.link(o); o.location=loc; o.rotation_euler=(Vector((0,0,1.2))-o.location).to_track_quat('-Z','Y').to_euler(); d.energy=power; d.shape='DISK'; d.size=size
    area('Key',(-4,-5,7),2300,6); area('Fill',(4,-2,5),1600,5); area('Rim',(0,5,6),2300,4)
    d=bpy.data.cameras.new('Preview'); cam=bpy.data.objects.new('Preview',d); scene.collection.objects.link(cam); cam.location=(6,-8,4.0); cam.rotation_euler=(Vector((0,0,1.25))-cam.location).to_track_quat('-Z','Y').to_euler(); d.type='ORTHO'; d.ortho_scale=6.5; scene.camera=cam
    scene.render.filepath=os.path.join(OUT,'Preview.png'); bpy.ops.render.render(write_still=True)
print('Finished:',OUT)

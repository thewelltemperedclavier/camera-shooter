# Many bodies as their own eyes see them, for training: poses, clothes, skins, shoes and light all differ. python bodies.py first count threads
import sys; sys.path.insert(0,'/home/user/work/art'); A=sys.argv[1:]; sys.argv=['bodies.py']
from see_outfits import *; import random, glob, os, traceback
first,count,threads=int(A[0]),int(A[1]),int(A[2]); OUTD='/home/user/work/legs/bodies/'; HD=sorted(glob.glob('/home/user/work/legs/hdr/*.hdr')); X=(1,0,0); d=math.radians
AS='/home/user/work/human/ara/package/assets/'; SK=[f for f in sorted(os.listdir(AS+'textures')) if f.startswith('skin_') and f.endswith('.jpg') and 'bare' not in f]
MEN=['outfit_male_casualsuit0%d'%i for i in range(1,7)]+['outfit_male_elegantsuit01','outfit_male_worksuit01']; WOMEN=['outfit_female_casualsuit01','outfit_female_casualsuit02','outfit_female_casualsuit02','outfit_female_elegantsuit01','outfit_female_sportsuit01','outfit_female_sportsuit01','outfit_toigo_female_suit','outfit_toigo_dress_with_tiered_skirt','outfit_aethelraed_flapper_dress']
def pose(R):
    k=R.choice(['stand','stand','sit','sit','sit','lounge','lounge','lounge','lie','lie','tailor','cross']); u=R.uniform; T={}; side=[0,0]
    if k=='stand': r=u(-2,8); th=(u(-8,14),u(-8,14)); kn=(u(0,16),u(0,16)); ap=(u(0,10),u(0,10)); ft=(0,0)
    elif k=='sit': r=u(4,26); th=(u(70,96),u(70,96)); kn=(u(35,105),u(35,105)); ap=(u(-3,20),u(-3,20)); ft=(u(-10,20),u(-10,20))
    elif k=='lounge': r=u(25,56); th=(u(66,118),u(66,118)); kn=(u(0,100),u(0,100)); ap=(u(-4,18),u(-4,18)); ft=(u(0,35),u(0,35))
    elif k=='lie': r=u(55,76); th=(u(74,112),u(74,112)); kn=(u(0,70),u(0,70)); ap=(u(-3,16),u(-3,16)); ft=(u(0,35),u(0,35))
    elif k=='tailor': r=u(5,25); th=(u(72,92),u(72,92)); kn=(u(105,130),u(105,130)); ap=(u(38,58),u(38,58)); ft=(u(0,20),u(0,20)); side=[1,1]
    else: r=u(5,30); th=(u(74,84),u(96,108)); kn=(u(60,95),u(55,95)); ap=(u(0,8),u(-22,-10)); ft=(u(0,15),u(0,30))
    T['spine05']=rot(X,-d(r))
    for i,(s,sg) in enumerate((('L',1),('R',-1))):
        U=rot((0,0,1),sg*d(ap[i]))@rot(X,-d(th[i])); T['upperleg01.'+s]=U; ax=U@np.array(X,float)
        if side[i]: ax=rot(U@np.array([0,0,-1.]),-sg*d(u(55,80)))@ax
        T['lowerleg01.'+s]=rot(ax,d(kn[i])); T['foot.'+s]=rot(X,d(ft[i])*.6)
        a=R.random()
        if a<.42: T['upperarm01.'+s]=rot(X,d(u(20,50)))@rot((0,1,0),sg*d(u(0,25))); T['lowerarm01.'+s]=rot(X,-d(u(0,20)))      # behind the phone, not in view
        elif a<.8: T['upperarm01.'+s]=rot(X,-d(u(8,40)))@rot((0,1,0),sg*d(u(18,34))); T['lowerarm01.'+s]=rot(X,-d(u(0,35)))      # on the leg
        else: T['upperarm01.'+s]=rot(X,-d(u(50,95)))@rot((0,1,0),sg*d(u(10,34))); T['lowerarm01.'+s]=rot((R.uniform(-.4,.4),0,-sg*.5+.01),d(u(0,35)))      # stretched out into the picture
    return k,T
def ids():      # the same picture again, in flat colours that say what is what: red outfit, green skin, blue shoes
    for o in bpy.data.objects:
        if o.type!='MESH': continue
        c=(0,1,0) if o.name.startswith('body') else (0,0,1) if o.name.startswith('shoes') else (1,0,0); m=bpy.data.materials.new('id'); m.use_nodes=True; n=m.node_tree; n.nodes.clear(); e=n.nodes.new('ShaderNodeEmission'); e.inputs['Color'].default_value=(*c,1); q=n.nodes.new('ShaderNodeOutputMaterial'); n.links.new(e.outputs[0],q.inputs[0])
        for i in range(len(o.data.materials)): o.data.materials[i]=m
def one(i):
    R=random.Random(1000+i); sex=R.choice(['male','female']); h=Human(**MACRO(sex,R.choice(['young','young','old']),R.choice(['caucasian','african','asian']),R.choice(['averagemuscle','averagemuscle','maxmuscle','minmuscle']),R.choice(['averageweight','averageweight','maxweight','minweight'])))
    k,T=pose(R); P=h.pose(T); eye=(h.where(P,'eye.L','head')+h.where(P,'eye.R','head'))/2; phone=eye+np.array([R.uniform(-.1,.1),-R.uniform(.24,.46),-R.uniform(-.03,.24)]); outfit=R.choice(MEN if sex=='male' else WOMEN); shoes=[] if R.random()<.5 else ['shoes_shoes0%d'%R.randint(1,6)]; skin=R.choice([s for s in SK if ('_male' in s)==(sex=='male')] or SK)
    reset(); wearing(h,[outfit]+shoes,skin,P,at=-phone); hd=R.choice(HD); s=bpy.context.scene; w=bpy.data.worlds.new('w'); s.world=w; w.use_nodes=True; n=w.node_tree; e=n.nodes.new('ShaderNodeTexEnvironment'); e.image=bpy.data.images.load(hd); n.links.new(e.outputs['Color'],n.nodes['Background'].inputs['Color'])
    rz=R.uniform(0,2*math.pi); mp=n.nodes.new('ShaderNodeMapping'); tc=n.nodes.new('ShaderNodeTexCoord'); mp.inputs['Rotation'].default_value[2]=rz; n.links.new(tc.outputs['Generated'],mp.inputs['Vector']); n.links.new(mp.outputs['Vector'],e.inputs['Vector'])
    c=bpy.data.cameras.new('c'); o=link(bpy.data.objects.new('c',c)); o.rotation_euler=(d(90),0,d(180)); c.type='PANO'; c.panorama_type='EQUIRECTANGULAR'; c.clip_start=.17; s.camera=o
    s.render.engine='CYCLES'; s.render.threads_mode='FIXED'; s.render.threads=threads; s.render.film_transparent=True; s.render.resolution_x,s.render.resolution_y=2048,1024; s.render.resolution_percentage=100; s.cycles.samples=20; s.cycles.use_denoising=True; s.cycles.denoiser='OPENIMAGEDENOISE'; s.view_settings.view_transform='Raw'; s.view_settings.look='None'; s.view_settings.exposure=-3; s.render.use_border=True; s.render.border_min_x,s.render.border_max_x,s.render.border_min_y,s.render.border_max_y=.14,.86,0,.62
    f=s.render.image_settings; f.file_format='PNG'; f.color_mode='RGBA'; f.color_depth='16'; s.render.filepath=OUTD+f'{i:03d}_c.png'; bpy.ops.render.render(write_still=True)
    ids(); s.cycles.samples=4; s.cycles.use_denoising=False; s.view_settings.exposure=0; f.color_depth='8'; s.render.filepath=OUTD+f'{i:03d}_i.png'; bpy.ops.render.render(write_still=True); json_=dict(pose=k,outfit=outfit,shoes=shoes,skin=skin,hdr=hd,turn=rz); open(OUTD+f'{i:03d}.json','w').write(__import__('json').dumps(json_)); print('body',i,k,outfit,flush=True)
for i in range(first,first+count):
    try: t=time.time(); one(i); print('  took',round(time.time()-t,1),flush=True)
    except Exception: traceback.print_exc()
print('ALL DONE')

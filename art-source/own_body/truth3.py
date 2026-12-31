# Views of the test bodies in rooms, with their true outline: other rooms and lenses than before, and clean edges. → truth3.pkl (body, room, pitch, yaw, half, rgb 180x320, outline 90x160)
import numpy as np, cv2, pickle, itertools; exec(open('/home/user/work/legs/viewonly.py').read()); rng=np.random.default_rng(5); out=[]
for r in ('hotel_room','comfy_cafe','gear_store','garage','blinds','poly_haven_studio'):
    room=cv2.resize(cv2.imread(f'/home/user/work/bg/{r}.jpg'),(4096,2048),interpolation=cv2.INTER_AREA).astype('f4')
    for b in ('stand_jeans','sit_jeans','lounge_bare','feetup_jeans','moved_jeans'):
        im=cv2.imread(f'/home/user/work/legs/own/{b}.png',-1).astype('f4'); a=im[...,3:]/255; g=np.exp(rng.normal(0,.35)); p=np.dstack([im[...,:3]*a*g+np.roll(room,int(rng.integers(0,4096)),1)*(1-a),a*255]).clip(0,255).astype(np.uint8)
        for pitch,yaw in itertools.product((-65,-48,-34,-22,-10,2),(-40,0,40)):
            half=float(rng.choice([.63,.66,.55,.33])); v=view(p,np.radians(yaw+rng.normal(0,8)),np.radians(pitch+rng.normal(0,4)),640,360,half); out.append((b,r,pitch,yaw,half,cv2.resize(v[...,2::-1],(320,180),interpolation=cv2.INTER_AREA),cv2.resize(v[...,3],(160,90),interpolation=cv2.INTER_AREA)))
pickle.dump(out,open('/home/user/work/legs/truth3.pkl','wb')); has=[(t[6]>127).mean()>.01 for t in out]; print(len(out),'views, legs in',sum(has))
o=[]
for t in out[4::23][:20]: v=t[5][...,::-1].copy(); m=cv2.resize(t[6],(320,180))>127; v[m]=(v[m]*.6+np.array([40,140,255])*.4).astype(np.uint8); o.append(v)
cv2.imwrite('/home/user/work/shots/truth3.jpg',np.vstack([np.hstack(o[i:i+5]) for i in range(0,len(o),5)]),[1,85])

# Makes the marks that bullets leave on different things: plaster, stone, wood, couches, curtains, glass and TVs, metal, and a plain one,
# and what an explosion leaves. Each is built as a height map with what shows inside it, then turned into light-independent pictures: which
# way every dot faces, how much of it is new material and how bright that is, and how much light reaches it.
# python bullet_marks.py folder [only,these]      and then      python bullet_marks.py folder pack ../art
import sys, os, numpy as np, cv2
from scipy.spatial import cKDTree
from scipy.ndimage import gaussian_filter as blur
S=1024; T=2*np.pi; Y,X=np.mgrid[0:S,0:S]; X=(X+.5)/S*2-1; Y=1-(Y+.5)/S*2; R=np.hypot(X,Y); A=np.arctan2(Y,X); PX=2/S      # from -1 to 1, y up
st=lambda a,b,x: (lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
def noise(rng,n,octaves=4,stretch=(1,1),gain=.5):      # smooth noise, about -1 to 1. n: how many bumps across
    o=np.zeros((S,S),'f'); k=1.; t=0
    for i in range(octaves):
        a=max(2,int(n*2**i*stretch[1])),max(2,int(n*2**i*stretch[0])); g=rng.standard_normal((a[0]+3,a[1]+3)).astype('f'); M=np.float32([[S/a[1],0,-S/a[1]*1.5],[0,S/a[0],-S/a[0]*1.5]]); o+=k*cv2.warpAffine(g,M,(S,S),flags=cv2.INTER_CUBIC,borderMode=cv2.BORDER_REFLECT); t+=k*k; k*=gain
        if max(a)>S/2: break
    return o/np.sqrt(t)/1.3
def ring(rng,n,rough=1.):      # a wobbly number for every way round
    k=np.arange(1,n+1); a=rng.standard_normal(n)/k**rough; b=rng.uniform(0,T,n); f=np.zeros(4096); t=np.linspace(-np.pi,np.pi,4096,endpoint=False)
    for i in range(n): f+=a[i]*np.cos(k[i]*t+b[i])
    f/=np.abs(f).max()+1e-6; return f
at=lambda f,a=A: np.interp(a,np.linspace(-np.pi,np.pi,len(f),endpoint=False),f,period=T)
def cells(rng,n,pull=0.,warp=None):      # broken pieces: number of the piece, distance to its edge, and the middles. pull: more, smaller ones near the middle
    p=rng.uniform(-1.1,1.1,(n,2)); r=np.hypot(*p.T); p*=(r[:,None]+1e-3)**pull; q=np.stack([X,Y],-1) if warp is None else np.stack([X+warp[0],Y+warp[1]],-1); d,i=cKDTree(p).query(q.reshape(-1,2),k=2); d=d.reshape(S,S,2); i=i.reshape(S,S,2); a,b=p[i[...,0]],p[i[...,1]]
    e=((q-(a+b)/2)*(a-b)).sum(-1)/(np.linalg.norm(a-b,axis=-1)+1e-9); return i[...,0],np.abs(e),p
def cracks(rng,n,r0,r1,wide=.011,wander=.32,branch=.5,start=None):      # thin lines that run outwards; dark = depth of the crack 0..1
    im=np.zeros((S,S),'f'); big=np.zeros((S,S),'f'); px=lambda p:(int((p[0]+1)/2*S*16),int((1-p[1])/2*S*16))
    def run(p,a,left,w,depth):
        total=left; step=.035
        while left>0:
            q=(p[0]+np.cos(a)*step,p[1]+np.sin(a)*step); k=left/total; ww=max(1,int(round(w*k**.6*S/2))); cv2.line(im,px(p),px(q),float(.35+.65*k),ww,cv2.LINE_AA,4); p=q; left-=step; a+=rng.normal(0,wander*.55); out=np.arctan2(p[1],p[0]); a+=.18*np.arctan2(np.sin(out-a),np.cos(out-a))
            if rng.random()<branch*step*4 and depth<2: run(p,a+rng.choice([-1,1])*rng.uniform(.4,1.),left*rng.uniform(.35,.8),w*.65,depth+1)
    a0=rng.uniform(0,T) if start is None else start
    for i in range(n): a=a0+(i+rng.uniform(-.32,.32))*T/n; run((np.cos(a)*r0,np.sin(a)*r0),a,(r1-r0)*rng.uniform(.45,1.),wide*rng.uniform(.6,1.2),0)
    return im
def reach(h,strong=1.,far=.22):      # how much light gets to every dot past what stands round it
    o=np.zeros((S,S),'f'); small=cv2.resize(h.astype('f'),(512,512),interpolation=cv2.INTER_AREA); n=14; o=np.zeros((512,512),'f')
    for i in range(n):
        a=T*i/n; top=np.zeros((512,512),'f')
        for d in np.geomspace(1.5,far*256,9): M=np.float32([[1,0,-np.cos(a)*d],[0,1,np.sin(a)*d]]); g=cv2.warpAffine(small,M,(512,512),borderMode=cv2.BORDER_REPLICATE); top=np.maximum(top,(g-small)/(d/256)*strong)
        o+=1/np.sqrt(1+top*top)
    return cv2.resize(o/n,(S,S),interpolation=cv2.INTER_LINEAR)
def slope(h,strong=1.): gy,gx=np.gradient(h.astype('f'),PX); return np.clip(-gx*strong,-3,3),np.clip(gy*strong,-3,3)      # to the right, up
def done(h,cover,tone,dark=1.,strong=1.,mask=None,ao=1.):      # dark: light lost besides what `reach` finds
    nx,ny=slope(h,strong); l=np.sqrt(1+nx*nx+ny*ny); o=reach(h,ao)*dark; m=np.maximum.reduce([cover,st(.03,.16,np.hypot(nx,ny)/l),st(.015,.08,1-o)]) if mask is None else mask
    edge=1-st(.86,.985,np.maximum(np.abs(X),np.abs(Y))); return dict(nx=nx/l*edge,ny=ny/l*edge,cover=np.clip(cover,0,1)*edge,tone=np.clip(tone,0,1),light=1-(1-np.clip(o,0,1))*edge,mask=np.clip(m,0,1)*edge)

# ---- plaster: the paint is broken off in pieces, white plaster shows, a dark hole in the middle, thin cracks run out
def plaster(seed,size=.42,n=6):
    g=np.random.default_rng(seed); w=noise(g,6,4)*.022,noise(g,6,4)*.022; i,e,p=cells(g,190,.4,w); a=np.arctan2(p[:,1],p[:,0]); r=np.hypot(*p.T); out=size*(1+.34*at(ring(g,5,.5),a)); gone=r<out*g.uniform(.84,1.14,len(p)); loose=(~gone)&(r<out*1.42)&(g.random(len(p))<.34)
    pit=blur(gone[i].astype('f'),1.1); inner=blur(gone[i].astype('f'),16); big=noise(g,7,3); rough=noise(g,17,5,gain=.58); fine=noise(g,110,2); tilt=g.normal(0,1,(len(p),2)); facet=((X-p[i][...,0])*tilt[i][...,0]+(Y-p[i][...,1])*tilt[i][...,1])
    cone=np.clip(1-R*(1+.22*big+.07*rough)/(size*.80),0,1); step=st(0,.06,cone); hole=1-st(-.014,.014,R-size*(.20+.06*at(ring(g,9,.6))+.02*rough))
    h=-pit*(.014+step*(.018+.17*cone)+facet*(.07+.26*step)+rough*(.0025+.011*step)+fine*.0012)-hole*.35; lift=np.where(loose[i],1.,0); h+=lift*(np.clip(1.25-R/(size*1.3),0,1)*.05+.006)*st(0,.015,e)
    gap=(1-st(.0012,.0055*(1+.7*np.clip(noise(g,14,3),-1,1)),e))*lift*(1-pit)*st(-.5,.2,noise(g,9,2)); line=np.maximum(cracks(g,n,size*.8,.95,.0085,.34),gap*.75)*(1-pit); h-=line*.03
    tone=.90+.03*fine+.03*rough-step*(.10+.30*cone)-.10*step*np.clip(rough-.7,0,1); edge=pit*(1-st(.45,.85,inner)); tone=tone*(1-edge*.22); tone=tone*(1-hole)+.012*hole
    dust=np.exp(-np.maximum(0,np.hypot(X,(Y+.12)*np.where(Y<-.12,.68,1.15))-size*.85)*6.5)*.36*(.55+.45*np.clip(noise(g,9,4),-1,1))*(1-pit); cover=np.maximum(np.maximum(pit,hole),dust); tone=np.where(pit+hole>.02,tone,.88)
    return done(h,cover,tone,1-line*.72,1.,ao=1.25)
# ---- stone, tiles, concrete: a sharp-edged chip in steps, lighter inside, a few short straight cracks
def stone(seed,size=.42,n=5):
    g=np.random.default_rng(seed); i,e,p=cells(g,75,.45); a=np.arctan2(p[:,1],p[:,0]); r=np.hypot(*p.T); out=size*(1+.34*at(ring(g,4,.4),a)); gone=r<out; pit=blur(gone[i].astype('f'),.9); level=np.clip(1-r/out,0,1)[i]; tilt=g.normal(0,.55,(len(p),2))
    f=((X-p[i][...,0])*tilt[i][...,0]+(Y-p[i][...,1])*tilt[i][...,1]); rough=noise(g,34,4,gain=.6); h=-pit*(.022+.10*blur(level,3)+f*.3+.009*rough); hole=1-st(-.02,.02,R-size*(.2+.07*at(ring(g,7,.6)))); h-=hole*.10
    line=cracks(g,n,size*.8,.9,.009,.16,.3)*(1-pit); h-=line*.03; chips=np.zeros((S,S),'f')
    for _ in range(9): q=g.uniform(.95,1.7)*size; b=g.uniform(0,T); c=(q*np.cos(b),q*np.sin(b)); s=g.uniform(.012,.035); t=np.sort(g.uniform(0,T,5)); cv2.fillPoly(chips,[np.int32([[(c[0]+s*np.cos(j)*g.uniform(.6,1.2)+1)/2*S*8,(1-c[1]-s*np.sin(j)*g.uniform(.6,1.2))/2*S*8] for j in t])],1.,cv2.LINE_AA,3)
    h-=chips*.02; tone=.60+.07*rough-.12*blur(level,5); tone=tone*(1-hole*.72); dust=np.exp(-np.maximum(0,R-size)*8)*.26*(.6+.4*np.clip(noise(g,8,4),-1,1)); solid=np.maximum(pit,chips); return done(h,np.maximum(solid,dust*(1-solid)),np.where(solid>.02,tone,.72),1-line*.75,1.,ao=1.1)
# ---- wood: torn open along the grain, which runs up and down. Pale fresh wood, splinters that stand up, long thin splits
def wood(seed,size=.56):
    g=np.random.default_rng(seed); fibre=noise(g,46,3,(4,.045),.7); streak=noise(g,13,3,(4,.06),.6); h=np.zeros((S,S),'f'); fresh=np.zeros((S,S),'f'); deep=np.zeros((S,S),'f')
    def sliver(x0,y0,long,wide,lean,taper=2.):      # how deep inside a long thin piece every dot is, 0 to 1, and how far along it
        dx,dy=X-x0,Y-y0; c,s=np.cos(lean),np.sin(lean); u=dy*c+dx*s; v=dx*c-dy*s; t=u/long; w=wide*np.clip(1-np.abs(t)**taper,0,1); return np.clip(1-np.abs(v)/np.maximum(w,1e-4),0,1)*(np.abs(t)<1),t,v
    for k in range(26):      # what has been torn out
        x=g.uniform(-1,1)*size*.40; L=size*g.uniform(.45,1.25)*(1-.62*(x/size/.42)**2); m,t,v=sliver(x,g.normal(0,size*.14),L,size*g.uniform(.06,.12),g.normal(0,.02)); q=st(0,.22,m); d=g.uniform(.014,.05); h=np.where(-q*d<h,-q*d,h); fresh=np.maximum(fresh,st(.0,.12,m)); deep=np.maximum(deep,q*d)
    hole=1-st(-.018,.018,np.hypot(X*1.3,Y*.72)-size*(.15+.05*at(ring(g,8,.5))+.018*fibre)); h-=.10*np.exp(-(np.hypot(X*1.5,Y*.62)/size/.34)**2)*fresh+hole*.4+fresh*(.004*fibre+.007*streak); split=np.zeros((S,S),'f')
    for k in range(4): x=g.normal(0,size*.13); s=g.choice([-1,1]); L=g.uniform(.08,.16); m,t,v=sliver(x,s*(size*.95+L*.3),L,g.uniform(.005,.009),g.normal(0,.02),1.3); split=np.maximum(split,st(.05,.6,m)*(1-.5*np.abs(t)))
    split*=1-fresh; h-=split*.05; tone=.85+.11*np.clip(fibre,-1.6,1.6)+.05*np.clip(streak,-1.4,1.4)-2.2*np.clip(deep-.02,0,1)-.42*np.exp(-(np.hypot(X*1.4,Y*.66)/size/.27)**2); up=np.full((S,S),-9.,'f'); lit=np.zeros((S,S),'f'); new=np.zeros((S,S),'f')
    for k in range(13):      # splinters that are still held at one end and stand up at the other
        s=g.choice([-1,1]); x=g.normal(0,size*.24); L=size*g.uniform(.20,.46); m,t,v=sliver(x,s*size*g.uniform(.12,.72),L,size*g.uniform(.030,.058),g.normal(0,.13),1.3); z=.012+g.uniform(.04,.10)*np.clip(.5-s*t*.5,0,1)**1.4+m*.020+fibre*.003; take=(m>.04)&(z>up); up[take]=z[take]; lit[take]=1; new[take]=g.random()<.75
    lit=blur(lit,.7); h=np.where(up>-1,up,h); fresh=np.maximum(fresh*(1-lit),lit*blur(new,.7)); tone=np.where(up>-1,.93+.06*np.clip(fibre,-1.5,1.5),tone); tone=np.clip(tone,.12,1); dark=hole*(1-lit); tone=tone*(1-dark)+.015*dark; cover=np.maximum(fresh,dark)
    return done(blur(h,.9),cover,tone,1-split*.7,.62,mask=np.maximum.reduce([cover,lit,st(.05,.3,split),st(.03,.14,1-reach(h,.7))]),ao=.72)
# ---- a couch or a bed: the cover is ripped open, its edges curl outwards and white stuffing swells out between them
def soft(seed,size=.66):
    g=np.random.default_rng(seed); lean=g.uniform(.12,.6)*g.choice([-1,1]); u=X*np.cos(lean)+Y*np.sin(lean); v=Y*np.cos(lean)-X*np.sin(lean); wob=noise(g,5,3); v0=v-.05*np.sin(u*4+g.uniform(0,6))-.02*wob; q=np.abs(u)/size; b=size*(.36*np.clip(1-q**2.1,0,1)*(1+.20*noise(g,6,3)+.05*noise(g,26,2)))-.05*st(.93,1.1,q); d=np.abs(v0)-b; inside=1-st(-.010,.010,d); out=np.maximum(d,0); s_=np.sign(v0)
    tug=np.sin(u*17+2.4*noise(g,4,2)+s_*1.3); curl=np.clip(1.15-q,0,1)**.5; roll=.10*np.exp(-((out-.030)/.032)**2)*(1+.35*noise(g,9,2))*(1+.25*tug); h=(roll+.028*tug*np.exp(-out/.12)+.03*np.exp(-out/.16)+.02*noise(g,8,3)*np.exp(-out/.2))*curl; seam=np.exp(-np.maximum(out-.075,0)/.045)*st(.05,.085,out)*curl      # a lip of cloth, and its shadow
    heap=np.zeros((S,S),'f'); lump=noise(g,9,5,gain=.62); wisp=noise(g,22,4,gain=.7)      # the stuffing: a heap of soft lumps
    for k in range(20): t=g.uniform(-.84,.84); r=size*g.uniform(.24,.39)*(1-.42*t*t); a=t*size; c=g.normal(0,.10)*size*(1-t*t)+.05*np.sin(a*4); cx,cy=a*np.cos(lean)-c*np.sin(lean),a*np.sin(lean)+c*np.cos(lean)-size*.035; heap=np.maximum(heap,np.sqrt(np.clip(1-((X-cx)**2+(Y-cy)**2)/(r*r),0,1))*r*g.uniform(.45,.75))
    heap=blur(heap,7); near=st(.0,.03,heap); body=st(.02,.085,heap+(.020*lump+.012*wisp)*near)*near; curls=np.zeros((S,S),'f'); hair=np.zeros((S,S),'f'); px=lambda q:np.int32(np.stack([(q[:,0]+1)/2*S*8,(1-q[:,1])/2*S*8],-1))
    for k in range(5200):
        a=g.uniform(-1,1)*size; c=g.uniform(-1,1)*size*.6; x,y=a*np.cos(lean)-c*np.sin(lean),a*np.sin(lean)+c*np.cos(lean); m=12; w=g.uniform(0,T)+np.cumsum(g.normal(0,.22,m)+g.normal(0,.15)); l=g.uniform(.008,.020); line=px(np.stack([x+np.cumsum(np.cos(w))*l,y+np.cumsum(np.sin(w))*l],-1)); cv2.polylines(curls,[line],False,float(g.uniform(0,1.)),2,cv2.LINE_AA,3)
        if k%9==0: cv2.polylines(hair,[line],False,float(g.uniform(.5,1.)),2,cv2.LINE_AA,3)
    puff=np.maximum(body,blur(hair,1.2)*.75*st(.11,.0,blur((1-body),24)-.62)); fluff=blur(curls,1.6)-.5; crease=np.clip(blur(heap,14)-heap,0,1); H=np.where(puff>.4,.06+heap*.95+.012*lump+.006*fluff,h-inside*.08); H=blur(H,2.6)*puff+blur(H,1.4)*(1-puff); threads=np.zeros((S,S),'f')
    for k in range(34): t=g.uniform(-.9,.9); s1=g.choice([-1,1]); a=t*size; c=s1*size*.36*(1-abs(t)**2.1); m=8; w=(np.pi/2*s1)+g.normal(0,.8)+np.cumsum(g.normal(0,.28,m)); aa,cc=a+np.cumsum(np.cos(w))*.012,c+np.cumsum(np.sin(w))*.012; cv2.polylines(threads,[px(np.stack([aa*np.cos(lean)-cc*np.sin(lean),aa*np.sin(lean)+cc*np.cos(lean)],-1))],False,1.,2,cv2.LINE_AA,3)
    tone=np.clip(.97+.06*fluff+.03*lump-1.9*crease-.10*np.exp(-heap/.03),.55,1)*puff+(1-puff)*(.16+.10*np.exp(-np.maximum(0,.06-heap)/.03)); cover=np.maximum(puff,inside*(1-puff)*(1-threads*.8)); k=done(H,cover,tone,1-(.45*seam+.22*np.exp(-out/.10)*curl*(1-st(.0,.05,out)))*(1-puff),.62,mask=None,ao=.42); k['light']=np.maximum(k['light'],.70*puff); return k
# ---- a curtain or a rug: a rip that hangs open along the threads, with loose ends round it
def cloth(seed,size=.60):
    g=np.random.default_rng(seed); lean=g.uniform(-.16,.16); u=X*np.cos(lean)+Y*np.sin(lean); v=Y*np.cos(lean)-X*np.sin(lean); q=v/size; u=u-.03*np.sin(v*5+g.uniform(0,6))-.012*noise(g,9,2); w=size*(.17*np.clip(1-np.abs(q)**1.5,0,1)+.11*np.exp(-((q-g.uniform(-.12,.12))/.20)**2))*(1+.10*noise(g,14,3))-.03*st(.9,1.05,np.abs(q)); d=np.abs(u)-w; inside=1-st(-.007,.007,d); out=np.maximum(d,0)
    h=.05*np.exp(-out/.045)*(d>0)*(1+.5*noise(g,8,2))+.05*np.exp(-out/.20)*np.sin(np.arctan2(v,u)*4+g.uniform(0,6))*(d>0)*np.clip(1.2-np.abs(q),0,1); h-=inside*.16; px=lambda q_:np.int32(np.stack([(q_[:,0]+1)/2*S*8,(1-q_[:,1])/2*S*8],-1)); threads=np.zeros((S,S),'f'); ends=np.zeros((S,S),'f')
    for k in range(64):      # loose ends hang into the rip and round it
        t=g.uniform(-1,1)*.95; s=g.choice([-1,1]); wide=float(size*(.17*max(0,1-abs(t)**1.5)+.11*np.exp(-(t/.20)**2))); m=9; a=(np.pi if s>0 else 0)+g.normal(0,.5)+np.cumsum(g.normal(0,.22,m)); uu=s*wide+np.cumsum(np.cos(a))*.012*g.uniform(.5,1.6); vv=t*size+np.cumsum(np.sin(a))*.012-np.arange(m)*.004; line=px(np.stack([uu*np.cos(lean)-vv*np.sin(lean),uu*np.sin(lean)+vv*np.cos(lean)],-1)); cv2.polylines(threads,[line],False,1.,int(g.integers(2,4)),cv2.LINE_AA,3)
    h=h+threads*.05; shade_=np.exp(-np.maximum(0,-d)/.03)*inside; tone=.055+.10*(1-shade_)*0+.05*st(-.2,.9,q)*inside; cover=inside*(1-threads*.9); return done(blur(h,1.2),cover,tone,1-inside*threads*.20,.75,ao=.9)
# ---- metal: a dent with a hole, the paint flaked off round it so that bright metal shows
def metal(seed,size=.50):
    g=np.random.default_rng(seed); q=R/size; h=-.16*np.exp(-(q/.62)**2)+.03*np.exp(-((q-1.05)/.22)**2); m=int(g.integers(5,8)); petals=np.cos(A*m+g.uniform(0,T)+.6*at(ring(g,4))); edge=size*(.25+.05*petals+.03*at(ring(g,11,.5))); hole=1-st(-.008,.008,R-edge); h+=.05*np.exp(-np.maximum(R-edge,0)/.03)*(1+.7*petals)*(1-hole); h-=hole*.35
    i,e,p=cells(g,260,.3,(noise(g,8,2)*.012,noise(g,8,2)*.012)); r=np.hypot(*p.T); bare=r<size*(.62+.26*at(ring(g,8,.4),np.arctan2(p[:,1],p[:,0])))*g.uniform(.8,1.2,len(p)); flake=blur(bare[i].astype('f'),1.); h-=flake*.010; brushed=noise(g,60,2,(.12,1)); scratch=np.zeros((S,S),'f'); px=lambda x,y:(int((x+1)/2*S*8),int((1-y)/2*S*8))
    for k in range(26): b=g.uniform(0,T); r0,r1=size*g.uniform(.3,.7),size*g.uniform(.8,1.5); cv2.line(scratch,px(r0*np.cos(b),r0*np.sin(b)),px(r1*np.cos(b+.04),r1*np.sin(b+.04)),float(g.uniform(.3,1)),1,cv2.LINE_AA,3)
    tone=.72+.10*brushed; tone=tone*(1-hole)+.01*hole; cover=np.maximum.reduce([flake,hole,scratch*.55*(1-st(size*1.1,size*1.6,R))]); return done(h,cover,tone,1.,1.1,ao=1.1)
# ---- anything else: a small dark hole with a rough edge
def plain(seed,size=.42):
    g=np.random.default_rng(seed); f=ring(g,9,.6); hole=1-st(-.014,.014,R-size*(.52+.10*at(f))); rim=size*(.92+.15*at(ring(g,8,.8))); pit=1-st(-.02,.02,R-rim); rough=noise(g,22,4,gain=.6); h=-pit*(.03+.05*np.clip(1-R/size,0,1)+.010*rough)-hole*.3+.02*np.exp(-np.maximum(R-rim,0)/.05)*(1-pit); line=cracks(g,4,size*.8,.62,.008,.3,.2)*(1-pit); h-=line*.03
    tone=(.42+.08*rough)*(1-hole)+.012*hole; dust=np.exp(-np.maximum(0,R-size)*7)*.22*(.6+.4*np.clip(noise(g,9,3),-1,1)); return done(h,np.maximum(np.maximum(pit*.72,hole),dust*(1-pit)),np.where(pit+hole>.02,tone,.55),1-line*.7,1.)
# ---- glass: a small hole, crushed glass round it, long cracks outwards and rings of cracks between them. Every piece sits a little askew,
# so what is seen in it or through it shifts: `nx`, `ny` say which way, `light` how much brighter or darker it is (.5: the same).
def glass(seed,arms=17,size=.045):
    g=np.random.default_rng(seed); a=np.sort(np.linspace(0,T,arms,endpoint=False)+g.uniform(-.13,.13,arms)); far=np.where(g.random(arms)<.62,g.uniform(.74,.97,arms),g.uniform(.4,.7,arms)); radii=[.105,.19,.30,.45,.64]; keep=[1.,.95,.8,.5,.28]; B=np.zeros((S,S),'f'); D=np.zeros((S,S),'f'); W=np.zeros((S,S),'u1'); Q=16; px=lambda x,y:(int((x+1)/2*S*Q),int((1-y)/2*S*Q))
    path=[]      # each long crack wanders a little
    for k in range(arms):
        rr=np.linspace(size,far[k],15); off=np.cumsum(g.normal(0,.017,15)); path.append((rr,a[k]+off))
    ang=lambda k,r: float(np.interp(r,*path[k%arms]))
    def line(p,q,b,w): cv2.line(B,px(*p),px(*q),float(b),w,cv2.LINE_AA,4); cv2.line(D,px(p[0]+.0055,p[1]-.0055),px(q[0]+.0055,q[1]-.0055),float(b*.8),w,cv2.LINE_AA,4); cv2.line(W,px(*p),px(*q),255,2,cv2.LINE_8,4)
    pt=lambda k,r: (r*np.cos(ang(k,r)),r*np.sin(ang(k,r)))
    for k in range(arms):
        rr=path[k][0]; b=g.uniform(.6,1)
        for j in range(14): line(pt(k,rr[j]),pt(k,rr[j+1]),b*g.uniform(.65,1.05)*(1-.55*(rr[j]/far[k])**3),3 if rr[j]<.35 else 2)
    for r,q in zip(radii,keep):
        for k in range(arms):
            if g.random()>q or far[k]<r or far[(k+1)%arms]<r: continue
            s,t=r*g.uniform(.88,1.12),r*g.uniform(.88,1.12); s,t=min(s,far[k]*.98),min(t,far[(k+1)%arms]*.98); p0,p1=pt(k,s),pt(k+1,t); m=((p0[0]+p1[0])/2*1.03,(p0[1]+p1[1])/2*1.03); b=g.uniform(.45,1.); line(p0,m,b,2); line(m,p1,b,2)
    _,piece=cv2.connectedComponents(255-cv2.dilate(W,np.ones((2,2),'u1')),connectivity=4); n=piece.max()+1; tx,ty,tl=g.normal(0,.42,n),g.normal(0,.42,n),g.normal(0,.17,n); count=np.bincount(piece.ravel(),minlength=n); big=count>S*S*.10; tx[big]=ty[big]=tl[big]=0; tx[0]=ty[0]=tl[0]=0; fall=st(1.,.35,R)
    nx,ny,li=blur(tx[piece]*fall,1.),blur(ty[piece]*fall,1.),blur(tl[piece]*fall,1.); hole=1-st(-.008,.008,R-size*(1+.35*at(ring(g,7,.3)))); crush=np.clip(1-(R-size)/.085,0,1)**1.1*(1-hole); grit=np.clip(.55+.6*noise(g,75,3,gain=.8),0,1); white=np.clip(crush*grit*1.5,0,1); rays=np.zeros((S,S),'f')
    for k in range(70): b=g.uniform(0,T); r1=size+g.uniform(.05,.2); cv2.line(rays,px(size*np.cos(b),size*np.sin(b)),px(r1*np.cos(b+g.normal(0,.05)),r1*np.sin(b+g.normal(0,.05))),float(g.uniform(.2,.8)),1,cv2.LINE_AA,4)
    B=np.clip(np.maximum(B,rays*.8)+white*.75,0,1)*(1-hole); return dict(nx=np.clip(nx,-1,1),ny=np.clip(ny,-1,1),cover=hole,tone=blur(B,.8),light=np.clip(.5+li-.33*blur(D,.8)*(1-white),0,1),mask=np.ones((S,S),'f'))
# ---- what an explosion leaves: soot thrown outwards, a ragged crater in the middle
def scorch(seed):
    g=np.random.default_rng(seed); f=ring(g,40,.25); f2=ring(g,90,.1); streak=.5+.5*at(f); fine=.5+.5*at(f2); q=R/(.42+.42*streak+.12*fine); cloud=np.clip(noise(g,6,5,gain=.6),-1.3,1.3); soot=np.clip(1.15-q**1.2+.20*cloud*st(.15,.5,R),0,1)*.93; crater=plaster(seed+7,.24,7); h=crater
    drops=np.zeros((S,S),'f')
    for k in range(60): b=g.uniform(0,T); r=g.uniform(.45,.92); s=g.uniform(.004,.013); u=(X-r*np.cos(b))*np.cos(b)+(Y-r*np.sin(b))*np.sin(b); v=-(X-r*np.cos(b))*np.sin(b)+(Y-r*np.sin(b))*np.cos(b); drops=np.maximum(drops,1-st(-.003,.003,np.hypot(u/3.4,v)-s))
    soot=np.maximum(soot,drops*.75)*(1-st(.86,.98,R)); pit=st(.3,.7,crater['cover']); cover=np.maximum(soot,crater['cover']*pit); tone=np.where(pit>.5,crater['tone']*(.30+.25*st(.05,.22,R)),.012+.02*np.clip(cloud,0,1)); return dict(nx=crater['nx'],ny=crater['ny'],cover=cover,tone=tone,light=np.minimum(crater['light'],1-.25*soot),mask=np.maximum(cover,crater['mask']))

# name, how many tiles of 256 it takes across, and the pictures
LIST=[('glass',2,lambda:glass(5)),('glass',2,lambda:glass(11,15)),('scorch',2,lambda:scorch(3)),
 *[('plaster',1,lambda s=s,z=z,n=n:plaster(s,z,n)) for s,z,n in ((1,.42,6),(4,.39,5),(9,.46,7),(12,.41,4))],*[('wood',1,lambda s=s,z=z:wood(s,z)) for s,z in ((2,.60),(6,.55),(8,.62),(13,.57))],*[('soft',1,lambda s=s:soft(s)) for s in (1,5,7,9)],
 *[('stone',1,lambda s=s,z=z,n=n:stone(s,z,n)) for s,z,n in ((2,.45,6),(5,.41,4),(8,.47,5))],*[('cloth',1,lambda s=s:cloth(s)) for s in (3,4)],*[('metal',1,lambda s=s:metal(s)) for s in (1,6)],('plain',1,lambda:plain(2))]
PLANES=('nx','ny','cover','tone','light','mask'); COLS,ROWS=8,4
def pack(out,to):      # all of them on one sheet of 8 x 4 tiles, one grey picture for each plane. Prints where each one is: column, row, tiles across
    sheet=np.zeros((6,ROWS*256,COLS*256),'u1'); sheet[:2]=128; sheet[4]=255; free=np.ones((ROWS,COLS),bool); count={}; where={}
    for name,wide,_ in LIST:
        k=count.get(name,0); count[name]=k+1; a=np.load(f'{out}/{name}{k}.npy'); r,c=next((r,c) for r in range(ROWS-wide+1) for c in range(COLS-wide+1) if free[r:r+wide,c:c+wide].all()); free[r:r+wide,c:c+wide]=False; sheet[:,r*256:(r+wide)*256,c*256:(c+wide)*256]=a; where.setdefault(name,[]).append([c,r,wide])
    size=0
    for p,q,im in zip(PLANES,(84,84,78,82,80,74),sheet): f=f'{to}/marks_{p}.webp'; cv2.imwrite(f,im,[cv2.IMWRITE_WEBP_QUALITY,q]); size+=os.path.getsize(f); print(p,os.path.getsize(f)//1000,'KB')
    print(size//1000,'KB in all'); import json; print(json.dumps(where))
if __name__=='__main__':
    out=sys.argv[1]; os.makedirs(out,exist_ok=True); count={}
    if len(sys.argv)>3 and sys.argv[2]=='pack': pack(out,sys.argv[3]); sys.exit()
    only=sys.argv[2].split(',') if len(sys.argv)>2 else None
    for name,wide,make in LIST:
        k=count.get(name,0); count[name]=k+1
        if only and name not in only: continue
        d=make(); N=256*wide; a=np.stack([cv2.resize((d[p]*.5+.5 if p in('nx','ny') else d[p]).astype('f'),(N,N),interpolation=cv2.INTER_AREA) for p in PLANES],0); np.save(f'{out}/{name}{k}.npy',(np.clip(a,0,1)*255+.5).astype('u1')); print(name,k,a.shape,flush=True)

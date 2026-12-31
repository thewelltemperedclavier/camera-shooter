import numpy as np, cv2
def view(p,yaw,pitch,W=525,H=294,half=.63):
    X,Y=np.meshgrid((np.arange(W)+.5)/W*2-1,1-(np.arange(H)+.5)/H*2); d=np.stack([X*half,Y*half*H/W,-np.ones_like(X)],-1); c,q=np.cos(pitch),np.sin(pitch); y=d[...,1]*c-d[...,2]*q; z=d[...,1]*q+d[...,2]*c; x=d[...,0]; c,q=np.cos(yaw),np.sin(yaw); x,z=x*c-z*q,x*q+z*c; lon=np.arctan2(x,-z); lat=np.arctan2(y,np.hypot(x,z)); h,w=p.shape[:2]; return cv2.remap(p,((lon/2/np.pi+.5)*w).astype('f4'),((.5-lat/np.pi)*h).astype('f4'),cv2.INTER_LINEAR,borderMode=cv2.BORDER_WRAP)

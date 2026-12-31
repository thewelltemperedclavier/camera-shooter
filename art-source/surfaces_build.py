# Rebuilds DeepLab v3+ with MobileNetV2, trained on ADE20K (TensorFlow model zoo, Apache 2.0), at a small fixed size, lets it answer with
# what a thing is made of instead of what it is, and packs it for the phone. surfaces_build.py H W stride out.tflite [float|dyn|half]
import os, sys; os.environ['TF_CPP_MIN_LOG_LEVEL']='3'
import numpy as np, tensorflow as tf
HERE=os.path.dirname(os.path.abspath(__file__)); CKPT=os.environ.get('CKPT',HERE+'/ade/model.ckpt')
NAMES='background wall building sky floor tree ceiling road bed window grass cabinet sidewalk person earth door table mountain plant curtain chair car water painting sofa shelf house sea mirror rug field armchair seat fence desk rock wardrobe lamp bathtub railing cushion base box column signboard chest counter sand sink skyscraper fireplace refrigerator grandstand path stairs runway case pool_table pillow screen_door stairway river bridge bookcase blind coffee_table toilet flower book hill bench countertop stove palm kitchen_island computer swivel_chair boat bar arcade hovel bus towel light truck tower chandelier awning streetlight booth television airplane dirt_track apparel pole land bannister escalator ottoman bottle buffet poster stage van ship fountain conveyer canopy washer plaything swimming_pool stool barrel basket waterfall tent bag minibike cradle oven ball food step tank trade_name microwave pot animal bicycle lake dishwasher screen blanket sculpture hood sconce vase traffic_light tray ashcan fan pier crt plate monitor bulletin_board shower radiator glass clock flag'.split()
# What things are made of. Seen indoors, what belongs outdoors is seen through a window.
KINDS=['plain','wall','ceiling','floor','wood','soft','cloth','glass','screen','metal','stone','leaves','alive']
MADE={'wall':'wall column fireplace','ceiling':'ceiling','floor':'floor','wood':'cabinet door table shelf desk wardrobe bookcase chest coffee_table counter buffet bench stairs stairway step kitchen_island railing bannister base case pool_table bar bulletin_board cradle barrel fence signboard stool stage booth conveyer',
'soft':'bed sofa armchair seat cushion pillow ottoman swivel_chair','cloth':'curtain rug blanket towel apparel bag flag tent canopy awning',
'glass':'window mirror glass screen_door bottle sky tree mountain building sea house skyscraper car road field hill river water lake boat bridge truck bus van path sidewalk grass earth land sand airplane ship swimming_pool tower streetlight traffic_light palm runway dirt_track pier grandstand waterfall','screen':'television screen crt monitor computer arcade',
'metal':'refrigerator stove oven microwave dishwasher washer hood radiator pot ashcan tank fan pole bicycle minibike escalator tray',
'stone':'sink bathtub toilet countertop rock fountain sculpture vase plate','leaves':'plant flower','alive':'person animal'}
W_=np.zeros((151,len(KINDS)),'f')
for k,v in MADE.items():
    for n in v.split(): W_[NAMES.index(n),KINDS.index(k)]=1
W_[NAMES.index('chair')]=0; W_[NAMES.index('chair'),KINDS.index('wood')]=.5; W_[NAMES.index('chair'),KINDS.index('soft')]=.5
W_[:,0]=1-W_.sum(-1)
def build(H,W,stride=16,groups=True,raw=False):
    R=tf.train.load_checkpoint(CKPT); v=lambda n:R.get_tensor(n).astype('f'); I=tf.nn
    def bn(x,n): m=n+'/BatchNorm/'; return I.batch_normalization(x,v(m+'moving_mean'),v(m+'moving_variance'),v(m+'beta'),v(m+'gamma'),1e-3)
    def bnd(x,n): m=n+'/BatchNorm/'; return I.batch_normalization(x,v(m+'moving_mean'),v(m+'moving_variance'),v(m+'beta'),v(m+'gamma'),1e-5)
    conv=lambda x,n,s=1: I.conv2d(x,v(n+'/weights'),s,'SAME'); dw=lambda x,n,s=1,r=1: I.depthwise_conv2d(x,v(n+'/depthwise_weights'),[1,s,s,1],'SAME',dilations=[r,r])
    size=lambda x:(x.shape[1],x.shape[2]); up=lambda x,to: tf.compat.v1.image.resize_bilinear(x,to,align_corners=True)
    strides={1:2,3:2,6:2,13:2}
    def net(img):
        x=tf.reshape(img,[1,H,W,3])*(2/255.)-1.; x=I.relu6(bn(conv(x,'MobilenetV2/Conv',2),'MobilenetV2/Conv')); now,rate=2,1; low=None
        for i in range(17):
            n='MobilenetV2/expanded_conv'+('_%d'%i if i else ''); s=strides.get(i,1); r=rate
            if s>1 and now>=stride: rate*=s; s=1
            else: now*=s
            y=x
            if i: y=I.relu6(bn(conv(y,n+'/expand'),n+'/expand'))
            y=I.relu6(bn(dw(y,n+'/depthwise',s,r),n+'/depthwise'))
            if i==2: low=y
            y=bn(conv(y,n+'/project'),n+'/project'); x=x+y if s==1 and y.shape[-1]==x.shape[-1] else y
        p=tf.reduce_mean(x,[1,2],keepdims=True); p=I.relu(bnd(conv(p,'image_pooling'),'image_pooling')); p=tf.tile(p,[1,x.shape[1],x.shape[2],1]); a=I.relu(bnd(conv(x,'aspp0'),'aspp0'))
        x=I.relu(bnd(conv(tf.concat([p,a],-1),'concat_projection'),'concat_projection')); l=I.relu(bnd(conv(low,'decoder/feature_projection0'),'decoder/feature_projection0'))
        x=tf.concat([up(x,size(l)),l],-1)
        for i in (0,1): n='decoder/decoder_conv%d_'%i; x=I.relu(bnd(dw(x,n+'depthwise'),n+'depthwise')); x=I.relu(bnd(conv(x,n+'pointwise'),n+'pointwise'))
        x=I.conv2d(x,v('logits/semantic/weights'),1,'SAME')+v('logits/semantic/biases')
        if not groups: return x
        return I.conv2d(I.softmax(x),W_.reshape(1,1,151,-1),1,'SAME')
    return net
if __name__=='__main__':
    H,W,S=map(int,sys.argv[1:4]); out=sys.argv[4]; mode=(sys.argv+['dyn'])[5]; net=build(H,W,S)
    f=tf.function(net,input_signature=[tf.TensorSpec([1,H,W,3],tf.float32,'picture')]); c=tf.lite.TFLiteConverter.from_concrete_functions([f.get_concrete_function()]); c.target_spec.supported_ops=[tf.lite.OpsSet.TFLITE_BUILTINS]
    if mode in('dyn','half'): c.optimizations=[tf.lite.Optimize.DEFAULT]
    if mode=='half': c.target_spec.supported_types=[tf.float16]
    b=c.convert(); open(out,'wb').write(b); import gzip; print(out,round(len(b)/1e6,2),'MB, packed',round(len(gzip.compress(b,9))/1e6,2))

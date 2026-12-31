import json, csv, collections, random, os
D='/home/user/work/legs/'; TEST={f[:-4] for f in os.listdir('/home/user/work/bg')}; a=json.load(open(D+'hdr/indoor.json')); random.seed(4)
home={'living room','bedroom','kitchen','hotel','apartment','house','lounge','office','room','furniture','sofa','couch','bed','cafe','restaurant','library','school','bathroom','hall','cabin','carpet','studio','chair','table','interior','classroom','museum','shop'}
g=[]; o=[]
for k,v in a.items():
    if k in TEST: continue
    t=set(v['tags'])|set(k.split('_')); (g if t&home else o).append(k)
random.shuffle(g); random.shuffle(o); pick=g[:78]+o[:14]; print(len(a),'indoor panoramas,',len(g),'homely; taking',len(pick)); open(D+'hdr/urls.txt','w').write('\n'.join(f'https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/2k/{k}_2k.hdr' for k in pick)+'\n')
# photos: every person-like box in them has an outline
P={'/m/01g317','/m/04yx4','/m/03bt1vf','/m/01bl7v','/m/05r655','/m/02p0tk3'}; own=set(k for _,k,_,_ in json.load(open(D+'oi/picked.json'))); use=[]; none=[]
for part,seg in (('validation','valseg'),('test','testseg')):
    boxes=collections.defaultdict(set); group=set(); every=collections.defaultdict(set)
    for r in csv.DictReader(open(D+f'oi/{part}-annotations-bbox.csv')):
        every[r['ImageID']].add(r['LabelName'])
        if r['LabelName'] in P:
            if r['IsGroupOf']=='1' or r['IsDepiction']=='1': group.add(r['ImageID'])
            boxes[r['ImageID']].add(tuple(round(float(r[k]),2) for k in ('XMin','XMax','YMin','YMax')))
    masks=collections.defaultdict(dict)
    for r in csv.DictReader(open(D+f'oi/{seg}.csv')):
        if r['LabelName'] in P: masks[r['ImageID']][tuple(round(float(r[k]),2) for k in ('BoxXMin','BoxXMax','BoxYMin','BoxYMax'))]=r['MaskPath']
    near=lambda a,b: max(abs(x-y) for x,y in zip(a,b))<.025
    for k,b in boxes.items():
        if k in group or k in own: continue
        if all(any(near(x,m) for m in masks.get(k,{})) for x in b): use.append((part,k,sorted(set(masks[k].values()))))
    body={'/m/035r7c','/m/031n1','/m/0dzf4','/m/0k65p','/m/0dzct','/m/04hgtk','/m/09j2d','/m/09j5n','/m/07mhn','/m/0fly7','/m/03q69'}; furn={'/m/02crq1','/m/03ssj5','/m/01mzpv','/m/0h8n5zk','/m/04bcr3','/m/0fqfqc','/m/0c_jw','/m/078n6m','/m/0h8mhzd','/m/026qbn5','/m/03dnzn','/m/01s105','/m/05kyg_','/m/0174n1','/m/017ftj','/m/02jz0l','/m/0130jx','/m/0h8n6f9','/m/0261r1','/m/0703r8','/m/0bt_c3'}
    none+=[(part,k) for k,l in every.items() if not l&(P|body) and l&furn]
random.shuffle(use); random.shuffle(none); print('photos with every person outlined',len(use),'furniture and nobody',len(none)); json.dump(dict(use=use[:7000],none=none[:2500]),open(D+'oi/real.json','w'))
open(D+'oi/real_urls.txt','w').write('\n'.join(f'https://open-images-dataset.s3.amazonaws.com/{u[0]}/{u[1]}.jpg' for u in use[:7000]+none[:2500])+'\n')
open(D+'oi/mask_urls.txt','w').write('\n'.join(f'https://storage.googleapis.com/openimages/v5/{p}-masks/{p}-masks-{c}.zip' for p in('validation','test') for c in '0123456789abcdef')+'\n')

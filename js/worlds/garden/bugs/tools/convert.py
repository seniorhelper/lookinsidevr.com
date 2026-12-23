# Offline model preparation (run by hand, not part of the site).
#   python3 convert.py <rawDir> <outDir>
# Takes the detail level 1 or 2 mesh and the detail level 0 textures of each source model, packs every opaque
# material into one atlas (color / normal xy + roughness), drops unused clips and nodes, quantizes attributes,
# and measures how fast the feet move in the walk clip so the game can match ground speed to it.
import sys; sys.dont_write_bytecode=True
import json,struct,io,os,math,numpy as np
from PIL import Image
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from glb import G
RAW,OUT=sys.argv[1],sys.argv[2]
# name: (level, clips to keep, atlas size, fur material names)
CAST={
 'red-wood-ant':(2,['idle','walk','feed'],512,[]),
 'black-garden-ant':(2,['idle','walk','feed'],512,[]),
 'pill-woodlouse':(2,['idle','walk'],256,[]),
 'seven-spot':(1,['idle','walk'],1024,[]),
 'green-peach-aphid':(2,['idle','feed'],512,[]),
 'garden-snail':(1,['idle','crawl'],1024,[]),
 'larva-small-white':(1,['idle','crawl'],1024,[]),
 'cross-orbweaver':(1,['idle'],1024,['abdomen']),
 'white-tailed-bumblebee':(1,['idle','walk','flight'],1024,['Pronotum','Tergites']),
 'painted-lady':(1,['idle','hover'],1024,[]),
 'monarch':(1,['idle','hover'],1024,[]),
 'marmalade-hoverfly':(1,['hover'],512,[]),
 'violet-ground-beetle':(1,['idle','walk'],1024,[]),
 'common-toad':(1,['idle'],1024,[]),
 'dragonfly':(1,['hover'],2048,[]),
}
only=sys.argv[3:] 
def round_spots(im):   # the ladybird's spots have jagged edges in the source: give them clean, round ones
    from PIL import ImageFilter
    im=im.convert('RGB').resize((768,768),Image.LANCZOS); a=np.asarray(im).astype(float); lum=a.max(2); dark=(lum<62)&(a[...,0]-a[...,2]<30); pale=(a[...,1]>120)
    def soft(m,r):
        b=np.asarray(Image.fromarray((m*255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(r))).astype(float)/255; b=np.pad(b,0); t=np.clip((b-.46)/.08,0,1); return (t*t*(3-2*t))[...,None]
    red=~dark&~pale; k=np.asarray(Image.fromarray((red*255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(26))).astype(float)/255+1e-3
    base=np.dstack([np.asarray(Image.fromarray((a[...,c]*red).astype(np.uint8)).filter(ImageFilter.GaussianBlur(26))).astype(float)/k for c in range(3)]); base=np.where(red[...,None],a,base)
    d=soft(dark,11); w=soft(pale,11); out=base*(1-d)+np.array([17,15,20.])*d; out=out*(1-w)+np.array([238,226,190.])*w
    return Image.fromarray(np.clip(out,0,255).astype(np.uint8)).convert('RGBA')
def qmat(q):
    x,y,z,w=np.moveaxis(q,-1,0); m=np.empty(q.shape[:-1]+(3,3))
    m[...,0,0]=1-2*(y*y+z*z);m[...,0,1]=2*(x*y-z*w);m[...,0,2]=2*(x*z+y*w)
    m[...,1,0]=2*(x*y+z*w);m[...,1,1]=1-2*(x*x+z*z);m[...,1,2]=2*(y*z-x*w)
    m[...,2,0]=2*(x*z-y*w);m[...,2,1]=2*(y*z+x*w);m[...,2,2]=1-2*(x*x+y*y); return m
def pose(g,anim,t):
    j=g.j; N=j['nodes']; T=[np.array(n.get('translation',[0,0,0]),float) for n in N]; R=[np.array(n.get('rotation',[0,0,0,1]),float) for n in N]; S=[np.array(n.get('scale',[1,1,1]),float) for n in N]
    if anim:
        for c in anim['channels']:
            s=anim['samplers'][c['sampler']]; ti=s['_i']; v=s['_o']; i=min(max(np.searchsorted(ti,t)-1,0),len(ti)-2); f=min(max((t-ti[i])/(ti[i+1]-ti[i]),0),1)
            a,b=v[i],v[i+1]; p=c['target']['path']
            if p=='rotation' and (a@b)<0: b=-b
            r=a+(b-a)*f
            if p=='rotation': r=r/np.linalg.norm(r); R[c['target']['node']]=r
            elif p=='translation': T[c['target']['node']]=r
            elif p=='scale': S[c['target']['node']]=r
    W=[None]*len(N); par={c:i for i,n in enumerate(N) for c in n.get('children',[])}
    def w(i):
        if W[i] is None:
            m=np.eye(4); m[:3,:3]=qmat(R[i])*S[i]; m[:3,3]=T[i]; W[i]=w(par[i])@m if i in par else m
        return W[i]
    sk=j['skins'][0]; return np.stack([w(k) for k in sk['joints']])
info={}
if os.path.exists(OUT+'/cast.json'): info=json.load(open(OUT+'/cast.json'))
for name,(lod,keep,AS,fur) in CAST.items():
    if only and name not in only: continue
    g=G(f'{RAW}/{name}.lod{lod}.glb'); g0=G(f'{RAW}/{name}.lod0.glb'); j=g.j
    prims=j['meshes'][0]['primitives']; mats=j['materials']; m0={m['name']:m for m in g0.j['materials']}
    pr=[p for p in prims if mats[p['material']]['name']!='silk']
    opaque=[p for p in pr if mats[p['material']].get('alphaMode')!='BLEND']; wing=[p for p in pr if p not in opaque]
    at=prims[0]['attributes']; P=g.acc(at['POSITION']).astype(np.float32); Nn=g.acc(at['NORMAL']); UV=g.acc(at['TEXCOORD_0']).astype(np.float64); C=g.acc(at['COLOR_0'])[:,:3]
    J=g.acc(at['JOINTS_0'],False); Wt=g.acc(at['WEIGHTS_0'])
    if name=='pill-woodlouse':      # the tail tip follows the last body ring, so it stays attached when the animal rolls up
        bn=[j['nodes'][q].get('name') for q in j['skins'][0]['joints']]; dom=J[np.arange(len(P)),Wt.argmax(1)]; J=J.copy(); J[dom==bn.index('Thorax')]=bn.index('Tergite10')
    if name=='dragonfly':           # lift the eye surface off the head beneath it (they touch in the source and would flicker)
        for p in opaque:
            if mats[p['material']]['name']=='facets': q=np.unique(g.acc(p['indices'])); P=P.copy(); P[q]+=Nn[q]*.00016
    # ---- atlas
    def tiles(ps):
        out=[]
        for p in ps:
            nm=mats[p['material']]['name']; m=m0.get(nm,mats[p['material']]); src=g0 if nm in m0 else g; pb=m['pbrMetallicRoughness']; f=pb.get('baseColorFactor',[1,1,1,1])
            b=src.img(pb['baseColorTexture']).convert('RGBA') if 'baseColorTexture' in pb else None
            if nm=='elytra' and b: b=round_spots(b)
            n=src.img(m['normalTexture']).convert('RGB') if 'normalTexture' in m else None
            r=src.img(pb['metallicRoughnessTexture']).convert('RGB') if 'metallicRoughnessTexture' in pb else None
            sz=b.size if b else (n.size if n else (32,32))
            if sz[0]<=128 and sz[0]>32: sz=(128,128)
            out.append((p,nm,f,pb.get('roughnessFactor',1),m.get('normalTexture',{}).get('scale',1),b,n,r,list(sz)))
        return out
    def atlas(ps,size,alpha):
        ts=tiles(ps); PAD=8; k=1.0
        while True:   # shelf packing, shrink until it fits
            order=sorted(range(len(ts)),key=lambda i:-ts[i][8][1]); x=y=h=0; pos={}; ok=True
            for i in order:
                w=max(16,int(ts[i][8][0]*k))+2*PAD; hh=max(16,int(ts[i][8][1]*k))+2*PAD
                if x+w>size: x=0;y+=h;h=0
                if w>size or y+hh>size: ok=False;break
                pos[i]=(x,y,w,hh); x+=w; h=max(h,hh)
            if ok: used=y+h; break
            k*=.95
        H=size
        while H//2>=used: H//=2
        A=Image.new('RGBA' if alpha else 'RGB',(size,H),(128,128,128,0) if alpha else (128,128,128)); B=Image.new('RGB',(size,H),(128,128,160)); rects={}
        for i,(p,nm,f,ro,ns,b,n,r,sz) in enumerate(ts):
            x,y,w,hh=pos[i]; iw,ih=w-2*PAD,hh-2*PAD
            lin=np.array(f[:3]); fs=np.where(lin<=.0031308,lin*12.92,1.055*np.maximum(lin,1e-9)**(1/2.4)-.055)
            bi=np.asarray((b or Image.new('RGBA',(4,4),(255,)*4)).resize((iw,ih),Image.LANCZOS)).astype(float); bi[...,:3]*=fs; bi[...,3]*=f[3] if alpha else 1
            nn=np.asarray((n or Image.new('RGB',(4,4),(128,128,255))).resize((iw,ih),Image.LANCZOS)).astype(float); nn=128+(nn-128)*ns
            rr=np.asarray(r.resize((iw,ih),Image.LANCZOS)).astype(float)[...,1]*ro if r else np.full((ih,iw),ro*255.)
            pad=((PAD,PAD),(PAD,PAD)); mode='edge' if name in('garden-snail','common-toad','dragonfly') else 'wrap'
            if iw<PAD or ih<PAD: mode='edge'
            bi=np.pad(bi,pad+((0,0),),mode); nb=np.dstack([nn[...,0],nn[...,1],rr]); nb=np.pad(nb,pad+((0,0),),mode)
            im=Image.fromarray(np.clip(bi,0,255).astype(np.uint8)); A.paste(im if alpha else im.convert('RGB'),(x,y)); B.paste(Image.fromarray(np.clip(nb,0,255).astype(np.uint8)),(x,y))
            rects[id(p)]=((x+PAD)/size,(y+PAD)/H,iw/size,ih/H)
        return A,B,rects,k
    A,B,rects,k=atlas(opaque,AS,False)
    imgs=[A,B]; WA=None
    if wing:
        WA,WB,wr,kw=atlas(wing,1024 if name=='dragonfly' else 512,True); rects.update(wr); imgs.append(WA)
    nUV=np.zeros_like(UV); own=np.full(len(P),-1); pid={id(p):i for i,p in enumerate(pr)}; tri={}
    for p in pr:
        ix=g.acc(p['indices'])[:,0].astype(np.int64); u=np.unique(ix)
        if (own[u]>=0).any(): print('  shared verts',name,(own[u]>=0).sum())
        # drop doubled triangles (same corners, opposite facing): they fight for the same depth. Keep the one that agrees with its normals.
        T3=ix.reshape(-1,3); q=np.round(P[T3]*1e6).astype(np.int64); key=[tuple(sorted(map(tuple,t))) for t in q]; fn=np.cross(P[T3[:,1]]-P[T3[:,0]],P[T3[:,2]]-P[T3[:,0]]); ag=(fn*Nn[T3].sum(1)).sum(1); seen={}
        for k_,t in enumerate(key):
            if t not in seen or ag[k_]>ag[seen[t]]: seen[t]=k_
        if len(seen)<len(key): print('  doubled triangles removed',name,mats[p['material']]['name'],len(key)-len(seen)); ix=T3[sorted(seen.values())].reshape(-1)
        own[u]=pid[id(p)]; r=rects[id(p)]; nUV[u]=np.clip(UV[u],0,1)*[r[2],r[3]]+[r[0],r[1]]; tri[id(p)]=ix
    use=np.where(own>=0)[0]; re=np.full(len(P),-1); re[use]=np.arange(len(use))
    bufs=[];views=[];accs=[]
    def add(a,typ,norm=False,target=None,mm=False):
        while sum(map(len,bufs))%4: bufs[-1]+=b'\0'*(4-sum(map(len,bufs))%4)
        o=sum(map(len,bufs)); bufs.append(a.tobytes()); v={'buffer':0,'byteOffset':o,'byteLength':a.nbytes}
        if target: v['target']=target
        views.append(v); c={v:k for k,v in CT.items()}[a.dtype.type]; d={'bufferView':len(views)-1,'componentType':c,'count':len(a),'type':typ}
        if norm: d['normalized']=True
        if mm: d['min']=np.atleast_2d(a).min(0).tolist() if a.ndim>1 else [float(a.min())]; d['max']=a.max(0).tolist() if a.ndim>1 else [float(a.max())]
        accs.append(d); return len(accs)-1
    from glb import CT
    def pad4(a): return np.hstack([a,np.zeros((len(a),1),a.dtype)])
    def vec3n(a):   # vec3 bytes padded to 4 with an explicit stride
        i=add(pad4(a),'VEC4',True,34962); accs[i]['type']='VEC3'; views[-1]['byteStride']=4; return i
    A_={'POSITION':add(P[use],'VEC3',target=34962,mm=True)}
    nn=Nn[use]/np.maximum(np.linalg.norm(Nn[use],axis=1,keepdims=True),1e-9); A_['NORMAL']=vec3n(np.round(nn*127).astype(np.int8))
    A_['TEXCOORD_0']=add(np.round(nUV[use]*65535).astype(np.uint16),'VEC2',True,34962)
    # square-root encoding keeps dark linear colors smooth in 8 bits (the shader squares them)
    A_['COLOR_0']=vec3n(np.round(np.sqrt(np.clip(C[use],0,1))*255).astype(np.uint8))
    A_['JOINTS_0']=add(J[use].astype(np.uint8),'VEC4',target=34962); w=Wt[use]; w=w/w.sum(1,keepdims=True); wq=np.round(w*255).astype(int); wq[np.arange(len(wq)),wq.argmax(1)]+=255-wq.sum(1); A_['WEIGHTS_0']=add(wq.astype(np.uint8),'VEC4',True,34962)
    # AO-friendly draw order is not needed; indices in 16 bits
    def ind(ps): return add(re[np.concatenate([tri[id(p)] for p in ps])].astype(np.uint16),'SCALAR',target=34963)
    P_=[{'attributes':A_,'indices':ind(opaque),'material':0}]; M_=[{'name':'body','doubleSided':True,'pbrMetallicRoughness':{'baseColorTexture':{'index':0},'metallicFactor':0},'normalTexture':{'index':1}}]
    if wing: P_.append({'attributes':A_,'indices':ind(wing),'material':len(M_)}); M_.append({'name':'wing','alphaMode':'BLEND','doubleSided':True,'pbrMetallicRoughness':{'baseColorTexture':{'index':2}}})
    fp=[p for p in opaque if mats[p['material']]['name'] in fur]
    if fp: P_.append({'attributes':A_,'indices':ind(fp),'material':len(M_)}); M_.append({'name':'fur','pbrMetallicRoughness':{'baseColorTexture':{'index':0}}})
    # ---- clips
    anims=[]; rep={}
    for a in j.get('animations',[]):
        for s in a['samplers']: s['_i']=g.acc(s['input'])[:,0]; s['_o']=g.acc(s['output'])
    sc=j['skins'][0]; IB=g.acc(sc['inverseBindMatrices']).reshape(-1,4,4).transpose(0,2,1)
    inv={}
    for a in j.get('animations',[]):
        if a['name'] not in keep: continue
        S=[];Cn=[]
        for c in a['channels']:
            s=a['samplers'][c['sampler']]; o=s['_o']; ti=s['_i']; pth=c['target']['path']
            if np.ptp(o,axis=0).max()<1e-7:  # constant: keep one key pair
                o=o[[0,-1]]; ti=ti[[0,-1]]
            key=ti.tobytes()
            if key not in inv: inv[key]=add(ti.astype(np.float32),'SCALAR',mm=True)
            if pth=='rotation': oi=add(np.round(o*32767).astype(np.int16),'VEC4',True)
            else: oi=add(o.astype(np.float32),'VEC3' if o.shape[1]==3 else 'SCALAR')
            S.append({'input':inv[key],'output':oi,'interpolation':s.get('interpolation','LINEAR')}); Cn.append({'sampler':len(S)-1,'target':c['target']})
        anims.append({'name':a['name'],'samplers':S,'channels':Cn})
        dur=float(max(s['_i'].max() for s in a['samplers'])); r={'dur':round(dur,4)}
        K=24; ts=np.arange(K)/K*dur; H=np.hstack([P,np.ones((len(P),1))]); low=1e9; V=[]
        sub=use
        for t in ts:
            M=pose(g,a,t)@IB; X=np.einsum('vk,vkij,vj->vi',Wt[sub],M[J[sub]],H[sub])[:,:3]; V.append(X)
        V=np.stack(V); body=np.isin(own[sub],[pid[id(p)] for p in opaque]); r['minY']=round(float(np.percentile(V[:,body,1].min(1),50)),6)
        r['bb']=[V[:,body].min((0,1)).round(5).tolist(),V[:,body].max((0,1)).round(5).tolist()]
        if a['name'] in('walk','crawl'):
            dom=J[sub][np.arange(len(sub)),Wt[sub].argmax(1)]; ax=0; sp=[]; feet=[]
            for q in np.unique(dom):
                vs=np.where((dom==q)&body)[0]
                if not len(vs): continue
                Y=V[:,vs,1]
                tip=vs[Y.min(0).argmin()]; y=V[:,tip,1]; 
                if y.min()>V[...,1].min()+.06*np.ptp(V[0,body,1]): continue
                x=V[:,tip,:]; st=(y<y.min()+.15*np.ptp(y)+1e-7)&(np.roll(y,-1)<y.min()+.15*np.ptp(y)+1e-7)
                d=(np.roll(x,-1,0)-x)[st]/(dur/K)
                if len(d)>2: sp.append(np.median(d[:,0])); feet.append((int(q),round(float(x[st][:,0].mean()*1000),2),round(float(x[st][:,2].mean()*1000),2),round(float(st.mean()),2),round(float(np.median(d[:,0])*1000),2)))
            r['speed']=round(float(-np.median(sp)),6) if sp else 0; r['feet']=feet
        rep[a['name']]=r
    nodes=[{k:v for k,v in n.items() if k not in('extras',)} for n in j['nodes']]
    ibm=add(IB.transpose(0,2,1).reshape(-1,16).astype(np.float32),'MAT4')
    images=[]
    for im in imgs:
        while sum(map(len,bufs))%4: bufs.append(b'\0')
        o=sum(map(len,bufs)); f=io.BytesIO(); im.save(f,'WEBP',quality=93 if im is not B else 95,method=6,exact=True); bufs.append(f.getvalue()); views.append({'buffer':0,'byteOffset':o,'byteLength':len(f.getvalue())}); images.append({'bufferView':len(views)-1,'mimeType':'image/webp'})
    out={'asset':{'version':'2.0','copyright':'PolyAnimal by Henry Luo, MIT; see ASSET-CREDITS.md'},'extensionsUsed':['KHR_mesh_quantization','EXT_texture_webp'],'extensionsRequired':['KHR_mesh_quantization'],'scene':0,'scenes':j['scenes'],'nodes':nodes,'meshes':[{'primitives':P_}],'materials':M_,'skins':[{**sc,'inverseBindMatrices':ibm}],'animations':anims,'accessors':accs,'bufferViews':views,'images':images,'samplers':[{'magFilter':9729,'minFilter':9987,'wrapS':33071,'wrapT':33071}],'textures':[{'sampler':0,'extensions':{'EXT_texture_webp':{'source':i}}} for i in range(len(images))]}
    for s in out['scenes']: s.pop('extras',None)
    bb=b''.join(bufs); bb+=b'\0'*(-len(bb)%4); out['buffers']=[{'byteLength':len(bb)}]
    js=json.dumps(out,separators=(',',':')).encode(); js+=b' '*(-len(js)%4)
    open(f'{OUT}/{name}.glb','wb').write(b'glTF'+struct.pack('<III',2,28+len(js)+len(bb),len(js))+b'JSON'+js+struct.pack('<I',len(bb))+b'BIN\0'+bb)
    info[name]={'clips':rep,'tris':int(sum(len(tri[id(p)])//3 for p in pr)),'verts':len(use),'bones':[j['nodes'][q].get('name') for q in sc['joints']]}
    print(name,'KB',(28+len(js)+len(bb))//1024,'atlas',A.size,'k',round(k,2),'v',len(use),{c:{x:y for x,y in r.items() if x!='feet'} for c,r in rep.items()}); 
    if 'walk' in rep or 'crawl' in rep: print('   feet',(rep.get('walk') or rep['crawl']).get('feet'))
json.dump(info,open(OUT+'/cast.json','w'))

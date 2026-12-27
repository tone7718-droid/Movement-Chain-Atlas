"""설정 파일 하나로 영상 한 편을 만들고 모든 프레임을 검사한다.
python video/render.py video/config/<이름>.json <출력 폴더> [--still] [--scale 2]
필요: node, gcc, ffmpeg, numpy, scipy, pillow, python-fcl / 글꼴: FONTS=<Pretendard 폴더>"""
import hashlib,tempfile,platform
from pathlib import Path
import sys,os,json,base64,subprocess,argparse,ctypes,time,csv
import numpy as np, multiprocessing as mp
from scipy.spatial import cKDTree
from PIL import Image,ImageDraw,ImageFont
HERE=os.path.dirname(os.path.abspath(__file__)); ROOT=HERE+'/..'
FONTS=os.environ.get('FONTS',ROOT+'/../Muscle-Action-Atlas/engine')
W=1080; BONE=(247,221,186); MOVE=(173,208,231)
# 길이 변화 색: 짧아지면 진한 빨강, 그대로면 옅은 분홍, 길어지면 보라(움직이는 뼈의 파랑과 헷갈리지 않게)
STOPS=[(-30,(176,18,20)),(-15,(212,58,40)),(0,(226,160,142)),(10,(158,110,190)),(20,(98,58,176))]
P=ctypes.POINTER; fp=lambda a:a.ctypes.data_as(P(ctypes.c_float)); ip=lambda a:a.ctypes.data_as(P(ctypes.c_int))
FLAGS=['-O3','-march=native','-ffast-math','-shared','-fPIC']
def build_key():
    h=hashlib.sha256(Path(HERE,'shade.c').read_bytes())
    h.update(repr((FLAGS,platform.machine())).encode())
    h.update(subprocess.check_output(['gcc','--version']))
    return h.hexdigest()
def lib():
    cache=Path(HERE,'.build');cache.mkdir(exist_ok=True)
    so=cache/('shade-'+build_key()+'.so')
    if not so.exists():
        with tempfile.TemporaryDirectory(dir=cache) as tmp:
            candidate=Path(tmp,'shade.so')
            subprocess.run(['gcc',*FLAGS,HERE+'/shade.c','-o',candidate,'-lm'],check=True)
            os.replace(candidate,so)
    L=ctypes.CDLL(so); f=ctypes.c_float; L.shade_set_tendon.argtypes=[f,f]; L.shade_set_tendon.restype=None; L.shade_tendon_range.argtypes=[ctypes.c_int]*2+[f,f]; return L
def unpack(m): d=lambda k:np.frombuffer(base64.b64decode(m[k]),'<u2').reshape(-1,3); return d('v')*m['s']+np.array(m['o']),d('f').astype(np.int32)
def unit(x): return x/(np.linalg.norm(x,axis=-1,keepdims=True)+1e-12)
def normals(v,f):
    n=np.cross(v[f[:,1]]-v[f[:,0]],v[f[:,2]]-v[f[:,0]]); return unit(np.stack([sum(np.bincount(f[:,k],n[:,j],len(v)) for k in range(3)) for j in range(3)],1))
def tess(v,f,a=.6):
    """퐁 테셀레이션 한 번. 원래 꼭짓점은 그대로 두고 변의 가운데만 둥글게 더한다"""
    n=normals(v,f); e=np.sort(np.concatenate([f[:,[0,1]],f[:,[1,2]],f[:,[2,0]]]),1); u,ix=np.unique(e,axis=0,return_inverse=True); ix=ix.reshape(3,-1)+len(v)
    m=(v[u[:,0]]+v[u[:,1]])/2; pr=lambda k:m-((m-v[u[:,k]])*n[u[:,k]]).sum(1,keepdims=True)*n[u[:,k]]
    m=m*(1-a)+a*(pr(0)+pr(1))/2; A,B,C=f.T; p,q,r=ix
    return np.concatenate([v,m]),np.concatenate([np.c_[A,p,r],np.c_[p,B,q],np.c_[r,q,C],np.c_[p,q,r]]).astype(np.int32)
def qrot(q,v): t=2*np.cross(q[...,:3],v); return v+q[...,3:4]*t+np.cross(q[...,:3],t)
def qmul(a,b): return np.r_[a[3]*b[:3]+b[3]*a[:3]+np.cross(a[:3],b[:3]),a[3]*b[3]-a[:3]@b[:3]]
def move(F,v): return qrot(np.array(F['q'])[None],v-np.array(F['c']))+np.array(F['o'])
def dense(x,c,quat=0):
    x=np.array(x,float)
    if c<2: return x
    if quat:
        for i in range(1,len(x)): x[i]*=1 if x[i]@x[i-1]>=0 else -1
    t=np.linspace(0,len(x)-1,(len(x)-1)*c+1); o=np.stack([np.interp(t,np.arange(len(x)),x[:,j]) for j in range(x.shape[1])],1); return unit(o) if quat else o
def cmap(d,k=1):
    """k: 색 범위를 넓히는 배수(설정 color_scale). 변화가 -30%를 넘는 근육에서 갈래 차이가 한 색으로 뭉개지지 않게 한다"""
    x=[s[0]*k for s in STOPS]; return np.stack([np.interp(d,x,[s[1][j] for s in STOPS]) for j in range(3)],-1)
def register_tendon(lib,*args):
    if lib.shade_tendon_range(*args)!=0: raise ValueError('Invalid tendon range')
class Scene:
    def __init__(S,cfg):
        S.C=C=json.load(open(cfg)); S.ck=C.get('color_scale',1); S.raw=json.load(open(ROOT+'/'+C['model'])); S.pose=json.loads(subprocess.check_output(['node',HERE+'/pose.js',cfg])); S.fr=S.pose['frames']
        S.bones=[]
        for b in C['bones']: v,f=unpack(S.raw['bone'][b['i']]['mesh']); S.bones.append(dict(b,fr=S.raw['bone'][b['i']]['fr'],v0=v,f0=f)); S.bones[-1].update(zip('vf',tess(v,f)))
        if 'around' in C: import around; around.apply(S)  # 그리는 길만 뼈를 돌아가게 한다. 길이 숫자는 그대로
        S.mus=[]
        for k,i in enumerate(S.pose['ids']):
            m=next(x for x in S.raw['mus'] if x['id']==i); v,f=tess(*unpack(m['mesh'])); v,f=tess(v,f)
            join=lambda R:(np.concatenate(R),np.concatenate([np.full(len(r),j) for j,r in enumerate(R)]),np.concatenate([np.linspace(0,1,len(r)) for r in R])); ks=next(([S.pose['ids'].index(x) for x in g] for g in C.get('join',[]) if i in g),[k]); rs=[np.array(r) for q in ks for r in S.pose['rest'][q]];  # join: 한 근육의 갈래끼리는 가닥을 함께 써야 이음새가 벌어지지 않는다
            nd,sk,un=join(rs)
            # 가닥 사이 간격에 맞춘 부드러운 가중치. 주름은 가중치가 갑자기 바뀌는 곳에서 생긴다
            gap=np.median([cKDTree(nd[sk!=j]).query(nd[sk==j])[0].mean() for j in range(sk.max()+1)]) if sk.max() else .012
            h=C.get('skin',{}).get('width',float(np.clip(gap*.5,.005,.014)))
            # 마디 간격이 섞는 폭보다 넓으면 살이 토막토막 움직인다. 그때만 마디를 촘촘히 나눈다
            sp=[np.linalg.norm(np.diff(r,axis=0),axis=1).max() for r in rs]; den=[int(np.ceil(x/(h*.5))) if x>h else 1 for x in sp]; nd,sk,un=join([dense(r,c) for r,c in zip(rs,den)])
            d2=((v[:,None]-nd[None])**2).sum(-1); w=np.exp(-(d2-d2.min(1,keepdims=True))/(2*h*h)); w/=w.sum(1,keepdims=True)
            S.mus.append(dict(ks=ks,v=v,f=f,nd=nd,sk=sk,w=w.astype(np.float32),u=w@un,den=den,nn=cKDTree(v).query(v,k=24)[1] if C.get('avoid') else None,ws=np.stack([w[:,sk==j].sum(1) for j in range(sk.max()+1)],1),h=h))
        cam=C['camera']; z=unit(np.array(cam['dir'],float)); x=unit(np.cross([0,0,1],z)); S.R=np.stack([x,np.cross(z,x),z]); S.field()
        # 덧그림(inset): 겉 근육을 걷어 낸 같은 자세. 시점은 같고 자리와 확대만 다르다
        x=C.get('inset'); S.cams=[C['camera']]+([{**C['camera'],**x['camera']}] if x else []); S.hide=[[],x['hide'] if x else []]
        # 힘줄(tendon.mm): 근육마다 [이는곳, 닿는곳]의 길이(mm). 적지 않은 끝은 0이라 살로 바로 붙는다
        t=C.get('tendon',{}).get('mm',{}); assert set(t)<=set(S.pose['ids']),'힘줄 설정에 없는 근육'; S.ten=[t.get(i,(0,0)) for i in S.pose['ids']]
    def tendon(S,k,i):
        """프레임 i에서 힘줄 mm가 가닥마다 어느 비율(0~1)인지. 줄마다 가닥 하나, 열은 [이는곳, 닿는곳]"""
        f=lambda r,x:np.interp(x/1000,np.r_[0,np.cumsum(np.linalg.norm(np.diff(r,axis=0),axis=1))],np.linspace(0,1,len(r)))
        return np.array([[f(r,S.ten[k][0]),f(r[::-1],S.ten[k][1])] for r in (np.array(s['p']) for s in S.fr[i]['st'][k])])
    def tendon_u(S,m,k,i):
        """가닥이 짧아져도 힘줄이 정한 mm로 남게, 살의 u를 힘줄 경계에 맞춰 당긴다. shade.c에는 쉬는 자세의 비율만 넘긴다. 그림에만 쓴다"""
        a,b=S.tendon(k,0).mean(0); A,B=(m['ws']@np.concatenate([S.tendon(q,i) for q in m['ks']])).T; u=m['u']; o=a+(u-A)*(1-a-b)/(1-A-B)
        if a>0: o=np.where(u<A,u*a/np.maximum(A,1e-6),o)
        if b>0: o=np.where(1-u<B,1-(1-u)*b/np.maximum(B,1e-6),o)
        return o,(a,b)
    def field(S,h=.003):
        nd=np.concatenate([m['nd'] for m in S.mus]); tg=np.concatenate([np.gradient(m['nd'][m['sk']==j],axis=0) for m in S.mus for j in range(m['sk'].max()+1)]); tg=unit(tg)
        v=np.concatenate([m['v'] for m in S.mus]); S.go=(v.min(0)-.01).astype(np.float32); S.gn=(np.ceil((v.max(0)+.01-S.go)/h)+1).astype(np.int32); S.gh=h
        g=np.stack(np.meshgrid(*[np.arange(n)*h for n in S.gn],indexing='ij'),-1).reshape(-1,3)+S.go; out=np.empty_like(g)
        for a in range(0,len(g),20000): d=((g[a:a+20000,None]-nd[None])**2).sum(-1); w=np.exp(-(d-d.min(1,keepdims=True))/(2*.011**2)); out[a:a+20000]=w@tg
        S.fld=unit(out).astype(np.float32)
    def mixed(S,x,i=-1):
        """함께 일어난 회전(도). x가 글자면 견갑골 각도(up, tilt, irot), [부모, 틀]이면 그 뼈가 시작 자세에서 돈 총량"""
        a,b=S.fr[0],S.fr[i]
        if isinstance(x,str): return b['extra'][x]-a['extra'][x]
        Q=lambda f,k: np.array(f['F'][k]['q']); inv=lambda q:q*[-1,-1,-1,1]; r=[qmul(inv(Q(f,x[0])),Q(f,x[1])) for f in (a,b)]; return float(np.degrees(2*np.arccos(min(1,abs(r[0]@r[1])))))
    def bone(S,b,i,raw=False): return move(S.fr[i]['F'][b['fr']],b['v0' if raw else 'v'])
    def muscle(S,m,k,i,slide=True):
        st=[s for q in m['ks'] for s in S.fr[i]['st'][q]]; p=np.concatenate([dense(s['p'],c) for s,c in zip(st,m['den'])]); q=np.concatenate([dense(s['q'],c,1) for s,c in zip(st,m['den'])]); o=np.zeros_like(m['v'])
        for j in range(len(p)): o+=m['w'][:,j:j+1]*(p[j]+qrot(q[j][None],m['v']-m['nd'][j]))
        if 'slide' in S.C and slide: o=o+S.slid(k,i)
        for a in S.C.get('avoid',[]): o=S.clear(m,o,next(b for b in S.bones if b['i']==a),i)
        return o
    def slid(S,k,i,nb=48):
        """짧아지며 올라온 살이 뼈 속으로 들어가면 그 높이의 단면을 통째로 dir 쪽(뼈의 틀)으로 민다. 근육이 뼈 위를 미끄러지는 것을 흉내 낸 그림이고 길이 계산에는 쓰지 않는다.
        쉬는 자세부터 뼈에 닿아 있던 높이(고랑 속 힘줄, 닿는곳)는 그 깊이까지 그대로 둔다"""
        from check import inside
        from scipy.ndimage import gaussian_filter1d as gs, maximum_filter1d as mx
        if not hasattr(S,'_sl'):
            c=S.C['slide']; b=next(b for b in S.bones if b['i']==c['bone']); S._sl=[]; e=unit(np.array(c['dir'],float))
            for q,m in enumerate(S.mus):
                j=np.clip((m['u']*nb).astype(int),0,nb-1); sub=np.arange(0,len(j),2); top=lambda d:np.array([d[j[sub]==x].max(initial=0) for x in range(nb)]); D=[]
                dep=lambda p,t:inside(S.L,(p+t[j][:,None]*dr/1000)[sub],v,b['f'])
                for t in range(len(S.fr)):
                    v=S.bone(b,t); dr=qrot(np.array(S.fr[t]['F'][b['fr']]['q'])[None],e[None])[0]; p=S.muscle(m,q,t,False); s=np.zeros(nb)
                    if t==0: ok=mx(top(dep(p,s)),5)
                    for _ in range(24):
                        r=top(dep(p,s))-ok
                        if r.max()<=.2: break
                        s=s+np.clip(r,0,1.5)
                    D.append(s)
                # 높이와 시간 모두 매끈하게. 먼저 넓힌 뒤 고르게 해서 필요한 만큼은 남긴다
                D=gs(gs(mx(mx(np.array(D),5,axis=0),5,axis=1),2.,axis=1,mode='nearest'),2.,axis=0,mode='nearest'); D=D-D[:1]; D*=np.clip(np.minimum(np.arange(nb)+.5,nb-.5-np.arange(nb))/5,0,1); S._sl.append((D,e,b))
        D,e,b=S._sl[k]; dr=qrot(np.array(S.fr[i]['F'][b['fr']]['q'])[None],e[None])[0]; return np.interp(S.mus[k]['u']*nb-.5,np.arange(nb),D[i])[:,None]*dr/1000
    def clear(S,m,o,b,i):
        """붙지 않는 뼈 속으로 들어간 살을 한쪽으로 비켜 준다. 그림에만 쓰고 길이 계산에는 쓰지 않는다"""
        from check import inside
        v=S.bone(b,i); dr=None; nn=m['nn']
        for _ in range(14):
            d=inside(S.L,o,v,b['f'],.012)
            if d.max()<=0: break
            if dr is None: k=d>0; c=cKDTree(v).query(o[k],k=12)[1]; dr=unit((o[k]-v[c].mean(1)).mean(0)); dr[2]=min(dr[2],-.6) if dr[2]<0 else max(dr[2],.6); dr=unit(dr)
            w=(d>0).astype(float)
            for _ in range(4): w=np.maximum(w,w[nn].mean(1))
            o=o+dr*.0008*w[:,None]
        return o
    def strain(S,m,k,i): return m['ws']@np.array([s['d'] for q in m['ks'] for s in S.fr[i]['st'][q]])
    def xy(S,p,N=W,view=0): c=S.cams[view]; q=(np.asarray(p)-np.array(c['target']))@S.R.T; return np.stack([N*(c['at'][0]+q[...,0]/c['width']),N*(c['at'][1]-q[...,1]/c['width']),q[...,2]*N/c['width']],-1)
    def draw(S,i,N,view=0):
        V=[];T=[];K=[];o=0; S.L.shade_set_tendon(0,0)
        def put(p,f,rest,u,col,k):
            nonlocal o; n=normals(p,f)@S.R.T; n[:,1]*=-1; V.append(np.c_[S.xy(p,N,view),n,rest,u,col]); T.append(f+o); K.append(np.full(len(f),k)); o+=len(p)
        for b in S.bones: put(S.bone(b,i),b['f'],b['v'],np.zeros(len(b['v'])),np.tile(MOVE if b.get('moving') else BONE,(len(b['v']),1)),0)
        for k,m in enumerate(S.mus):
            if S.pose['ids'][k] in S.hide[view]: continue
            r=sum(map(len,T)); u,e=S.tendon_u(m,k,i); register_tendon(S.L,r,r+len(m['f']),*e); put(S.muscle(m,k,i),m['f'],m['v'],u,cmap(S.strain(m,k,i),S.ck),1)
        V=np.concatenate(V).astype(np.float32); T=np.concatenate(T).astype(np.int32); K=np.concatenate(K).astype(np.int32); im=np.empty((N,N,3),np.uint8); z=np.empty((N,N),np.float32); ids=np.empty((N,N),np.int32); c=S.cams[view]; fd=np.array([*c['fade_top'],*c['fade_bottom']],np.float32)
        S.L.draw(N,len(T),fp(V),ip(T),ip(K),fp(S.fld),ip(S.gn),fp(S.go),ctypes.c_float(S.gh),fp(fd),im.ctypes.data_as(ctypes.c_void_p),fp(z),ip(ids)); return im,z
    def track(S):
        t=S.C.get('track'); 
        if not t: return None
        b=next(b for b in S.bones if b['i']==t['bone']); p=b['v0'][b['v0'][:,2].argmin()] if t['pick']=='lowest' else np.array(t['pick']); return np.array([S.xy(move(f['F'][t['frame']],p[None]))[0,:2] for f in S.fr])
def font(n,s): return ImageFont.truetype(f'{FONTS}/Pretendard-{n}.ttf',s)
def hud(S,im,i,j,tr,marks):
    X=S.C['text']; q=2; g=Image.new('RGBA',(W*q,W*q),(251,251,249,0)); d=ImageDraw.Draw(g); n=len(S.fr)-1; ink=(18,44,74); soft=(82,104,129); blue=(9,88,174)
    T=lambda x,y,s,z,w='Medium',c=ink,a='ls':d.text((x*q,y*q),s,font=font(w,int(z*q)),fill=c,anchor=a); LN=lambda p,c,w:d.line([(x*q,y*q) for x,y in p],fill=c,width=int(w*q),joint='curve')
    dot=lambda x,y,r,c,o=None,w=0:d.ellipse([(x-r)*q,(y-r)*q,(x+r)*q,(y+r)*q],fill=c,outline=o,width=int(w*q))
    LN([(52,60),(104,60)],(20,100,188),6); T(52,130,X['title'],50,'Bold'); d.text((53*q,176*q),X['latin'],font=ImageFont.truetype('/usr/share/fonts/truetype/liberation/LiberationSerif-Italic.ttf',34*q),fill=soft,anchor='ls')
    half=S.C['timeline']['frames']/2; ph=0 if i==0 else 2 if i==n else 1 if j<half else 3; T(52,262,X['part'],25,c=soft); T(51,314,X['phase'][ph],38,'Bold',blue); LN([(52,338),(322,338)],(204,215,223),2)
    a=S.fr[i]['angle']; am=S.fr[-1]['angle']; T(52,384,X['angle'],23); T(322,386,f"{abs(a):.0f}°",38,'Bold',a='rs'); LN([(53,412),(321,412)],(211,225,233),6); x=53+268*a/am; LN([(53,412),(x,412)],(18,99,179),6); dot(x,412,8,(18,99,179))
    # 함께 일어난 회전: 숫자는 모형에서 잰 정점의 값
    for r,l in enumerate(S.C.get('accompany',[])): T(52,447+r*24,' · '.join(f"{m['name']} 약 {abs(S.mixed(m['of'],i)):.0f}°" for m in l)+' 동반',18,'SemiBold',soft)
    for r,l in enumerate(X.get('note',[])): T(52,447+(len(S.C.get('accompany',[]))+r)*24,l,18,'SemiBold',soft)  # 화면에 꼭 밝혀야 하는 설명 줄
    # 가닥별 길이 변화. order에 [0,1]처럼 묶어 적으면 갈래 하나로 보고 평균을 적는다
    ds=[s['d'] for st in S.fr[i]['st'] for s in st]; O=S.C['strands']; bz=O.get('bar',{}); grp=[g if isinstance(g,list) else [g] for g in O['order']]; ds={k:np.mean([ds[q] for q in g]) for g in grp for k in g}; y=690+(8-len(O['order']))*25-22*max(0,len(X['chart_note'])-2); T(52,y,X['chart'],24,'Bold'); y+=16; cx=bz.get('zero',212); sc=bz.get('px_per_pct',2.05)
    LN([(cx,y),(cx,y+len(O['order'])*25+4)],(170,184,196),1.5)
    for r,(k,nm) in enumerate(zip(grp,O['names'])):
        yy=y+17+r*25; v=ds[k[0]]; c=tuple(int(z) for z in cmap(v,S.ck)); T(52,yy+6,nm,18,c=soft); x=cx+v*sc
        if abs(v)>.3: d.rectangle([min(cx,x)*q,(yy-8)*q,max(cx,x)*q,(yy+8)*q],fill=c)
        T(322,yy+6,'0%' if abs(v)<.5 else f'{v:+.0f}%'.replace('-','−'),18,'SemiBold',a='rs')
    yy=y+len(O['order'])*25+26
    for r,s in enumerate(X['chart_note']): T(52,yy+r*22,s,18,'SemiBold',ink)
    for k,(x,y0) in marks.items(): c=tuple(int(z) for z in cmap(ds[k],S.ck)); dot(x,y0,12,c,(255,255,255),2); T(x,y0+.5,str(next(r for r,g in enumerate(grp) if k in g)+1),15,'Bold',(255,255,255),'mm')
    if tr is not None:
        t=S.C['track']; x,y0=tr[i]; ly=t.get('label_y',520); T(52,ly,t['label'],24,'Bold'); w=d.textlength(t['label'],font('Bold',24*q))/q+52+14; p=[(w,ly-9),(max(w+60,360),ly-9),(x,y0)]; LN(p,(255,255,255),6); LN(p,(23,73,133),2.5); LN([tuple(v) for v in tr],(255,255,255),10)
        s=np.r_[0,np.cumsum(np.linalg.norm(np.diff(tr,axis=0),axis=1))]; e=s[-1]
        for a0 in np.arange(0,e,13): b=np.linspace(a0,min(e,a0+5),3); LN(list(zip(np.interp(b,s,tr[:,0]),np.interp(b,s,tr[:,1]))),(33,97,174),5)
        if i: LN([tuple(v) for v in tr[:i+1]],(0,91,187),6)
        dot(x,y0,13,(255,255,255)); dot(x,y0,9.5,(7,95,210))
    if 'inset' in S.C: b=S.C['inset']['box']; d.rounded_rectangle([v*q for v in (b[0],b[1],b[0]+b[2],b[1]+44)],14*q,fill=(251,251,249,255),corners=(True,True,False,False)); d.rounded_rectangle([v*q for v in (b[0],b[1],b[0]+b[2],b[1]+b[3])],14*q,outline=(170,184,196),width=2*q); T(b[0]+14,b[1]+31,S.C['inset']['label'],20,'Bold')
    LN([(52,978),(1028,978)],(189,205,217),2); T(52,1033,X['motion'],32,'Bold'); T(1028,1031,X['credit'],19,c=(80,102,122),a='rs')
    out=Image.fromarray(im).resize((W,W),Image.LANCZOS).convert('RGBA'); out.alpha_composite(g.resize((W,W),Image.LANCZOS)); return out.convert('RGB')
def marks(S):
    """가닥 끝 번호는 처음부터 끝까지 가려지지 않는 자리에만 단다. 갈래(가닥 묶음)마다 하나만 단다"""
    k0=0 if S.C['strands'].get('end','a')=='a' else -1; n=len(S.fr); out={}; T3=(0,n//2,n-1); zs=[[S.draw(i,W,q)[1] for i in T3] for q in range(len(S.cams))]; k=0; grp=[g for g in S.C['strands']['order'] if isinstance(g,list)]
    for m in range(len(S.mus)):
        q=int(len(S.cams)>1 and S.pose['ids'][m] not in S.hide[1]); bx=S.C['inset']['box'] if q else (0,0,W,W)
        for j,s in enumerate(S.fr[0]['st'][m]):
            at=S.C['strands'].get('mark_at'); n0=len(s['p']); c=round(at[k]*(n0-1)) if at and at[k] is not None else None; dup=any(k in g and any(o in g for o in out) for g in grp)
            for h in () if dup or (at and c is None) else ([c,c+1,c-1,c+2,c-2] if at else range(1,8) if k0==0 else range(-2,-9,-1)):
                pts=[S.xy(S.fr[i]['st'][m][j]['p'][h],W,q) for i in T3]; ok=all(bx[0]<=x<bx[0]+bx[2] and bx[1]<=y<bx[1]+bx[3] and z[int(y),int(x)]-d<(.05 if at else .016)/S.cams[q]['width']*W for (x,y,d),z in zip(pts,zs[q]))
                if ok: out[k]=(m,j,h,q); break
            k+=1
    return out
G={}
def one(a):
    i,N=a; S=G['S']; im=S.draw(i,N)[0]
    if 'inset' in S.C: x,y,w,h=[int(v*N/W) for v in S.C['inset']['box']]; im[y:y+h,x:x+w]=S.draw(i,N,1)[0][y:y+h,x:x+w]
    return i,[np.asarray(hud(S,im,i,j,G['tr'],G['pos'](i))) for j in G['at'][i]]  # 갈 때와 돌아올 때는 글자만 다르다
def main():
    ap=argparse.ArgumentParser(); ap.add_argument('cfg'); ap.add_argument('out'); ap.add_argument('--still',action='store_true'); ap.add_argument('--scale',type=float,default=2); ap.add_argument('--nocheck',action='store_true'); a=ap.parse_args(); t0=time.time()
    # A failed build must never overwrite a published or previously approved file.
    root=Path(a.out).resolve()
    if root.is_relative_to(Path(ROOT,'details').resolve()): raise ValueError('Use video/staging')
    root.mkdir(exist_ok=True,parents=True)
    a.out=tempfile.mkdtemp(prefix='candidate-',dir=root)
    print(a.out,flush=True)
    from promote import inputs,digest
    sources=inputs(json.loads(Path(a.cfg).read_text()))
    config_hash=digest(Path(a.cfg))
    S=Scene(a.cfg); S.L=lib(); G['S']=S; n=len(S.fr); tl=S.C['timeline']; N=int(W*a.scale); os.makedirs(a.out,exist_ok=True); base=f"{a.out}/{S.C['id']}"; tr=S.track(); mk=marks(S); pos=lambda i:{k:tuple(S.xy(S.fr[i]['st'][m][j]['p'][h],W,q)[:2]) for k,(m,j,h,q) in mk.items()}
    peak=tl['hold_start']+n-1; seq=[max(0,min(n-1,j-tl['hold_start'],peak+tl['hold_end']+n-1-j)) for j in range(tl['frames'])]; need=[0,n//2,n-1] if a.still else range(n)
    half=tl['frames']/2; at=G['at']={i:[j for j in (next((j for j,x in enumerate(seq) if x==i and j<half),None),next((j for j,x in enumerate(seq) if x==i and j>=half),None)) if j is not None] for i in need}; G.update(tr=tr,pos=pos)
    with mp.get_context('fork').Pool(4) as pool: ims=dict(pool.imap_unordered(one,[(i,N) for i in need]))
    for nm,i in zip(('start','middle','end'),(0,n//2,n-1)): Image.fromarray(ims[i][0]).save(f'{base}-{nm}.png')
    if not a.still:
        src=json.dumps('Adapted 3D model from Movement Chain Atlas. Z-Anatomy, Gauthier Kervyn, Marcin Zielinski et al. CC BY-SA 4.0. BodyParts3D (c) The Database Center for Life Science, CC BY 4.0. This video: CC BY-SA 4.0. https://github.com/tone7718-droid/Movement-Chain-Atlas/blob/main/ATTRIBUTION.md')[1:-1]
        ff=subprocess.Popen(['ffmpeg','-loglevel','error','-y','-f','rawvideo','-pix_fmt','rgb24','-s',f'{W}x{W}','-r',str(tl['fps']),'-i','-','-c:v','libx264','-crf','16','-preset','slow','-pix_fmt','yuv420p','-movflags','+faststart','-metadata','comment='+src,base+'.mp4'],stdin=subprocess.PIPE)
        for j,i in enumerate(seq): ff.stdin.write(ims[i][0 if j<half or len(ims[i])<2 else 1].tobytes())
        ff.stdin.close()
        if ff.wait()!=0: raise RuntimeError('ffmpeg failed')
    t1=time.time(); print(f'렌더 {t1-t0:.0f}초')
    if a.still:return
    manifest={'clip':S.C['id'],'state':'unchecked','sha256':hashlib.sha256(Path(base+'.mp4').read_bytes()).hexdigest(),
              'shader':build_key(),'flags':FLAGS,'fit':os.getenv('ATLAS_FIT')=='1',
              'inputs':sources,'poster':digest(Path(base+'-end.png')),'config':config_hash}
    def record():
        Path(base+'-build.json').write_text(json.dumps(manifest,indent=2))
    record()
    if not a.nocheck:
        import check; ok=check.run(S,base); manifest["report"]=digest(Path(base+"-check.json")); print(f'검사 {time.time()-t1:.0f}초'); manifest['state']='passed' if ok else 'failed'; record(); sys.exit(0 if ok else 1)
if __name__=='__main__': sys.path.insert(0,HERE); main()

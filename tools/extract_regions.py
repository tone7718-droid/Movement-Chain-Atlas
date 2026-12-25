# Z-Anatomy 장면에서 다리, 아래팔·손, 척추 구역의 뼈·근육·계산용 가닥을 뽑아 regions/*.json을 만든다.
# 필요: ATLAS = Muscle-Action-Atlas 폴더, ZA_PKL = 그 도구로 만든 모형 꾸러미, ARM = 어깨 구역 model.json
import os,sys,json,pickle,base64,numpy as np,warnings; warnings.filterwarnings('ignore')
AT=os.environ['ATLAS']; sys.path[:0]=[AT+'/engine',AT+'/data']
from kin import *; from parse import load
from scipy.sparse.csgraph import dijkstra,connected_components
import scipy.sparse as sp, bpy
o=pickle.load(open(os.environ['ZA_PKL'],'rb')); B=Body(o); J=B.J; TB={m['id']:m for m in load()}
ARM=json.load(open(os.environ['ARM'])); N=18; NP=40
r5=lambda p:[round(float(x),5) for x in p]
def decim(v,f,n):
    if len(f)<=n: return v,f
    me=bpy.data.meshes.new('m'); me.from_pydata(v.tolist(),[],f.tolist()); ob=bpy.data.objects.new('m',me); bpy.context.scene.collection.objects.link(ob); bpy.context.view_layer.objects.active=ob
    w=ob.modifiers.new('w','WELD'); w.merge_threshold=1e-5; m=ob.modifiers.new('d','DECIMATE'); m.ratio=n/len(f); dg=bpy.context.evaluated_depsgraph_get(); e=ob.evaluated_get(dg).to_mesh(); e.calc_loop_triangles()
    V=np.array([x.co[:] for x in e.vertices],np.float32); F=np.array([t.vertices[:] for t in e.loop_triangles],np.int32); bpy.data.objects.remove(ob); return V,F
def merge(ns):
    V=[];F=[];n=0
    for k in ns: V.append(o[k]['v']);F.append(o[k]['f']+n);n+=len(o[k]['v'])
    return np.concatenate(V).astype(float),np.concatenate(F)
b64=lambda a:base64.b64encode(a.tobytes()).decode()
def pack(v,f):
    lo=v.min(0);s=(v.max(0)-lo).max()/65535; return dict(o=[float(x) for x in lo],s=float(s),v=b64(np.round((v-lo)/s).astype('<u2')),f=b64(f.astype('<u2')),n=len(v),m=len(f))
def graph(v,f):
    kn=cKDTree(v).query(v,k=min(7,len(v)))[1]; e=np.concatenate([f[:,[0,1]],f[:,[1,2]],f[:,[2,0]]]+[np.c_[kn[:,0],kn[:,j]] for j in range(1,kn.shape[1])])
    def build(e): e=np.unique(np.sort(e,1),axis=0); e=e[e[:,0]!=e[:,1]]; w=np.linalg.norm(v[e[:,0]]-v[e[:,1]],axis=1)+1e-7; return sp.coo_matrix((np.r_[w,w],(np.r_[e[:,0],e[:,1]],np.r_[e[:,1],e[:,0]])),shape=(len(v),)*2).tocsr()
    G=build(e); n,l=connected_components(G,directed=False)
    while n>1:  # 떨어진 조각은 가장 가까운 곳에서 잇는다
        big=np.bincount(l).argmax(); a=np.where(l==big)[0]; b=np.where(l!=big)[0]; d,i=cKDTree(v[a]).query(v[b]); k=np.argsort(d)[:6]; k=k[l[b[k]]==l[b[k[0]]]]; e=np.r_[e,np.c_[a[i[k]],b[k]]]; G=build(e); n,l=connected_components(G,directed=False)
    return G
def fps(p,k):
    i=[int(np.argmax(((p-p.mean(0))**2).sum(1)))]
    while len(i)<min(k,len(p)): i.append(int(np.argmax(np.min([((p-p[j])**2).sum(1) for j in i],0))))
    # 뽑은 점마다 가까운 이웃의 가운데로
    lab=np.argmin([((p-p[j])**2).sum(1) for j in i],0); return [int(np.where(lab==c)[0][((p[lab==c]-p[lab==c].mean(0))**2).sum(1).argmin()]) for c in range(len(i))]
def res(p,n):
    d=np.r_[0,np.cumsum(np.linalg.norm(np.diff(p,axis=0),axis=1))]; t=np.linspace(0,d[-1],n); return np.stack([np.interp(t,d,p[:,j]) for j in range(3)],1)
def smooth(p,k=3):
    p=p.copy()
    for _ in range(k): p[1:-1]=(p[:-2]+2*p[1:-1]+p[2:])/4
    return p
def strands(v,f,og,ig,K,qt=.35,fo=None,fi=None,cost=None,mid=False,extra=None):
    """이는곳 정점군과 닿는곳 정점군 사이의 표면 최단 경로 K개 (이는곳→닿는곳), 양 끝 뼈 그룹"""
    G=graph(v,f); near=lambda L:(lambda D:(D.min(1),D.argmin(1)))(np.stack([B.kd(x).query(v)[0] for x in L],1))
    do,go=near(og); di,gi=near(ig)
    po=np.where((do<=max(.004,np.quantile(do,.06)))&(do<di))[0]; pi=np.where((di<=max(.004,np.quantile(di,.06)))&(di<do))[0]
    if fo: k=eval(fo)[po]; po=po[k] if k.any() else np.where(eval(fo)&(do<di+.02))[0]
    if fi: k=eval(fi)[pi]; pi=pi[k] if k.any() else np.where(eval(fi)&(di<do+.02))[0]
    if not len(po): po=np.argsort(do-di)[:max(8,len(do)//15)]
    if not len(pi): pi=np.argsort(di-do)[:max(8,len(do)//15)]
    da=dijkstra(G,directed=False,indices=po,min_only=True); db=dijkstra(G,directed=False,indices=pi,min_only=True)
    far=lambda q,g,d:np.concatenate([(lambda r:r[d[r]>=np.quantile(d[r],.45)])(q[g[q]==k]) for k in np.unique(g[q])]); po,pi=far(po,go,db),far(pi,gi,da)
    md=np.zeros(0,int)
    if mid: md=np.where((np.abs(v[:,0])<.016)&(v[:,1]<np.median(v[:,1])))[0]; pi=np.r_[pi,md]
    so=np.ptp(v[po],0).max()>=np.ptp(v[pi],0).max() or mid; src,dst=(po,pi) if so else (pi,po)
    out=[]
    for j in fps(v[src],K):
        s=src[j]; D,P=dijkstra(G,directed=False,indices=s,return_predecessors=True); c=D[dst] if cost is None else D[dst]*0+cost(v[s],v[dst],D[dst]); e=dst[np.argsort(c)[int(qt*(len(dst)-1)) if cost is None else 0]]; p=[e]
        while p[-1]!=s: p.append(P[p[-1]])
        p=np.array(p); p=p[::-1] if so else p; q=v[p]
        a=og[go[p[0]]]; b=None if p[-1] in md else ig[gi[p[-1]]]; out.append((smooth(res(q,NP),4 if NP==40 else 8),a,b))
    return out
sg=lambda t:np.where(t<=0,0,np.where(t>=1,1,t*t*(3-2*t)))
def arc(p): return np.r_[0,np.cumsum(np.linalg.norm(np.diff(p,axis=0),axis=1))]
def limb(p,chain,cen,modes):
    """마디마다 뼈 사슬의 어디를 따라가는지(s)를 정한다. modes[이음새]=('A',반폭) 관절을 돌아감 / ('L',u0,u1) u0과 u1 사이는 곧은 줄 / ('T',u0,u1) 그 구간에 걸쳐 천천히"""
    d=arc(p); u=d/d[-1]; s=np.zeros(len(p)); keep=np.ones(len(p),bool); prev=0
    for k in range(len(chain)-1):
        c=cen[chain[k+1]]; m=modes.get(chain[k]+chain[k+1],('A',.03))
        if m[0]=='A':
            i=int(np.argmin(np.linalg.norm(p-c,axis=1)+(d<prev)*9)); lo,hi=max(prev*.999,d[i]-m[1]),min(d[-1],d[i]+m[1])
            if hi-lo<.012: lo,hi=(max(0,hi-.012),hi) if hi>=d[-1]-1e-6 else (lo,lo+.012)
            t=sg((d-lo)/(hi-lo)); prev=lo+(hi-lo)*.5
        elif m[0]=='D':  # 관절 위 m[1]부터 아래 m[2]까지는 곧은 줄(굽힐 때 활시위처럼 당겨지는 힘줄)
            i=int(np.argmin(np.linalg.norm(p-c,axis=1)+(d<prev)*9)); lo,hi=max(prev,d[i]-m[1]),min(d[-1],d[i]+m[2]); t=(d>(lo+hi)/2)*1.; keep&=~((d>lo+1e-6)&(d<hi-1e-6)); prev=hi
        elif m[0]=='X':  # x가 m[1]보다 안쪽이면 앞 뼈, m[2]보다 바깥이면 뒤 뼈, 사이는 곧은 줄 (큰볼기근: 궁둥뼈 바깥 가장자리와 큰돌기 사이)
            i0=max(1,int(np.argmax(p[:,0]<m[1]))-1); i1=int(np.argmax(p[:,0]<m[2])); i1=i1 if i1>i0 else len(p)-1; t=(np.arange(len(p))>(i0+i1)/2)*1.; g=np.arange(len(p)); keep&=~((g>i0)&(g<i1)); prev=d[i1]
        elif m[0]=='T':  # 다음 관절(손목)에 닿기 전에 끝낸다
            e=m[2]
            if k+2<len(chain): e=min(e,(d[int(np.argmin(np.linalg.norm(p-cen[chain[k+2]],axis=1)))]-.03)/d[-1])
            b0=min(m[1],e-.12); t=np.clip((u-b0)/(e-b0),0,1); prev=d[-1]*e
        else: t=(u>(m[1]+m[2])/2)*1.; keep&=~((u>m[1]+1e-6)&(u<m[2]-1e-6)); prev=d[-1]*m[2]
        s+=t
    s[0]=0; s[-1]=len(chain)-1; keep[[0,-1]]=True; return np.maximum.accumulate(s),keep
def pickkeys(p,s,keep,tol=.0012):
    """곧은 부분은 점을 줄인다"""
    i=np.where(keep)[0]; out=[i[0]]
    for a,b,c in zip(i[:-2],i[1:-1],i[2:]):
        frac=abs(s[b]-round(s[b]))>1e-3 or abs(s[b]-s[a])>1e-3 or abs(s[c]-s[b])>1e-3
        q=p[out[-1]]; e=p[c]-q; h=np.linalg.norm(np.cross(p[b]-q,e))/(np.linalg.norm(e)+1e-9)
        if frac or h>tol or np.linalg.norm(p[b]-q)>.06: out.append(b)
    out.append(i[-1]); return out
def strand(p,chain,s,keep):
    N=42 if any(x[0] in 'MD' and x[1:].isdigit() for x in chain) else 18
    k=pickkeys(p,s,keep); q=p[k]; d=arc(q); t=np.linspace(0,d[-1],N); idx=np.clip(np.searchsorted(d,t,side='right')-1,0,len(d)-2)
    return dict(a=chain[0],b=chain[-1],ch=chain,k=[[round(float(s[i]),3)]+r5(p[i]) for i in k],n=[[int(i),round(float((x-d[i])/(d[i+1]-d[i]+1e-12)),3)] for i,x in zip(idx,t)])
def bones(out,fr,ns,n):
    ns=[x for x in ns if x in o]; v,f=merge(ns); V,F=decim(v,f,n); out['bone'].append(dict(fr=fr,mesh=pack(V,F)))
gb=lambda *g:[b for x in g for b in B.bones.get(x,[])]
R=lambda key,sc,ax,c:['r',key,sc,r5(np.asarray(ax)/np.linalg.norm(ax)),r5(c)]
def muscle(out,id,aid,ko,old,st,v,f,n): V,F=decim(v,f,n); out['mus'].append(dict(id=id,atlas=aid,ko=ko,old=old,obs={},**({'soft':1} if id[:4] in('gmax','gmed','gmin') else {}),st=st,mesh=pack(V,F)))
def get(aid,mesh=None):
    m=TB[aid]; ns=[x+'.r' if x+'.r' in o else x for x in (mesh or m['mesh'])]; ns=[x for x in ns if x in o]; assert ns,(aid,m['mesh']); return m,*merge(ns)
def save(name,out):
    fn=f'{name}.json'; json.dump(out,open(fn,'w'),separators=(',',':'),ensure_ascii=False); print(name,len(out['mus']),'근육',round(os.path.getsize(fn)/1e6,2),'MB')
def patch(n,ax=1):
    """부착 부위 메시(.or 이는곳, .er 닿는곳). 없으면 근육 메시에서 뼈에 3mm 안쪽으로 닿은 점"""
    return o[n]['v'].astype(float)
def touch(mus,bone,d=.003): v=o[mus]['v'].astype(float); return v[cKDTree(o[bone]['v']).query(v)[0]<d]
def fan(og,ig,q,qi=None):
    """부채꼴 근육: 이는곳을 앞(-y)에서 뒤(+y)로 나눈 구간의 가운데와, 닿는곳을 같은 순서로 나눈 구간의 가운데를 잇는다"""
    out=[]; oy,iy=og[:,1],ig[:,1]
    for (a,b),(c,d) in zip(q,qi or q):
        A=og[(oy>=np.quantile(oy,a))&(oy<=np.quantile(oy,b))].mean(0); C=ig[(iy>=np.quantile(iy,c))&(iy<=np.quantile(iy,d))].mean(0); out.append((A,C))
    return out
def make(out,L,fmap,par,cen):
    def path(a,b):
        up=lambda k:[k]+(up(par[k]) if par[k] else []); A,B_=up(a),up(b); c=next(x for x in A if x in B_); return A[:A.index(c)+1]+B_[:B_.index(c)][::-1]
    for id,aid,ko,old,K,modes,opt in L:
        m,v,f=get(aid,opt.get('mesh')); og=[g for g in (opt.get('o') or m['o']) if g in B.bones]; ig=[g for g in (opt.get('i') or m['i']) if g in B.bones]; st=[]
        for x in opt.get('fan',[]):  # 부착점을 직접 정한 곧은 가닥
            P0=res(np.array(x),40); ch=path('P','F'); s,keep=limb(P0,ch,cen,{'PF':('L',0,1)}); st.append(strand(P0,ch,s,keep))
        # brim: 엉덩두덩융기를 넘은 뒤로는 골반에 묶인 마디를 두지 않는다
        for n,(p,a,b) in enumerate([] if 'fan' in opt else strands(v,f,og,ig,K,**{k:opt[k] for k in('qt','fo','fi') if k in opt})):
            if 'start' in opt: p=np.r_[[opt['start'][n]],p[1:]]  # 이는곳을 부착 부위 메시로 바로잡는다
            if 'core' in opt:  # 무릎 둘레에서는 살의 겉이 아니라 단면 가운데를 지나게 한다
                q=p.copy()
                for i in range(1,len(p)-1):
                    w=np.clip((.11-abs(p[i,2]-opt['core']))/.03,0,1); g=v[(np.abs(v[:,2]-p[i,2])<.009)]
                    if w and len(g)>5: q[i,:2]=p[i,:2]*(1-w)+(g[:,:2].max(0)+g[:,:2].min(0))/2*w
                p=smooth(q,2)
            if 'tail' in opt: p=smooth(res(np.r_[p,[opt['tail']]],40),2)
            ch=path(fmap(a),opt.get('end') or fmap(b))
            while ch[-1][0] in 'MD' and ch[-1][1:].isdigit() and p[-1][2]>cen[ch[-1]][2]-.002: ch=ch[:-1]
            s,keep=limb(p,ch,cen,{**{'PF':('L',0,1)},**modes})
            if 'brim' in opt: keep&=~((s<.5)&(p[:,2]<opt['brim'])); keep[0]=True
            st.append(strand(p,ch,s,keep))
        if not ko: ko,old=m['ko'],m['old']
        print(' ',id,old,'가닥',len(st),{'>'.join(x['ch']) for x in st},'cm',[round(sum(np.linalg.norm(np.diff(np.array(x['k'])[:,1:],axis=0),axis=1))*100) for x in st]); muscle(out,id,aid,ko,old,st,v,f,opt.get('tri',700))
# ───────── 다리 ─────────
def kneeaxis(kn):
    """무릎 굽힘 축: 넙다리뼈 안쪽·가쪽 관절융기 뒤쪽 윤곽에 맞춘 원의 중심(두 원의 평균)"""
    from scipy.spatial import ConvexHull
    from scipy.optimize import least_squares
    f=B.gv('fem.r'); c=f[f[:,2]<kn[2]+.05]-kn; r=[]
    for k in(c[:,0]>.010,c[:,0]<-.010):
        q=c[k][:,1:]; h=q[ConvexHull(q).vertices]; p=h[(h[:,0]>-.012)&(h[:,1]<.014)&((h[:,0]>0)|(h[:,1]<0))]
        r.append(least_squares(lambda x:np.hypot(p[:,0]-x[0],p[:,1]-x[1])-x[2],[-.005,0,.02]).x)
    m=np.mean(r,0); print('무릎 축 옮김 mm',(m*1000).round(1)); return kn+[0,m[0],m[1]]
def leg():
    hp,kn0,an,stj=J['hip.r'],J['kn.r'],J['an.r'],J['st.r']; kn=kneeaxis(kn0); out=dict(mus=[],bone=[])
    out['fr']=[dict(id='P',par=None,c=r5(hp),ops=[]),dict(id='F',par='P',c=r5(hp),ops=[R('hip',-1,X,hp),R('hadd',1,Z,hp),R('abd',1,Y,hp),R('irot',1,hp-kn0,hp)]),
     dict(id='T',par='F',c=r5(kn),ops=[R('knee',1,X,kn),R('tirot',1,Z,kn)]),dict(id='K',par='F',c=r5(kn),ops=[R('knee',.62,X,kn),['t','knee',60,[0,.011,0]]]),
     dict(id='A',par='T',c=r5(an),ops=[R('ank',-1,X,an)]),dict(id='O',par='A',c=r5(stj),ops=[R('inv',1,[.25,-.72,.65],stj)])]
    par=dict(P=None,F='P',T='F',A='T',O='A'); cen=dict(F=hp,T=kn,A=an,O=stj)
    fmap=lambda g:'P' if g=='pelvis' or g in SPINE else {'fem':'F','tib':'T','pat':'T','tal':'A'}.get(g[:3],'O')
    ti=o['Tibia.r']['v']; tub=ti[(ti[:,2]>kn[2]-.075)&(ti[:,2]<kn[2]-.045)]; tub=tub[tub[:,1].argmin()].astype(float)
    cut=lambda n,qs:(lambda v:[v[(v[:,1]>=np.quantile(v[:,1],a))&(v[:,1]<=np.quantile(v[:,1],b))].mean(0) for a,b in qs])(patch(n))
    q={'FT':('A',.055)}; h={'PF':('L',0,.72),'FT':('A',.045)}; ak={'TA':('A',.035),'AO':('A',.03)}; ham=lambda b,t=.03:{'PF':('L',0,b),'FT':('D',.05,t)}
    L=[('iliacus','iliacus','','',3,{'PF':('L',.62,1)},dict(brim=.868)),('psoas','psoas-major','','',4,{'PF':('L',.72,1)},dict(brim=.868)),
    ('rf','rectus-femoris','','',2,{'PF':('L',0,.4),**q},dict(tail=tub,end='T',start=cut('Rectus femoris muscle.or',[(0,.3),(.2,.5)]))),('sart','sartorius','','',1,{'PF':('L',0,.35),'FT':('D',.05,.03)},dict(core=kn[2])),('tfl','tensor-fasciae-latae','','',2,{'PF':('L',0,.45),'FT':('D',.02,9)},dict(i=['tib.r'],start=cut('Tensor fasciae latae.or',[(0,.5),(.5,1)]))),
    ('gmax_u','gluteus-maximus','큰볼기근 위섬유','대둔근 상부',5,{'PF':('X',-.075,-.112)},dict(half='up')),('gmax_l','gluteus-maximus','큰볼기근 아래섬유','대둔근 하부',5,{'PF':('X',-.075,-.112)},dict(half='lo')),
    *[(f'gmed_{k}','gluteus-medius',f'중간볼기근 {w1}',f'중둔근 {w2}',2,{},dict(part=(q0,q1),fan=fan(patch('Gluteus medius muscle.or'),patch('Gluteus medius muscle.er'),[(q0,(q0+q1)/2),((q0+q1)/2,q1)]))) for k,w1,w2,q0,q1 in(('a','앞섬유','전방섬유',0,1/3),('m','가운데섬유','중간섬유',1/3,2/3),('p','뒤섬유','후방섬유',2/3,1))],
    *[(f'gmin_{k}','gluteus-minimus',f'작은볼기근 {w1}',f'소둔근 {w2}',2,{},dict(part=(q0,q1),fan=fan(patch('Gluteus minimus muscle.or'),touch('Gluteus minimus muscle.r','Femur.r'),[(q0,(q0+q1)/2),((q0+q1)/2,q1)]))) for k,w1,w2,q0,q1 in(('a','앞섬유','전방섬유',0,.5),('p','뒤섬유','후방섬유',.5,1))],
    ('piri','piriformis','','',2,{},{}),('obint','obturator-internus','','',2,{'PF':('L',.5,1)},{}),('obext','obturator-externus','','',2,{'PF':('L',.45,1)},{}),('qf','quadratus-femoris','','',2,{},{}),
    ('pect','pectineus','','',2,{},{}),('addl','adductor-longus','','',2,{},{}),('addb','adductor-brevis','','',2,{},{}),
    ('addm','adductor-magnus','큰모음근 모음근부분','대내전근 내전근부',3,{},dict(mesh=['Adductor magnus'],fo='v[:,1]<np.quantile(v[po,1],.6)',fi='v[:,2]>.6')),('addh','adductor-magnus','큰모음근 궁둥관절융기부분','대내전근 햄스트링부',2,{},dict(mesh=['Adductor magnus'],fo='v[:,1]>=np.quantile(v[po,1],.6)',fi='v[:,2]<.56')),
    ('grac','gracilis','','',1,ham(.6),dict(core=kn[2])),('bfl','biceps-femoris','넙다리두갈래근 긴갈래','대퇴이두근 장두',2,ham(.72),dict(core=kn[2],mesh=['Long head of biceps femoris'],o=['pelvis'])),('bfs','biceps-femoris','넙다리두갈래근 짧은갈래','대퇴이두근 단두',2,{'FT':('D',.05,.02)},dict(core=kn[2],mesh=['Short head of biceps femoris'],o=['fem.r'])),
    ('st','semitendinosus','','',1,ham(.7),dict(core=kn[2])),('sm','semimembranosus','','',2,ham(.75),dict(core=kn[2])),
    ('vl','vastus-lateralis','','',3,q,dict(tail=tub,end='T')),('vi','vastus-intermedius','','',3,q,dict(tail=tub,end='T')),('vm','vastus-medialis','','',3,q,dict(tail=tub,end='T')),
    ('gcm','gastrocnemius','장딴지근 안쪽갈래','비복근 내측두',2,{'FT':('D',.03,.08),**ak},dict(mesh=['Medial head of gastrocnemius','Calcaneal tendon'])),('gcl','gastrocnemius','장딴지근 가쪽갈래','비복근 외측두',2,{'FT':('D',.03,.08),**ak},dict(mesh=['Lateral head of gastrocnemius','Calcaneal tendon'])),
    ('sol','soleus','','',3,ak,{}),('popl','popliteus','','',2,{'FT':('L',0,1)},{}),
    ('ta','tibialis-anterior','','',2,ak,{}),('edl','extensor-digitorum-longus','','',2,ak,{}),('ehl','extensor-hallucis-longus','','',1,ak,{}),('pt','fibularis-tertius','','',1,ak,{}),
    ('pl','fibularis-longus','','',2,ak,{}),('pb','fibularis-brevis','','',2,ak,{}),('tp','tibialis-posterior','','',2,ak,{}),('fdl','flexor-digitorum-longus','','',2,ak,{}),('fhl','flexor-hallucis-longus','','',1,ak,{})]
    split(out,L,fmap,par,cen); 
    bones(out,'P',gb('pelvis','L5','L4','L3','L2','L1','T12'),9000); bones(out,'F',gb('fem.r'),3000); bones(out,'P',gb('fem.l','tib.l','tal.l','foot.l','pat.l'),5000); bones(out,'K',gb('pat.r'),500); bones(out,'T',gb('tib.r'),3200); bones(out,'A',gb('tal.r'),700); bones(out,'O',gb('foot.r',*[f't{a}{k}.r' for a in 'pmd' for k in range(1,6)]),6500)
    save('leg',out)
def split(out,L,fmap,par,cen):
    # 한 메시를 두 부분으로 나누는 근육(위·아래, 앞·뒤)은 메시 면을 나눈다
    A=[]
    for x in L:
        q=x[6].get('part')
        if q:  # 살은 가장 가까운 가닥이 속한 부분으로 나눈다
            m,v,f=get(x[1]); c=v[f].mean(1); sib=[y[6]['fan'] for y in L if y[1]==x[1]]; me=[y[0] for y in L if y[1]==x[1]].index(x[0])
            D=np.stack([cKDTree(np.concatenate([np.linspace(a,b,40) for a,b in F])).query(c)[0] for F in sib],1); lab=D.argmin(1)
            adj=[np.where((np.isin(f,t)).sum(1)>=2)[0] for t in f]
            for _ in range(6): lab=np.array([np.bincount(lab[a]).argmax() for a in adj])  # 들쭉날쭉한 경계를 고르게
            f=f[lab==me]; u,ix=np.unique(f,return_inverse=True); n=f'part_{x[0]}'; o[n]=dict(v=v[u],f=ix.reshape(-1,3).astype(np.int32),s=4); x=(*x[:6],{**x[6],'mesh':[n]})
        h=x[6].get('half')
        if h:
            m,v,f=get(x[1]); c=v[f].mean(1); w=-(c[:,2]+.35*np.abs(c[:,0])) if h in('up','lo') else c[:,1]; q=np.median(w); k=w<=q if h in('up','an') else w>q; f=f[k]; u,ix=np.unique(f,return_inverse=True); n=f'half_{x[0]}'; o[n]=dict(v=v[u],f=ix.reshape(-1,3).astype(np.int32),s=4); x=(*x[:6],{**x[6],'mesh':[n]})
        A.append(x)
    make(out,A,fmap,par,cen)
# ───────── 아래팔·손 ─────────
def fore():
    global NP; NP=90
    el,pr,pa,wr=J['elb.r'],J['pro.r'],J['proax.r'],J['wr.r']; out=dict(mus=[],bone=[])
    out['fr']=[dict(id='H',par=None,c=r5(el),ops=[]),dict(id='U',par='H',c=r5(el),ops=[R('elbow',-1,X,el)]),dict(id='R',par='U',c=r5(pr),ops=[R('pron',1,pa,pr)]),dict(id='C',par='R',c=r5(wr),ops=[R('wr',-1,X,wr),R('rad',1,Y,wr)])]
    par=dict(H=None,U='H',R='U',C='R'); cen=dict(U=el,R=pr,C=wr)
    for k in range(2,6):
        for a,b,key in(('P','C','mcp'),('M','P','pip'),('D','M','dip')):
            c=J[f'{a.lower()}{k}.r']; i=f'{a}{k}'; out['fr'].append(dict(id=i,par=b if b=='C' else f'{b}{k}',c=r5(c),ops=[R(key,-1,X,c)])); par[i]=b if b=='C' else f'{b}{k}'; cen[i]=c
    def fmap(g):
        g=g[:-2] if g.endswith('.r') else g
        if g in('hum','scap'): return 'H'
        if g=='uln': return 'U'
        if g=='rad': return 'R'
        if g[0] in 'pmd' and g[1:].isdigit() and g[1:]!='1': return g[0].upper()+g[1:]
        return 'C'
    fg={**{f'C{"P%d"%k}':('A',.016) for k in range(2,6)},**{f'P{k}M{k}':('A',.012) for k in range(2,6)},**{f'M{k}D{k}':('A',.009) for k in range(2,6)}}
    b={'HU':('A',.03),'UR':('T',.2,.8),'RC':('A',.022),**fg}; low={'UR':('T',.1,.8),'RC':('A',.022),**fg}
    one={'UR':('L',0,1)}
    L=[('pt','pronator-teres','','',2,{'HU':('A',.02),'UR':('L',.35,1)},{}),('pq','pronator-quadratus','','',2,one,{}),('supi','supinator','','',3,{'HU':('A',.01),'UR':('A',.03)},{}),
    ('brd','brachioradialis','','',2,{'HU':('L',.1,.75),'UR':('L',.5,1)},{}),('bicr','biceps-brachii','','',2,{'HU':('A',.03),'UR':('L',.9,1)},dict(o=['scap.r'])),
    ('fcr','flexor-carpi-radialis','','',1,b,{}),('pal','palmaris-longus','','',1,b,{}),('fcu','flexor-carpi-ulnaris','','',2,b,{}),('ecrl','extensor-carpi-radialis-longus','','',1,b,{}),('ecrb','extensor-carpi-radialis-brevis','','',1,b,{}),('ecu','extensor-carpi-ulnaris','','',2,b,{}),
    ('fds','flexor-digitorum-superficialis','','',4,b,dict(per=1)),('fdp','flexor-digitorum-profundus','','',4,low,dict(per=1)),('ed','extensor-digitorum','','',4,b,dict(per=1)),
    ('fpl','flexor-pollicis-longus','','',1,{'RC':('A',.022)},{}),('apl','abductor-pollicis-longus','','',1,low,{}),('epl','extensor-pollicis-longus','','',1,low,{}),('epb','extensor-pollicis-brevis','','',1,low,{}),('eip','extensor-indicis','','',1,low,{})]
    A=[]
    for x in L:
        if x[6].get('per'):  # 손가락마다 한 가닥
            m,v,f=get(x[1]); st=[]
            for g in m['i']:
                p,a,bb=strands(v,f,[y for y in m['o'] if y in B.bones],[g],1)[0]; a_=fmap(a); ch=['H','U','R','C'] if a_=='H' else ['U','R','C'] if a_=='U' else ['R','C']; e=fmap(g); k=e[1]; ch=ch+['P'+k]+(['M'+k] if e[0] in 'MD' else [])+(['D'+k] if e[0]=='D' else []); 
                while ch[-1][0] in 'MD' and p[-1][2]>cen[ch[-1]][2]-.002: ch=ch[:-1]  # 힘줄 끝이 그 마디까지 닿지 않으면 앞 마디에 붙인다
                s,keep=limb(p,ch,cen,x[5]); st.append(strand(p,ch,s,keep))
            print(' ',x[0],m['old'],len(st),['>'.join(y['ch']) for y in st],[round(sum(np.linalg.norm(np.diff(np.array(y['k'])[:,1:],axis=0),axis=1))*100) for y in st]); muscle(out,x[0],x[1],m['ko'],m['old'],st,v,f,2200)
        else: make(out,[x],fmap,par,cen)
    bones(out,'H',gb('hum.r','scap.r','clav.r'),4500); bones(out,'U',gb('uln.r'),1100); bones(out,'R',gb('rad.r'),1100); bones(out,'C',gb('hand.r','mc4.r','mc5.r','mc1.r','p1.r','d1.r'),6000)
    for k in range(2,6):
        for a in 'pmd': bones(out,f'{a.upper()}{k}',gb(f'{a}{k}.r'),260)
    save('fore',out)
# ───────── 척추 ─────────
def spine():
    global NP; NP=40
    out=dict(mus=[],bone=[]); hp=(J['hip.r']+J['hip.l'])/2
    # 앞뒤·옆 굽힘의 몫은 가정한 값. 돌림의 몫만 살아 있는 사람을 잰 논문 값이다(뼈 이름은 그 뼈와 바로 아래 뼈 사이의 이음새).
    lum={'L5':(.2,.12),'L4':(.2,.16),'L3':(.18,.18),'L2':(.15,.18),'L1':(.12,.16),'T12':(.08,.1),'T11':(.04,.06),'T10':(.03,.04)}; th={f'T{i}':1/9 for i in range(1,10)}
    cv={'C7':(.14,.18),'C6':(.17,.18),'C5':(.18,.18),'C4':(.17,.18),'C3':(.12,.14),'C2':(.08,.08),'C1':(.04,.0),'skull':(.10,.06)}
    # 목 돌림: Ishii 2004(C1-C2 36.2°, 뒤통수-C1 1.7°)와 Ishii 2004(C2-C3부터 C7-T1). 합이 1이 되게 나눈다
    NR={'skull':1.7,'C1':36.2,'C2':2.2,'C3':4.5,'C4':4.6,'C5':4.0,'C6':1.6,'C7':1.5}; NR={k:round(x/sum(NR.values()),4) for k,x in NR.items()}
    # 몸통 돌림: 등뼈는 Fujimori 2012, 허리뼈는 Fujii 2007(L1-L2부터 L5-S1까지 1.2~1.7°, 가운데 1.45°)
    TR={'T1':1.2,'T2':1.6,'T3':1.4,'T4':1.6,'T5':1.8,'T6':1.9,'T7':2.3,'T8':2.5,'T9':2.7,'T10':2.6,'T11':1.3,'T12':.5,**{f'L{i}':1.45 for i in range(1,6)}}; TR={k:round(x/sum(TR.values()),4) for k,x in TR.items()}
    lv=['P']+SPINE+['skull']; out['fr']=[dict(id='P',par=None,c=r5(hp),ops=[])]; p='P'
    for v in SPINE+['skull']:
        c=J[v]; ops=[]
        for key,ax,j in(('f',X,0),('l',-Y,1)):
            if v in lum: ops.append(R('l'+key,lum[v][j],ax,c))
            if v in th: ops.append(R('t'+key,th[v],ax,c))
            if v in cv and cv[v][j]: ops.append(R('n'+key,cv[v][j],ax,c))
        if v in TR: ops.append(R('tr',TR[v],-Z,c))
        if v in NR: ops.append(R('nr',NR[v],-Z,c))
        out['fr'].append(dict(id=v,par=p,c=r5(c),ops=ops)); p=v
    zc=[B.V('Sacrum')[:,2].max()-.02]+[float(B.vc[v][2]) for v in SPINE]+[float(J['skull'][2])+.012]
    def fmap(g):
        if g in lv: return g
        if g.startswith('rib'): return 'T'+g[3:].split('.')[0]
        return 'P' if g in('pelvis','fem.r') else 'T5'
    def lev(p,a,b,mode,cap):
        ia,ib=lv.index(a),lv.index(b); ch=[lv[i] for i in range(ia,ib+(1 if ib>=ia else -1),1 if ib>=ia else -1)]
        if len(ch)==1: ch=ch*2
        if mode=='L': s=np.zeros(len(p)); s[-1]=len(ch)-1; keep=np.zeros(len(p),bool); keep[[0,-1]]=True; return ch,s,keep
        z=np.interp(p[:,2],zc,np.arange(len(lv)))
        if cap: z=np.minimum(z,np.where(p[:,1]<J['L1'][1]-.03,lv.index('T9'),99))
        s=np.abs(z-ia); s=np.clip(s if (ib>=ia) else ia-z,0,abs(ib-ia)); w=arc(p); e=.02 if w[-1]>.08 else w[-1]*.25; s=np.where(w<e,s*w/e,s); r=w[-1]-w; s=np.where(r<e,(len(ch)-1)-((len(ch)-1)-s)*r/e,s); s[0]=0;s[-1]=len(ch)-1
        return ch,s,np.ones(len(p),bool)
    def add(id,aid,K,mode='A',ko='',old='',cap=False,tri=700,**kw):
        m,v,f=get(aid,kw.pop('mesh',None))
        if m['opt'].get('split'): c=v[f].mean(1)[:,0]<0; f=f[c]; u,ix=np.unique(f,return_inverse=True); v,f=v[u],ix.reshape(-1,3)
        og=[g for g in kw.pop('o',None) or m['o'] if g in B.bones]; ig=[g for g in kw.pop('i',None) or m['i'] if g in B.bones]; st=[]
        for p,a,b in strands(v,f,og,ig,K,**kw):
            a=fmap(a); b=fmap(b) if b else lv[int(round(np.interp(p[-1,2],zc,np.arange(len(lv)))))]
            if cap and b in lv and lv.index(b)>lv.index('T9') : b='T9'
            if a==b and a=='P': continue
            ch,s,keep=lev(p,a,b,mode,cap); st.append(strand(p,ch,s,keep))
        print(' ',id,old or m['old'],len(st),[x['ch'][0]+'>'+x['ch'][-1] for x in st],[round(arc(np.array(x['k'])[:,1:])[-1]*100) for x in st]); muscle(out,id,aid,ko or m['ko'],old or m['old'],st,v,f,tri)
    # 다열근: 아래 뼈의 유두돌기(허리)·가로돌기(등)·관절돌기(목)에서 두세 마디 위 가시돌기로 곧게 간다
    def spin(v): q=B.gv(v); q=q[np.abs(q[:,0])<.009]; return q[q[:,1]>=np.quantile(q[:,1],.97)].mean(0)*[0,1,1]+[-.002,0,0]
    def proc(v):
        if v=='P': q=B.V('Sacrum'); q=q[(q[:,0]<-.012)&(q[:,0]>-.03)&(q[:,2]>q[:,2].max()-.03)]; return q[np.argsort(-q[:,1])[:8]].mean(0)
        q=B.gv(v); q=q[(q[:,0]<0)&(q[:,1]>np.quantile(q[:,1],.45))]
        if v[0]=='T' and v not in('T12',): return q[np.argsort(q[:,0])[:8]].mean(0)
        k=q[(q[:,2]>np.quantile(q[:,2],.6))&(q[:,0]<np.quantile(q[:,0],.5))]; return k[np.argsort(-k[:,1])[:8]].mean(0)
    def multi(id,aid,pairs,tri=700):
        m,v,f=get(aid); c=v[f].mean(1)[:,0]<0; f=f[c]; u,ix=np.unique(f,return_inverse=True); v,f=v[u],ix.reshape(-1,3); st=[]
        for a,b in pairs:
            p=np.linspace(proc(a),spin(b),12); ch,s,keep=lev(p,a,b,'L',False); st.append(strand(p,ch,s,keep))
        print(' ',id,[(a,b,(proc(a)*1000).round().tolist(),(spin(b)*1000).round().tolist()) for a,b in pairs]); muscle(out,id,aid,m['ko'],m['old'],st,v,f,tri)
    add('scm','sternocleidomastoid',3,'L'); add('sca','scalenus-anterior',3,'L'); add('scm2','scalenus-medius',4,'L'); add('scp','scalenus-posterior',2,'L')
    add('lcol','longus-colli',3); add('lcap','longus-capitis',3)
    add('spcap','splenius-capitis',3,'L'); add('spcol','splenius-colli',2,'L'); add('sscol','semispinalis-colli',3); add('lgcap','longissimus-capitis',2,'L'); add('lgcol','longissimus-colli',2); multi('mfcol','multifidus-colli',[('C5','C2'),('C6','C3'),('C7','C4')])
    add('rcpm','rectus-capitis-posterior-major',1,'L'); add('oci','obliquus-capitis-inferior',1,'L')
    old={m['id']:m for m in ARM['mus']}
    for id,aid,end in(('trap_u','trapezius-descending','T5'),('lev','levator-scapulae','T5'),('lat','latissimus-dorsi','T5')):
        m=old[id]; st=[]
        for x in m['st']:
            p=res(np.array(x['p']),40); g=[y for y in TB[aid]['o'] if y in B.bones]; a=fmap(g[int(np.argmin([B.kd(y).query(p[0])[0] for y in g]))]); ch,s,keep=lev(p,a,end,'L' if id!='lat' else 'A',False); st.append(strand(p,ch,s,keep))
        print(' ',id,[x['ch'][0]+'>'+x['ch'][-1] for x in st]); out['mus'].append(dict(id=id,atlas=aid,ko=m['ko'],old=m['old'],obs={},st=st,mesh=m['mesh']))
    add('ra','rectus-abdominis',3,cap=True)
    cyl=lambda p:np.arctan2(-(p[...,0]),-(p[...,1]-.03))  # 앞 가운데 0, 오른쪽으로 +
    def fib(sign):  # sign +1: 내려가며 앞으로(배바깥빗근), -1: 올라가며 앞으로(배속빗근)
        def c(s,t,D): da=(cyl(s)-cyl(t))*.12; dz=(s[2]-t[:,2])*sign; return np.abs(np.arctan2(da,np.maximum(dz,-.02))-np.radians(38))+(dz<.02)*2+(D<.08)*1.
        return c
    add('eo','external-oblique',7,cap=True,mid=True,cost=fib(1),tri=1800); add('io','internal-oblique',6,cap=True,mid=True,cost=fib(-1),tri=1500)
    add('ql','quadratus-lumborum',4,'L'); add('psoas','psoas-major',4,o=['T12','L1','L2','L3','L4','L5'])
    add('icl','iliocostalis-lumborum',4); add('ict','iliocostalis-thoracis',3); add('lgt','longissimus-thoracis',5,tri=1200); add('spt','spinalis-thoracis',3); add('sst','semispinalis-thoracis',3); multi('mfl','multifidus-lumborum',[('L3','L1'),('L4','L1'),('L5','L2'),('P','L3')]); multi('mft','multifidus-thoracis',[('T6','T3'),('T8','T5'),('T10','T7'),('T12','T9')])
    bones(out,'P',gb('pelvis'),5000)
    for v in SPINE: bones(out,v,gb(v),650)
    bones(out,'skull',gb('skull','mandible'),16000); bones(out,'T5',gb('sternum')+B.cart,4000); bones(out,'T5',gb('clav.r','clav.l','scap.r','scap.l','hum.r','hum.l'),7000); bones(out,'P',gb('fem.r','fem.l'),2400)
    for i in range(1,13): bones(out,f'T{i}',gb(f'rib{i}.r',f'rib{i}.l'),700)
    save('spine',out)
for n in sys.argv[1:] or ['leg','fore','spine']: globals()[n]()

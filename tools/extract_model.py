# Z-Anatomy 장면에서 뼈, 근육 살, 계산용 가닥을 뽑아 model.json을 만든다.
# 필요: ATLAS_ENGINE = Muscle-Action-Atlas의 engine 폴더, ZA_PKL = 그 도구로 만든 모형 꾸러미
import os,sys,json,pickle,base64,numpy as np
A=os.environ['ATLAS_ENGINE']; sys.path.insert(0,A)
from kin import *
from scipy.sparse.csgraph import dijkstra
import scipy.sparse as sp, bpy
B=Body(os.environ['ZA_PKL']); o=B.o; J=B.J
FIX=[g for g in B.bones if g in SPINE or g in('pelvis','sternum','skull','mandible') or g.startswith('rib')]
FR=dict(T=FIX,C=['clav.r'],S=['scap.r'],H=['hum.r'],U=['uln.r','rad.r'])
KD={k:cKDTree(np.concatenate([B.gv(g) for g in v])) for k,v in FR.items()}
SUB=lambda *g:cKDTree(np.concatenate([B.gv(x) for x in g]))
sph=lambda i:f'rib{i}.r'
# id, ko, old, mesh, origin frame, ins frame, K, group, obstacles, opts(o_kd, i_kd)
L=[('lat','넓은등근','광배근',['Latissimus dorsi muscle.r'],'T','H',8,'TSJ',{}),
('pmaj_c','큰가슴근 빗장갈래','대흉근 쇄골부',['Clavicular head of pectoralis major muscle.r'],'C','H',3,'TJ',{}),
('pmaj_s','큰가슴근 복장갈래','대흉근 흉골부',['Sternocostal head of pectoralis major muscle.r'],'T','H',5,'TJ',{}),
('pmin','작은가슴근','소흉근',['Pectoralis minor muscle.r'],'T','S',4,'T',{}),
('serr','앞톱니근','전거근',['Serratus anterior muscle.r'],'T','S',8,'T',{}),
('trap_u','등세모근 위섬유','상부 승모근',['Ascending part of trapezius muscle.r'],'T','CS',4,'',{}),
('trap_m','등세모근 중간섬유','중부 승모근',['Transverse part of trapezius muscle.r'],'T','S',4,'T',{}),
('trap_l','등세모근 아래섬유','하부 승모근',['Descending part of trapezius muscle.r'],'T','S',4,'T',{}),
('rhom','마름근','능형근',['Rhomboid major muscle.r','Rhomboid minor muscle.r'],'T','S',5,'T',{}),
('lev','어깨올림근','견갑거근',['Levator scapulae.r'],'T','S',3,'',{}),
('delt_a','어깨세모근 앞섬유','전면 삼각근',['Clavicular part of deltoid muscle.r'],'C','H',3,'SJ',{}),
('delt_m','어깨세모근 중간섬유','측면 삼각근',['Acromial part of deltoid muscle.r'],'S','H',3,'SJ',{}),
('delt_p','어깨세모근 뒤섬유','후면 삼각근',['Scapular spinal part of deltoid muscle.r'],'S','H',4,'SJ',{}),
('supra','가시위근','극상근',['Supraspinatus muscle.r'],'S','H',2,'S',{}),
('infra','가시아래근','극하근',['Infraspinatus muscle.r'],'S','H',4,'S',{}),
('tmin','작은원근','소원근',['Teres minor muscle.r'],'S','H',2,'SJ',{}),
('subs','어깨밑근','견갑하근',['Subscapularis muscle.r'],'S','H',4,'S',{}),
('tmaj','큰원근','대원근',['Teres major muscle.r'],'S','H',3,'SJ',{}),
('cbr','부리위팔근','오훼완근',['Coracobrachialis muscle.r'],'S','H',2,'SJ',{}),
('bic_l','위팔두갈래근 긴갈래','이두근 장두',['Long head of biceps brachii.r'],'S','U',2,'SE',dict(via=1)),
('bic_s','위팔두갈래근 짧은갈래','이두근 단두',['Short head of biceps brachii.r'],'S','U',2,'SJE',{}),
('bra','위팔근','상완근',['Brachialis muscle.r'],'H','U',3,'E',{}),
('tri_o','위팔세갈래근 긴갈래','삼두근 장두',['Long head of triceps brachii.r'],'S','U',3,'JE',{}),
('tri_lat','위팔세갈래근 가쪽갈래','삼두근 외측두',['Lateral head of triceps brachii.r'],'H','U',3,'E',{}),
('tri_med','위팔세갈래근 안쪽갈래','삼두근 내측두',['Medial head of triceps brachii.r'],'H','U',3,'E',{})]
OB={'lat':(dict(T=1,J=[1,-.2,0]),{}),'pmaj_c':(dict(T=1,J=[.6,-.8,0]),{}),'pmaj_s':(dict(T=1,J=[.6,-.8,0]),{}),'tmaj':(dict(J=[1,-.2,0]),{}),'pmin':(dict(T=1),{}),'serr':(dict(T=1),{}),'trap_u':(dict(),{}),'trap_m':(dict(T=1),{}),'trap_l':(dict(T=1),{'fi': 'v[:,0]>-.105'}),'rhom':(dict(T=1),{}),'lev':(dict(),{}),'delt_a':(dict(S=[-.6,-.8,0]),{'fi': 'v[:,2]<1.31'}),'delt_m':(dict(S=[-1,0,.2]),{'fi': 'v[:,2]<1.31'}),'delt_p':(dict(S=[-.6,.8,0]),{'fi': 'v[:,2]<1.31'}),'supra':(dict(S=[-.2,0,1]),{'fo': 'v[:,0]>-.12'}),'infra':(dict(S=[-.2,.8,.4]),{'fo': 'v[:,0]>-.115'}),'tmin':(dict(S=[-.2,1,0]),{}),'subs':(dict(S=[-.1,-1,0]),{'fo': 'v[:,0]>-.115'}),'cbr':(dict(S=[.3,-1,0]),{}),'bic_l':(dict(S=[-.3,-.5,1],E=[0,-1,-.4]),{'via': 1}),'bic_s':(dict(S=[.3,-1,0],E=[0,-1,-.4]),{'ext': 'bic_l'}),'bra':(dict(E=[0,-1,-.4]),{'fo': 'v[:,2]>1.17'}),'tri_o':(dict(J=[0,1,0],E=[0,1,-1,.019]),{}),'tri_lat':(dict(E=[0,1,-1,.019]),{'fo': 'v[:,2]>1.22'}),'tri_med':(dict(E=[0,1,-1,.019]),{'fo': 'v[:,2]>1.2'})}
def decim(v,f,n):
    if len(f)<=n: return v,f
    me=bpy.data.meshes.new('m'); me.from_pydata(v.tolist(),[],f.tolist()); ob=bpy.data.objects.new('m',me); bpy.context.scene.collection.objects.link(ob)
    bpy.context.view_layer.objects.active=ob
    w=ob.modifiers.new('w','WELD'); w.merge_threshold=1e-5
    m=ob.modifiers.new('d','DECIMATE'); m.ratio=n/len(f); dg=bpy.context.evaluated_depsgraph_get(); e=ob.evaluated_get(dg).to_mesh(); e.calc_loop_triangles()
    V=np.array([x.co[:] for x in e.vertices],np.float32); F=np.array([t.vertices[:] for t in e.loop_triangles],np.int32); bpy.data.objects.remove(ob); return V,F
def merge(ns):
    V=[];F=[];n=0
    for k in ns: V.append(o[k]['v']);F.append(o[k]['f']+n);n+=len(o[k]['v'])
    return np.concatenate(V),np.concatenate(F)
def graph(v,f):
    e=np.concatenate([f[:,[0,1]],f[:,[1,2]],f[:,[2,0]]]); kn=cKDTree(v).query(v,k=8)[1]; e=np.concatenate([e]+[np.c_[kn[:,0],kn[:,j]] for j in range(1,8)]); e=np.unique(np.sort(e,1),axis=0); e=e[e[:,0]!=e[:,1]]
    w=np.linalg.norm(v[e[:,0]]-v[e[:,1]],axis=1)+1e-7; return sp.coo_matrix((np.r_[w,w],(np.r_[e[:,0],e[:,1]],np.r_[e[:,1],e[:,0]])),shape=(len(v),)*2).tocsr()
b64=lambda a:base64.b64encode(a.tobytes()).decode()
org=np.array([0,0,1.2]); 
def pack(v,f):
    lo=v.min(0);s=(v.max(0)-lo).max()/65535; return dict(o=[float(x) for x in lo],s=float(s),v=b64(np.round((v-lo)/s).astype('<u2')),f=b64(f.astype('<u2')),n=len(v),m=len(f))
N=18
def resample(p,n):
    d=np.r_[0,np.cumsum(np.linalg.norm(np.diff(p,axis=0),axis=1))]; t=np.linspace(0,d[-1],n); return np.stack([np.interp(t,d,p[:,j]) for j in range(3)],1)
out=dict(J={k:[float(x) for x in J[k+'.r']] for k in('gh','elb','sc','ac','scc')},mus=[],bone=[])
TAIL={}
for id,ko,old,ms,of,inf,K,obs,opt in L:
    obs,opt=OB[id]; v,f=merge(ms); G=graph(v,f); do=np.min([KD[c].query(v)[0] for c in of],0); di=np.min([KD[c].query(v)[0] for c in inf],0)
    if id=='lat': pass
    po=np.where((do<=max(.004,np.quantile(do,.05)))&(do<di))[0]; pi=np.where((di<=max(.004,np.quantile(di,.05)))&(di<do))[0]
    if 'fo' in opt: po=po[eval(opt['fo'])[po]]
    if 'fi' in opt: pi=pi[eval(opt['fi'])[pi]]
    a=dijkstra(G,directed=False,indices=pi,min_only=True); b=dijkstra(G,directed=False,indices=po,min_only=True)
    q=.5 if id not in('lat','trap_u','trap_m','trap_l','serr') else .3
    fo=po[np.isfinite(a[po])]; fi=pi[np.isfinite(b[pi])]
    # far part of each attachment, judged locally along the attachment line
    def far(idx,d,w):
        c=v[idx]; x=c-c.mean(0); u=np.linalg.svd(x,full_matrices=False)[2][0]; t=x@u; bn=np.clip(((t-t.min())/(np.ptp(t)+1e-9)*w).astype(int),0,w-1); r=[]
        for k in range(w):
            i=idx[bn==k]
            if len(i): r.append((k,i[d[i]>=np.quantile(d[i],.6)]))
        return r,u
    ro,uo=far(fo,a,K); ri,ui=far(fi,b,K)
    wide_o=np.ptp((v[fo]-v[fo].mean(0))@uo)>=np.ptp((v[fi]-v[fi].mean(0))@ui)
    S=[]
    src,dst=(ro,ri) if wide_o else (ri,ro); alld=np.concatenate([i for _,i in dst])
    cs=np.array([v[i].mean(0) for _,i in src]); us=ro and (uo if wide_o else ui); ud=ui if wide_o else uo
    td=(v[alld]@ud); td=(td-td.min())/(np.ptp(td)+1e-9); ends=[v[alld][td<.25].mean(0),v[alld][td>.75].mean(0)]; W_=np.linalg.norm(ends[1]-ends[0])
    keep=np.linalg.norm(cs[0]-ends[0])+np.linalg.norm(cs[-1]-ends[1])<=np.linalg.norm(cs[0]-ends[1])+np.linalg.norm(cs[-1]-ends[0])
    if not keep: td=1-td
    for j,(_,i) in enumerate(src):
        c=v[i].mean(0); tj=j/max(1,len(src)-1); s=i[((v[i]-c)**2).sum(1).argmin()]; D,P=dijkstra(G,directed=False,indices=s,return_predecessors=True)
        ok=alld[np.isfinite(D[alld])&((np.abs(td-tj)<=.22)|(W_<.035))]
        if not len(ok): print('  no path',id); continue
        e=ok[np.argsort(D[ok])[int(len(ok)*(.85 if id in('lat','tmaj','pmaj_c','pmaj_s') else .33))]]; p=[e]
        while p[-1]!=s: p.append(P[p[-1]])
        p=np.array(p); p=p[::-1] if wide_o else p  # origin->insertion
        q_=v[p]
        if 'ext' in opt:
            t=TAIL[opt['ext']]; t=t[t[:,2]<q_[:,2].min()-.004]; q_=np.r_[q_,t]
        S.append(q_)
    TAIL[id]=S[0] if S else None
    ss=[]
    for q_ in S:
        fo_=min(of,key=lambda c:KD[c].query(q_[0])[0]); fi_=min(inf,key=lambda c:KD[c].query(q_[-1])[0]); r=resample(q_,N)
        d=dict(a=fo_,b=fi_,p=[[round(float(x),5) for x in y] for y in r])
        if opt.get('via'):
            zc=J['gh.r'][2]-.028; k=int(np.argmin(np.abs(r[2:12,2]-zc)+(r[2:12,1]>J['gh.r'][1]+.01)*1))+2; d['via']=k
        ss.append(d)
    n0=len(f); V,F=decim(v,f,900 if len(ms)<2 else 1100) if id not in('lat','serr') else decim(v,f,2600)
    print(id,'strands',len(ss),'orig z',[round(float(x['p'][0][2]),2) for x in ss],'len cm',[round(float(np.linalg.norm(np.diff(x['p'],axis=0),axis=1).sum()*100),1) for x in ss],'frames',{(x['a'],x['b']) for x in ss},'tri',len(F))
    out['mus'].append(dict(id=id,ko=ko,old=old,obs=obs,st=ss,mesh=pack(V,F)))
# bones
def bone(fr,groups,n,extra=()):
    ns=[b for g in groups for b in B.bones[g]]+list(extra); v,f=merge(ns); V,F=decim(v,f,n); print('bone',fr,len(f),'->',len(F),len(V)); out['bone'].append(dict(fr=fr,mesh=pack(V,F)))
bone('T',SPINE,14000); bone('T',[f'rib{i}.{d}' for i in range(1,13) for d in 'rl']+['sternum'],14000,B.cart); bone('T',['pelvis'],5000); bone('T',['skull','mandible'],20000)
bone('T',['clav.l','scap.l','hum.l','uln.l','rad.l'],5000)
bone('C',['clav.r'],900); bone('S',['scap.r'],4500); bone('H',['hum.r'],2600); bone('U',['uln.r','rad.r'],1800)
H=[g for g in B.bones if g.endswith('.r') and (g[:4]=='hand' or g[:2]=='mc' or (g[0] in 'pmd' and g[1].isdigit()))]; bone('U',H,5000)
# thorax + scapula grid
c,r=B.thorax(); out['tho']=dict(c=[float(x) for x in c],r=[float(x) for x in r])
h=o['Humerus.r']['v']; hd=h[(h[:,2]>h[:,2].max()-.045)]; hd=hd[hd[:,0]>np.median(hd[:,0])]; out['Rh']=float(np.median(np.linalg.norm(hd-J['gh.r'],axis=1)))
print('thorax',c,r,'Rh',out['Rh'],{k:np.round(x,3).tolist() for k,x in out['J'].items()})
from scipy.spatial.transform import Rotation as Rn
PR=[-16,-8,0,10,20];EL=[-14,0,20,40];UP=[-12,0,15,30,45,60]; g=[]
for p in PR:
    for e in EL:
        for u in UP:
            T=B.scapula('r',1,p,e,u); q=Rn.from_matrix(T[:3,:3]).as_quat(); q=q*np.sign(q[3]) ; m=ap(T,J['scc.r']); g.append([round(float(x),5) for x in [*q,*m]])
out['scap']=dict(pr=PR,el=EL,up=UP,g=g)
json.dump(out,open('model.json','w'),separators=(',',':'),ensure_ascii=False); import os; print(os.path.getsize('model.json')/1e6)

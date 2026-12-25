# model.json(팔)의 부착점을 부착 부위 메시(.or/.er)와 뼈에 닿은 점으로 바로잡는다. extract_model.py 다음에 한 번 실행한다.
# 필요: ATLAS = Muscle-Action-Atlas 폴더, ZA_PKL. 실행: python3 tools/fix_arm.py 원본.json 결과.json
import os,sys,json,numpy as np
sys.path.insert(0,os.environ['ATLAS']+'/engine')
from kin import *
B=Body(os.environ['ZA_PKL']); o=B.o; J=B.J; m=json.load(open(sys.argv[1])); mus={x['id']:x for x in m['mus']}
V=lambda n:o[n]['v'].astype(float)
gh,elb=J['gh.r'],J['elb.r']; u=(gh-elb)/np.linalg.norm(gh-elb); hum=B.gv('hum.r'); KH=cKDTree(hum)
def rel(p): y=np.atleast_2d(p)-gh; t=-(y@u); q=y+np.outer(t,u); return -q[:,0],-q[:,1],t   # 가쪽, 앞, 머리 중심에서 아래로
r5=lambda p:[round(float(x),5) for x in p]
# 위팔뼈 몸통의 실제 가운데(위팔뼈 머리와 팔꿈치를 잇는 축보다 약 1cm 가쪽)
def mid(t):
    a,b,d=rel(hum); k=np.abs(d-t)<.008; q=hum[k]+np.outer(d[k]-t,u); return (q.max(0)+q.min(0))/2
m['shaft']=[r5(mid(.05)),r5(mid(.12))]
def ends(id,org=None,ins=None):
    for i,s in enumerate(mus[id]['st']):
        if org is not None and org[i] is not None: s['p'][0]=r5(org[i])
        if ins is not None and ins[i] is not None: s['p'][-1]=r5(ins[i])
# 부착 부위를 한 축(ax)으로 나눈 구간의 가운데
def cut(v,ax,qs): return [v[(v[:,ax]>=np.quantile(v[:,ax],a))&(v[:,ax]<=np.quantile(v[:,ax],b))].mean(0) for a,b in qs]
def seg(n): return [(i/n,(i+1)/n) for i in range(n)]
# 넓은등근·큰원근: 힘줄이 뼈 앞안쪽을 감아 결절사이고랑 쪽에 붙는다. 힘줄 끝(뼈에 닿은 점 가운데 가장 앞가쪽)을 쓴다
def crest(n,lo,hi,k):
    v=V(n); a,b,t=rel(v); d=KH.query(v)[0]; c=[]
    for x in np.linspace(lo,hi,k):
        g=np.where((d<.005)&(np.abs(t-x)<.009))[0]; g=g[np.argsort(-(a[g]+b[g]))[:max(3,len(g)//5)]]; c.append(hum[KH.query(v[g].mean(0))[1]]*.5+v[g].mean(0)*.5)
    return c
# 넓은등근은 180° 꼬여서, 엉덩뼈·허리에서 온 아래 갈래가 위쪽에, 등뼈에서 온 위 갈래가 아래쪽에 붙는다
ends('lat',ins=crest('Latissimus dorsi muscle.r',.047,.074,len(mus['lat']['st'])))
z=np.argsort([s['p'][0][2] for s in mus['tmaj']['st']]); c=crest('Teres major muscle.r',.046,.066,3); ends('tmaj',ins=[c[list(z).index(i)] for i in range(3)])
# 큰가슴근: 빗장갈래는 아래쪽, 복장갈래의 아래 섬유는 위쪽에 붙는다(꼬임)
pe=V('Pectoralis major muscle.er'); lat=rel(pe)[0]; pe=pe[lat>np.quantile(lat,.4)]; P=cut(pe,2,seg(3)); ends('pmaj_c',ins=[P[0]]*3)
oz=[s['p'][0][2] for s in mus['pmaj_s']['st']]; ends('pmaj_s',ins=[P[2] if x<1.27 else P[1] if x<1.34 else P[0] for x in oz])
# 돌림근띠: 닿는곳 부착 부위의 가운데로
e=V('Subscapularis muscle.er'); ends('subs',ins=[x for x in cut(e,2,seg(4))[::-1]])
e=V('Teres minor muscle.er'); ends('tmin',ins=[x for x in cut(e,2,seg(2))[::-1]])
e=V('Infraspinatus muscle.er'); ends('infra',ins=[x for x in cut(e,2,seg(4))[::-1]])
e=V('Supraspinatus muscle.er'); ends('supra',ins=cut(e,1,seg(2))[::-1])
# 위팔두갈래근 긴갈래 둘째 가닥: 끝점이 노뼈목에 있어 닿는곳(노뼈거친면) 부착 부위의 넓이 중심으로. 나머지 가닥의 끝은 이미 그 안에 있다
e=o['Biceps brachii muscle.er']; q=V('Biceps brachii muscle.er')[e['f']]; w=np.linalg.norm(np.cross(q[:,1]-q[:,0],q[:,2]-q[:,0]),axis=1); ends('bic_l',ins=[None,(q.mean(1)*w[:,None]).sum(0)/w.sum()])
# 작은가슴근: 갈비뼈 3~5번 부착 부위, 부리돌기 부착 부위
R=[V('Pectoralis minor muscle.'+x) for x in('e2r','e1r','er')]; C=V('Pectoralis minor muscle.or').mean(0)
ends('pmin',org=[R[0].mean(0),R[1].mean(0),*cut(R[2],1,seg(2))],ins=[C]*4)
# 아래등세모근: 등뼈 4~12번 가시돌기에서 고르게 다섯 가닥
v=V('Descending part of trapezius muscle.r'); g=v[(np.abs(v[:,0])<.006)]; print('trap_l 이는곳 z',g[:,2].min(),g[:,2].max(),{t:round(float(B.vc[t][2]),3) for t in('T4','T8','T12')})
K=cKDTree(v); ins=np.array([s['p'][-1] for s in mus['trap_l']['st']]).mean(0); st=[]
for x in np.linspace(g[:,2].min()+.012,g[:,2].max()-.012,5):
    a=g[np.abs(g[:,2]-x)<.02]; a=a[np.argsort(-a[:,1])[:max(2,len(a)//3)]].mean(0); L=np.linspace(0,1,18)[:,None]; p=a*(1-L)+ins*L; p[1:-1]=v[K.query(p[1:-1])[1]]; st.append(dict(a='T',b='S',p=[r5(y) for y in p]))
mus['trap_l']['st']=st
for id in('lat','tmaj','pmaj_c','pmaj_s','subs','tmin','infra','supra'):
    w=np.array([s['p'][-1] for s in mus[id]['st']]); print(id,np.round(np.c_[rel(w)]*1000,0).tolist())
print(m['shaft'])
json.dump(m,open(sys.argv[2],'w'),separators=(',',':'),ensure_ascii=False)

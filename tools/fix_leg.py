# regions/leg.json의 볼기 근육 길을 바로잡는다. extract_regions.py leg 다음에 한 번 실행한다.
#  1) 소둔근: 넙다리뼈 속에 묻힌 닿는 점을 가장 가까운 뼈 겉으로 옮긴다
#  2) 대둔근 위쪽 섬유: 고관절보다 35mm 넘게 위에 있으면서 넙다리뼈에 붙은 중간 마디를 뺀다.
#     다리를 벌리면 이 마디가 골반 안쪽으로 밀려 들어가 지레팔이 뒤집혔다
# 필요: ATLAS = Muscle-Action-Atlas 폴더, ZA_PKL. 실행: python3 tools/fix_leg.py leg.json leg.json
import os,sys,json,numpy as np
sys.path.insert(0,os.environ['ATLAS']+'/engine')
from kin import *
o=Body(os.environ['ZA_PKL']).o; m=json.load(open(sys.argv[1])); mu={x['id']:x for x in m['mus']}; r5=lambda p:[round(float(x),5) for x in p]
hip=next(f['c'] for f in m['fr'] if f['id']=='F'); v,f=o['Femur.r']['v'].astype(float),o['Femur.r']['f']; T=v[f]; a=T[:,0]; e1,e2=T[:,1]-a,T[:,2]-a
def inside(p):
    d=np.array([.3713,.5291,.7631]); h=np.cross(d,e2); k=(e1*h).sum(1); s=p-a; u=(s*h).sum(1)/k; q=np.cross(s,e1); w=(q@d)/k; t=(e2*q).sum(1)/k
    return ((u>0)&(w>0)&(u+w<1)&(t>0)).sum()%2==1
W=np.array([(i/12,j/12,1-(i+j)/12) for i in range(13) for j in range(13-i)]); skin=np.einsum('kj,ijl->ikl',W,T[np.linalg.norm(T.mean(1)-hip,axis=1)<.12]).reshape(-1,3)
def renode(s):
    P=np.array(s['k'])[:,1:]; d=np.r_[0,np.cumsum(np.linalg.norm(np.diff(P,axis=0),axis=1))]; t=np.linspace(0,d[-1],len(s['n'])); i=np.clip(np.searchsorted(d,t,side='right')-1,0,len(d)-2)
    s['n']=[[int(a),round(float((b-d[a])/(d[a+1]-d[a])),3)] for a,b in zip(i,t)]
for id in('gmin_a','gmin_p'):
    for n,s in enumerate(mu[id]['st']):
        p=np.array(s['k'][-1][1:])
        if inside(p): q=skin[np.linalg.norm(skin-p,axis=1).argmin()]; print(id,n,'끝점 옮김 mm',round(np.linalg.norm(q-p)*1000,1)); s['k'][-1]=[s['k'][-1][0],*r5(q)]; renode(s)
for n,s in enumerate(mu['gmax_u']['st']):
    k=[x for i,x in enumerate(s['k']) if not(0<i<len(s['k'])-1 and x[0]==1 and x[3]>hip[2]+.035)]
    if len(k)<len(s['k']): print('gmax_u',n,'뺀 마디',len(s['k'])-len(k)); s['k']=k; renode(s)
json.dump(m,open(sys.argv[2],'w'),separators=(',',':'),ensure_ascii=False)

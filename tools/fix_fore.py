# regions/fore.json의 위팔두갈래근 길을 바로잡는다. extract_regions.py fore 다음에 한 번 실행한다.
#  1) 끝점: 자동으로 고른 점이 돌림축에서 14.7mm, 뼈에서 7.6mm 떠 있었다 -> 닿는곳(노뼈거친면) 부착 부위의 넓이 중심
#  2) 팔꿈치 앞: 관절에 붙어 돌던 것을 곧은 줄로(활시위). 어깨 구역 모형(engine.js)과 같은 방식
#  3) 회내하면 힘줄이 노뼈를 감는다(거친면의 캠 효과): 노뼈 단면에 맞춘 원기둥을 w에 적고 chain.js가 접선과 호로 계산한다
# 필요: ATLAS = Muscle-Action-Atlas 폴더, ZA_PKL. 실행: python3 tools/fix_fore.py fore.json fore.json
import os,sys,json,numpy as np
sys.path.insert(0,os.environ['ATLAS']+'/engine')
from kin import *
from scipy.optimize import least_squares
B=Body(os.environ['ZA_PKL']); o=B.o; m=json.load(open(sys.argv[1])); r5=lambda p:[round(float(x),5) for x in p]
fr={f['id']:f for f in m['fr']}; _,_,_,u,c=fr['R']['ops'][0]; u,c=np.array(u)/np.linalg.norm(u),np.array(c)
e=o['Biceps brachii muscle.er']; q=e['v'].astype(float)[e['f']]; w=np.linalg.norm(np.cross(q[:,1]-q[:,0],q[:,2]-q[:,0]),axis=1); Q=(q.mean(1)*w[:,None]).sum(0)/w.sum()
# 닿는곳 중심을 지나고 돌림축에 수직인 노뼈 단면
v,f=o['Radius.r']['v'].astype(float),o['Radius.r']['f']; h=(v-c)@u-(Q-c)@u; P=[]
for t in f:
    for a,b in((0,1),(1,2),(2,0)):
        i,j=t[a],t[b]
        if h[i]*h[j]<0: P.append(v[i]+(v[j]-v[i])*h[i]/(h[i]-h[j]))
P=np.array(P); x=np.cross([0,1,0],u); x/=np.linalg.norm(x); y=np.cross(u,x); xy=lambda p:np.c_[(p-c)@x,(p-c)@y]; S,q2=xy(P),xy(Q[None])[0]
from scipy.spatial import ConvexHull
H=S[ConvexHull(S).vertices]; C=np.concatenate([a+(b-a)*np.linspace(0,1,20,endpoint=False)[:,None] for a,b in zip(H,np.roll(H,-1,0))])
# 회내할 때 힘줄이 닿는 쪽(닿는곳에서 앞쪽으로 도는 반 바퀴)의 윤곽에 맞춘, 닿는곳을 지나는 원
g=S.mean(0); ang=(np.arctan2(*(C-g).T[::-1])-np.arctan2(*(q2-g)[::-1])); SG=-1; arc=(ang*SG)%(2*np.pi)<np.radians(150)
z=least_squares(lambda k:np.hypot(*(C[arc]-k).T)-np.hypot(*(q2-k)),g).x; R=float(np.hypot(*(q2-z))); o3=c+x*z[0]+y*z[1]+u*((Q-c)@u)
print('원기둥 반지름 mm',round(R*1000,2),'중심(축에서) mm',(z*1000).round(1),'윤곽과 차이 최대 mm',round(float(np.abs(np.hypot(*(C[arc]-z).T)-R).max()*1000),2))
for s in next(k for k in m['mus'] if k['id']=='bicr')['st']:
    k=[p for p in s['k'] if p[0]==0 and p[3]>1.33]+[[2.0,*r5(Q)]]; s['k']=k; s['w']=dict(c=r5(o3),u=r5(u),r=round(R,5),s=SG)
    d=np.r_[0,np.cumsum(np.linalg.norm(np.diff(np.array(k)[:,1:],axis=0),axis=1))]; t=np.linspace(0,d[-1],18); i=np.clip(np.searchsorted(d,t,side='right')-1,0,len(d)-2); s['n']=[[int(a),round(float((b-d[a])/(d[a+1]-d[a])),3)] for a,b in zip(i,t)]
json.dump(m,open(sys.argv[2],'w'),separators=(',',':'),ensure_ascii=False)

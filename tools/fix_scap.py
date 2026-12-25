"""어깨뼈 기울임: 갈비뼈 안으로 파고들지 않고 미끄러지는 자리를 구해 model.json에 넣는다.
기울임 각도는 정해 두고, 빗장뼈 길이를 지키면서 어깨뼈 안쪽면이 갈비뼈에 닿는 자리만 찾는다. 위쪽돌림·전인·들림은 원래 표(scap.g)가 이미 갈비뼈에 맞춰져 있다.
python3 fix_scap.py model.json model.json"""
import json,sys,base64,numpy as np
from scipy.optimize import least_squares
from scipy.spatial.transform import Rotation as Rn
from scipy.ndimage import gaussian_filter
m=json.load(open(sys.argv[1])); J={k:np.array(v) for k,v in m['J'].items()}
def mesh(b): return np.frombuffer(base64.b64decode(b['mesh']['v']),'<u2').reshape(-1,3)*b['mesh']['s']+np.array(b['mesh']['o'])
def tri(b): return np.frombuffer(base64.b64decode(b['mesh']['f']),'<u2').reshape(-1,3)
T=[b for b in m['bone'] if b['fr']=='T']; rib=T[1]; S=[b for b in m['bone'] if b['fr']=='S'][0]; sv=mesh(S)
V,F=mesh(rib),tri(rib)
# 갈비뼈 바깥면: 몸통 중심축에서 본 (각도, 높이)마다의 반지름. 갈비 사이 틈은 메운다
c0=np.array([0,.0044]); W=np.random.default_rng(0).dirichlet([1,1,1],12); P=np.concatenate([np.einsum('k,fkj->fj',w,V[F]) for w in W]+[V])
P=P[P[:,0]<.01]; az=np.degrees(np.arctan2(P[:,1]-c0[1],-P[:,0])); r=np.hypot(P[:,0],P[:,1]-c0[1]); z=P[:,2]
A=np.arange(-95,96,2.5); Zg=np.arange(z.min(),z.max(),.004); R=np.zeros((len(A),len(Zg)))
ia=np.clip(np.round((az+95)/2.5).astype(int),0,len(A)-1); iz=np.clip(np.round((z-z.min())/.004).astype(int),0,len(Zg)-1); np.maximum.at(R,(ia,iz),r)
from scipy.ndimage import grey_closing
R=grey_closing(R,(3,13)); R=gaussian_filter(R,(1,1.5))
from scipy.interpolate import RegularGridInterpolator
I=RegularGridInterpolator((A,Zg),R,bounds_error=False,fill_value=None)
def gap(p): # 갈비뼈 바깥면에서 떨어진 거리(m)
    a=np.degrees(np.arctan2(p[:,1]-c0[1],-p[:,0])); return np.hypot(p[:,0],p[:,1]-c0[1])-I(np.c_[np.clip(a,-95,95),np.clip(p[:,2],Zg[0],Zg[-1])])
rest=gap(sv); near=np.argsort(rest)[:400]; print('쉬는 자세 간격 mm: 최소',rest.min()*1e3,'5%',np.quantile(rest,.05)*1e3)
u0=np.array([.86,.5,0]); u0/=np.linalg.norm(u0); Zv=np.array([0,0,1.]); Lc=np.linalg.norm(J['ac']-J['sc'])
soft=lambda g,k=.004:-k*np.log(np.exp(-(g-g.min())/k).sum())+g.min()   # 매끄러운 최솟값
g0=soft(rest)
def place(t,x): # t: 기울임(°, +앞 -뒤), x: 빗장뼈 뒤로 감·올라감(°), 어깨뼈 안쪽돌림(°)
    d=J['ac']-J['sc']; c=Rn.from_rotvec(np.radians(x[0])*-Zv).apply(d); h=np.cross(c,Zv); h/=np.linalg.norm(h); c=Rn.from_rotvec(np.radians(x[1])*h).apply(c)
    q=Rn.from_rotvec(np.radians(x[2])*Zv)*Rn.from_rotvec(np.radians(t)*u0); return q,J['sc']+c-q.apply(J['ac']-J['scc'])
def fit(t,x0): # 어깨뼈 안쪽면의 가장 가까운 간격이 쉬는 자세와 같아지는 자리. 빗장뼈가 가장 적게 움직이는 답을 고른다
    def res(x): q,o=place(t,x); return [(soft(gap(q.apply(sv-J['scc'])+o))-g0)*3e3,x[0]*.12,x[1]*.35,x[2]*.35]
    return least_squares(res,x0).x
TI=list(range(-12,13)); X={0:np.zeros(3)}
for s_ in(-1,1):
    for t in range(2,13,2): X[s_*t]=fit(s_*t,X[s_*(t-2)])
# 한 점씩 푼 값의 잔물결을 없앤다: 0°를 지나는 3차 곡선
tt=np.array(sorted(X)); XX=np.array([X[t] for t in tt]); K=np.linalg.lstsq(np.c_[tt,tt**2.,tt**3.],XX,rcond=None)[0]; X={t:np.array([t,t**2.,t**3.])@K for t in TI}
rows=[]
for t in TI:
    q,o=place(t,X[t]); g=gap(q.apply(sv-J['scc'])+o)*1e3; print(f'기울임 {t:+d}° (+앞 -뒤): 빗장뼈 뒤로 {X[t][0]:.1f}° 위로 {X[t][1]:.1f}°, 갈비뼈와 가장 가까운 간격 {g.min():.1f}mm'); w=q.as_quat(); rows.append([round(float(v),5) for v in [*(w*np.sign(w[3])),*o]])
m['scap']['ti']=TI; m['scap']['tg']=rows
# 어깨뼈 각도를 재는 세 점: 가시뿌리, 봉우리각, 아래각
low=sv[sv[:,2].argmin()]; top=sv[sv[:,2]>1.38]; AA=top[np.argsort(top[:,0]-top[:,1])[:20]].mean(0); m['scap']['lm']=[[round(float(v),4) for v in p] for p in([-.066,.09,1.375],AA,low)]
json.dump(m,open(sys.argv[2],'w'),separators=(',',':'),ensure_ascii=False)

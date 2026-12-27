"""근육이 뼈를 뚫지 않고 돌아가게 가닥의 '그리는 길'만 바꾼다. 설정: "around": {"bones": [0, 1], "max_mm": 12, "extra_mm": 0, "smooth": 0}
가닥의 마디마다, 뼈까지의 거리를 쉬는 자세(원본 모형)에서의 거리(+extra_mm)만큼 지킨다. smooth는 길을 고르게 펴는 폭(마디 수). 두 끝은 움직이지 않는다.
길이 변화 숫자와 색(d)은 모형 값 그대로 두며, 새 길로 잰 값은 S.around에 견주는 용도로만 남긴다."""
import numpy as np, igl
from scipy.ndimage import map_coordinates, gaussian_filter1d
import render as R
H=.0015
def back(F,x): return R.qrot((np.array(F['q'])*[-1,-1,-1,1])[None],x-np.array(F['o']))+np.array(F['c'])
class Field:
    """뼈 하나의 거리장. 안이면 음수(m). 뼈의 원래 자리에서 한 번만 만든다"""
    def __init__(s,b,pts):
        s.lo=pts.min(0)-.03; g=np.stack(np.meshgrid(*[np.arange(a,c,H) for a,c in zip(s.lo,pts.max(0)+.03)],indexing='ij'),-1); q=g.reshape(-1,3); f=b['f0'].astype(np.int64)
        d=np.sqrt(igl.point_mesh_squared_distance(q,b['v0'],f)[0]); s.D=np.where(np.abs(igl.fast_winding_number(b['v0'],f,q))>.5,-d,d).reshape(g.shape[:3])
    def __call__(s,x): return map_coordinates(s.D,((x-s.lo)/H).T,order=1,mode='nearest')
    def grad(s,x,e=5e-4): return R.unit(np.stack([s(x+v)-s(x-v) for v in np.eye(3)*e],-1))
def even(p,n):
    a=np.r_[0,np.cumsum(np.linalg.norm(np.diff(p,axis=0),axis=1))]; return np.stack([np.interp(np.linspace(0,a[-1],n),a,p[:,k]) for k in range(3)],1)
def qft(a,b):
    q=np.r_[np.cross(a,b),1+a@b]; return q/np.linalg.norm(q)
def tangent(p): return R.unit(np.stack([p[min(len(p)-1,i+1)]-p[max(0,i-1)] for i in range(len(p))]))
def apply(S,n=61,it=500):
    c=S.C['around']; B=[next(b for b in S.bones if b['i']==i) for i in c['bones']]; cap=c.get('max_mm',12)/1000; S.around=[]
    for k in range(len(S.pose['ids'])):
        for j,r in enumerate(S.pose['rest'][k]):
            rest=even(np.array(r),n); P=[even(np.array(f['st'][k][j]['p']),n) for f in S.fr]; w=np.clip(np.minimum(np.arange(n),n-1-np.arange(n))/3,0,1)[:,None]
            G=[Field(b,np.concatenate([rest]+[back(f['F'][b['fr']],p) for f,p in zip(S.fr,P)])) for b in B]; keep=[np.minimum(g(rest)+c.get('extra_mm',0)/1000*w[:,0],cap) for g in G]; out=[]
            for f,p in zip(S.fr,P):
                q=p.copy(); F=[f['F'][b['fr']] for b in B]
                for _ in range(it):
                    q[1:-1]=.5*q[1:-1]+.25*(q[:-2]+q[2:])
                    for g,z,T in zip(G,keep,F):
                        x=back(T,q); q=q+w*np.clip(z-g(x),0,.003)[:,None]*R.qrot(np.array(T['q'])[None],g.grad(x))
                if c.get('smooth'): d=gaussian_filter1d(q-p,c['smooth'],axis=0,mode='nearest'); q=p+d*np.clip(np.minimum(np.arange(n),n-1-np.arange(n))/6,0,1)[:,None]
                out.append(q)
            out=gaussian_filter1d(np.array(out),1.5,axis=0,mode='nearest')
            for f,q in zip(S.fr,out):
                s=f['st'][k][j]; old=np.array(s['p']); new=even(q,len(old)); a,b=tangent(old),tangent(new)
                s['q']=[(lambda v:v/np.linalg.norm(v))(R.qmul(qft(a[h],b[h]),np.array(s['q'][h]))).tolist() for h in range(len(old))]; s['p']=new.tolist()
            L=[np.linalg.norm(np.diff(q,axis=0),axis=1).sum() for q in out]
            S.around.append({'id':S.pose['ids'][k],'strand':j+1,'bulge_mm':float(max(np.linalg.norm(q-p,axis=1).max() for q,p in zip(out,P))*1000),'model_pct':S.fr[-1]['st'][k][j]['d'],'around_pct':float((L[-1]/L[0]-1)*100)})

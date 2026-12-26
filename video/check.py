"""render.py가 만든 모든 프레임의 자세를 검사한다: 관절 간격, 뼈끼리 겹침, 근육이 뼈를 뚫는 곳, 근육 주름, 튐, 각도와 가닥 길이.
결과는 <이름>-check.csv(자세마다 한 줄)와 <이름>-check.json(요약)."""
import csv,json,ctypes,itertools
import numpy as np, fcl, multiprocessing as mp
import igl
import render as R
from surface import measure, pairs

def inside(L,p,v,f,near=None):
    """Distance to triangles in mm. No vertex-distance cutoff.
    Approximate winding for open meshes, exact winding near the decision boundary.
    L and near retained for callers of the previous renderer.
    """
    v=np.ascontiguousarray(v,dtype=np.float64)
    f=np.ascontiguousarray(f,dtype=np.int64)
    p=np.ascontiguousarray(p,dtype=np.float64)
    out=np.zeros(len(p))
    ix=np.flatnonzero(((p>=v.min(0))&(p<=v.max(0))).all(1))
    if not len(ix): return out
    w=np.abs(igl.fast_winding_number(v,f,p[ix]))
    uncertain=np.abs(w-.5)<.04
    if uncertain.any():
        w[uncertain]=np.abs(igl.winding_number(v,f,p[ix[uncertain]]))
    ix=ix[w>.5]
    if len(ix):
        d,_,_=igl.point_mesh_squared_distance(p[ix],v,f)
        out[ix]=np.sqrt(np.maximum(d,0))*1000
    return out
def obj(v,f): m=fcl.BVHModel(); m.beginModel(len(f),len(v)); m.addSubModel(v,f); m.endModel(); return fcl.CollisionObject(m)
def edges(f):
    e=np.sort(np.concatenate([f[:,[0,1]],f[:,[1,2]],f[:,[2,0]]]),1); t=np.tile(np.arange(len(f)),3); o=np.lexsort(e.T); e,t=e[o],t[o]; s=(e[1:]==e[:-1]).all(1); return np.c_[t[:-1][s],t[1:][s]]
def fn(v,f): return R.unit(np.cross(v[f[:,1]]-v[f[:,0]],v[f[:,2]]-v[f[:,0]]))
def off(S,A,i):
    """주된 축(axis) 둘레 회전을 뺀 나머지 회전(도)"""
    c=np.array([-1,-1,-1,1]); r=[R.qmul(np.array(f['F'][A['in']]['q'])*c,np.array(f['F'][A['frame']]['q'])) for f in (S.fr[0],S.fr[i])]; q=R.qmul(r[1],r[0]*c); return float(np.degrees(2*np.arccos(min(1,np.hypot(q[:3]@R.unit(np.array(A['axis'],float)),q[3])))))
G={}
def one(i):
    S=G['S']; L=S.L; r={'pose':i,'angle_deg':S.fr[i]['angle']}; x=S.fr[i].get('extra')
    if x: r['scap_up_deg'],r['scap_post_tilt_deg'],r['scap_int_rot_deg']=x['up'],x['tilt'],x['irot']
    B={b['i']:(b,S.bone(b,i)) for b in S.bones}; O={k:obj(v,b['f']) for k,(b,v) in B.items()}
    for a,b in pairs(S.C):
        hit,gap,x,y=measure(O[a],O[b])
        key=f'표면 {a}-{b}'
        r[key+' 교차']=int(hit)
        r[key+' 거리 mm']=gap
        for axis,value in zip(('Ax','Ay','Az','Bx','By','Bz'),[*x,*y]):
            r[key+' '+axis+' mm']=float(value)
    for j in S.C.get('joints',[]):
        a,b=[R.move(S.fr[i]['F'][k],np.array([j['at']]))[0] for k in j['frames']]; q=fcl.DistanceResult(); g=fcl.distance(O[j['a']],O[j['b']],fcl.DistanceRequest(enable_nearest_points=True),q); n=j['name']; r[n+' 중심 어긋남 mm']=float(np.linalg.norm(a-b)*1000); r[n+' 표면 간격 mm']=max(g,0)*1000
        parent,child=j['frames']
        if (parent,child) in [('P','F'),('H','U')]:
            pivot=np.asarray([S.fr[i]['F'][child]['c']])
            pa,pb=[R.move(S.fr[i]['F'][k],pivot)[0] for k in (parent,child)]
            r[n+' 회전축 기준 어긋남 mm']=float(np.linalg.norm(pa-pb)*1000)
    for a,b in itertools.combinations(B,2):
        if B[a][0]['fr']==B[b][0]['fr']: continue
        hit=fcl.collide(O[a],O[b],fcl.CollisionRequest(),fcl.CollisionResult()); dp=0.
        if hit: dp=max(inside(L,B[a][1],B[b][1],B[b][0]['f']).max(),inside(L,B[b][1],B[a][1],B[a][0]['f']).max())
        r[f"겹침 {a}-{b} {B[a][0]['name']}-{B[b][0]['name']} mm"]=float(dp); r[f"닿음 {a}-{b} {B[a][0]['name']}-{B[b][0]['name']}"]=int(bool(hit))
    for k,m in enumerate(S.mus):
        p=S.muscle(m,k,i); s=G['sub'][k]; n=S.pose['ids'][k]
        for bone_id,(b,v) in B.items():
            d=inside(L,p[s],v,b['f']); r[f"{n} 살이 {bone_id} {b['name']} 속 mm"]=float(d.max()); r[f"{n} 살이 {bone_id} {b['name']} 속 1mm+ %"]=float((d>1).mean()*100)
        N=fn(p,m['f']); c=(N[G['ed'][k][:,0]]*N[G['ed'][k][:,1]]).sum(1); a=np.degrees(np.arccos(np.clip(c,-1,1))); r[f'{n} 새로 접힌 모서리(40도+) %']=float(((a-G['a0'][k])>40).mean()*100); r[f'{n} 이웃 면 각도 99.9% 도']=float(np.percentile(a,99.9))
        q=S.muscle(m,k,max(0,i-1)); r[f'{n} 한 자세에 움직인 거리 최대 mm']=float(np.linalg.norm(p-q,axis=1).max()*1000)
        for j,s in enumerate(S.fr[i]['st'][k]): r[f'{n} 가닥{j+1} %']=s['d']
    return r
def rest_depth(S):
    """모형의 쉬는 자세(원본 그대로)에 이미 있는 겹침 깊이(mm). 영상의 움직임이 만든 것과 가르는 기준"""
    B={b['i']:b for b in S.bones}; O={k:obj(b['v'],b['f']) for k,b in B.items()}; z={}
    for a,b in itertools.combinations(B,2):
        if B[a]['fr']==B[b]['fr'] or not fcl.collide(O[a],O[b],fcl.CollisionRequest(),fcl.CollisionResult()): continue
        z[f'겹침 {a}-{b} ']=float(max(inside(S.L,B[a]['v'],B[b]['v'],B[b]['f']).max(),inside(S.L,B[b]['v'],B[a]['v'],B[a]['f']).max()))
    for k,m in enumerate(S.mus):
        for i,b in B.items(): z[f"{S.pose['ids'][k]} 살이 {i} "]=float(inside(S.L,m['v'],b['v'],b['f']).max())
    return z
def still(S,a,b,tol=1e-6):
    """두 뼈가 영상 내내 서로 움직이지 않으면 참"""
    c={x['i']:x for x in S.bones}; p=np.concatenate([c[a]['v'][::50],c[a]['v'][-1:]])
    def rel(i): A,B=[S.fr[i]['F'][c[x]['fr']] for x in (a,b)]; return R.qrot((np.array(B['q'])*[-1,-1,-1,1])[None],R.move(A,p)-np.array(B['o']))
    r0=rel(0); return all(np.abs(rel(i)-r0).max()<tol for i in range(1,len(S.fr)))
def run(S,base):
    G.update(S=S,sub=[np.arange(len(m['v'])) for m in S.mus],ed=[edges(m['f']) for m in S.mus]); G['a0']=[]
    for k,m in enumerate(S.mus): N=fn(m['v'],m['f']); G['a0'].append(np.degrees(np.arccos(np.clip((N[G['ed'][k][:,0]]*N[G['ed'][k][:,1]]).sum(1),-1,1))))
    with mp.get_context('fork').Pool(4) as p: rows=p.map(one,range(len(S.fr)),chunksize=4)
    with open(base+'-check.csv','w',newline='',encoding='utf-8-sig') as f: w=csv.DictWriter(f,rows[0]); w.writeheader(); [w.writerow({k:round(v,3) for k,v in r.items()}) for r in rows]
    if not all(np.isfinite(v) for r in rows for v in r.values()): raise ValueError('Nonfinite metric')
    s={k:{'시작':rows[0][k],'끝':rows[-1][k],'최소':min(r[k] for r in rows),'최대':max(r[k] for r in rows)} for k in rows[0]}
    lim=S.C.get('limits',{}); res=[]; ref=[]; rest=rest_depth(S); st={}
    def ck(t,v,hi): res.append({'항목':t,'값':float(v),'한계':hi,'통과':bool(v<=hi)})
    for j in S.C.get('joints',[]): ck(j['name']+' 중심 어긋남 최대 mm',s[j['name']+' 중심 어긋남 mm']['최대'],j['max_mm']); ck(j['name']+' 표면 간격 최대 mm',s[j['name']+' 표면 간격 mm']['최대'],j['max_mm'])
    for k in s:
        z=next((v for p,v in rest.items() if k.startswith(p)),0.)
        if (k.endswith(' 교차') or k.startswith('닿음 ')) and s[k]['최대']: ref.append({'항목':k,'값':s[k]['최대']})
        if k.startswith('겹침'):
            a,b=map(int,k.split()[1].split('-'))
            if still(S,a,b): ref.append({'항목':k+' (서로 움직이지 않음)','값':s[k]['최대']})
            else: ck(f"{k}: 쉬는 자세({z:.2f})보다 깊어진 양",s[k]['최대']-z,lim.get('bone_mm',.5))
        if ' 속 mm' in k: ck(f'{k}: 쉬는 자세({z:.2f})보다 깊어진 양',s[k]['최대']-z,lim.get('muscle_mm',2))
        if '새로 접힌' in k: ck(k,s[k]['최대'],lim.get('fold_pct',.1))
    # 주된 움직임에 섞인 회전이 5도를 넘으면 화면(accompany)에 적혀 있어야 한다
    A=S.C['angle']; shown=[m['of'] for l in S.C.get('accompany',[]) for m in l]; mix={}
    if S.fr[0].get('extra'): mix={n:max(abs(S.mixed(k,i)) for i in range(len(S.fr))) for k,n in (('up','견갑골 상방회전'),('tilt','견갑골 후방경사'),('irot','견갑골 내회전')) if k not in shown and not (k=='up' and A['type']=='elevation')}
    if 'C' in S.fr[0]['F'] and 'T' in S.fr[0]['F'] and ['T','C'] not in shown and S.fr[0].get('extra'):
        mix['빗장뼈 총회전']=max(abs(S.mixed(['T','C'],i)) for i in range(len(S.fr)))
    if A['type']=='plane': mix['주된 관절의 축 밖 회전']=max(off(S,A,i) for i in range(len(S.fr)))
    for n,v in mix.items(): ck(n+': 화면에 안 적은 섞인 회전 도',v,5)
    json.dump({'검사':res,'참고':ref,'값':s},open(base+'-check.json','w'),ensure_ascii=False,indent=1)
    for r in res: print('맞음  ' if r['통과'] else '어긋남',r['항목'],r['값'],'/ 한계',r['한계'])
    return all(r['통과'] for r in res)

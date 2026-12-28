"""고관절 근육의 계산용 가닥이 뼈를 뚫는 깊이를 잰다. python video/strands.py > out.json
양 끝 8mm는 붙는 곳이라 뺀다. 깊이는 가닥 중심선이 뼈 표면에서 안으로 들어간 거리(mm)."""
import json,subprocess,sys
import numpy as np, igl
import render as R
IDS=['piri','obint','obext','gmed_a','gmed_m','gmed_p','gmin_a','gmin_p','gmax_u','gmax_l']
POSES=[('중립',{}),('신전 15',{'hip':-15}),('굴곡 30',{'hip':30}),('굴곡 60',{'hip':60}),('굴곡 90',{'hip':90}),('굴곡 105',{'hip':105}),('외전 30',{'abd':30}),('내전 15',{'abd':-15}),('내회전 30',{'irot':30}),('외회전 30',{'irot':-30}),('굴곡 90 내회전 30',{'hip':90,'irot':30}),('굴곡 90 외회전 30',{'hip':90,'irot':-30}),('굴곡 90 외전 30',{'hip':90,'abd':30}),('굴곡 90 내전 15',{'hip':90,'abd':-15})]
JS="""const R=process.argv[1]+'/',fs=require('fs');require(R+'engine.js');require(R+'chain.js');const [I,P]=JSON.parse(process.argv[2]),m=JSON.parse(fs.readFileSync(R+'regions/leg.json')),M=new ChainModel(m);
console.log(JSON.stringify(P.map(([n,p])=>{p={knee:p.hip>0?90:0,...p};const F=M.pose(p);return{n,F:{P:F.P,F:F.F},st:I.map(i=>m.mus.find(x=>x.id===i).st.map(s=>M.trace(s,F).p))}})))"""
def dense(p,step=.001):
    p=np.array(p); a=np.r_[0,np.cumsum(np.linalg.norm(np.diff(p,axis=0),axis=1))]; t=np.arange(0,a[-1],step); return np.stack([np.interp(t,a,p[:,k]) for k in range(3)],1),t,a[-1]
def main():
    raw=json.load(open(R.ROOT+'/regions/leg.json')); B=[('골반','P',*R.unpack(raw['bone'][0]['mesh'])),('넙다리뼈','F',*R.unpack(raw['bone'][1]['mesh']))]
    fr=json.loads(subprocess.check_output(['node','-e',JS,R.ROOT,json.dumps([IDS,POSES])])); out=[]
    for f in fr:
        for i,ss in zip(IDS,f['st']):
            for j,p in enumerate(ss):
                q,t,L=dense(p); r={'pose':f['n'],'id':i,'strand':j+1,'L_mm':round(L*1000,1)}; k=(t>.008)&(t<L-.008)
                for n,fk,v,g in B:
                    F=f['F'][fk]; x=R.qrot((np.array(F['q'])*[-1,-1,-1,1])[None],q-np.array(F['o']))+np.array(F['c']); g=g.astype(np.int64)
                    w=np.zeros(len(x),bool); ix=np.flatnonzero(k&((x>v.min(0))&(x<v.max(0))).all(1))
                    if len(ix): w[ix]=np.abs(igl.winding_number(v,g,x[ix]))>.5
                    d=np.sqrt(igl.point_mesh_squared_distance(x[w],v,g)[0])*1000 if w.any() else np.zeros(1)
                    r[n]=round(float(d.max()),1); r[n+' 길이']=int(w.sum())
                out.append(r)
    json.dump(out,sys.stdout,ensure_ascii=False,indent=0)
if __name__=='__main__': main()

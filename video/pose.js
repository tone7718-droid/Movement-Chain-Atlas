/* 설정 파일의 움직임을 이 저장소의 모형(engine.js 또는 chain.js)으로 계산해 JSON으로 낸다. 그림은 render.py가 그린다.
   node video/pose.js video/config/<이름>.json > pose.json */
const fs=require('fs'),R=__dirname+'/../';require(R+'engine.js');
const C=JSON.parse(fs.readFileSync(process.argv[2])),raw=JSON.parse(fs.readFileSync(R+C.model)),arm=!raw.fr;
if(!arm)require(R+'chain.js');
const MM=MuscleModel,{at,qv,qm,qft,qmix,sub,unit}=MM,M=new(arm?MM.Model:(MM.ChainModel||globalThis.ChainModel))(raw,{fit:process.env.ATLAS_FIT==='1'}),D=180/Math.PI;
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const base=arm?MM.NEUTRAL:{},A={...base,...C.movement.from},B={...base,...C.movement.from,...C.movement.to};
const pose=t=>{const p={...A};for(const k in C.movement.to)p[k]=(A[k]||0)+(B[k]-(A[k]||0))*t;return p};
// 뼈 기준점으로 잰 각도. elevation: a->b 선이 가로면과 이루는 각. plane: 부모 틀(in)에서 본 a->b 선이 축(axis) 둘레로 돈 각
function measure(F){const g=C.angle,v=qv(F[g.frame].q,sub(g.b,g.a));if(g.type==='elevation')return Math.asin(unit(v)[2])*D;
 const q=F[g.in].q,w=qv([-q[0],-q[1],-q[2],q[3]],v),n=unit(g.axis),r=sub(g.b,g.a),fl=x=>{const k=dot(x,n);return unit(x.map((y,i)=>y-k*n[i]))},a=fl(r),b=fl(w);return Math.atan2(dot(cross(a,b),n),dot(a,b))*D}
const wrap=a=>a-360*Math.round(a/360),tan=(p,i)=>unit(sub(p[Math.min(p.length-1,i+1)],p[Math.max(0,i-1)]));
const L0=M.lengths(A,C.muscles).filter(Boolean),F0=M.pose(A),m0=measure(F0),N=C.movement.steps;
const mus=C.muscles.map(id=>raw.mus.find(m=>m.id===id));
const frames=Array.from({length:N+1},(_,i)=>{const p=pose(.5-.5*Math.cos(i*Math.PI/N)),F=M.pose(p),r=M.lengths(p,C.muscles).filter(Boolean),f={};
 for(const k in F)if(F[k]&&F[k].q&&F[k].c)f[k]={q:F[k].q,c:F[k].c,o:F[k].o};
 // 가닥 마디마다의 돌림(view.js와 같은 방법)
 const st=r.map((x,k)=>{const mu=mus.find(m=>m.id===x.id);return mu.st.map((s,j)=>{const P=x.st[j].p,qs=x.st[j].q,n=P.length;return{d:(x.st[j].L/L0[k].st[j].L-1)*100,p:P,q:P.map((_,h)=>{const t=tan(P,h),t0=tan(s.rest,h);
  if(qs){const e=Math.min(1,Math.min(h,n-1-h)/3);return qm(qmix([0,0,0,1],qft(qv(qs[h],t0),t),e),qs[h])}
  const qa=F[s.a].q,qb=F[s.b].q;return qmix(qm(qft(qv(qa,t0),t),qa),qm(qft(qv(qb,t0),t),qb),h/(n-1))})}})});
 return{input:p,angle:wrap(measure(F)-m0),extra:M.scapAngles&&F.S?M.scapAngles(F):null,F:f,st}});
process.stdout.write(JSON.stringify({ids:L0.map(r=>r.id),rest:L0.map(r=>mus.find(m=>m.id===r.id).st.map(s=>s.rest)),L0:L0.map(r=>r.st.map(s=>s.L)),frames}));

// 움직임의 축이 뜻대로인지 본다: 수평외전·수평내전은 세로축으로만, 고관절 굴곡·신전에 더한 외전은 실제로 옆으로. node checks/axes.js (어긋나면 종료 코드 1)
require('../engine.js');require('../chain.js');require('../movements.js');
const fs=require('fs'),rd=f=>JSON.parse(fs.readFileSync(__dirname+'/../'+f)),A=new MuscleModel.Model(rd('model.json')),L=new ChainModel(rd('regions/leg.json')),{LIST,run,poseOf}=Movements,mv=i=>LIST.find(m=>m.id===i),D=180/Math.PI;
let bad=0;const ck=(t,v,lo,hi,u='')=>{const ok=v>=lo&&v<=hi;if(!ok)bad++;console.log((ok?'맞음  ':'어긋남 ')+t+' '+v.toFixed(1)+u)};
const mul=(a,b)=>[a[3]*b[0]+a[0]*b[3]+a[1]*b[2]-a[2]*b[1],a[3]*b[1]-a[0]*b[2]+a[1]*b[3]+a[2]*b[0],a[3]*b[2]+a[0]*b[1]-a[1]*b[0]+a[2]*b[3],a[3]*b[3]-a[0]*b[0]-a[1]*b[1]-a[2]*b[2]],inv=q=>[-q[0],-q[1],-q[2],q[3]];
for(const id of['shoulder-horizontal-abduction','shoulder-horizontal-adduction']){const m=mv(id),q=poseOf(m,90),h=p=>A.pose(p).H.q,r=mul(h(q.p),inv(h(q.a))),s=Math.hypot(r[0],r[1],r[2]);ck(id+' 90° 실제 회전',2*Math.atan2(s,Math.abs(r[3]))*D,89.5,90.5,'°');ck(id+' 세로축에서 벗어난 각',Math.acos(Math.min(1,Math.abs(r[2])/s))*D,0,.5,'°')}
const thigh=(id,d,ad)=>{const m=mv(id),P=L.pose(poseOf(m,d,ad?{add:{id:'hip-abduction',deg:ad}}:{}).p),F=P.F||P[L.m.fr.findIndex(f=>f.id==='F')],kn=L.m.fr.find(f=>f.id==='T').c,hp=L.m.fr.find(f=>f.id==='F').c,q=F.q,v=kn.map((x,i)=>x-hp[i]),w=mul(mul(q,[...v,0]),inv(q)),n=Math.hypot(...v);return w.slice(0,3).map(x=>x/n)};
for(const[id,d,a]of[['hip-flexion',0,40],['hip-flexion',90,40],['hip-flexion',100,40],['hip-extension',20,30]]){const u=thigh(id,d),v=thigh(id,d,a);ck(`${id} ${d}° + 외전 ${a}° 허벅지가 벌어진 각`,Math.acos(u.reduce((t,x,i)=>t+x*v[i],0))*D,a-1.5,a+.5,'°')}
const g=(M,id,d,m,o)=>run(M,mv(id),d,o).find(r=>r.id===m).mean;
ck('수평외전 90° 극하근 %',g(A,'shoulder-horizontal-abduction',90,'infra'),-99,-3);ck('수평외전 90° 소원근 %',g(A,'shoulder-horizontal-abduction',90,'tmin'),-99,-3);ck('수평외전 90° 후면삼각근 %',g(A,'shoulder-horizontal-abduction',90,'delt_p'),-99,-3);ck('수평내전 90° 극하근 %',g(A,'shoulder-horizontal-adduction',90,'infra'),3,99);
ck('고관절 굴곡 90°+외전 40° 단내전근 %',g(L,'hip-flexion',90,'addb',{add:{id:'hip-abduction',deg:40}}),3,99);
const ma=(m,p)=>{const f=x=>{const s=L.lengths({...p,irot:x}).find(r=>r.id===m).st;return s.reduce((t,y)=>t+y.L,0)/s.length};return(f(-1)-f(1))*1000/(2/D)};
ck('중둔근 전방섬유 내회전 지레팔, 중립(mm)',ma('gmed_a',{}),.1,99);ck('이상근 내회전 지레팔, 중립(mm)',ma('piri',{}),-99,-.1);ck('이상근 내회전 지레팔, 굴곡 90°(mm)',ma('piri',{hip:90}),.1,99);
console.log(bad?`어긋난 것 ${bad}개`:'모두 맞음');process.exit(bad?1:0);

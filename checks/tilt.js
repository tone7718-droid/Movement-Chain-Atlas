// 견갑골 후방경사·전방경사와 견관절 신전에서 빗장뼈·어깨뼈가 뜻대로 움직이는지 본다. node checks/tilt.js (어긋나면 종료 코드 1)
// 갈비뼈와의 간격은 tools/fix_scap.py가 표를 만들 때 출력한다.
require('../engine.js');require('../movements.js');
const M=new MuscleModel.Model(JSON.parse(require('fs').readFileSync(__dirname+'/../model.json'))),{LIST,run,poseOf}=Movements,{at,sub}=MuscleModel,J=M.J,D=180/Math.PI,mv=i=>LIST.find(m=>m.id===i);
let bad=0;const ck=(t,v,lo,hi,u='')=>{const ok=v>=lo&&v<=hi;if(!ok)bad++;console.log((ok?'맞음  ':'어긋남 ')+t+' '+v.toFixed(1)+u)};
const see=(id,d)=>{const F=M.pose(poseOf(mv(id),d).p),v=sub(at(F.S,J.ac),J.sc),w=sub(J.ac,J.sc),az=x=>Math.atan2(x[1],-x[0])*D,el=x=>Math.asin(x[2]/Math.hypot(...x))*D;return{re:az(v)-az(w),el:el(v)-el(w),...M.scapAngles(F),L:Object.fromEntries(run(M,mv(id),d).map(r=>[r.id,r.mean]))}};
const p=see('scapula-posterior-tilt',6);
ck('후방경사 6°: 어깨뼈 기울임',p.tilt,5.2,6.5,'°');ck('후방경사 6°: 빗장뼈 후인',p.re,-.5,.5,'°');ck('후방경사 6°: 빗장뼈 거상',p.el,-.5,.5,'°');ck('후방경사 6°: 어깨뼈 안쪽돌림',p.irot,0,10,'°');
ck('후방경사 6°: 전거근',p.L.serr,-99,3,'%');ck('후방경사 6°: 소흉근',p.L.pmin,.5,99,'%');ck('후방경사 6°: 상부 승모근',p.L.trap_u,-1,1,'%');
const a=see('scapula-anterior-tilt',10);
ck('전방경사 10°: 어깨뼈 기울임',a.tilt,-11,-9,'°');ck('전방경사 10°: 빗장뼈 후인',a.re,-.5,.5,'°');ck('전방경사 10°: 빗장뼈 거상',a.el,-.5,.5,'°');ck('전방경사 10°: 어깨뼈 안쪽돌림',a.irot,-1,4,'°');
ck('전방경사 10°: 소흉근',a.L.pmin,-99,-.5,'%');ck('전방경사 10°: 전거근',a.L.serr,.5,99,'%');ck('전방경사 10°: 상부 승모근',a.L.trap_u,-1,1,'%');
const e=see('shoulder-extension',40);
ck('신전 40°: 어깨뼈 기울임',e.tilt,-1,1,'°');ck('신전 40°: 빗장뼈 후인',e.re,1,10,'°');ck('신전 40°: 어깨뼈 안쪽돌림(음수=바깥)',e.irot,-10,-1,'°');
ck('신전 40°: 광배근',e.L.lat,-99,-3,'%');ck('신전 40°: 중부 승모근',e.L.trap_m,-99,-1,'%');
console.log(bad?`어긋난 것 ${bad}개`:'모두 맞음');process.exit(bad?1:0);

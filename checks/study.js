// node checks/study.js : 임상 추론 화면의 글(study.js)이 모형 계산과 맞는지, 자료가 빠짐없는지 본다. 어긋나면 종료 코드 1
const R=__dirname+'/../',fs=require('fs');global.window=globalThis;global.document={getElementById(){}};require(R+'engine.js');require(R+'chain.js');require(R+'study.js');require(R+'study-view.js');
const rd=f=>JSON.parse(fs.readFileSync(R+f)),M=new MuscleModel.Model(rd('model.json')),{scap,flex}=StudyView,sp=new ChainModel(rd('regions/spine.json'));
let bad=0;const ck=(t,v,lo,hi,u='%')=>{const ok=v>=lo&&v<=hi;if(!ok)bad++;console.log((ok?'맞음  ':'어긋남 ')+t+' '+(+v).toFixed(1)+u)};
const a=scap(M,{tilt:10}),b=scap(M,{tilt:10,ax:2}),l=scap(M,{lift:15}),lb=scap(M,{tilt:10,lift:15}),z=scap(M,{});
ck('움직이기 전 견갑거근',z.lev.d,-.01,.01);ck('순수 후방경사 10°: 견갑거근 조금 길어짐',a.lev.d,.5,4);ck('순수 후방경사 10°: 상부 승모근 그대로',a.tu.d,-1,1);ck('순수 후방경사 10°: 상각 높이 거의 그대로',a.sa.down,-1.5,1.5,'mm');ck('순수 후방경사 10°: 상각 뒤로',a.sa.back,1,8,'mm');const l5=scap(M,{tilt:10,lift:5}),dn=scap(M,{lift:-10});ck('후방경사 10°에 5 올림: 견갑거근 짧아지는 쪽',l5.lev.d,-6,-.5);ck('10 내리기: 견갑거근 길어짐',dn.lev.d,5.5,8);ck('10 내리기: 상부 승모근 길어짐',dn.tu.d,2.5,4);ck('올려 받치기 15: 견갑거근 10%',l.lev.d,-11,-9);ck('순수 후방경사 10°: 봉우리 제자리',a.acUp,-.5,.5,'mm');
ck('상각 뒤쪽을 축으로 10°: 견갑거근 짧아짐',b.lev.d,-20,-1);ck('상각 뒤쪽을 축으로 10°: 상각 위로',b.sa.down,-30,-1,'mm');
ck('올려 받치기 15: 견갑거근 짧아짐',l.lev.d,-40,-1);ck('올려 받치기 15: 상부 승모근 짧아짐',l.tu.d,-40,-1);ck('올리며 후방경사: 견갑거근 짧아짐',lb.lev.d,-40,-1);
// 직선으로 잰 값이 엔진과 같은가
const e=Object.fromEntries(M.lengths({...MuscleModel.NEUTRAL,lift:15}).map(r=>[r.id,r.mean]));ck('올림 15: 엔진과의 차이(견갑거근)',l.lev.d-e.lev,-.2,.2);ck('올림 15: 엔진과의 차이(상부 승모근)',l.tu.d-e.trap_u,-.2,.2);
const s0=flex(M,120,0),s1=flex(M,120,120);ck('굴곡 120°: 광배근 길어짐',s0.lat,3,90);ck('굴곡 120°: 삼두근 장두 길어짐',s0.tri_o,3,90);ck('팔꿈치를 굽히면 삼두근 장두가 더',s1.tri_o-s0.tri_o,3,90);ck('팔꿈치를 굽혀도 광배근은 그대로',s1.lat-s0.lat,-.5,.5);
const nk=d=>Object.fromEntries(sp.lengths({nr:d}).map(r=>[r.id,r.mean]));ck('왼쪽 돌림 60°: 오른쪽 견갑거근 길어짐',nk(-60).lev,3,40);ck('오른쪽 돌림 60°: 오른쪽 상부 승모근 길어짐',nk(60).trap_u,3,40);
const lg=new ChainModel(rd('regions/leg.json')),hm=p=>Object.fromEntries(lg.lengths(p).map(r=>[r.id,r.mean])),h0=hm({hip:80}),h9=hm({hip:80,knee:90});for(const k of['bfl','st','sm']){ck('고관절 80°, 무릎 폄: '+k,h0[k],19,22.5);ck('고관절 80°, 무릎 90°: '+k,h9[k],7.5,13.6)}
const V=['지지','일부','반대','엇갈림','못 찾음','해당 없음'],no=t=>{bad++;console.log('어긋남 '+t)};
for(const c of STUDY.cases){if(c.v.length!==6||c.v.some(x=>!V.includes(x)))no(c.id+' 근거 칸');if(!(c.q[2]in c.q[1]))no(c.id+' 정답');if(c.cond.length<2)no(c.id+' 조건');for(const k of c.links){if(!V.includes(k[1]))no(c.id+' 판정 '+k[1]);k[3].forEach(r=>STUDY.ref[r]||no(c.id+' 문헌 '+r))}(c.ref2||[]).forEach(r=>STUDY.ref[r]||no(c.id+' 문헌 '+r))}
const PI=STUDY.principles.map(p=>p.id),MV=new Set(['chain']);require(R+'movements.js');Movements.LIST.forEach(m=>MV.add(m.id));if(PI.length!==6)no('원리는 여섯 개');
for(const p of STUDY.principles){p.r.forEach(r=>STUDY.ref[r]||no(p.id+' 문헌 '+r));p.go.forEach(g=>MV.has(g[1])||no(p.id+' 링크 '+g[1]));if(STUDY.cases.filter(c=>c.p[0]===p.id).length>2)no(p.id+' 대표 사례는 두 개까지')}
for(const c of STUDY.cases){c.p.forEach(k=>PI.includes(k)||no(c.id+' 원리 '+k));if(c.p.length<2)no(c.id+' 겨루는 원리 두 개 이상');c.alt.forEach(a=>a[3]&&!PI.includes(a[3])&&no(c.id+' 다른 설명 원리'))}
STUDY.theory.forEach(t=>t[5].forEach(r=>STUDY.ref[r]||no('이론 문헌 '+r)));
console.log(bad?`어긋난 것 ${bad}개`:'모두 맞음');process.exit(bad?1:0);

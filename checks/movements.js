// 움직임마다 주동근이 짧아지는지(근육 작용 도감 기준), 값이 갑자기 튀는 곳이 있는지 본다.
require('../engine.js');require('../movements.js');
const m=JSON.parse(require('fs').readFileSync(__dirname+'/../model.json')),{Model}=MuscleModel,{LIST,run,maxOf,verdict,PAIRS}=Movements,M=new Model(m);
const name=Object.fromEntries(m.mus.map(u=>[u.id,u.old])),V={ok:'짧아짐',small:'변화 작음',mix:'갈래마다 다름',opp:'길어짐'};let c={ok:0,small:0,mix:0,opp:0},bad=0;
for(const mv of LIST){const R=run(M,mv,mv.def),by=Object.fromEntries(R.map(r=>[r.id,r]));
 console.log(`\n${mv.id} ${mv.def}°`);
 console.log('  주동근:',mv.movers.map(i=>{const v=verdict(by[i]);c[v]++;return`${name[i]} ${by[i].mean.toFixed(1)}% ${V[v]}`}).join(', ')||'도감에 없음');
 const s=[...R].sort((a,b)=>b.mean-a.mean);
 console.log('  길어짐:',s.filter(r=>r.mean>=3).map(r=>name[r.id]+' '+r.mean.toFixed(0)).join(', '));console.log('  짧아짐:',s.filter(r=>r.mean<=-3).reverse().map(r=>name[r.id]+' '+r.mean.toFixed(0)).join(', '));
 for(const fix of mv.joint==='shoulder'?[0,1]:[0]){let p2=null,p1=null;for(let d=0;d<=(fix?Math.min(90,maxOf(mv)):maxOf(mv));d+=2){const r=run(M,mv,d,fix).map(x=>x.mean);if(p2)r.forEach((x,i)=>{const j=Math.abs(x-2*p1[i]+p2[i]);if(j>1.5){bad++;console.log(`  튐: ${name[m.mus[i].id]} ${d}° ${fix?'위팔만':''} ${j.toFixed(1)}%p`)}});p2=p1;p1=r}}}
for(const[a,b]of PAIRS){const f=id=>{const mv=LIST.find(x=>x.id===id);return run(M,mv,mv.def)},A=f(a),B=f(b);A.forEach((r,i)=>{if(Math.abs(r.mean)>=3&&Math.abs(B[i].mean)>=3&&r.mean*B[i].mean>0)console.log('반대 움직임인데 같은 방향:',a,b,name[r.id],r.mean.toFixed(1),B[i].mean.toFixed(1))})}
console.log('\n주동근',c,'튀는 곳',bad);

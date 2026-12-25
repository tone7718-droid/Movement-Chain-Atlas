// 움직임마다 주동근이 짧아지는지(근육 작용 도감 기준), 값이 갑자기 튀는 곳이 있는지 본다. node checks/movements.js [관절]
require('../engine.js');require('../chain.js');require('../movements.js');
const fs=require('fs'),{LIST,JOINTS,FILES,region,flat,run,maxOf,verdict,PAIRS}=Movements,V={ok:'짧아짐',small:'변화 작음',mix:'갈래마다 다름',opp:'길어짐'},only=process.argv[2];
const MS={},get=mv=>{const r=region(mv);return MS[r]=MS[r]||new(r==='arm'?MuscleModel.Model:ChainModel)(JSON.parse(fs.readFileSync(__dirname+'/../'+FILES[r])))},cnt={};
for(const mv of LIST){if(only&&mv.joint!==only)continue;const M=get(mv),f=flat(mv),name=Object.fromEntries(M.m.mus.map(u=>[u.id,u.old])),R=run(M,mv,mv.def),by=Object.fromEntries(R.map(r=>[r.id,r])),c=cnt[mv.joint]=cnt[mv.joint]||{moves:0,n:0,ok:0,small:0,mix:0,opp:0,jump:0};c.moves++;
 console.log(`\n${mv.id} ${mv.def}°`);
 console.log('  주동근:',mv.movers.map(i=>{const v=verdict(by[i],f);c[v]++;c.n++;return`${name[i]} ${by[i].mean.toFixed(1)}% ${V[v]}`}).join(', ')||'도감에 없음');
 const s=[...R].sort((a,b)=>b.mean-a.mean);
 console.log('  길어짐:',s.filter(r=>r.mean>=f).map(r=>name[r.id]+' '+r.mean.toFixed(0)).join(', '));console.log('  짧아짐:',s.filter(r=>r.mean<=-f).reverse().map(r=>name[r.id]+' '+r.mean.toFixed(0)).join(', '));
 const opts=mv.joint==='shoulder'?[{},{fix:1}]:mv.aux?mv.aux[0].flatMap((_,i)=>(mv.aux[1]||[0]).map((_,j)=>({ax:[i,j]}))):[{}];
 for(const o of opts){let p2=null,p1=null;for(let d=0;d<=maxOf(mv,o);d+=2){const r=run(M,mv,d,o).map(x=>x.mean);if(r.some(x=>!isFinite(x)))throw mv.id;if(p2)r.forEach((x,i)=>{const j=Math.abs(x-2*p1[i]+p2[i]);if(j>1.5){c.jump++;console.log(`  튐: ${name[M.m.mus[i].id]} ${d}° ${JSON.stringify(o)} ${j.toFixed(1)}%p`)}});p2=p1;p1=r}}}
for(const[a,b]of PAIRS){const g=id=>LIST.find(x=>x.id===id),x=g(a),y=g(b);if(only&&x.joint!==only)continue;const M=get(x),f=flat(x),A=run(M,x,x.def),B=run(M,y,y.def);A.forEach((r,i)=>{if(Math.abs(r.mean)>=f&&Math.abs(B[i].mean)>=f&&r.mean*B[i].mean>0)console.log('반대 움직임인데 같은 방향:',a,b,M.m.mus[i].old,r.mean.toFixed(1),B[i].mean.toFixed(1))})}
console.log('\n관절별: 움직임 수, 주동근 수, 짧아짐, 변화 작음, 갈래 다름, 길어짐, 튐');for(const j of JOINTS)if(cnt[j[0]])console.log(' ',j[1],Object.values(cnt[j[0]]).join(' '));

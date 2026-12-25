// 겹친 움직임: 둘째 각도를 올릴 때 값이 튀는지, 몫의 합이 맞는지 본다. node checks/combos.js [첫 움직임]
require('../engine.js');require('../chain.js');require('../movements.js');
const fs=require('fs'),{LIST,ADD,FILES,region,flat,run,parts,poseOf}=Movements,MS={},only=process.argv[2];let n=0,jump=0;
for(const[id,L]of Object.entries(ADD)){if(only&&id!==only)continue;const mv=LIST.find(m=>m.id===id),r=region(mv),M=MS[r]=MS[r]||new(r==='arm'?MuscleModel.Model:ChainModel)(JSON.parse(fs.readFileSync(__dirname+'/../'+FILES[r]))),N=M.m.mus.map(u=>u.old);
 for(const[b,mx]of L){n++;const m2=LIST.find(m=>m.id===b);if(!m2||region(m2)!==r)throw b;let p2,p1;for(let d=0;d<=mx;d+=2){const v=run(M,mv,mv.def,{add:{id:b,deg:d}}).map(x=>x.mean);if(v.some(x=>!isFinite(x)))throw id+b;if(p2)v.forEach((x,i)=>{const j=Math.abs(x-2*p1[i]+p2[i]);if(j>1.5){jump++;console.log('  튐:',id,b,d.toFixed(0),N[i],j.toFixed(1))}});p2=p1;p1=v}
  const o={add:{id:b,deg:mx}},P=parts(M,mv,mv.def,o),R=run(M,mv,mv.def,o),f=flat(mv);console.log(id,mv.def,'+',b,mx,'|',R.map((x,i)=>[N[i],P[x.id],x.mean]).filter(x=>Math.abs(x[1].b)>=f).sort((x,y)=>Math.abs(y[1].b)-Math.abs(x[1].b)).slice(0,8).map(x=>`${x[0]} ${x[1].a.toFixed(0)}${x[1].b>=0?'+':''}${x[1].b.toFixed(1)}`).join(', '))}}
console.log(n+'쌍, 튐',jump);

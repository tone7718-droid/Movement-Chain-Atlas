// 쉬운 설명에서 길어진다·짧아진다고 말한 근육이 계산과 맞는지, 의심스러운 근육을 쓰지 않았는지 본다. node checks/plain.js
require('../engine.js');require('../chain.js');require('../movements.js');require('../plain.js');
const fs=require('fs'),{LIST,WHY,FILES,region,flat,run,mixed}=Movements,MS={};let bad=0,n=0;
for(const mv of LIST){const p=PLAIN[mv.id];if(!p){bad++;console.log('설명 없음',mv.id);continue}const r=region(mv),M=MS[r]=MS[r]||new(r==='arm'?MuscleModel.Model:ChainModel)(JSON.parse(fs.readFileSync(__dirname+'/../'+FILES[r]))),R=Object.fromEntries(run(M,mv,mv.def).map(x=>[x.id,x])),f=flat(mv);
 for(const[s,L]of[[1,p[1]],[-1,p[2]]])for(const i of L){n++;const x=R[i],w=[!x?'없는 근육':x.mean*s<f?'방향·크기 안 맞음 '+x.mean.toFixed(1):'',x&&mixed(x,f)?`갈래마다 다름 ${x.min.toFixed(0)}~${x.max.toFixed(0)}`:'',WHY[mv.id+'/'+i]?'의심스러운 근육':''].filter(Boolean);if(w.length){bad++;console.log(mv.id,i,w.join(', '))}}
 if(/당기는 느낌|당겨요|통증|아프|치료|낫|좋아지|예방/.test(p[0])){bad++;console.log('쓰지 않기로 한 말',mv.id)}}
console.log(`움직임 ${LIST.length}개, 근육 언급 ${n}번, 걸린 것 ${bad}`);process.exitCode=bad?1:0;

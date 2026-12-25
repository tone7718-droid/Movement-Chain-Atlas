require('../engine.js');const m=JSON.parse(require('fs').readFileSync(__dirname+'/../model.json'));const{Model,NEUTRAL}=MuscleModel;const M=new Model(m);
const out=[];const t0=Date.now();
for(const pl of [0,45,90])for(let e=-40;e<=160;e+=20)for(const [k,a,b] of [['rot',-60,60],['elev',e,Math.min(170,e+20)]]){let pr=null;for(let v=a;v<=b;v+=4){const p={...NEUTRAL,elev:e,plane:e<0?0:pl,rot:0};p[k]=v;const r=M.lengths(p);if(pr)r.forEach((x,i)=>{const d=Math.abs(x.mean-pr[i].mean);if(d>3.2)out.push([d.toFixed(1),x.id,'pl'+pl,'e'+e,k,v].join(' '))});pr=r}}
for(const s of [['tilt',-20,20],['up',-5,30],['prot',-12,18],['elbow',0,135]])for(const e of [0,90,150]){let pr=null;for(let v=s[1];v<=s[2];v+=2){const r=M.lengths({...NEUTRAL,elev:e,[s[0]]:v});if(pr)r.forEach((x,i)=>{const d=Math.abs(x.mean-pr[i].mean);if(d>2)out.push([d.toFixed(1),x.id,'e'+e,s[0],v].join(' '))});pr=r}}
out.sort((a,b)=>parseFloat(b)-parseFloat(a));console.log(out.length,Date.now()-t0,out.slice(0,45).join('\n'));

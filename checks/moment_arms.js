require('../engine.js');const m=JSON.parse(require('fs').readFileSync(__dirname+'/../model.json'));const{Model,NEUTRAL}=MuscleModel;const M=new Model(m);
const ids=m.mus.map(x=>x.id).filter(x=>['delt_a','delt_m','delt_p','supra','infra','tmin','subs','tmaj','lat','pmaj_c','pmaj_s'].includes(x));
const ma=(base,k,h=5)=>{const a=M.lengths({...NEUTRAL,follow:0,...base,[k]:(base[k]||0)-h},ids).filter(Boolean),b=M.lengths({...NEUTRAL,follow:0,...base,[k]:(base[k]||0)+h},ids).filter(Boolean);return a.map((x,i)=>x.st.map((s,j)=>-(b[i].st[j].L-s.L)/(2*h*Math.PI/180)*1000))};
const row=(t,r)=>console.log(t.padEnd(12),ids.map((x,i)=>(x+':'+r[i].map(v=>v.toFixed(0)).join('/')).padEnd(20)).join(''));
console.log('양수 = 그 움직임을 만드는 쪽(mm)');
for(const e of [20,50,80])row('굽힘'+e,ma({elev:e},'elev'));
for(const e of [20,50,80])row('벌림'+e,ma({elev:e,plane:90},'elev'));
for(const e of [0,60])for(const r of [-30,0,30])row('ER@굽힘'+e+','+r,ma({elev:e,rot:r},'rot'));
for(const r of [-30,0,30])row('ER@벌림60,'+r,ma({elev:60,plane:90,rot:r},'rot'));

require('../engine.js');const m=JSON.parse(require('fs').readFileSync(__dirname+'/../model.json'));const{Model,NEUTRAL}=MuscleModel;
let t=Date.now();const M=new Model(m);console.log('init',Date.now()-t);t=Date.now();for(let i=0;i<20;i++)M.lengths(NEUTRAL);console.log('per pose ms',(Date.now()-t)/20);
const P={flex90:{elev:90},flex150:{elev:150},f150er:{elev:150,rot:45},f150ir:{elev:150,rot:-45},er:{rot:45},ir:{rot:-45},ext:{elev:-40},abd90:{elev:90,plane:90},abd150:{elev:150,plane:90},elb:{elbow:120},f150elb:{elev:150,elbow:120},ptilt:{tilt:15},atilt:{tilt:-15},up:{up:30},prot:{prot:15},ret:{prot:-12},elv:{lift:30},habd:{elev:90,plane:110},habd0:{elev:90,plane:100,rot:45}};
const R={};for(const k in P)R[k]=M.lengths({...NEUTRAL,...P[k]});
console.log('id'.padEnd(8),'L0  ',Object.keys(P).map(k=>k.padStart(7)).join(''));
m.mus.forEach((u,i)=>console.log(u.id.padEnd(8),(u.st.reduce((a,s)=>a+s.L0,0)/u.st.length*100).toFixed(1).padStart(5),Object.keys(P).map(k=>R[k][i].mean.toFixed(0).padStart(7)).join('')));

// node video/hip_arms.js : 고관절 근육 지레팔(mm)을 굴곡 각도마다. 신전+, 외전+, 외회전+ (양수면 그 움직임을 만드는 쪽)
const R=__dirname+'/../',fs=require('fs');require(R+'engine.js');require(R+'chain.js');const m=new ChainModel(JSON.parse(fs.readFileSync(R+'regions/leg.json')));
const I=['piri','obint','obext','gmed_a','gmed_m','gmed_p','gmin_a','gmin_p','gmax_u','gmax_l'],A=[0,15,30,45,60,75,90,105],K={신전:['hip',1],외전:['abd',-1],외회전:['irot',1]};
const L=p=>Object.fromEntries(m.lengths(p,I).filter(Boolean).map(r=>[r.id,r.st.map(s=>s.L)])),o={};
for(const[n,[k,s]]of Object.entries(K))for(const h of A){const d=2,a=L({hip:h,[k]:(k==='hip'?h:0)-d}),b=L({hip:h,[k]:(k==='hip'?h:0)+d});for(const i of I)((o[i]??={})[n]??=[]).push(b[i].map((x,j)=>+(s*(x-a[i][j])*1000/(2*d*Math.PI/180)).toFixed(1)))}
if(process.argv[2]==='json')console.log(JSON.stringify(o));else for(const i of I)for(const n in K)console.log(i,n,o[i][n].map((x,j)=>A[j]+'°:'+x.map(Math.round).join('/')).join('  '));

// node checks/hip_moment_arms.js : 고관절 지레팔(mm): -dL/dθ. 양수 = 그 움직임을 만드는 쪽
const R=__dirname+'/../',fs=require('fs');require(R+'engine.js');require(R+'chain.js');
const m=new ChainModel(JSON.parse(fs.readFileSync(process.argv[2]||R+'regions/leg.json')));
const H=['iliacus','psoas','rf','sart','tfl','gmax_u','gmax_l','gmed_a','gmed_m','gmed_p','gmin_a','gmin_p','piri','obint','obext','qf','pect','addl','addb','addm','addh','grac','bfl','st','sm'];
const L=p=>Object.fromEntries(m.lengths(p).map(r=>[r.id,r.st.map(s=>s.L)]));
const ma=(p,k)=>{const h=2,a=L({...p,[k]:(p[k]||0)-h}),b=L({...p,[k]:(p[k]||0)+h});return Object.fromEntries(H.map(i=>[i,a[i].map((x,j)=>(x-b[i][j])*1000/(2*h*Math.PI/180))]))};
const T=[['굴곡+ @0',{},'hip'],['굴곡+ @45',{hip:45},'hip'],['굴곡+ @90',{hip:90},'hip'],['외전+ @0',{},'abd'],['내회전+ @0',{},'irot'],['내회전+ @45',{hip:45},'irot'],['내회전+ @90',{hip:90},'irot']];
const v=T.map(t=>ma(t[1],t[2]));console.log('id\t'+T.map(t=>t[0]).join('\t'));for(const i of H)console.log(i+'\t'+v.map(x=>x[i].map(y=>y.toFixed(0)).join('/')).join('\t'));

// node checks/other_moment_arms.js : 팔꿈치·무릎·발목·아래팔 지레팔(mm). 양수 = 그 움직임을 만드는 쪽
const R=__dirname+'/../',fs=require('fs');require(R+'engine.js');require(R+'chain.js');
const rd=f=>JSON.parse(fs.readFileSync(R+f)),dir=process.argv[2]||'regions';
const go=(M,rows,ids,B={})=>{const nm=Object.fromEntries(M.m.mus.map(x=>[x.id,x.old]));const g=(p,k)=>{const h=2,a=M.lengths({...B,...p,[k]:(p[k]||0)-h}),b=M.lengths({...B,...p,[k]:(p[k]||0)+h});return Object.fromEntries(a.map((r,i)=>[r.id,(r.st.reduce((t,s,j)=>t+s.L-b[i].st[j].L,0)/r.st.length)*1000/(4*Math.PI/180)]))};
 const V=rows.map(r=>g(r[1],r[2]));console.log('\nid'.padEnd(20)+rows.map(r=>r[0].padStart(10)).join(''));for(const i of ids)console.log((i+' '+nm[i]).padEnd(18)+V.map(v=>v[i].toFixed(0).padStart(11)).join(''))};
go(new MuscleModel.Model(rd('model.json')),[[ '굽힘30',{elbow:30},'elbow'],['70',{elbow:70},'elbow'],['90',{elbow:90},'elbow'],['110',{elbow:110},'elbow']],['bic_l','bic_s','bra','tri_o','tri_lat','tri_med'],MuscleModel.NEUTRAL);
const L=new ChainModel(rd(dir+'/leg.json'));
go(L,[['무릎굽힘10',{knee:10},'knee'],['30',{knee:30},'knee'],['60',{knee:60},'knee'],['90',{knee:90},'knee'],['120',{knee:118},'knee']],['rf','vl','vi','vm','bfl','bfs','st','sm','grac','sart','gcm','gcl']);
go(L,[['배굴-30',{ank:-30},'ank'],['0',{},'ank'],['15',{ank:15},'ank'],['내번-10',{inv:-10},'inv'],['0',{},'inv'],['20',{inv:20},'inv']],['gcm','gcl','sol','tp','fdl','fhl','pl','pb','ta','ehl','edl','pt']);
const F=new ChainModel(rd(dir+'/fore.json'));
go(F,[['굽힘-40',{wr:-40},'wr'],['0',{},'wr'],['40',{wr:40},'wr'],['요편위0',{},'rad'],['회내10',{pron:10},'pron'],['75',{pron:75},'pron'],['140',{pron:140},'pron'],['굽힘90',{elbow:90,pron:75},'elbow']],F.m.mus.map(x=>x.id));

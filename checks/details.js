// 완성된 움직임 화면의 자료(details/*.json)가 맞물리는지 본다: 움직임, 근육, 매체 파일, 근거 번호, 사례. node checks/details.js
globalThis.window=globalThis;const fs=require('fs'),R=__dirname+'/../',D=R+'details/';require('../engine.js');require('../chain.js');require('../movements.js');require('../study.js');
const {LIST,FILES,region}=Movements,S=globalThis.STUDY,ids=JSON.parse(fs.readFileSync(D+'index.json'));let bad=0;const ck=(ok,t)=>{if(!ok){bad++;console.log('어긋남',t)}};
require('../clip-info.js');
const hash=f=>require('crypto').createHash('sha256').update(fs.readFileSync(D+'media/'+f)).digest('hex');
for(const f of fs.readdirSync(D+'media').filter(x=>x.endsWith('.mp4'))){
 const c=CLIPS[f];
 ck(c?.sha256===hash(f)&&c.poster===hash(f.replace('.mp4','.jpg')),f+' 영상 또는 포스터 변경');
 ck(c?.rows?.length&&c.rows.every(([label,v])=>label&&Number.isFinite(v)),f+' 가닥 수치');
 ck(c?.state==='passed'||(['exception','review'].includes(c?.state)&&c.issue?.trim()),f+' 검토 상태');
 if(c?.state==='review'){console.warn('기존 영상 검토 중',f);ck(!process.argv.includes('--strict'),f+' 미승인')}
 else ck(/^[a-f0-9]{64}$/.test(c?.report),f+' 검사 기록');
}
const files=fs.readdirSync(D).filter(f=>f.endsWith('.json')&&f!=='index.json').map(f=>f.slice(0,-5));ck(files.sort().join()===[...ids].sort().join(),'index.json과 파일 목록이 다름');
for(const i of ids){const m=LIST.find(x=>x.id===i);ck(m,i+': 없는 움직임');if(!m)continue;const d=JSON.parse(fs.readFileSync(D+i+'.json')),mus=new Map(JSON.parse(fs.readFileSync(R+FILES[region(m)])).mus.map(u=>[u.id,u.st.length])),n=(d.evidence||[]).length;
 for(const v of[].concat(d.video||[],(d.principles||[]).map(p=>p.video).filter(Boolean)))for(const f of[v.src,v.poster])ck(fs.existsSync(D+'media/'+f),i+': 매체 없음 '+f);
 if(d.table)for(const g of d.table.groups)for(const u of g.ids){const k=u.id||u;ck(mus.has(k),i+': 없는 근육 '+k);if(u.st)ck(u.name&&u.st.every(x=>x>=0&&x<mus.get(k)),i+': 없는 가닥이거나 이름이 없음 '+k)}
 if(d.table)ck(d.table.cols?d.table.cols.every(x=>x<=Movements.maxOf(m)):d.table.deg<=Movements.maxOf(m)&&d.table.arm,i+': 표의 각도');
 const X=d.table&&d.table.flex,U=d.table&&d.table.turn;
 if(X)ck(X.ids.every(k=>mus.has(k))&&X.moves.every(k=>LIST.some(x=>x.id===k)),i+': 굽힌 자세 표의 근육이나 움직임');
 const W=d.table&&d.table.sweep,P=d.table&&d.table.span;
 if(W)ck(W.cols.every(c=>mus.has(c.id))&&Math.abs(W.dir)===1&&W.vary in Movements.poseOf(m,0).p&&W.rows.every(r=>r.length===2),i+': 자세별 지레팔 표');
 if(P)ck(P.ids.every(k=>mus.has(k))&&P.cols.every(c=>c.from&&c.to&&c.name),i+': 두 자세 길이 표');
 if(U)ck(U.ids.every(k=>mus.has(k)&&U.cadaver[k]&&U.cadaver[k].length===U.hip.length)&&U.cadaver.ref<n,i+': 굴곡 각도 표의 칸 수나 근거');
 for(const p of d.principles||[])for(const r of p.refs||[])ck(r>=0&&r<n,i+': 없는 근거 번호 '+r);
 for(const e of d.evidence||[])ck(e.who&&/^10\.\d{4,}\//.test(e.doi)&&['초록','본문','본문 일부'].includes(e.read),i+': 근거에 DOI나 읽은 범위가 없음 '+e.who);
 ck(!(d.evidence||[]).some(e=>e.against)||d.against,i+': 반대 근거가 무엇에 대한 반대인지 없음');
 for(const c of d.cases||[])ck(S.cases.some(x=>x.id===c),i+': 없는 사례 '+c);
 console.log(i,'근거',n,'임상 판단',d.clinical?'있음':'작성 전')}
console.log(bad?`어긋남 ${bad}`:'모두 맞음');process.exit(bad?1:0);

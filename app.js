{
const $=i=>document.getElementById(i),{Model,NEUTRAL}=MuscleModel,C=CONTENT,fmt=d=>(d>0?'+':d<0?'−':'')+Math.abs(d).toFixed(0)+'%',ESC=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const href=d=>d.startsWith('pubmed:')?'https://pubmed.ncbi.nlm.nih.gov/'+d.slice(7)+'/':'https://doi.org/'+d;
const JOSA=(w,a,b)=>w+((w.charCodeAt(w.length-1)-0xAC00)%28?a:b);
let M,V,S={...NEUTRAL},focus=null,az=null,cache={};
const PRE=[['rest','쉬는 자세',{},null,[205,6]],['lat','광배근 늘이기',{elev:150,rot:45},'lat',[222,6]],['tri','삼두근 장두 늘이기',{elev:0,elbow:120},'tri_o',[232,6,1.35]],['tri2','팔 들고 팔꿈치 굽히기',{elev:150,elbow:120},'tri_o',[232,6]],['pmin','소흉근 늘이기',{tilt:20},'pmin',[318,8,1.4]]];
const CT=[['elev','팔 들기',-40,170,1,['뒤로 (폄)','위로']],['rot','위팔 돌리기',-60,60,1,['안쪽 (내회전)','가쪽 (외회전)']],['elbow','팔꿈치 굽히기',0,135,1,['폄','굽힘']],['tilt','어깨뼈 기울이기',-20,20,1,['앞쪽 (전방경사)','뒤쪽 (후방경사)']]];
const CT2=[['up','어깨뼈 위쪽돌림 더하기',-5,30,1,['아래쪽','위쪽']],['prot','어깨뼈 모으기·벌리기',-12,18,1,['모음 (후인)','벌림 (전인)']],['lift','어깨뼈 올리기·내리기',-12,35,1,['내림','올림']]];
const PL=[[0,'앞으로 (굴곡)'],[40,'비스듬히'],[90,'옆으로 (외전)']];
const ctl=([k,l,a,b,,e])=>`<label for="c-${k}"><span>${l}</span><output id="o-${k}"></output><input type="range" id="c-${k}" data-k="${k}" min="${a}" max="${b}" value="${S[k]}"><small><span>${e[0]}</span><span>${e[1]}</span></small></label>`;
$('pre').innerHTML=PRE.map(p=>`<button id="p-${p[0]}" data-p="${p[0]}">${p[1]}</button>`).join('');
$('ctl').innerHTML='<h3>직접 움직이기</h3>'+ctl(CT[0])+`<div class="btns" role="group" aria-label="팔을 드는 방향" style="margin:0 0 10px">${PL.map(p=>`<button data-pl="${p[0]}">${p[1]}</button>`).join('')}</div>`+CT.slice(1).map(ctl).join('')+`<label class="chk"><input type="checkbox" id="c-follow" checked><span>팔을 들면 어깨뼈도 함께 움직이기</span></label><details><summary>어깨뼈 더 움직이기</summary>${CT2.map(ctl).join('')}</details>`;
$('views').innerHTML=[['앞',360],['오른쪽 옆',270],['뒤',180],['뒤 비스듬히',222]].map(v=>`<button data-az="${v[1]}">${v[0]}</button>`).join('');
const name=u=>u.old, both=u=>`${u.old} <span class="soft">(${u.ko})</span>`;
const word=d=>Math.abs(d)<3?'거의 그대로예요':d>0?`${Math.abs(d).toFixed(0)}% 길어졌어요`:`${Math.abs(d).toFixed(0)}% 짧아졌어요`;
const DESC=()=>{const a=[];if(Math.abs(S.elev)>2)a.push(S.elev<0?`팔을 뒤로 ${-S.elev}°`:`팔을 ${S.plane<20?'앞으로':S.plane>70?'옆으로':'비스듬히'} ${S.elev}°`);if(Math.abs(S.rot)>2)a.push(`${S.rot>0?'가쪽':'안쪽'}돌림 ${Math.abs(S.rot)}°`);if(S.elbow>2)a.push(`팔꿈치 굽힘 ${S.elbow}°`);if(Math.abs(S.tilt)>1)a.push(`어깨뼈 ${S.tilt>0?'뒤쪽':'앞쪽'}기울임 ${Math.abs(S.tilt)}°`);if(Math.abs(S.up)>1)a.push('어깨뼈 위쪽돌림 조절');if(Math.abs(S.prot)>1)a.push(S.prot>0?'어깨뼈 벌림':'어깨뼈 모음');if(Math.abs(S.lift)>1)a.push(S.lift>0?'어깨뼈 올림':'어깨뼈 내림');return a.join(', ')||'팔을 내리고 편히 선 자세'};
function render(){
 const F=M.pose(S),R=M.lengths(S),by=Object.fromEntries(R.map(r=>[r.id,r])),mus=M.m.mus;if(V)V.update(F,R,focus);
 const top=R.reduce((a,b)=>b.mean>a.mean?b:a),u=mus.find(x=>x.id===(focus||top.id)),r=by[u.id];
 $('head').textContent=focus?`${JOSA(name(u),'은','는')} ${word(r.mean)}`:top.mean<3?'근육을 눌러 보거나, 아래에서 자세를 바꿔 보세요':`가장 많이 길어진 근육은 ${JOSA(name(u),'이에요','예요')}`;
 $('sub').textContent=DESC();
 for(const[k]of[...CT,...CT2]){$('c-'+k).value=S[k];$('o-'+k).textContent=k==='prot'||k==='lift'?(Math.abs(S[k])<1?'가운데':S[k]>0?(k==='prot'?'벌림':'올림'):(k==='prot'?'모음':'내림')):Math.abs(S[k])+'°'}
 $('c-follow').checked=!!S.follow;document.querySelectorAll('[data-pl]').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.pl===S.plane));
 document.querySelectorAll('[data-p]').forEach(b=>{const p=PRE.find(x=>x[0]===b.dataset.p);b.setAttribute('aria-pressed',Object.keys(NEUTRAL).every(k=>S[k]===({...NEUTRAL,...p[2]})[k]))});
 const mx=60,rows=mus.map(m=>[m,by[m.id]]).sort((a,b)=>b[1].mean-a[1].mean);
 const pos=x=>50+Math.max(-1,Math.min(1,x/mx))*50;
 const act=document.activeElement&&document.activeElement.dataset.m;
 $('list').innerHTML=rows.map(([m,r])=>{const c=r.mean>=3?'var(--long)':r.mean<=-3?'var(--short)':'var(--soft)',a=pos(Math.min(0,r.mean)),b=pos(Math.max(0,r.mean));return`<button class="bar" data-m="${m.id}" aria-pressed="${focus===m.id}"><span>${m.old}</span><span class="tr"><i style="left:${a}%;width:${Math.max(.6,b-a)}%;background:${c}"></i>${r.max-r.min>2?`<u style="left:${pos(r.min)}%;width:${pos(r.max)-pos(r.min)}%"></u>`:''}</span><b>${Math.abs(r.mean)<.5?'0%':fmt(r.mean)}</b></button>`}).join('');
 if(act)document.querySelector(`[data-m="${act}"]`)?.focus({preventScroll:true});
 card(u,r)}
const PARTS=[['팔 들기',['elev','plane']],['위팔 돌리기',['rot']],['팔꿈치 굽히기',['elbow']],['어깨뼈 기울이기',['tilt']],['어깨뼈의 다른 움직임',['up','prot','lift']]];
function card(u,r){if(!focus){$('card').innerHTML='<h3 style="margin:0">근육을 누르면 이유가 나와요</h3><p class="soft">그림이나 아래 목록에서 근육을 고르면, 어느 움직임 때문에 길이가 변했는지 나눠서 보여 줘요.</p>';return}
 const on=PARTS.filter(([,k])=>k.some(x=>x!=='plane'&&Math.abs(S[x]-NEUTRAL[x])>1)),one=on.map(([l,k])=>{const p={...NEUTRAL,follow:S.follow};k.forEach(x=>p[x]=S[x]);return[l,M.lengths(p,[u.id]).find(Boolean).mean]});
 $('card').innerHTML=`<h3 style="margin:0">${both(u)}</h3><p>쉬는 자세보다 <b>${word(r.mean)}</b>${r.max-r.min>6?` 갈래에 따라 ${fmt(r.min)}에서 ${fmt(r.max)}까지 달라요.`:''}</p>`+(one.length?`<p class="soft sm">그 움직임 하나만 했을 때</p>`+one.map(([l,d])=>`<div style="display:flex;justify-content:space-between;gap:12px"><span>${l}</span><b style="color:${d>=3?'var(--long)':d<=-3?'var(--short)':'var(--soft)'}">${Math.abs(d)<.5?'0%':fmt(d)}</b></div>`).join(''):'')+`<p class="soft sm">노란 선이 계산에 쓴 길이에요. 길어졌다고 해서 힘을 안 쓰는 것은 아니에요.</p><div class="btns"><button id="clr">모든 근육 보기</button><a href="https://muscle-action-atlas.vercel.app/#${C.atlas[u.id]}" style="align-self:center">도감에서 이 근육의 작용 보기</a></div>`;
 $('clr').onclick=()=>{focus=null;render()}}
let raf=0;const later=()=>{if(!raf)raf=requestAnimationFrame(()=>{raf=0;render()})};
document.addEventListener('input',e=>{const k=e.target.dataset?.k;if(k&&M){S[k]=+e.target.value;later()}});
document.addEventListener('change',e=>{if(e.target.id==='c-follow'&&M){S.follow=e.target.checked?1:0;later()}});
document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b||!M)return;const d=b.dataset;
 if(d.p){const p=PRE.find(x=>x[0]===d.p);go({...NEUTRAL,...p[2]},p[3],p[4])}
 else if(d.pl){S.plane=+d.pl;render()}else if(d.az){V&&V.look(+d.az)}
 else if(d.m){focus=focus===d.m?null:d.m;render()}});
function go(to,f,cam){const from={...S},z0=V?V.zoom:1,a0=V?V.az:0,t0=performance.now(),still=matchMedia('(prefers-reduced-motion:reduce)').matches;focus=f;S.follow=to.follow;let da=((cam[0]-a0+540)%360)-180;
 const step=t=>{const k=still?1:Math.min(1,(t-t0)/900),e=(1-Math.cos(Math.PI*k))/2;for(const x of['elev','rot','elbow','tilt','up','prot','lift'])S[x]=Math.round(from[x]+(to[x]-from[x])*e);S.plane=to.plane;if(V){V.az=a0+da*e;V.pol=cam[1];V.zoom=z0+((cam[2]||1)-z0)*e}render();if(k<1)requestAnimationFrame(step)};requestAnimationFrame(step)}
// 글 화면
const G={강함:0,같음:0,맞음:0,'대체로 같음':1,'굴곡은 맞음, 외회전은 확인 못 함':1,중간:1,일부:1,엇갈림:1,당장만:1,약함:2,다름:2,없음:2,모름:3,'해당 없음':3},gc=x=>`<span class="g${G[x]??3}">${x}</span>`;
$('ch').innerHTML=C.chain.map(c=>`<div class="row"><div><h4>${c.n}</h4><p class="soft">${c.m}</p><p class="soft sm">${c.k}</p><dl class="gr"><dt>이어져 있나</dt><dd>${gc(c.g[0])}</dd><dt>힘이 전해지나</dt><dd>${gc(c.g[1])}</dd><dt>치료·운동 효과</dt><dd>${gc(c.g[2])}</dd></dl></div><div><p class="say">"${c.lay}"</p><p>${c.pro}</p><p class="sm">${c.r.map(r=>`<a href="${href(r[1])}">${r[0]}</a>`).join(', ')}</p></div></div>`).join('');
$('lit').innerHTML=C.lit.map(l=>`<div class="row"><div><h4>${l[0]}</h4><p style="font-weight:700">${gc(l[1])}</p></div><p>${l[2]} <a href="${href(l[4])}">${l[3]}</a></p></div>`).join('');
$('pl').innerHTML=C.plan.map(p=>`<li><b>${p[0]}</b><p>${p[1]} <span class="soft">${p[2]}</span></p></li>`).join('');
$('rp').innerHTML=C.repo.map(p=>`<div class="row"><h4>${p[0]}</h4><div><p>${p[1]}</p><p class="soft">${p[2]}</p></div></div>`).join('');
function checks(){const L=(p,id)=>M.lengths({...NEUTRAL,...p},[id]).find(Boolean),f1=d=>(d>=0?'+':'−')+Math.abs(d).toFixed(1)+'%';
 const a=L({elev:150},'lat').mean,b=L({elev:150,rot:45},'lat').mean,c=L({rot:45},'lat').mean,d=L({elbow:120},'tri_o').mean,e=L({elev:150,elbow:120},'tri_o').mean,f=L({elev:150},'tri_o').mean,g=L({tilt:20},'pmin'),h=L({tilt:-20},'pmin').mean,mm=(p,id)=>{const m=M.m.mus.find(x=>x.id===id),s=L(p,id).st;return s.reduce((t,x,i)=>t+(x.L-m.st[i].L0),0)/s.length*1000};
 $('ex').innerHTML=[['견관절 굴곡 + 외회전이면 같은 쪽 광배근이 늘어난다','굴곡은 맞음, 외회전은 확인 못 함',f1(b),`늘어난 양은 거의 모두 굴곡의 몫이에요. 굴곡 150°만 하면 ${f1(a)}, 여기에 외회전 45°를 더하면 ${f1(b)}예요. 팔을 내린 채 외회전만 하면 ${f1(c)}예요. 광배근은 안쪽돌림 근육이라 외회전에서 늘어나야 맞는데, 이 정도 차이는 모형의 오차 안이에요. 힘줄이 위팔뼈를 감는 모양을 단순하게 그린 탓일 수 있어요(추정일 수 있음).`],
 ['팔꿈치를 굽히면 삼두근 장두가 늘어난다','맞음',f1(d),`굽힘 120°에서 약 ${mm({elbow:120},'tri_o').toFixed(0)}mm예요. 장두는 어깨도 지나서, 팔을 150° 들기만 해도 ${f1(f)}이고 둘을 합치면 ${f1(e)}예요. 장두를 충분히 늘이려면 팔을 들고 굽혀야 한다는 뜻이에요.`],
 ['견갑골 후방경사를 하면 소흉근이 늘어난다','맞음',f1(g.mean),`후방경사 20°에서 약 ${mm({tilt:20},'pmin').toFixed(0)}mm로 크지 않아요. 갈래마다 ${f1(g.min)}에서 ${f1(g.max)}예요. 반대로 전방경사 20°에서는 평균이 ${f1(h)}로 거의 변하지 않아, "전방경사면 짧아진다"는 이 모형에서 뚜렷하지 않아요. 부리돌기가 봉우리빗장관절 바로 아래라 기울여도 적게 움직이기 때문이에요(추정일 수 있음).`]]
 .map(r=>`<div class="row"><div><h4>${r[0]}</h4><p class="big" style="color:var(--long);margin-top:10px">${r[2]}</p><p style="font-weight:700">${gc(r[1])}</p></div><p>${r[3]}</p></div>`).join('')}
const IDS=['move','check','chain','plan'];function tab(){const h=IDS.includes(location.hash.slice(1))?location.hash.slice(1):'move';IDS.forEach(i=>$(i).classList.toggle('on',i===h));document.querySelectorAll('nav a').forEach(a=>a.setAttribute('aria-current',a.hash==='#'+h));scrollTo(0,0);if(h==='move'&&V)V.size()}
addEventListener('hashchange',tab);tab();
(async()=>{try{const r=await fetch('model.json'),rd=r.body.getReader(),ch=[];let n=0;for(;;){const{done,value}=await rd.read();if(done)break;ch.push(value);n+=value.length;$('load').textContent=`${(n/1048576).toFixed(1)}MB 받음`}
 const m=JSON.parse(await new Blob(ch).text());M=new Model(m);$('load').textContent='';try{V=new MuscleView.View($('stage'),M);V.onpick=id=>{focus=id;render()};V.look(205)}catch(e){console.error(e);$('load').textContent='이 기기에서는 3D 그림을 띄울 수 없어요. 숫자와 막대는 그대로 볼 수 있어요.'}
 S={...NEUTRAL,elev:150,rot:45};focus='lat';if(V)V.look(222,6);render();checks();window.READY=1}catch(e){console.error(e);$('head').textContent='모형을 불러오지 못했어요';$('load').textContent='새로고침해 주세요.'}})();
}

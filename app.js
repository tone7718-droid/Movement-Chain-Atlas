{
const $=i=>document.getElementById(i),{Model,scapOf}=MuscleModel,{JOINTS,LIST,WHY,PAIRS,poseOf,maxOf,run,verdict,mixed,FIXMAX}=Movements,C=CONTENT,fmt=d=>(d>0?'+':d<0?'−':'')+Math.abs(d).toFixed(0)+'%',ESC=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const href=d=>d.startsWith('pubmed:')?'https://pubmed.ncbi.nlm.nih.gov/'+d.slice(7)+'/':'https://doi.org/'+d;
const JOSA=(w,a,b)=>w+((w.charCodeAt(w.length-1)-0xAC00)%28?a:b);
const JN=Object.fromEntries(JOINTS.map(j=>[j[0],j[1]])),byId=Object.fromEntries(LIST.map(m=>[m.id,m])),full=m=>`${JN[m.joint]} ${m.ko}`;
let M,V,mv=LIST[0],deg=mv.def,fix=false,focus=null,cv={},tw=0,U={};
const F1=d=>Math.abs(d)<.5?'0%':fmt(d),col=d=>d>=3?'var(--long)':d<=-3?'var(--short)':'var(--soft)';
$('jo').innerHTML=JOINTS.map(j=>`<button data-j="${j[0]}">${j[1]}<span class="sub">${j[2]}</span></button>`).join('');
$('views').innerHTML=[['앞',360],['오른쪽 옆',270],['뒤',180],['뒤 비스듬히',222]].map(v=>`<button data-az="${v[1]}">${v[0]}</button>`).join('');
// 근육이 어디에 붙는지에 따라, 어깨뼈가 움직여서 생긴 변화를 어떻게 말할지 정한다
const kind=u=>{const a=u.st[0].a,b=u.st[0].b;return a==='T'&&(b==='S'||b==='C')?'only':a==='T'||a==='C'?'part':a==='S'?'low':'none'};
function side(){document.querySelectorAll('[data-j]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.j===mv.joint));
 $('mv').innerHTML=LIST.filter(m=>m.joint===mv.joint).map(m=>`<button data-m="${m.id}" aria-pressed="${m===mv}">${m.ko}</button>`).join('');
 const mx=fix?Math.min(FIXMAX,maxOf(mv)):maxOf(mv);
 $('ctl').innerHTML=`<label for="deg"><span>${full(mv)} <span class="soft">${mv.lay}</span></span><output id="od"></output><input type="range" id="deg" min="0" max="${mx}" value="${deg}"><small><span>0°${mv.start?' · '+mv.start:''}</span><span>${mx}°</span></small></label>`+(mv.joint==='shoulder'?`<div class="btns two" role="group" aria-label="어깨뼈"><button data-fix="0" aria-pressed="${!fix}">어깨뼈도 함께</button><button data-fix="1" aria-pressed="${fix}">위팔만</button></div>`:'')}
const near=p=>{const s=scapOf(p),a=[];if(p.elev>30&&p.follow&&!p.fix)a.push(`위쪽돌림 ${Math.round(s.up)}°`,`뒤쪽기울임 ${Math.round(-s.tilt)}°`);return a};
function render(){
 const {p}=poseOf(mv,deg,fix),F=M.pose(p),R=run(M,mv,deg,fix),mus=M.m.mus;if(V)V.update(F,R,focus);
 const lo=R.filter(r=>r.mean>=3),sh=R.filter(r=>r.mean<=-3),f=focus&&R.find(r=>r.id===focus);
 $('head').textContent=`${full(mv)} ${deg}°`;
 $('sub').textContent=f?`${JOSA(U[focus].old,'은','는')} ${Math.abs(f.mean)<3?(mixed(f)?'갈래마다 달라요':'거의 그대로예요'):Math.abs(f.mean).toFixed(0)+'% '+(f.mean>0?'길어졌어요':'짧아졌어요')}`:deg<1?'각도를 올려 보세요':`${lo.length}개가 길어지고 ${sh.length}개가 짧아져요`;
 $('od').textContent=deg+'°';$('deg').value=deg;
 const sc=mv.joint==='shoulder'?near(p):[],R0=mv.joint==='shoulder'&&!fix?run(M,mv,deg,true):null;
 const act=document.activeElement&&document.activeElement.dataset.u,mxv=60,pos=x=>50+Math.max(-1,Math.min(1,x/mxv))*50;
 const share=r=>{if(!R0||!sc.length&&mv.k!=='elev')return'';const k=kind(U[r.id]),d=r.mean-R0.find(x=>x.id===r.id).mean;if(k==='only')return Math.abs(r.mean)>=3?'모두 어깨뼈가 움직인 몫':'';if((k==='part'||k==='low'&&deg<=FIXMAX)&&Math.abs(d)>=3)return`위팔 ${F1(r.mean-d)}, 어깨뼈 ${F1(d)}`;return''};
 const bar=r=>{const m=U[r.id],a=pos(Math.min(0,r.mean)),b=pos(Math.max(0,r.mean)),t=[share(r),mixed(r)?'갈래마다 방향이 달라요':''].filter(Boolean).join(' · ');
  return`<button class="bar" data-u="${r.id}" aria-expanded="${focus===r.id}" aria-pressed="${focus===r.id}"><span>${m.old}${t?`<span class="sub">${t}</span>`:''}</span><span class="tr"><i style="left:${a}%;width:${Math.max(.6,b-a)}%;background:${col(r.mean)}"></i>${r.max-r.min>2?`<u style="left:${pos(r.min)}%;width:${pos(r.max)-pos(r.min)}%"></u>`:''}</span><b>${F1(r.mean)}</b></button>`+(focus===r.id?open(r):'')};
 const box=(t,c,rs)=>`<h3 class="lh"><i style="background:${c}"></i>${t} <span class="soft">${rs.length}</span></h3>`+(rs.length?rs.map(bar).join(''):'<p class="soft sm" style="margin:0">없어요</p>');
 const fl=R.filter(r=>Math.abs(r.mean)<3),fo=fl.some(r=>r.id===focus)||$('lists').querySelector('details')?.open;
 $('lists').innerHTML=(sc.length?`<p class="lay">어깨뼈가 ${sc.join(', ')}만큼 함께 움직인 자세예요.</p>`:fix?'<p class="lay">어깨뼈를 멈춘 가상의 자세예요. 실제 팔은 이렇게 따로 움직이지 않아요.</p>':'')+
  box('길어지는 근육','var(--long)',lo.sort((a,b)=>b.mean-a.mean))+box('짧아지는 근육','var(--short)',sh.sort((a,b)=>a.mean-b.mean))+
  `<details${fo?' open':''}><summary>거의 그대로인 근육 ${fl.length}개</summary>${fl.map(bar).join('')}</details>`;
 if(act)document.querySelector(`[data-u="${act}"]`)?.focus({preventScroll:true})}
// 각도에 따른 변화 곡선
function curve(id){const mx=fix?Math.min(FIXMAX,maxOf(mv)):maxOf(mv),k=[mv.id,+fix,id].join();if(!cv[k])cv[k]=Array.from({length:13},(_,i)=>{const d=mx*i/12;return[d,run(M,mv,d,fix,[id]).find(Boolean).mean]});return{pt:cv[k],mx}}
function open(r){const u=U[r.id],{pt,mx}=curve(r.id),W=320,H=112,hi=Math.max(6,...pt.map(p=>p[1])),lw=Math.min(-6,...pt.map(p=>p[1])),x=d=>34+d/mx*(W-46),y=v=>10+(hi-v)/(hi-lw)*(H-34),mover=mv.movers.includes(r.id);
 return`<div class="open"><p class="soft">${u.ko}${mover?' · 도감에서 이 움직임을 만드는 근육':''}</p>
 <svg class="curve" viewBox="0 0 ${W} ${H}" role="img" aria-label="각도에 따른 길이 변화"><line x1="34" x2="${W-12}" y1="${y(0)}" y2="${y(0)}" stroke="var(--line)"/><polyline points="${pt.map(p=>x(p[0]).toFixed(1)+','+y(p[1]).toFixed(1)).join(' ')}" fill="none" stroke="${col(r.mean)}" stroke-width="3" stroke-linejoin="round"/><circle cx="${x(deg)}" cy="${y(r.mean)}" r="5" fill="var(--ink)"/><text x="28" y="${y(0)+4}" text-anchor="end">0%</text><text x="34" y="${H-4}">0°</text><text x="${W-12}" y="${H-4}" text-anchor="end">${mx}°</text></svg>
 <p>${deg}°에서 약 ${Math.abs(r.mm).toFixed(0)}mm ${r.mm>=0?'길어졌어요':'짧아졌어요'}.${r.max-r.min>6?` 갈래에 따라 ${fmt(r.min)}에서 ${fmt(r.max)}까지 달라요.`:''}</p>
 <p class="soft sm">그림의 노란 선이 계산에 쓴 길이에요. 길어진다고 힘을 안 쓰는 것은 아니에요. <a href="https://muscle-action-atlas.vercel.app/#${C.atlas[r.id]}">도감에서 작용 보기</a></p></div>`}
let raf=0;const later=()=>{if(!raf)raf=requestAnimationFrame(()=>{raf=0;render()})};
// 움직임 고르기: 0°에서 기본 각도까지 움직여 보여 준다
function pick(m,anim){mv=m;fix=false;focus=null;const t=++tw,to=m.def,still=!anim||matchMedia('(prefers-reduced-motion:reduce)').matches,a0=V?V.az:0,z0=V?V.zoom:1,da=((m.cam[0]-a0+540)%360)-180,t0=performance.now();deg=still?to:0;side();
 const step=n=>{if(t!==tw)return;const k=still?1:Math.max(0,Math.min(1,(n-t0)/1100)),e=(1-Math.cos(Math.PI*k))/2;deg=Math.round(to*e);if(V){V.az=a0+da*Math.min(1,e*1.6);V.pol=m.cam[1];V.zoom=z0+((m.cam[2]||1)-z0)*e}render();if(k<1)requestAnimationFrame(step)};step(t0)}
document.addEventListener('input',e=>{if(e.target.id==='deg'&&M){tw++;deg=+e.target.value;later()}});
document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b||!M)return;const d=b.dataset;
 if(d.j){const m=LIST.find(x=>x.joint===d.j);location.hash=m.id}
 else if(d.m){if(location.hash==='#'+d.m)pick(byId[d.m],true);else location.hash=d.m}
 else if(d.fix){tw++;fix=d.fix==='1';if(fix)deg=Math.min(deg,FIXMAX);side();render();document.querySelector(`[data-fix="${d.fix}"]`).focus()}
 else if(d.az){V&&V.look(+d.az)}
 else if(d.u){focus=focus===d.u?null:d.u;render()}});
// 글 화면
const G={강함:0,같음:0,맞음:0,'대체로 같음':1,'굴곡은 맞음, 외회전은 확인 못 함':1,중간:1,일부:1,엇갈림:1,'갈래마다 다름':1,'변화 작음':1,'길어짐':2,'짧아짐':0,'계산됨, 판정 전':1,'판정 완료':0,'예정':3,당장만:1,약함:2,다름:2,없음:2,모름:3,'해당 없음':3},gc=x=>`<span class="g${G[x]??3}">${x}</span>`;
$('ch').innerHTML=C.chain.map(c=>`<div class="row"><div><h4>${c.n}</h4><p class="soft">${c.m}</p><p class="soft sm">${c.k}</p><dl class="gr"><dt>이어져 있나</dt><dd>${gc(c.g[0])}</dd><dt>힘이 전해지나</dt><dd>${gc(c.g[1])}</dd><dt>치료·운동 효과</dt><dd>${gc(c.g[2])}</dd></dl></div><div><p class="say">"${c.lay}"</p><p>${c.pro}</p><p class="sm">${c.r.map(r=>`<a href="${href(r[1])}">${r[0]}</a>`).join(', ')}</p></div></div>`).join('');
$('lit').innerHTML=C.lit.map(l=>`<div class="row"><div><h4>${l[0]}</h4><p style="font-weight:700">${gc(l[1])}</p></div><p>${l[2]} <a href="${href(l[4])}">${l[3]}</a></p></div>`).join('');
$('pl').innerHTML=C.plan.map(p=>`<li><b>${p[0]}</b><p>${p[1]} <span class="soft">${p[2]}</span></p></li>`).join('');
$('rp').innerHTML=C.repo.map(p=>`<div class="row"><h4>${p[0]}</h4><div><p>${p[1]}</p><p class="soft">${p[2]}</p></div></div>`).join('');
const row=(a,b)=>`<div class="row"><div>${a}</div><div>${b}</div></div>`,ST={draft:'계산됨, 판정 전',done:'판정 완료'};
$('cnt').textContent=`판정 완료 ${LIST.filter(m=>m.state==='done').length}개, 계산됨 ${LIST.filter(m=>m.state==='draft').length}개. 이름을 누르면 그 움직임이 열려요.`;
$('pg').innerHTML=JOINTS.map(j=>row(`<h4>${j[1]}</h4><p style="font-weight:700">${gc('계산됨, 판정 전')}</p>`,`<p>${LIST.filter(m=>m.joint===j[0]).map(m=>`<a class="tag" href="#${m.id}">${m.ko}${m.state==='done'?' ✓':''}</a>`).join('')}</p>`)).join('')+C.next.map(n=>row(`<h4>${n[0]}</h4><p style="font-weight:700">${gc('예정')}</p>`,`<p>${n[1]}</p><p class="soft">${n[2]}</p>`)).join('');
function checks(){const VN={ok:'짧아짐',small:'변화 작음',mix:'갈래마다 다름',opp:'길어짐'},all={},bad=[];let n=0,ok=0;
 for(const m of LIST){const R=run(M,m,m.def),by=all[m.id]=Object.fromEntries(R.map(r=>[r.id,r]));m.movers.forEach(i=>{n++;const v=verdict(by[i]);if(v==='ok')ok++;else bad.push([m,i,by[i],v])})}
 $('vh').textContent=`주동근 ${n}개 가운데 ${ok}개가 움직임대로 짧아져요. ${bad.length}개는 판정이 필요해요`;
 $('mis').innerHTML=bad.map(([m,i,r,v])=>row(`<h4>${full(m)} ${m.def}° · ${U[i].old}</h4><p class="big" style="color:${col(r.mean)};margin-top:8px">${fmt1(r.mean)}</p><p style="font-weight:700">${gc(VN[v])}</p>`,`<p>도감에는 이 움직임을 만드는 근육이라 짧아져야 해요. 갈래마다 ${fmt1(r.min)}에서 ${fmt1(r.max)}예요.</p><p>${WHY[m.id+'/'+i]?WHY[m.id+'/'+i]+' (추정일 수 있음)':''}</p><p><a href="#${m.id}">움직임 열기</a></p>`)).join('');
 $('pair').innerHTML=PAIRS.flatMap(([a,b])=>Object.keys(U).filter(i=>{const x=all[a][i].mean,y=all[b][i].mean;return Math.abs(x)>=3&&Math.abs(y)>=3&&x*y>0}).map(i=>row(`<h4>${U[i].old}</h4>`,`<p>${full(byId[a])} ${fmt1(all[a][i].mean)}, ${full(byId[b])} ${fmt1(all[b][i].mean)}</p>`))).join('')||row('<h4>없어요</h4>','');
 $('vt').innerHTML=LIST.map(m=>row(`<h4><a href="#${m.id}">${full(m)}</a></h4><p class="soft">${m.def}°</p>`,m.movers.length?`<p>${m.movers.map(i=>`${U[i].old} <b style="color:${col(all[m.id][i].mean)}">${fmt1(all[m.id][i].mean)}</b>`).join(', ')}</p>`:'<p class="soft">도감에 이 움직임을 만드는 근육이 따로 적혀 있지 않아요.</p>')).join('')}
const fmt1=d=>(d>=0?'+':'−')+Math.abs(d).toFixed(1)+'%';
const IDS=['move','check','chain','plan'];function tab(){const k=location.hash.slice(1),m=byId[k],h=IDS.includes(k)?k:'move';IDS.forEach(i=>$(i).classList.toggle('on',i===h));document.querySelectorAll('nav a').forEach(a=>a.setAttribute('aria-current',a.hash==='#'+h));if(!m||!$('move').contains(document.activeElement))scrollTo(0,0);if(h==='move'&&V)V.size();if(m&&M&&m!==mv)pick(m,true);if(h==='check'&&M&&!$('vt').innerHTML)setTimeout(checks,30)}
addEventListener('hashchange',tab);tab();
(async()=>{try{const r=await fetch('model.json'),rd=r.body.getReader(),ch=[];let n=0;for(;;){const{done,value}=await rd.read();if(done)break;ch.push(value);n+=value.length;$('load').textContent=`${(n/1048576).toFixed(1)}MB 받음`}
 const m=JSON.parse(await new Blob(ch).text());M=new Model(m);U=Object.fromEntries(m.mus.map(u=>[u.id,u]));$('load').textContent='';try{V=new MuscleView.View($('stage'),M);V.onpick=id=>{focus=id;render()}}catch(e){console.error(e);$('load').textContent='이 기기에서는 3D 그림을 띄울 수 없어요. 숫자와 막대는 그대로 볼 수 있어요.'}
 const s=byId[location.hash.slice(1)]||LIST[0];if(V)V.look(...s.cam);pick(s,false);tab();window.READY=1}catch(e){console.error(e);$('head').textContent='모형을 불러오지 못했어요';$('load').textContent='새로고침해 주세요.'}})();
}

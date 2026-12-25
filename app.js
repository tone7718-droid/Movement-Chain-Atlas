{
const $=i=>document.getElementById(i),{Model,scapOf}=MuscleModel,{JOINTS,LIST,WHY,NOTE,PAIRS,FILES,region,flat,poseOf,maxOf,run,pre,verdict,mixed}=Movements,C=CONTENT,fmt=d=>(d>0?'+':d<0?'−':'')+Math.abs(d).toFixed(0)+'%',ESC=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const href=d=>d.startsWith('pubmed:')?'https://pubmed.ncbi.nlm.nih.gov/'+d.slice(7)+'/':'https://doi.org/'+d;
const JOSA=(w,a,b)=>w+((w.charCodeAt(w.length-1)-0xAC00)%28?a:b);
const JN=Object.fromEntries(JOINTS.map(j=>[j[0],j[1]])),byId=Object.fromEntries(LIST.map(m=>[m.id,m])),full=m=>`${JN[m.joint]} ${m.ko}`;
const FIRST=byId_('shoulder-flexion');let M,V,mv=FIRST,deg=mv.def,opt={},focus=null,cv={},tw=0,U={},MS={},cross={};
function byId_(i){return LIST.find(m=>m.id===i)}
const F1=(d,f=3)=>f<3?(Math.abs(d)<.05?'0%':(d>0?'+':'−')+Math.abs(d).toFixed(1)+'%'):Math.abs(d)<.5?'0%':fmt(d),col=(d,f=3)=>d>=f?'var(--long)':d<=-f?'var(--short)':'var(--soft)';
$('jo').innerHTML=JOINTS.map(j=>`<button data-j="${j[0]}">${j[1]}<span class="sub">${j[2]}</span></button>`).join('');
// 부위별 그림의 가운데와 거리
const VW={hip:{aim:[-.09,0,.80],d:2.05},knee:{aim:[-.09,.03,.56],d:2.1,fo:['T',.6]},ankle:{aim:[-.09,-.02,.21],d:1.4,fo:['A',1]},forearm:{aim:[-.25,0,.99],d:1.15,fo:['C',.5]},wrist:{aim:[-.28,-.03,.92],d:1.2,fo:['C',1]},neck:{aim:[0,.0,1.50],d:1.45},trunk:{aim:[0,0,1.22],d:2.25}};
$('views').innerHTML=[['앞',360],['오른쪽 옆',270],['뒤',180],['뒤 비스듬히',222]].map(v=>`<button data-az="${v[1]}">${v[0]}</button>`).join('');
// 근육이 어디에 붙는지에 따라, 어깨뼈가 움직여서 생긴 변화를 어떻게 말할지 정한다
const kind=u=>{const a=u.st[0].a,b=u.st[0].b;return a==='T'&&(b==='S'||b==='C')?'only':a==='T'||a==='C'?'part':a==='S'?'low':'none'};
function side(){document.querySelectorAll('[data-j]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.j===mv.joint));
 $('mv').innerHTML=LIST.filter(m=>m.joint===mv.joint).map(m=>`<button data-m="${m.id}" aria-pressed="${m===mv}">${m.ko}</button>`).join('');
 const mx=maxOf(mv,opt);
 $('ctl').innerHTML=`<label for="deg"><span>${full(mv)} <span class="soft">${mv.lay}</span></span><output id="od"></output><input type="range" id="deg" min="0" max="${mx}" value="${deg}"><small><span>0°${mv.start?' · '+mv.start:''}</span><span>${mx}°</span></small></label>`+(mv.joint==='shoulder'?`<div class="btns two" role="group" aria-label="어깨뼈"><button data-fix="0" aria-pressed="${!opt.fix}">어깨뼈도 함께</button><button data-fix="1" aria-pressed="${!!opt.fix}">위팔만</button></div>`:'')+(mv.aux||[]).map((g,i)=>`<div class="btns two" role="group" aria-label="함께 정하는 관절">${g.map((o,j)=>`<button data-ax="${i},${j}" aria-pressed="${((opt.ax||[])[i]||0)===j}">${o[0]}</button>`).join('')}</div>`).join('')}
const near=p=>{const s=M.scapAngles(M.pose(p)),a=[];if(p.elev>30&&p.follow&&!p.fix)a.push(`위쪽돌림 ${Math.round(s.up)}°`,`뒤쪽기울임 ${Math.round(s.tilt)}°`);return a};
function render(){
 const {p}=poseOf(mv,deg,opt),F=M.pose(p),R=run(M,mv,deg,opt),f0=flat(mv);if(V)V.update(F,R,focus,f0);
 const lo=R.filter(r=>r.mean>=f0),sh=R.filter(r=>r.mean<=-f0),f=focus&&R.find(r=>r.id===focus);
 $('head').textContent=`${full(mv)} ${deg}°`;
 $('sub').textContent=f?`${JOSA(U[focus].old,'은','는')} ${Math.abs(f.mean)<f0?(mixed(f,f0)?'갈래마다 달라요':'거의 그대로예요'):Math.abs(f.mean).toFixed(f0<3?1:0)+'% '+(f.mean>0?'길어졌어요':'짧아졌어요')}`:deg<1?'각도를 올려 보세요':`${lo.length}개가 길어지고 ${sh.length}개가 짧아져요`;
 $('od').textContent=deg+'°';$('deg').value=deg;
 const sc=mv.joint==='shoulder'?near(p):[],R0=mv.joint==='shoulder'&&!opt.fix?run(M,mv,deg,{fix:1}):null;
 const ck=mv.id+(opt.ax||''),X=mv.max?cross[ck]=cross[ck]||new Set(run(M,mv,maxOf(mv,opt),opt).filter(r=>Math.max(Math.abs(r.min),Math.abs(r.max))>.05).map(r=>r.id)):null,P0=pre(M,mv,opt);
 const act=document.activeElement&&document.activeElement.dataset.u,mxv=20*f0,pos=x=>50+Math.max(-1,Math.min(1,x/mxv))*50;
 const share=r=>{if(!R0||!sc.length&&mv.k!=='elev')return'';const k=kind(U[r.id]),d=r.mean-R0.find(x=>x.id===r.id).mean;if(k==='only')return Math.abs(r.mean)>=3?'모두 어깨뼈가 움직인 몫':'';if((k==='part'||k==='low'&&deg<=Movements.FIXMAX)&&Math.abs(d)>=3)return`위팔 ${F1(r.mean-d)}, 어깨뼈 ${F1(d)}`;return''};
 const bar=r=>{const m=U[r.id],a=pos(Math.min(0,r.mean)),b=pos(Math.max(0,r.mean)),t=[share(r),P0&&Math.abs(P0[r.id])>=f0&&(!X||X.has(r.id))?`시작부터 ${Math.abs(P0[r.id]).toFixed(f0<3?1:0)}% ${P0[r.id]>0?'긺':'짧음'}`:'',mixed(r,f0)?'갈래마다 방향이 달라요':''].filter(Boolean).join(' · ');
  return`<button class="bar" data-u="${r.id}" aria-expanded="${focus===r.id}" aria-pressed="${focus===r.id}"><span>${m.old}${t?`<span class="sub">${t}</span>`:''}</span><span class="tr"><i style="left:${a}%;width:${Math.max(.6,b-a)}%;background:${col(r.mean,f0)}"></i>${r.max-r.min>f0*.7?`<u style="left:${pos(r.min)}%;width:${pos(r.max)-pos(r.min)}%"></u>`:''}</span><b>${F1(r.mean,f0)}</b></button>`+(focus===r.id?open(r):'')};
 const box=(t,c,rs)=>`<h3 class="lh"><i style="background:${c}"></i>${t} <span class="soft">${rs.length}</span></h3>`+(rs.length?rs.map(bar).join(''):'<p class="soft sm" style="margin:0">없어요</p>');
 const fl=R.filter(r=>Math.abs(r.mean)<f0&&(!X||X.has(r.id))),fo=fl.some(r=>r.id===focus)||$('lists').querySelector('details')?.open;
 $('lists').innerHTML=(sc.length?`<p class="lay">어깨뼈가 ${sc.join(', ')}만큼 함께 움직인 자세예요.</p>`:opt.fix?'<p class="lay">어깨뼈를 멈춘 가상의 자세예요. 실제 팔은 이렇게 따로 움직이지 않아요.</p>':'')+(NOTE[mv.joint]?`<p class="lay">${NOTE[mv.joint]}</p>`:'')+
  box('길어지는 근육','var(--long)',lo.sort((a,b)=>b.mean-a.mean))+box('짧아지는 근육','var(--short)',sh.sort((a,b)=>a.mean-b.mean))+
  `<details${fo?' open':''}><summary>거의 그대로인 근육 ${fl.length}개</summary>${fl.map(bar).join('')}${X&&X.size<R.length?`<p class="soft sm">이 관절을 지나지 않는 등 관련이 적은 근육 ${R.length-X.size}개는 목록에서 뺐어요.</p>`:''}</details>`;
 if(act)document.querySelector(`[data-u="${act}"]`)?.focus({preventScroll:true})}
// 각도에 따른 변화 곡선
function curve(id){const mx=maxOf(mv,opt),k=[mv.id,opt.fix,opt.ax,id].join();if(!cv[k])cv[k]=Array.from({length:13},(_,i)=>{const d=mx*i/12;return[d,run(M,mv,d,opt,[id]).find(Boolean).mean]});return{pt:cv[k],mx}}
function open(r){const u=U[r.id],{pt,mx}=curve(r.id),W=320,H=112,f0=flat(mv),hi=Math.max(2*f0,...pt.map(p=>p[1])),lw=Math.min(-2*f0,...pt.map(p=>p[1])),x=d=>34+d/mx*(W-46),y=v=>10+(hi-v)/(hi-lw)*(H-34),mover=mv.movers.includes(r.id);
 return`<div class="open"><p class="soft">${u.ko}${mover?' · 도감에서 이 움직임을 만드는 근육':''}</p>
 <svg class="curve" viewBox="0 0 ${W} ${H}" role="img" aria-label="각도에 따른 길이 변화"><line x1="34" x2="${W-12}" y1="${y(0)}" y2="${y(0)}" stroke="var(--line)"/><polyline points="${pt.map(p=>x(p[0]).toFixed(1)+','+y(p[1]).toFixed(1)).join(' ')}" fill="none" stroke="${col(r.mean,f0)}" stroke-width="3" stroke-linejoin="round"/><circle cx="${x(deg)}" cy="${y(r.mean)}" r="5" fill="var(--ink)"/><text x="28" y="${y(0)+4}" text-anchor="end">0%</text><text x="34" y="${H-4}">0°</text><text x="${W-12}" y="${H-4}" text-anchor="end">${mx}°</text></svg>
 <p>${deg}°에서 약 ${Math.abs(r.mm).toFixed(0)}mm ${r.mm>=0?'길어졌어요':'짧아졌어요'}.${r.max-r.min>2*f0?` 갈래에 따라 ${F1(r.min,f0)}에서 ${F1(r.max,f0)}까지 달라요.`:''}</p>
 <p class="soft sm">그림의 노란 선이 계산에 쓴 길이에요. 길어진다고 힘을 안 쓰는 것은 아니에요. <a href="https://muscle-action-atlas.vercel.app/#${u.atlas||C.atlas[r.id]}">도감에서 작용 보기</a></p></div>`}
let raf=0;const later=()=>{if(!raf)raf=requestAnimationFrame(()=>{raf=0;render()})};
// 움직임 고르기: 0°에서 기본 각도까지 움직여 보여 준다
// 함께 정한 다른 관절 때문에 자리가 옮겨지면 카메라도 따라간다
function aimAt(){if(!V)return;const w=VW[mv.joint];if(!w){V.vw=null;return}let aim=mv.aim||w.aim;if(w.fo){const[k,t]=w.fo,f=M.pose(poseOf(mv,0,opt).a)[k];aim=aim.map((x,i)=>x+(f.o[i]-f.c[i])*t)}V.vw={aim,d:w.d}}
async function pick(m,anim){mv=m;opt={ax:(m.aux||[]).map(()=>0)};focus=null;const t=++tw,r=region(m);side();
 if(!MS[r]){$('head').textContent=full(m);$('sub').textContent='모형을 불러오는 중이에요';$('lists').innerHTML='';try{await load(r)}catch(e){console.error(e);if(t===tw){$('sub').textContent='모형을 불러오지 못했어요. 새로고침해 주세요.';$('load').textContent=''}return}if(t!==tw)return}
 if(M!==MS[r]){M=MS[r];U=Object.fromEntries(M.m.mus.map(u=>[u.id,u]));if(V)V.use(M)}
 aimAt();
 const to=m.def,still=!anim||matchMedia('(prefers-reduced-motion:reduce)').matches,a0=V?V.az:0,z0=V?V.zoom:1,da=((m.cam[0]-a0+540)%360)-180,t0=performance.now();deg=still?to:0;side();
 const step=n=>{if(t!==tw)return;const k=still?1:Math.max(0,Math.min(1,(n-t0)/1100)),e=(1-Math.cos(Math.PI*k))/2;deg=Math.round(to*e);if(V){V.az=a0+da*Math.min(1,e*1.6);V.pol=m.cam[1];V.zoom=z0+((m.cam[2]||1)-z0)*e}render();if(k<1)requestAnimationFrame(step)};step(t0)}
document.addEventListener('input',e=>{if(e.target.id==='deg'&&M){tw++;deg=+e.target.value;later()}});
document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const d=b.dataset;
 if(d.j){const m=LIST.find(x=>x.joint===d.j);location.hash=m.id}
 else if(d.m){if(location.hash==='#'+d.m)pick(byId[d.m],true);else location.hash=d.m}
 else if(d.fix||d.ax){if(M!==MS[region(mv)])return;tw++;if(d.fix)opt={fix:d.fix==='1'?1:0};else{const[i,j]=d.ax.split(',').map(Number),ax=[...opt.ax];ax[i]=j;opt={ax}}deg=Math.min(deg,maxOf(mv,opt));side();aimAt();render();document.querySelector(d.fix?`[data-fix="${d.fix}"]`:`[data-ax="${d.ax}"]`).focus()}
 else if(d.az){V&&V.look(+d.az)}
 else if(d.u&&M){focus=focus===d.u?null:d.u;render()}});
// 글 화면
const G={강함:0,'논문 값을 씀':0,'방향만 비교함':1,같음:0,맞음:0,'대체로 같음':1,'방향은 같음, 크기는 작음':1,'굴곡은 맞음, 외회전은 확인 못 함':1,중간:1,일부:1,엇갈림:1,'갈래마다 다름':1,'변화 작음':1,'길어짐':2,'짧아짐':0,'계산됨, 판정 전':1,'판정 완료':0,'예정':3,당장만:1,약함:2,다름:2,없음:2,모름:3,'해당 없음':3},gc=x=>`<span class="g${G[x]??3}">${x}</span>`;
$('ch').innerHTML=C.chain.map(c=>`<div class="row"><div><h4>${c.n}</h4><p class="soft">${c.m}</p><p class="soft sm">${c.k}</p><dl class="gr"><dt>이어져 있나</dt><dd>${gc(c.g[0])}</dd><dt>힘이 전해지나</dt><dd>${gc(c.g[1])}</dd><dt>치료·운동 효과</dt><dd>${gc(c.g[2])}</dd></dl></div><div><p class="say">"${c.lay}"</p><p>${c.pro}</p><p class="sm">${c.r.map(r=>`<a href="${href(r[1])}">${r[0]}</a>`).join(', ')}</p></div></div>`).join('');
$('lit').innerHTML=C.lit.map(l=>`<div class="row"><div><h4>${l[0]}</h4><p style="font-weight:700">${gc(l[1])}</p></div><p>${l[2]} <a href="${href(l[4])}">${l[3]}</a></p></div>`).join('');
$('pl').innerHTML=C.plan.map(p=>`<li><b>${p[0]}</b><p>${p[1]} <span class="soft">${p[2]}</span></p></li>`).join('');
$('rp').innerHTML=C.repo.map(p=>`<div class="row"><h4>${p[0]}</h4><div><p>${p[1]}</p><p class="soft">${p[2]}</p></div></div>`).join('');
const row=(a,b)=>`<div class="row"><div>${a}</div><div>${b}</div></div>`,ST={draft:'계산됨, 판정 전',done:'판정 완료'};
$('cnt').textContent=`판정 완료 ${LIST.filter(m=>m.state==='done').length}개, 계산됨 ${LIST.filter(m=>m.state==='draft').length}개. 이름을 누르면 그 움직임이 열려요.`;
$('pg').innerHTML=JOINTS.map(j=>row(`<h4>${j[1]}</h4><p style="font-weight:700">${gc('계산됨, 판정 전')}</p>`,`<p>${LIST.filter(m=>m.joint===j[0]).map(m=>`<a class="tag" href="#${m.id}">${m.ko}${m.state==='done'?' ✓':''}</a>`).join('')}</p>`)).join('')+C.next.map(n=>row(`<h4>${n[0]}</h4><p style="font-weight:700">${gc(n[3]||'아직 뺌')}</p>`,`<p>${n[1]}</p><p class="soft">${n[2]}</p>`)).join('');
let ckd=false;async function checks(){if(ckd)return;ckd=true;$('vh').textContent='모든 부위를 계산하는 중이에요';
 try{for(const r of Object.keys(FILES))if(!MS[r])await load(r)}catch(e){console.error(e);ckd=false;$('vh').textContent='모형을 불러오지 못했어요. 새로고침해 주세요.';return}
 const VN={ok:'짧아짐',small:'변화 작음',mix:'갈래마다 다름',opp:'길어짐'},all={},bad=[],ct={},nm=m=>Object.fromEntries(MS[region(m)].m.mus.map(u=>[u.id,u.old]));let n=0,ok=0;
 for(const m of LIST){const R=run(MS[region(m)],m,m.def),N=nm(m),f=flat(m),by=all[m.id]=Object.fromEntries(R.map(r=>[r.id,r])),c=ct[m.joint]=ct[m.joint]||[0,0];m.movers.forEach(i=>{n++;c[0]++;const v=verdict(by[i],f);if(v==='ok'){ok++;c[1]++}else bad.push([m,i,by[i],v,N[i],f])});await new Promise(r=>setTimeout(r))}
 $('vh').textContent=`주동근 ${n}개 가운데 ${ok}개가 움직임대로 짧아져요. ${bad.length}개는 판정이 필요해요`;$('load').textContent='';
 $('jt').innerHTML=JOINTS.map(j=>`<div class="ct"><b>${j[1]}</b><span>${ct[j[0]][0]}개 중 ${ct[j[0]][1]}개</span></div>`).join('');
 $('mis').innerHTML=bad.map(([m,i,r,v,o,f])=>row(`<h4>${full(m)} ${m.def}° · ${o}</h4><p class="big" style="color:${col(r.mean,f)};margin-top:8px">${fmt1(r.mean)}</p><p style="font-weight:700">${gc(VN[v])}</p>`,`<p>도감에는 이 움직임을 만드는 근육이라 짧아져야 해요.${r.max-r.min>.1?` 갈래마다 ${fmt1(r.min)}에서 ${fmt1(r.max)}예요.`:''}</p><p>${WHY[m.id+'/'+i]?WHY[m.id+'/'+i]+' (추정일 수 있음)':''}</p><p><a href="#${m.id}">움직임 열기</a></p>`)).join('');
 $('pair').innerHTML=PAIRS.flatMap(([a,b])=>{const f=flat(byId[a]),N=nm(byId[a]);return Object.keys(N).filter(i=>{const x=all[a][i].mean,y=all[b][i].mean;return Math.abs(x)>=f&&Math.abs(y)>=f&&x*y>0}).map(i=>row(`<h4>${N[i]}</h4>`,`<p>${full(byId[a])} ${fmt1(all[a][i].mean)}, ${full(byId[b])} ${fmt1(all[b][i].mean)}</p>`))}).join('')||row('<h4>없어요</h4>','');
 $('vt').innerHTML=LIST.map(m=>{const N=nm(m),f=flat(m);return row(`<h4><a href="#${m.id}">${full(m)}</a></h4><p class="soft">${m.def}°</p>`,m.movers.length?`<p>${m.movers.map(i=>`${N[i]} <b style="color:${col(all[m.id][i].mean,f)}">${fmt1(all[m.id][i].mean)}</b>`).join(', ')}</p>`:`<p class="soft">${/왼쪽 측굴/.test(m.ko)?'왼쪽 근육이 만드는 움직임이라, 화면의 오른쪽 근육은 길어지는 쪽이에요.':'도감에 이 움직임을 만드는 근육이 따로 적혀 있지 않아요.'}</p>`)}).join('')}
const fmt1=d=>(d>=0?'+':'−')+Math.abs(d).toFixed(1)+'%';
const IDS=['move','check','chain','plan'];function tab(){const k=location.hash.slice(1),m=byId[k],h=IDS.includes(k)?k:'move';IDS.forEach(i=>$(i).classList.toggle('on',i===h));document.querySelectorAll('nav a').forEach(a=>a.setAttribute('aria-current',a.hash==='#'+h));if(!m||!$('move').contains(document.activeElement))scrollTo(0,0);if(h==='move'&&V)V.size();if(m&&window.READY&&m!==mv)pick(m,true);if(h==='check'&&window.READY)setTimeout(checks,30)}
addEventListener('hashchange',tab);tab();
const wait={};function load(k){return wait[k]=wait[k]||(async()=>{const r=await fetch(FILES[k]);if(!r.ok)throw Error(r.status);const rd=r.body.getReader(),ch=[];let n=0;for(;;){const{done,value}=await rd.read();if(done)break;ch.push(value);n+=value.length;$('load').textContent=`${(n/1048576).toFixed(1)}MB 받음`}
 const m=JSON.parse(await new Blob(ch).text());MS[k]=new(k==='arm'?Model:ChainModel)(m);$('load').textContent=noGL})().catch(e=>{delete wait[k];throw e})}
let noGL='';
(async()=>{try{V=new MuscleView.View($('stage'));V.onpick=id=>{focus=id;render()}}catch(e){console.error(e);V=null;noGL='이 기기에서는 3D 그림을 띄울 수 없어요. 숫자와 막대는 그대로 볼 수 있어요.'}
 const s=byId[location.hash.slice(1)]||FIRST;if(V)V.look(...s.cam);await pick(s,false);window.READY=1;const h=byId[location.hash.slice(1)];if(h&&h!==mv)pick(h,true);tab()})();
}

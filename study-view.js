/* 임상 추론 화면. 자료는 study.js. 노트와 기록은 이 브라우저에만 저장한다(서버로 보내지 않는다). */
(function(G){
const S=G.STUDY,MM=G.MuscleModel,$=i=>document.getElementById(i),E=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const VC={지지:0,일부:1,엇갈림:1,반대:2,'못 찾음':3,'해당 없음':3,아직:3},vd=x=>`<span class="g${VC[x]??3}">${x}</span>`;
const refs=a=>(a||[]).map(k=>S.ref[k]).map(r=>`<a href="https://doi.org/${encodeURI(r[1])}">${r[0]}</a>`).join(', ');
// ── 저장 ──
const KEY='mca-notes-v2';
let version=null, unreadable=false;
function readNotes(){
 try{
  version=localStorage.getItem(KEY);
  const data=version===null?{
   own:JSON.parse(localStorage.getItem('mca-own')||'[]'),
   log:JSON.parse(localStorage.getItem('mca-log')||'[]')
  }:JSON.parse(version);
  if(!Array.isArray(data.own)||!Array.isArray(data.log))throw Error('형식 오류');
  return data
 }catch{unreadable=true;return {own:[],log:[]}}
}
let {own,log}=readNotes(),cur=S.cases[0].id,M=null,ans={},P={tilt:0,ax:0,lift:0,up:0,view:'side'},Q={e:120,el:0},order={};
const all=()=>[...S.cases,...own],C=()=>all().find(c=>c.id===cur)||S.cases[0];
/* ── 견갑골 실험: 엔진의 올림·상방회전 자세에, 고른 점을 지나는 순수한 앞뒤 기울임을 더한다. 축의 방향은 어깨뼈 가시뿌리에서 봉우리빗장관절로 가는 선이다(Ludewig 2011이 쓴 축). 몸의 좌우축으로 돌리면 상각이 8mm 내려가는 것처럼 나와서 쓰지 않는다.
   견갑거근과 상부 승모근은 뼈를 감지 않으므로 이는곳에서 닿는곳까지의 직선으로 잰다. 갈비뼈에 닿는지는 보지 않는다. */
const AX=[['봉우리빗장관절',J=>J.ac],['어깨뼈 위쪽 가운데',J=>[J.ac[0],.061,J.ac[2]]],['상각 뒤쪽',J=>[J.ac[0],.1,J.ac[2]]]];
function scap(M,p){const{at,qv,qft,sub,add,len}=MM,J=M.J,F=M.pose({...MM.NEUTRAL,lift:p.lift||0,up:p.up||0}),a=-(p.tilt||0)*Math.PI/360,u=MM.unit(sub(M.m.scap.lm[0],J.ac)),sn=Math.sin(a),q=[u[0]*sn,u[1]*sn,u[2]*sn,Math.cos(a)],c=AX[p.ax||0][1](J);
 const s=x=>at(F.S,add(qv(q,sub(x,c)),c)),ac=s(J.ac),cq=qft(sub(J.ac,J.sc),sub(ac,J.sc)),cl=x=>add(qv(cq,sub(x,J.sc)),J.sc),mv=(f,x)=>f==='S'?s(x):f==='C'?cl(x):x;
 const mus=id=>{const st=M.m.mus.find(m=>m.id===id).st.map(t=>{const A=t.p[0],B=t.p[t.p.length-1],b=mv(t.b,B);return{A,B,b,d:(len(sub(b,A))/len(sub(B,A))-1)*100}});return{st,d:st.reduce((t,x)=>t+x.d,0)/st.length}};
 const lev=mus('lev'),tu=mus('trap_u'),sa=lev.st[0];return{lev,tu,s,cl,c:at(F.S,c),ac,sa:{from:sa.B,to:sa.b,down:(sa.B[2]-sa.b[2])*1000,back:(sa.b[1]-sa.B[1])*1000},acUp:(ac[2]-J.ac[2])*1000}}
const flex=(M,e,el)=>Object.fromEntries(M.lengths({...MM.NEUTRAL,elev:e,elbow:el},['lat','tri_o','pmin']).filter(Boolean).map(r=>[r.id,r.mean]));
const pc=d=>Math.abs(d)<.5?'0%':(d>0?'+':'−')+Math.abs(d).toFixed(0)+'%',col=d=>d>=1?'var(--long)':d<=-1?'var(--short)':'var(--soft)',word=d=>d>=1?'길어짐':d<=-1?'짧아짐':'거의 그대로';
const bar=(n,d,mx)=>`<div class="bar"><span>${n}<span class="sub">${word(d)}</span></span><span class="tr"><i style="left:${50+Math.min(0,Math.max(-1,d/mx))*50}%;width:${Math.max(.6,Math.min(1,Math.abs(d)/mx)*50)}%;background:${col(d)}"></i></span><b>${pc(d)}</b></div>`;
const B64=b=>{const s=atob(b),u=new Uint8Array(s.length);for(let i=0;i<s.length;i++)u[i]=s.charCodeAt(i);return u};
let mesh=null;const meshes=()=>mesh=mesh||M.m.bone.filter(b=>'TSCH'.includes(b.fr)).map(b=>{const q=new Uint16Array(B64(b.mesh.v).buffer),v=[];for(let i=0;i<q.length;i+=3)v.push([0,1,2].map(j=>q[i+j]*b.mesh.s+b.mesh.o[j]));return{fr:b.fr,v,f:new Uint16Array(B64(b.mesh.f).buffer)}});
let bg={};
function draw(){const cv=$('sc');if(!cv||!M)return;const w=cv.clientWidth,h=cv.clientHeight,r=Math.min(2,devicePixelRatio||1);if(!w)return;if(cv.width!==Math.round(w*r)||cv.height!==Math.round(h*r)){cv.width=Math.round(w*r);cv.height=Math.round(h*r);bg={}}
 const x=cv.getContext('2d'),side=P.view==='side',R=scap(M,P),mid=side?[-.03,1.405]:[.1,1.405],k=Math.min(w/.36,h/.38)*r,pr=p=>[cv.width/2+((side?-p[1]:-p[0])-mid[0])*k,cv.height/2-(p[2]-mid[1])*k];
 const fill=(x,b,mv,c)=>{const v=b.v.map(p=>pr(mv(p)));x.fillStyle=c;x.beginPath();for(let i=0;i<b.f.length;i+=3){let a=v[b.f[i]],q=v[b.f[i+1]],s=v[b.f[i+2]];if((q[0]-a[0])*(s[1]-a[1])-(q[1]-a[1])*(s[0]-a[0])<0)[q,s]=[s,q];x.moveTo(...a);x.lineTo(...q);x.lineTo(...s);x.closePath()}x.fill()};
 const id=x=>x;if(!bg[P.view]){const o=document.createElement('canvas');o.width=cv.width;o.height=cv.height;meshes().filter(b=>b.fr==='T'&&(side||1)).forEach(b=>fill(o.getContext('2d'),b,id,'#35575c'));bg[P.view]=o}
 x.clearRect(0,0,cv.width,cv.height);x.drawImage(bg[P.view],0,0);
 meshes().forEach(b=>{if(b.fr==='S')fill(x,b,id,'#e9dfc922')});meshes().forEach(b=>{if(b.fr==='C')fill(x,b,R.cl,'#b9ae97')});meshes().forEach(b=>{if(b.fr==='S')fill(x,b,R.s,'#e9dfc9')});
 const css=v=>getComputedStyle(document.documentElement).getPropertyValue(v.slice(4,-1)),ln=(m,lw)=>m.st.forEach(t=>{x.strokeStyle=css(col(m.d));x.lineWidth=lw*r;x.lineCap='round';x.beginPath();x.moveTo(...pr(t.A));x.lineTo(...pr(t.b));x.stroke()});ln(R.tu,3);ln(R.lev,5);
 const dot=(p,c,s,ring)=>{x.beginPath();x.arc(...pr(p),s*r,0,7);if(ring){x.strokeStyle=c;x.lineWidth=2.5*r;x.stroke()}else{x.fillStyle=c;x.fill()}};dot(R.c,'#ffc933',7,1);dot(R.c,'#ffc933',2);dot(R.sa.from,'#f3f1e8',6,1);dot(R.sa.to,'#f3f1e8',5);
 x.font=`650 ${13*r}px "Pretendard Variable",Pretendard,sans-serif`;const lab=(t,p,dx,dy,c)=>{const q=pr(p);x.lineWidth=4*r;x.strokeStyle='#0a1c1f';x.strokeText(t,q[0]+dx*r,q[1]+dy*r);x.fillStyle=c;x.fillText(t,q[0]+dx*r,q[1]+dy*r)};
 lab('상각',R.sa.to,-40,-8,'#f3f1e8');lab('축',R.c,12,-10,'#ffc933');
 $('sr').innerHTML=bar('견갑거근',R.lev.d,20)+bar('상부 승모근',R.tu.d,20)+`<p class="soft sm" role="status">상각은 ${mm(R.sa.down,'아래','위')}, ${mm(R.sa.back,'뒤','앞')}로 움직였고 봉우리는 ${Math.abs(R.acUp)<1?'제자리예요':mm(-R.acUp,'아래','위')+'로 움직였어요'}.</p>`}
const mm=(v,a,b)=>`${v>=0?a:b}로 ${Math.abs(v).toFixed(0)}mm`.replace('로 ',' ');
const rng=(k,l,lo,hi,u='°')=>`<label for="s-${k}"><span>${l}</span><output id="o-${k}">${P[k]}${u}</output><input type="range" id="s-${k}" data-s="${k}" min="${lo}" max="${hi}" value="${P[k]}"></label>`;
const PRE=[['순수 후방경사',{tilt:10,ax:0,lift:0,up:0}],['올려 받치기',{tilt:0,ax:0,lift:15,up:0}],['올리며 후방경사',{tilt:10,ax:0,lift:15,up:0}],['상각 뒤를 축으로',{tilt:10,ax:2,lift:0,up:0}],['처음으로',{tilt:0,ax:0,lift:0,up:0}]];
const LAB={
scap:()=>`<h3>견갑골을 직접 움직여 보기</h3><p class="soft">노란 원이 회전축, 흰 점이 상각이에요. 흐린 뼈와 빈 원은 움직이기 전 자리예요.</p>
<div class="lab"><div><canvas id="sc" role="img" aria-label="견갑골, 견갑거근, 상부 승모근의 옆모습이나 뒷모습"></canvas><div class="seg"><button data-v="side" aria-pressed="${P.view==='side'}">옆에서</button><button data-v="back" aria-pressed="${P.view==='back'}">뒤에서</button></div></div>
<div><div class="btns">${PRE.map((p,i)=>`<button data-p="${i}">${p[0]}</button>`).join('')}</div><div class="ctl" style="margin-top:12px">${rng('tilt','뒤로 기울임(음수는 앞으로)',-15,15)}${rng('lift','어깨뼈 올림',-12,25)}${rng('up','상방회전',0,30)}</div>
<p class="soft sm" id="axl" style="margin:0">기울임의 회전축</p><div class="btns two" role="group" aria-labelledby="axl">${AX.map((a,i)=>`<button data-a="${i}" aria-pressed="${P.ax===i}">${a[0]}</button>`).join('')}</div><div id="sr" style="margin-top:12px"></div></div></div>
<p class="soft sm">기울임은 어깨뼈 가시뿌리와 봉우리빗장관절을 잇는 선을 축으로 돌리고, 갈비뼈에 닿는지는 보지 않아요. 사람에서 축이 어디인지는 이 모형이 정해 주지 않아요. 가슴우리에 대한 기울임은 거의 봉우리빗장관절에서 일어난다는 설명(<a href="https://doi.org/10.1016/j.math.2010.08.004">Ludewig 2011</a>)을 따라 첫 축을 기본으로 두었어요. 길이는 긴장이나 근활성이 아니에요. <a href="#scapula-posterior-tilt">3D로 보기</a>에서는 견갑거근이 더 길어지는데(6°에서 7%), 갈비뼈를 피하느라 어깨뼈가 안쪽으로 9° 함께 돌기 때문이에요.</p>`,
flex:()=>`<h3>팔을 들며 길이 견주기</h3><div class="lab one"><div class="ctl"><label for="s-e"><span>견관절 굴곡</span><output id="o-e">${Q.e}°</output><input type="range" id="s-e" data-f="e" min="0" max="150" value="${Q.e}"></label></div><div class="btns two" role="group" aria-label="팔꿈치"><button data-el="0" aria-pressed="${!Q.el}">팔꿈치 펴고</button><button data-el="120" aria-pressed="${!!Q.el}">팔꿈치 120° 굽히고</button></div><div id="fr"></div></div><p class="soft sm">견갑골도 정해진 비율로 함께 움직인 자세예요. 많이 길어진다고 그 근육이 막는다는 뜻은 아니에요. <a href="#shoulder-flexion">3D로 보기</a></p>`};
function lab(){if(!M)return;if($('sr'))draw();if($('fr')){const f=flex(M,Q.e,Q.el);$('fr').innerHTML=bar('광배근',f.lat,60)+bar('삼두근 장두',f.tri_o,60)+bar('소흉근',f.pmin,60)}}
// ── 기록 ──
function stats(c){const L=log.filter(r=>r.c===c.id);if(!L.length)return'<p class="soft" style="margin:0">아직 기록이 없어요. 기준값과 비교할 조건을 하나 이상 적으면 여기에 모여요.</p>';
 return`<div class="tb"><table><thead><tr><th>조건</th><th>기준과의 평균 차이</th><th>나아진 횟수</th></tr></thead><tbody>${c.cond.slice(1).map((n,i)=>{const d=L.filter(r=>r.x[i+1]!=null).map(r=>r.x[i+1]-r.x[0]);if(!d.length)return`<tr><td>${E(n)}</td><td class="soft">없음</td><td class="soft">없음</td></tr>`;const m=d.reduce((a,b)=>a+b,0)/d.length;return`<tr><td>${E(n)}</td><td>${m>0?'+':m<0?'−':''}${Math.abs(m).toFixed(1)}</td><td>${d.filter(v=>c.up?v>0:v<0).length} / ${d.length}</td></tr>`}).join('')}</tbody></table></div>
<p class="soft sm">${L.length}번 기록했어요. 결과를 아는 사람이 직접 잰 값이라 기대가 섞일 수 있어요. 적은 수로는 가설을 세울 수는 있어도 증명할 수는 없어요.</p>
<details><summary>기록 하나씩 보기</summary>${L.slice().reverse().map(r=>`<div class="rec"><span>${E(r.d)} ${E(r.s)} ${r.x.map((v,i)=>v==null?'':`${E(c.cond[i])} ${v}`).filter(Boolean).join(', ')}${r.n?' · '+E(r.n):''}</span><button data-del="${r.i}">지우기</button></div>`).join('')}</details>`}
const form=c=>`<form id="lf" class="lf"><fieldset><legend>쪽</legend><div class="btns">${['오른쪽','왼쪽'].map((s,i)=>`<label class="chk"><input type="radio" name="s" value="${s}" ${i?'':'checked'}>${s}</label>`).join('')}</div></fieldset>${(order[c.id]||c.cond.map((_,i)=>i)).map(i=>`<label>${E(c.cond[i])}${i?'':' (기준)'}<input name="x${i}" type="number" step="any" inputmode="decimal" ${i?'':'required'}></label>`).join('')}<label class="wide">메모<input name="n" maxlength="200" placeholder="이름, 연락처, 등록번호는 적지 마세요"></label><div class="btns wide"><button class="go">기록 저장</button><button type="button" data-mix>순서 섞기</button></div><p class="soft sm wide" id="lm" role="status"></p></form>`;
// ── 화면: 원리(첫 화면) → 원리 하나 → 사례. 개인 경험은 "내 노트"에만 둔다 ──
const PR=Object.fromEntries(S.principles.map(p=>[p.id,p])),ready=c=>c.cond.length>1,chip=k=>`<a class="tag" href="#study/${k}">${PR[k].t}</a>`;
const CHK=['여러 환자에게서 되풀이됐다','다른 설명을 하나 이상 검사로 걸러냈다','지금 있는 사례보다 원리를 더 잘 보여 준다'];
const top=(on)=>`<div class="sn"><a href="#study" ${on==='home'?'aria-current="page"':''}>원리</a><a href="#study/notes" ${on==='notes'?'aria-current="page"':''}>내 노트${own.length?' '+own.length:''}</a></div>`;
const foot=`<p class="soft sm" style="margin-top:48px">배우고 가설을 세우기 위한 화면이에요. 문헌은 PubMed 초록까지만 읽은 초안이에요. 진단이나 치료 판단의 근거로 쓰지 마세요. 3D 모형: <a href="https://github.com/Z-Anatomy/Models-of-human-anatomy">Z-Anatomy</a>를 단순하게 바꿔 썼어요(<a href="https://creativecommons.org/licenses/by-sa/4.0/deed.ko">CC BY-SA 4.0</a>, BodyParts3D © DBCLS 바탕).</p>`;
const home=()=>`<h2>원리 여섯 개로 움직임을 읽어요</h2><p>경험은 끝없이 늘지만 뒤에 있는 원리는 몇 개로 묶여요. 원리를 먼저 익히고 사례로 확인하세요.</p>
<div class="pr">${S.principles.map(p=>{const c=S.cases.filter(c=>c.p[0]===p.id);return`<a href="#study/${p.id}"><b>${p.t}</b><span>${p.d}</span><small>${c.length?'사례: '+c.map(c=>c.t).join(', '):'아직 고른 사례가 없어요'}</small></a>`}).join('')}</div>
<h3>새 관찰을 만났을 때</h3><ol class="st"><li>눈으로 보거나 잰 것만 적어요. 이유는 아직 붙이지 않아요.</li><li>설명할 수 있는 원리를 두 개 이상 골라요. 하나뿐이면 틀렸을 때 알아차리기 어려워요.</li><li>원리마다 결과가 달라지는 검사를 하나 정해요.</li></ol><p><a href="#study/notes">내 노트에 적기</a></p>
<p class="soft sm">이 분류는 공부하려고 이 사이트가 정한 틀이에요. 학계의 공인 분류가 아니고, 서로 겹치거나 빠진 것이 있을 수 있어요.</p>`;
const caseRow=c=>`<a class="cr" href="#study/${c.id}"><b>${E(c.t)}</b><span>${E(c.see)}</span></a>`;
function principle(p){const main=S.cases.filter(c=>c.p[0]===p.id),sub=S.cases.filter(c=>c.p.indexOf(p.id)>0),n=own.filter(c=>c.p===p.id).length;
 return`<h2>${p.t}</h2><p class="say">${p.d}</p><div class="rows" style="margin-top:20px"><div class="row"><h4>어떻게 작동하나</h4><p>${p.how}</p></div><div class="row"><h4>언제 틀리나</h4><p>${p.wrong}</p></div><div class="row"><h4>어떻게 가려내나</h4><p>${p.ask}</p></div></div>
${p.r.length?`<p class="soft sm" style="margin-top:12px">근거: ${refs(p.r)}</p>`:'<p class="soft sm" style="margin-top:12px">숫자는 이 모형의 계산값이에요. 문헌은 아직 붙이지 않았어요.</p>'}${p.go.length?`<p>${p.go.map(g=>`<a class="tag" href="#${g[1]}">${g[0]}</a>`).join('')}</p>`:''}
<h3>대표 사례</h3>${main.length?`<div class="crs">${main.map(caseRow).join('')}</div>`:'<p class="soft">아직 없어요. 이 원리가 아니면 설명하기 어려운 관찰을 찾으면 여기에 둬요.</p>'}
${sub.length?`<h3>다른 설명으로 겨루는 사례</h3><div class="crs">${sub.map(caseRow).join('')}</div>`:''}
${p.theory?`<h3>근막경선, 근육 슬링, 운동 사슬은 서로 다른 주장이에요</h3><div class="rows">${S.theory.map(t=>`<div class="row"><div><h4>${t[0]}</h4><p>${t[1]}</p><p class="soft sm">전하는 것: ${t[2]}</p></div><div><p>${t[3]}</p><p><b>흔한 비약:</b> ${t[4]}</p><p class="sm">${refs(t[5])}</p></div></div>`).join('')}</div>`:''}
${n?`<p style="margin-top:24px"><a href="#study/notes">이 원리에 넣은 내 노트 ${n}개</a></p>`:''}`}
const grades=c=>`<h3>근거가 어디까지 있나</h3><p class="soft">관찰이 맞는 것, 설명이 맞는 것, 근거가 있는 것은 서로 달라요. 뒤로 갈수록 확인하기 어려워요.</p>${c.own?`<div class="lf">${S.rungs.map((r,i)=>`<label>${r[0]}: ${r[1]}<select data-r="${i}">${Object.keys(VC).map(v=>`<option ${v===c.v[i]?'selected':''}>${v}</option>`).join('')}</select></label>`).join('')}</div>`:`<dl class="rg">${S.rungs.map((r,i)=>`<div><dt>${r[0]} ${vd(c.v[i])}</dt><dd>${r[1]}</dd></div>`).join('')}</dl><p class="soft sm">"못 찾음"은 PubMed에서 이번에 찾지 못했다는 뜻이에요. 틀렸다는 뜻이 아니에요.</p>`}`;
const test=c=>`<h3>진료실에서 가려내기</h3><ol class="st">${c.test.map(t=>`<li>${E(t)}</li>`).join('')}</ol>${c.stop?`<p class="stop">${c.stop}</p>`:''}<h3>내 기록</h3><p class="soft">${E(c.unit)}. ${c.up?'클수록':'작을수록'} 좋아진 것으로 세요. 이 브라우저에만 저장돼요.</p>${stats(c)}${form(c)}`;
function detail(c){const a=ans[c.id];
 return`<h2>${E(c.t)}</h2><p>겨루는 원리: ${c.p.map(chip).join('')}</p><div class="two2"><div class="card"><p class="soft sm">관찰</p><p class="say">${E(c.see)}</p></div><div class="card"><p class="soft sm">흔한 설명</p><p class="say">${E(c.why)}</p></div></div>
<div class="card ask"><p class="soft sm">먼저 예측하기</p><p class="say">${c.q[0]}</p><div class="btns">${c.q[1].map((o,i)=>`<button data-q="${i}" aria-pressed="${a===i}">${o}</button>`).join('')}</div>${a==null?'':`<p role="status"><b class="g${a===c.q[2]?0:2}">${a===c.q[2]?'맞아요.':`답은 "${c.q[1][c.q[2]]}"예요.`}</b> ${c.q[3]}</p>`}</div>
<h3>지금 말할 수 있는 만큼</h3>${a==null?'<p class="soft">위의 예측을 먼저 골라 보세요. 고르면 결론이 열려요.</p>':`<p class="say">${c.say}</p>`}
${c.lab?LAB[c.lab]():`<h3>모형으로 볼 수 있나</h3><p>${c.no}</p>`}
<h3>설명을 고리로 나누면</h3><p class="soft">고리 하나가 끊기면, 관찰이 맞아도 설명은 틀릴 수 있어요.</p><div class="rows">${c.links.map(l=>`<div class="row"><div><h4>${l[0]}</h4><p style="font-weight:700">${vd(l[1])}</p></div><p>${l[2]} ${refs(l[3])}</p></div>`).join('')}</div>${grades(c)}
<h3>같은 관찰을 낳을 다른 설명</h3><div class="rows">${c.alt.map(l=>`<div class="row"><div><h4>${l[0]}</h4>${l[3]?`<p class="soft sm">${PR[l[3]].t}</p>`:''}</div><div><p>${l[1]}</p><p><b>이 설명이 맞다면:</b> ${l[2]}</p></div></div>`).join('')}</div>${c.ref2?`<p class="soft sm">근거: ${refs(c.ref2)}</p>`:''}${test(c)}`}
// ── 내 노트 ──
const psel=(v,at)=>`<select ${at}><option value="">아직 모름</option>${S.principles.map(p=>`<option value="${p.id}" ${p.id===v?'selected':''}>${p.t}</option>`).join('')}</select>`;
function notes(){const g=[...S.principles.map(p=>[p.id,p.t]),['','아직 모름']].map(([k,t])=>[t,own.filter(c=>(c.p||'')===k)]).filter(x=>x[1].length),un=own.filter(c=>!c.p).length;
 return`<h2>내 노트</h2><p>떠오르는 경험을 정리하지 말고 한 줄로 적으세요. 이 브라우저에만 저장되고, 사이트를 보는 다른 사람에게는 보이지 않아요.</p>
<form id="qf" class="lf"><label class="wide">이럴 때 이렇게 하니 이렇게 되더라<textarea name="see" required maxlength="400" placeholder="환자 이름, 연락처, 등록번호는 적지 마세요"></textarea></label><label class="wide">가까운 원리${psel('','name="p"')}</label><div class="btns wide"><button class="go">노트 저장</button></div><p class="soft sm wide" id="nm" role="status"></p></form>
${own.length||unreadable?'':'<p class="soft">아직 노트가 없어요.</p>'}${un>=3&&un*2>=own.length?`<p class="stop">노트 ${own.length}개 가운데 ${un}개가 어느 원리에도 들어가지 않았어요. 노트가 아니라 원리 분류를 고칠 때일 수 있어요.</p>`:''}
${g.map(([t,L])=>`<h3>${t} <span class="soft">${L.length}</span></h3><div class="crs">${L.map(c=>`<a class="cr" href="#study/${E(c.id)}"><b>${E(c.see)}</b><span>${ready(c)?`검사 정함, 기록 ${log.filter(r=>r.c===c.id).length}번`:'검사를 아직 정하지 않았어요'} · 대표 사례 조건 ${(c.chk||[]).filter(Boolean).length}/3</span></a>`).join('')}</div>`).join('')}
<h3>옮기고 지키기</h3><p class="soft" id="im" role="status">브라우저 기록을 지우면 노트도 함께 사라져요. 가끔 내려받아 두세요.</p><div class="btns"><button data-out>노트 내려받기</button><label class="fb" tabindex="0">노트 불러오기<input type="file" id="fi" accept=".json,application/json" hidden></label></div>`}
const design=c=>`<h3>검사 정하기</h3><p class="soft">다른 설명과 조건을 정하면 결과를 기록할 수 있어요.</p><form id="nf" class="lf"><label class="wide">지금의 설명<textarea name="why" required maxlength="400">${E(c.why)}</textarea></label><label class="wide">다른 설명(한 줄에 하나, 두 개 이상)<textarea name="alt" required></textarea></label><label class="wide">어떻게 가려낼까(한 줄에 하나)<textarea name="test" required></textarea></label><label>무엇을 재나<input name="unit" required maxlength="40" placeholder="예: 통증(0~10)"></label><label>좋아진 방향<select name="up"><option value="1">클수록 좋음</option><option value="0">작을수록 좋음</option></select></label><label class="wide">조건(쉼표로 나눔, 첫째가 기준)<input name="cond" required placeholder="그대로, 손만 대기, 치료 직후"></label><div class="btns wide"><button class="go">검사 저장</button></div><p class="soft sm wide" id="nm" role="status"></p></form>`;
const mine=c=>`<h2>${E(c.see)}</h2><div class="lf" style="margin-bottom:24px"><label class="wide">가까운 원리${psel(c.p||'','data-pp')}</label></div>${PR[c.p]?`<p class="soft">이 원리를 가려내는 법: ${PR[c.p].ask}</p>`:''}
${ready(c)?`<div class="card" style="margin-bottom:12px"><p class="soft sm">지금의 설명</p><p class="say">${E(c.why)}</p></div><h3>다른 설명</h3><ul class="st">${c.alt.map(a=>`<li>${E(a)}</li>`).join('')}</ul>${test(c)}${grades(c)}`:design(c)}
<h3>대표 사례로 올릴 만한가</h3>${CHK.map((t,i)=>`<label class="chk"><input type="checkbox" data-k="${i}" ${(c.chk||[])[i]?'checked':''}>${t}</label>`).join('')}<p class="soft sm">세 가지를 모두 채운 것만 공개 사례 후보로 봐요. 저절로 공개되지는 않아요.</p><div class="btns" style="margin-top:20px"><button data-rm>이 노트 지우기</button></div>`;
let sub='';
function render(){const p=PR[sub],c=all().find(c=>c.id===sub);if(c)cur=c.id;$('st').innerHTML=(unreadable?'<div class="card" role="alert" style="margin-bottom:16px"><p>저장된 노트를 읽지 못했어요. 자료를 지키려고 새로 쓰기를 멈췄어요. 원본을 먼저 내려받으세요.</p><div class="btns"><button data-raw>깨진 원본 내려받기</button><button data-wipe hidden>비우고 새로 시작</button></div></div>':'')+top(sub==='notes'||c&&c.own?'notes':'home')+(sub==='notes'?notes():p?principle(p):c?(c.own?mine(c):detail(c)):home())+foot;lab()}
function sync(){for(const k of['tilt','lift','up']){if($('s-'+k)){$('s-'+k).value=P[k];$('o-'+k).textContent=P[k]+'°'}}document.querySelectorAll('#st [data-a]').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.a===P.ax));document.querySelectorAll('#st [data-v]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.v===P.view));draw()}
const KEYS=[KEY,'mca-own','mca-log'];
// 읽지 못한 자료는 해석하지 않고 저장된 글자 그대로 내보낸다
function rawBackup(){try{backup({v:'raw',raw:Object.fromEntries(KEYS.map(k=>[k,localStorage.getItem(k)]))},'clinical-notes-raw.json');return true}catch{return false}}
function backup(data,name='clinical-notes.json'){
 const u=URL.createObjectURL(new Blob([JSON.stringify(data,null,1)],{type:'application/json'}));
 const a=document.createElement('a');a.href=u;a.download=name;a.click();
 setTimeout(()=>URL.revokeObjectURL(u),1000)
}
function save(nextOwn,nextLog,done){
 const data={v:2,own:nextOwn,log:nextLog};
 let message='브라우저에 저장하지 못했어요. 입력 내용을 확인하고 다시 시도하세요.';
 try{
  if(unreadable||localStorage.getItem(KEY)!==version){
   message='저장된 자료를 읽지 못했거나 다른 창에서 변경했어요. 입력안을 내려받고 새로고침하세요.';
   throw Error(message)
  }
  const text=JSON.stringify(data);
  localStorage.setItem(KEY,text);
  try{localStorage.removeItem('mca-log');localStorage.removeItem('mca-own')}catch{}
  version=text
 }catch{
  $('saveIssue')?.remove();
  const box=document.createElement('div');box.id='saveIssue';box.role='alert';box.textContent=message;
  for(const [label,action] of [['다시 저장',()=>save(nextOwn,nextLog,done)],['입력안 내려받기',()=>backup(data)]]){
   const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=action;box.append(b)
  }
  $('st').prepend(box);box.scrollIntoView({block:'nearest'});return false
 }
 own=nextOwn;log=nextLog;$('saveIssue')?.remove();done?.();return true
}
function revise(c,patch,done){
 return save(own.map(x=>x.id===c.id?{...x,...patch}:x),log,done)
}
function wire(el){
 el.addEventListener('input',e=>{const d=e.target.dataset;if(d.s){P[d.s]=+e.target.value;sync()}else if(d.f){Q.e=+e.target.value;$('o-e').textContent=Q.e+'°';lab()}});
 el.addEventListener('input',()=> $('saveIssue')?.remove());
 el.addEventListener('change',e=>{
  const d=e.target.dataset,c=C();
  if(d.r){const v=c.v.slice();v[+d.r]=e.target.value;revise(c,{v})}
  else if(d.k){const chk=CHK.map((_,i)=>!!(c.chk||[])[i]);chk[+d.k]=e.target.checked;revise(c,{chk})}
  else if('pp'in d)revise(c,{p:e.target.value},()=>{render();document.querySelector('#st [data-pp]').focus()});
  else if(e.target.id==='fi')load(e.target.files[0])
 });
 el.addEventListener('keydown',e=>{if(e.target.classList.contains('fb')&&(e.key==='Enter'||e.key===' ')){e.preventDefault();$('fi').click()}});
 el.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const d=b.dataset;
  if(d.q){const y=scrollY;ans[cur]=+d.q;render();scrollTo(0,y);document.querySelector(`#st [data-q="${d.q}"]`).focus({preventScroll:true})}
  else if(d.p){Object.assign(P,PRE[+d.p][1]);sync()}else if(d.a){P.ax=+d.a;sync()}else if(d.v){P.view=d.v;sync()}
  else if(d.el){Q.el=+d.el;document.querySelectorAll('#st [data-el]').forEach(x=>x.setAttribute('aria-pressed',x===b));lab()}
  else if('mix'in d){const o=C().cond.map((_,i)=>i).slice(1);for(let i=o.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[o[i],o[j]]=[o[j],o[i]]}order[cur]=[0,...o];$('lf').outerHTML=form(C());$('lm').textContent='이 순서대로 해 보세요.'}
  else if(d.del){const y=scrollY;save(own,log.filter(r=>String(r.i)!==d.del),()=>{render();scrollTo(0,y)})}
  else if('rm'in d){if(confirm('이 노트와 여기에 적은 기록을 모두 지울까요?'))
   save(own.filter(c=>c.id!==cur),log.filter(r=>r.c!==cur),()=>{location.hash='study/notes'})}
  else if('raw'in d||'out'in d&&unreadable){if(rawBackup())document.querySelector('#st [data-wipe]').hidden=false}
  else if('wipe'in d){if(confirm('내려받은 파일을 확인했나요? 이 브라우저에 저장된 노트를 비우고 새로 시작해요.')){try{KEYS.forEach(k=>localStorage.removeItem(k));version=null;unreadable=false;own=[];log=[];render()}catch{}}}
  else if('out'in d)backup({v:2,own,log})});
 el.addEventListener('submit',e=>{e.preventDefault();const f=new FormData(e.target),c=C(),y=scrollY;
  if(e.target.id==='lf'){const x=c.cond.map((_,i)=>f.get('x'+i)===''?null:+f.get('x'+i));if(x.slice(1).every(v=>v==null)){$('lm').textContent='기준 말고 조건을 하나 더 적어 주세요.';return}
   save(own,log.concat({i:Date.now(),c:c.id,d:new Date().toLocaleDateString('ko-KR'),s:f.get('s'),x,n:f.get('n').trim()}),()=>{render();scrollTo(0,y);$('lm').textContent='저장했어요.'})}
  else if(e.target.id==='qf'){const see=f.get('see').trim();if(!see){$('nm').textContent='본 것을 한 줄 적어 주세요.';return}save(own.concat({id:'own'+Date.now(),own:1,t:see.slice(0,60),see,p:f.get('p'),why:'',alt:[],test:[],unit:'',up:1,cond:[],chk:[false,false,false],v:S.rungs.map(()=>'아직')}),log,()=>{render();$('nm').textContent='저장했어요. 이어서 적어도 돼요.';document.querySelector('#qf textarea').focus({preventScroll:true})})}
  else{const sp=(k,s)=>f.get(k).split(s).map(v=>v.trim()).filter(Boolean),alt=sp('alt','\n'),cond=sp('cond',',');if(alt.length<2||cond.length<2){$('nm').textContent=alt.length<2?'다른 설명을 두 개 이상 적어 주세요. 하나뿐이면 틀렸을 때 알아차리기 어려워요.':'조건을 두 개 이상 적어 주세요.';return}
   revise(c,{why:f.get('why').trim(),alt,test:sp('test','\n'),unit:f.get('unit').trim(),up:+f.get('up'),cond},()=>{render();scrollTo(0,0)})}})}
const okOwn=c=>c&&/^own\d+$/.test(c.id)&&['t','see','why','unit'].every(k=>typeof c[k]==='string')&&(c.p==null||c.p===''||Object.hasOwn(PR,c.p))&&(c.chk==null||Array.isArray(c.chk))&&['alt','test','cond','v'].every(k=>Array.isArray(c[k])&&c[k].every(x=>typeof x==='string'))&&c.v.length===6&&c.v.every(x=>Object.hasOwn(VC,x)),okLog=r=>r&&Number.isFinite(r.i)&&['c','d','s','n'].every(k=>typeof r[k]==='string')&&Array.isArray(r.x)&&r.x.every(v=>v===null||Number.isFinite(v))&&Number.isFinite(r.x[0]);
async function load(f){
 if(!f)return;
 try{
  const j=JSON.parse(await f.text());
  if(![1,2].includes(j.v)||!j.own.every(okOwn)||!j.log.every(okLog))throw Error();
  const notes=new Map(own.map(x=>[x.id,x])),records=new Map(log.map(x=>[x.i,x]));
  const blocked=new Set();let conflicts=0;
  for(const c of j.own){
   const prev=notes.get(c.id);
   if(!prev)notes.set(c.id,c);
   else if(JSON.stringify(prev)!==JSON.stringify(c)){blocked.add(c.id);conflicts++}
  }
  for(const r of j.log){
   const c=notes.get(r.c)||S.cases.find(q=>q.id===r.c);
   if(!c||blocked.has(r.c)||c.cond.length!==r.x.length){conflicts++;continue}
   if(!records.has(r.i))records.set(r.i,r);
   else if(JSON.stringify(records.get(r.i))!==JSON.stringify(r))conflicts++
  }
  const msg='노트 '+(notes.size-own.length)+'개, 기록 '+(records.size-log.length)+'개 추가. 충돌 또는 조건 불일치 '+conflicts+'건 제외.';
  save([...notes.values()],[...records.values()],()=>{render();$('im').textContent=msg})
 }catch{$('im').textContent='형식을 확인해 주세요. 기존 자료는 바꾸지 않았어요.'}
 finally{if($('fi'))$('fi').value=''}
}
let last=null;
async function show(id=''){if(id===last){lab();return}if(last===null){wire($('st'));addEventListener('resize',draw)}last=sub=id;render();if(!M&&($('sr')||$('fr'))){try{M=await G.armModel();lab()}catch(e){const x=$('sr')||$('fr');if(x)x.textContent='모형을 불러오지 못했어요. 새로고침해 주세요.'}}}
G.StudyView={show,scap,flex,AX};
})(typeof window!=='undefined'?window:globalThis);

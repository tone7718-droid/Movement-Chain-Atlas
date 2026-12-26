/* 완성된 움직임 화면: 영상, 근육별 수치, 원리, 근거, 임상 판단을 details/<움직임 id>.json에서 읽는다.
   details/index.json에 적힌 움직임만 바뀌고 나머지는 원래 화면 그대로다. 표의 숫자는 파일에 적지 않고 모형으로 바로 계산한다. */
(function(G){
const $=i=>document.getElementById(i),E=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c])),cache={};let list=null,want=null;
const get=async u=>{const r=await fetch(u);if(!r.ok)throw Error(u+' '+r.status);return r.json()};
const ids=()=>list=list||get('details/index.json').catch(e=>{list=null;throw e});
const sg=(v,d,u)=>(+v.toFixed(d)===0?'':v>0?'+':'−')+Math.abs(v).toFixed(d)+u;
// 지레팔(mm): 각도에 대한 길이의 기울기. 양수면 이 움직임을 돕는다
function arm(run,d){const h=.5,a=d?d-h:0,b=a+2*h,A=run(a),B=run(b);return Object.fromEntries(A.map((r,i)=>[r.id,(r.mm-B[i].mm)*180/Math.PI/(b-a)]))}
// 표의 한 줄: "근육 id" 또는 {id, st:[가닥 번호], name}. 가닥을 고르면 그 가닥만의 평균
const pickRow=(R,x)=>{const r=R[x.id||x];if(!x.st)return r;const a=x.st.map(i=>r.st[i]),n=a.length;return{mean:a.reduce((t,s)=>t+s.d,0)/n,mm:a.reduce((t,s)=>t+s.L*s.d/(100+s.d)*1000,0)/n}};
// 견갑골: 조절값(모형에 넣는 값)에서 뼈로 잰 실제 각도
const real=(M,m,d)=>{const F=M.pose(Movements.poseOf(m,d).p),a=M.scapAngles(F);return{up:a.up,tilt:a.tilt,clav:2*Math.acos(Math.min(1,Math.abs(F.C.q[3])))*180/Math.PI}};
const pc=v=>`<td style="font-weight:700;color:var(--${v>0?'long':'short'})">${sg(v,0,'%')||'0%'}</td>`;
function angles(T,M,m){const A=T.angles;return`<div class="tb"><table class="dt"><thead><tr><th>조절값</th><th>실제<br>상방회전</th><th>함께 일어나는<br>후방경사</th><th>빗장뼈<br>움직임</th></tr></thead><tbody>${A.at.map(d=>{const r=real(M,m,d);return`<tr><td>${d}°${d===A.video?' (영상 정점)':''}</td>${[r.up,r.tilt,r.clav].map(v=>`<td>${v.toFixed(0)}°</td>`).join('')}</tr>`}).join('')}</tbody></table></div><p class="soft sm">${E(A.note)}</p>`}
function table(D0,M,run,m){const T=D0.table;const D=T.cols||[T.deg],Rs=D.map(d=>Object.fromEntries(run(d).map(r=>[r.id,r]))),R=Rs[Rs.length-1],A=(T.arm||[]).map(d=>arm(run,d)),N=Object.fromEntries(M.m.mus.map(u=>[u.id,u.old])),W=T.cols?D.length+2:4;
 const head=T.cols?D.map(d=>`<th>${T.angles&&d===T.angles.video?'영상 정점<br>':''}실제 ${real(M,m,d).up.toFixed(0)}°<br>조절값 ${d}°</th>`).join('')+'<th>mm</th>':`<th>길이 변화</th><th>mm</th><th>지레팔 mm<br>${T.arm.map(d=>d+'°').join(' → ')}</th>`;
 const row=x=>`<tr><td>${E(x.name||N[x.id||x])}</td>${Rs.map(r=>pc(pickRow(r,x).mean)).join('')}<td>${sg(pickRow(R,x).mm,0,'')||'0'}</td>${T.arm?`<td>${A.map(a=>sg(a[x],0,'').replace('+','')).join(' → ')}</td>`:''}</tr>`;
 return`${T.angles?angles(T,M,m):''}<div class="tb"><table class="dt"><thead><tr><th>${T.cols?'길이 변화':T.deg+'°에서'}</th>${head}</tr></thead><tbody>${T.groups.map(g=>`<tr class="gh"><td colspan="${W}">${E(g.name)}</td></tr>`+g.ids.map(row).join('')).join('')}</tbody></table></div><p class="soft sm">${T.arm?'갈래 평균. 지레팔은 양수면 이 움직임을 돕고 음수면 반대로 작용함.':`가닥을 적지 않은 줄은 가닥 평균. mm는 조절값 ${D[D.length-1]}°의 값.`}</p>${T.turn?turn(T.turn,D0,M,N):''}${T.flex?flex(T.flex,M,N):''}${T.sweep?sweep(T.sweep,M,m,N):''}${T.span?span(T.span,M,m,N):''}${T.notes?`<div class="lim"><b>모형의 한계</b>${T.notes.map(n=>`<p>${E(n)}</p>`).join('')}</div>`:''}`}
// 굽힌 자세에서 두 방향으로 돌릴 때의 길이 변화. 계산은 막대와 같은 Movements.run
function flex(X,M,N){const R=X.moves.map(id=>Object.fromEntries(Movements.run(M,Movements.LIST.find(m=>m.id===id),X.deg,{ax:X.ax}).filter(Boolean).map(r=>[r.id,r.mean]))),H=X.moves.map(id=>Movements.LIST.find(m=>m.id===id).ko);
 return`<h4>${E(X.title)}</h4><div class="tb"><table class="dt"><thead><tr><th>근육</th>${H.map(h=>`<th>${E(h)}</th>`).join('')}</tr></thead><tbody>${X.ids.map(i=>`<tr><td>${E(N[i])}</td>${R.map(r=>pc(r[i])).join('')}</tr>`).join('')}</tbody></table></div><p class="soft sm">${E(X.note)}</p>`}
// 굴곡 각도마다의 돌림 지레팔(mm, 양수 외회전)과 사체에서 잰 토크
function turn(X,D,M,N){const mean=(p,i)=>{const s=M.lengths(p,[i]).find(Boolean).st;return s.reduce((t,x)=>t+x.L,0)/s.length*1000},a=(h,i)=>(mean({hip:h,knee:90,irot:.5},i)-mean({hip:h,knee:90,irot:-.5},i))*180/Math.PI,c=X.cadaver,cell=t=>`<td${t[0]==='−'?' style="font-weight:700;color:var(--key)"':''}>${t}</td>`;
 return`<h4>${E(X.title)}</h4><div class="tb"><table class="dt"><thead><tr><th>고관절<br>굴곡</th>${X.ids.map(i=>`<th>${E(N[i])}<br>모형 mm</th><th>${E(N[i])}<br>사체 N·m</th>`).join('')}</tr></thead><tbody>${X.hip.map((h,k)=>`<tr><td>${h}°</td>${X.ids.map(i=>cell(sg(a(h,i),0,'')||'0')+cell(sg(c[i][k],2,''))).join('')}</tr>`).join('')}</tbody></table></div><p class="soft sm">${E(X.note)} 사체 값 <a href="${url(D.evidence[c.ref])}">${E(D.evidence[c.ref].who)}</a>.</p>`}
// 한 자세 값을 바꿔 가며 본 지레팔(mm). dir은 그 값이 커질 때 이 움직임이면 1, 반대면 -1
const len=(M,p,i)=>{const s=M.lengths(p,[i]).find(Boolean).st;return s.reduce((t,x)=>t+x.L,0)/s.length*1000};
function sweep(X,M,m,N){const Z=Movements.poseOf(m,0).p,f=(c,v)=>{const a=Math.max(0,v-.5),P=x=>({...Z,...c.at,[X.vary]:x});return(len(M,P(a),c.id)-len(M,P(a+1),c.id))*X.dir*180/Math.PI};
 return`<h4>${E(X.title)}</h4><div class="tb"><table class="dt"><thead><tr><th>${X.head}</th>${X.cols.map(c=>`<th>${c.name||E(N[c.id])}</th>`).join('')}</tr></thead><tbody>${X.rows.map(([v,t])=>`<tr><td>${E(t)}</td>${X.cols.map(c=>`<td>${sg(f(c,v),0,'').replace('+','')||'0'}</td>`).join('')}</tr>`).join('')}</tbody></table></div><p class="soft sm">${E(X.note)}</p>`}
// 두 자세 사이의 길이 변화(가닥 평균 %)
function span(X,M,m,N){const Z=Movements.poseOf(m,0).p,L=(p,i)=>M.lengths({...Z,...p},[i]).find(Boolean).st.map(s=>s.L),f=(c,i)=>{const a=L(c.from,i),b=L(c.to,i);return a.reduce((t,x,k)=>t+(b[k]/x-1)*100,0)/a.length};
 return`<h4>${E(X.title)}</h4><div class="tb"><table class="dt"><thead><tr><th>근육</th>${X.cols.map(c=>`<th>${c.name}</th>`).join('')}</tr></thead><tbody>${X.ids.map(i=>`<tr><td>${E(N[i])}</td>${X.cols.map(c=>pc(f(c,i))).join('')}</tr>`).join('')}</tbody></table></div><p class="soft sm">${E(X.note)}</p>`}
const url=r=>'https://doi.org/'+encodeURI(r.doi);
const refs=(D,a)=>(a||[]).map(i=>`<a href="${url(D.evidence[i])}">${E(D.evidence[i].who)}</a>`).join(', ');
function pause(except){
 for(const v of document.querySelectorAll('#move video'))if(v!==except)v.pause()
}
document.addEventListener('play',e=>{
 if(!e.target.matches?.('#move video'))return;
 if(!$('move').classList.contains('on')||document.hidden)e.target.pause();
 else pause(e.target)
},true);
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
function vid(v){
 const clip=G.CLIPS[v.src];
 const rows=clip?.rows.map(([label,n])=>`<dt>${E(label)}</dt><dd>${sg(n,1,'%')}</dd>`).join('');
 return `${v.head?`<h4>${E(v.head)}</h4>`:''}
 <video controls loop muted playsinline preload="none" poster="details/media/${E(v.poster)}" aria-label="${E(v.alt)}"><source src="details/media/${E(v.src)}" type="video/mp4"></video>
 <div class="clipmeta"><b>영상 범위</b> · ${E(v.note)}
 ${clip?.issue?`<p class="limit"><b>모형 검토 중</b> · ${E(clip.issue)}</p>`:''}
 ${rows?`<details><summary>영상 정점의 길이 변화 보기</summary><dl>${rows}</dl>영상 시작 자세 대비 변화율입니다. 음수는 짧아짐, 양수는 길어짐을 뜻합니다.</details>`:''}
 <small>3D 모형 Z-Anatomy, BodyParts3D · 영상 <a href="https://creativecommons.org/licenses/by-sa/4.0/deed.ko">CC BY-SA 4.0</a></small></div>`
}
const top=(D,m,M,run)=>`<h2>${E(Movements.JOINTS.find(j=>j[0]===m.joint)[1])} ${E(m.ko)}</h2>${D.sub?`<p class="soft">${E(D.sub)}</p>`:''}${[].concat(D.video||[]).map(vid).join('')}${D.table?`<h3>근육별 수치</h3><p>표는 원본 모형의 고정된 기준 자세를 사용합니다. 3D 조절값과 독립적입니다.</p>${table(D,M,run,m)}`:''}`;
const cases=a=>(a||[]).map(i=>STUDY.cases.find(c=>c.id===i)).filter(Boolean).map(c=>`<a class="cr" href="#study/${c.id}"><b>${E(c.t)}</b><span>임상 추론 사례. 관찰에서 세운 가설이며 확립된 사실이 아님.</span></a>`).join('');
const rest=D=>`${D.principles?`<h3>원리</h3>${D.principles.map((p,i)=>`<div class="pn"><b>${i+1}. ${E(p.title)}</b><p>${E(p.text)}</p>${p.video?vid(p.video):''}<p class="soft sm">${refs(D,p.refs)}</p></div>`).join('')}`:''}
${D.evidence?`<h3>근거</h3><p class="soft sm">PubMed에서 확인한 논문. 초록만 본 것과 본문을 본 것을 나누어 적음.</p>${D.against?`<p class="sm">${E(D.against)}</p>`:''}<ul class="ev">${D.evidence.map(r=>`<li><span><a href="${url(r)}">${E(r.who)}</a><span class="rd">${E(r.read)}</span>${r.against?'<span class="rd ag">반대 근거</span>':''}${r.caution?` <span class="soft sm">${E(r.caution)}</span>`:''}</span><p>${E(r.text)}</p></li>`).join('')}</ul>`:''}
${D.unknown?`<div class="pn"><b>확인 못 함</b><ul class="ud">${D.unknown.map(x=>`<li>${E(x)}</li>`).join('')}</ul></div>`:''}
<h3>임상 판단</h3>${D.clinical?[].concat(D.clinical).map(x=>`<p>${E(x)}</p>`).join(''):'<p class="todo">작성 전</p>'}${cases(D.cases)}`;
function clear(){pause();want=null;for(const i of['dv','dm']){$(i).hidden=true;$(i).innerHTML=''}$('move').classList.remove('det')}
async function show(m,M,run,done){want=m.id;try{if(!(await ids()).includes(m.id))return;const D=cache[m.id]=cache[m.id]||await get(`details/${m.id}.json`);if(want!==m.id)return;
 $('dv').innerHTML=top(D,m,M,run);$('dm').innerHTML=rest(D);$('dv').hidden=$('dm').hidden=false;$('move').classList.add('det');done()}catch(e){console.error(e);if(want===m.id)clear()}}
G.MovementDetail={show,clear,pause,has:i=>i in cache};
})(window);

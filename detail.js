/* 완성된 움직임 화면: 영상, 근육별 수치, 원리, 근거, 임상 판단을 details/<움직임 id>.json에서 읽는다.
   details/index.json에 적힌 움직임만 바뀌고 나머지는 원래 화면 그대로다. 표의 숫자는 파일에 적지 않고 모형으로 바로 계산한다. */
(function(G){
const $=i=>document.getElementById(i),E=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c])),cache={};let list=null,want=null;
const get=async u=>{const r=await fetch(u);if(!r.ok)throw Error(u+' '+r.status);return r.json()};
const ids=()=>list=list||get('details/index.json').catch(e=>{list=null;throw e});
const sg=(v,d,u)=>(+v.toFixed(d)===0?'':v>0?'+':'−')+Math.abs(v).toFixed(d)+u;
// 지레팔(mm): 각도에 대한 길이의 기울기. 양수면 이 움직임을 돕는다
function arm(run,d){const h=.5,a=d?d-h:0,b=a+2*h,A=run(a),B=run(b);return Object.fromEntries(A.map((r,i)=>[r.id,(r.mm-B[i].mm)*180/Math.PI/(b-a)]))}
function table(T,M,run){const R=Object.fromEntries(run(T.deg).map(r=>[r.id,r])),A=T.arm.map(d=>arm(run,d)),N=Object.fromEntries(M.m.mus.map(u=>[u.id,u.old]));
 return`<div class="tb"><table class="dt"><thead><tr><th>${T.deg}°에서</th><th>길이 변화</th><th>mm</th><th>지레팔 mm<br>${T.arm.map(d=>d+'°').join(' → ')}</th></tr></thead><tbody>${T.groups.map(g=>`<tr class="gh"><td colspan="4">${E(g.name)}</td></tr>`+g.ids.map(i=>`<tr><td>${E(N[i])}</td><td style="font-weight:700;color:var(--${R[i].mean>0?'long':'short'})">${sg(R[i].mean,0,'%')}</td><td>${sg(R[i].mm,0,'')}</td><td>${A.map(a=>sg(a[i],0,'').replace('+','')).join(' → ')}</td></tr>`).join('')).join('')}</tbody></table></div><p class="soft sm">갈래 평균. 지레팔은 양수면 이 움직임을 돕고 음수면 반대로 작용함.</p>${T.notes?`<div class="lim"><b>모형의 한계</b>${T.notes.map(n=>`<p>${E(n)}</p>`).join('')}</div>`:''}`}
const url=r=>'https://doi.org/'+encodeURI(r.doi);
const refs=(D,a)=>(a||[]).map(i=>`<a href="${url(D.evidence[i])}">${E(D.evidence[i].who)}</a>`).join(', ');
const top=(D,m,M,run)=>`<h2>${E(Movements.JOINTS.find(j=>j[0]===m.joint)[1])} ${E(m.ko)}</h2>${D.video?`<video controls loop muted playsinline preload="none" poster="details/media/${E(D.video.poster)}" aria-label="${E(D.video.alt)}"><source src="details/media/${E(D.video.src)}" type="video/mp4"></video><p class="soft sm">${E(D.video.note)} 3D 모형 Z-Anatomy, BodyParts3D. 영상 <a href="https://creativecommons.org/licenses/by-sa/4.0/deed.ko">CC BY-SA 4.0</a>.</p>`:''}${D.table?`<h3>근육별 수치</h3>${table(D.table,M,run)}`:''}`;
const cases=a=>(a||[]).map(i=>STUDY.cases.find(c=>c.id===i)).filter(Boolean).map(c=>`<a class="cr" href="#study/${c.id}"><b>${E(c.t)}</b><span>임상 추론 사례. 관찰에서 세운 가설이며 확립된 사실이 아님.</span></a>`).join('');
const rest=D=>`${D.principles?`<h3>원리</h3>${D.principles.map((p,i)=>`<div class="pn"><b>${i+1}. ${E(p.title)}</b><p>${E(p.text)}</p><p class="soft sm">${refs(D,p.refs)}</p></div>`).join('')}`:''}
${D.evidence?`<h3>근거</h3><p class="soft sm">PubMed에서 확인한 논문. 초록만 본 것과 본문을 본 것을 나누어 적음.</p><ul class="ev">${D.evidence.map(r=>`<li><span><a href="${url(r)}">${E(r.who)}</a><span class="rd">${E(r.read)}</span>${r.against?'<span class="rd ag">반대 근거</span>':''}${r.caution?` <span class="soft sm">${E(r.caution)}</span>`:''}</span><p>${E(r.text)}</p></li>`).join('')}</ul>`:''}
${D.unknown?`<div class="pn"><b>확인 못 함</b><ul class="ud">${D.unknown.map(x=>`<li>${E(x)}</li>`).join('')}</ul></div>`:''}
<h3>임상 판단</h3>${D.clinical?[].concat(D.clinical).map(x=>`<p>${E(x)}</p>`).join(''):'<p class="todo">작성 전</p>'}${cases(D.cases)}`;
function clear(){want=null;for(const i of['dv','dm']){$(i).hidden=true;$(i).innerHTML=''}$('move').classList.remove('det')}
async function show(m,M,run,done){want=m.id;try{if(!(await ids()).includes(m.id))return;const D=cache[m.id]=cache[m.id]||await get(`details/${m.id}.json`);if(want!==m.id)return;
 $('dv').innerHTML=top(D,m,M,run);$('dm').innerHTML=rest(D);$('dv').hidden=$('dm').hidden=false;$('move').classList.add('det');done()}catch(e){console.error(e);if(want===m.id)clear()}}
G.MovementDetail={show,clear,has:i=>i in cache};
})(window);

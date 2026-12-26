/* 자세 -> 뼈 위치 -> 근육 가닥의 가장 짧은 길 -> 길이 변화. 화면과 검사 스크립트가 같은 파일을 쓴다. */
(function(G){
const D2=Math.PI/180, add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]], sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]], mul=(a,s)=>[a[0]*s,a[1]*s,a[2]*s], dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2], len=a=>Math.hypot(a[0],a[1],a[2]), cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]], unit=a=>{const l=len(a)||1;return[a[0]/l,a[1]/l,a[2]/l]};
// 쿼터니언 [x,y,z,w]
const qax=(ax,deg)=>{const u=unit(ax),a=deg*D2/2,s=Math.sin(a);return[u[0]*s,u[1]*s,u[2]*s,Math.cos(a)]};
const qm=(a,b)=>[a[3]*b[0]+a[0]*b[3]+a[1]*b[2]-a[2]*b[1],a[3]*b[1]-a[0]*b[2]+a[1]*b[3]+a[2]*b[0],a[3]*b[2]+a[0]*b[1]-a[1]*b[0]+a[2]*b[3],a[3]*b[3]-a[0]*b[0]-a[1]*b[1]-a[2]*b[2]];
const qv=(q,v)=>{const t=mul(cross(q,v),2);return add(add(v,mul(t,q[3])),cross(q,t))};
const qc=q=>[-q[0],-q[1],-q[2],q[3]];
const qn=q=>{const l=Math.hypot(...q)||1;return q.map(x=>x/l)};
const qmix=(a,b,t)=>{const s=a[0]*b[0]+a[1]*b[1]+a[2]*b[2]+a[3]*b[3]<0?-1:1;return qn([0,1,2,3].map(i=>a[i]*(1-t)+b[i]*t*s))};
const qft=(a,b)=>{const u=unit(a),v=unit(b),c=cross(u,v),d=dot(u,v);return d<-.9999?[1,0,0,0]:qn([c[0],c[1],c[2],1+d])};
// 뼈 틀: {q,o,c} 점 p -> q*(p-c)+o
const fr=(q,c,o)=>({q,c,o}), at=(F,p)=>add(qv(F.q,sub(p,F.c)),F.o);
const ID=fr([0,0,0,1],[0,0,0],[0,0,0]), X=[1,0,0],Y=[0,1,0],Z=[0,0,1];
const NEUTRAL={elev:0,plane:0,rot:0,elbow:0,tilt:0,up:0,prot:0,lift:0,follow:1,fix:0};
/* 팔을 올릴 때 어깨뼈가 함께 움직이는 양(옆으로 올릴 때는 위팔 가쪽돌림도 최대 45° 함께): fix=1이면 어깨뼈를 멈추고 위팔만 움직인다. 올림각 30°부터 위쪽돌림이 는다.
   뒤쪽기울임과 빗장뼈의 뒤·위 움직임은 따로 더하지 않는다. 위쪽돌림 표(scap.g)가 갈비뼈에 맞춰져 있어서 저절로 따라 나온다.
   든 팔을 옆으로 벌리면 어깨뼈가 뒤로 모인다(방향은 알려져 있고, 90°에서 8이라는 크기는 가정). 팔을 뒤로 뻗을 때는 어깨뼈가 뒤로 모인다(40°에서 6, 크기는 가정).
   이때 기울임은 넣지 않는다: 산 사람을 잰 연구에서는 30°까지 뒤로, 그 뒤에 앞으로 기울었고 크기는 초록에 없다(Shirai 2024, 10.1016/j.jbiomech.2024.112019). */
function scapOf(p){const on=p.follow&&!p.fix,e=on?Math.max(0,p.elev):0,u=e<=30?e*.1:3+(e-30)*.38,r=on?-8*Math.min(1,e/90)*Math.max(0,Math.min(1.25,(p.hz!==undefined?p.hz:p.plane)/90))+Math.min(0,p.elev)*.15:0;return{up:p.up+u,tilt:-p.tilt,prot:p.prot+r,lift:p.lift}}
class Model{
 constructor(m,{fit=false}={}){this.fit=fit;this.m=m;const J=this.J=m.J;this.upAxis=unit(sub(J.gh,J.elb));this.shaft=m.shaft||[add(J.gh,mul(this.upAxis,-.035)),add(J.elb,mul(this.upAxis,.03))];
  const T0=this.pose(NEUTRAL);
  m.mus.forEach(mu=>mu.st.forEach(s=>{s.rest=null;s.scale=null;s.scale=this.clear(s,mu.obs,T0);const r=this.solve(s,mu.obs,T0);s.rest=r.p;s.L0=r.L}))}
 grid(pr,el,up){const g=this.m.scap,loc=(A,x)=>{x=Math.max(A[0],Math.min(A[A.length-1],x));let i=0;while(i<A.length-2&&x>A[i+1])i++;return[i,(x-A[i])/(A[i+1]-A[i])]};
  const[a,s]=loc(g.pr,pr),[b,t]=loc(g.el,el),[c,u]=loc(g.up,up),nb=g.el.length,nc=g.up.length,q=[0,0,0,0],m=[0,0,0];
  for(let i=0;i<2;i++)for(let j=0;j<2;j++)for(let k=0;k<2;k++){const w=(i?s:1-s)*(j?t:1-t)*(k?u:1-u),r=g.g[((a+i)*nb+b+j)*nc+c+k];for(let n=0;n<4;n++)q[n]+=w*r[n];for(let n=0;n<3;n++)m[n]+=w*r[4+n]}
  return{q:qn(q),m}}
 // 앞뒤 기울임(+앞): 갈비뼈에 닿는 자리로 미끄러진 표에서 읽는다
 tilt(x){const{ti,tg}=this.m.scap;x=Math.max(ti[0],Math.min(ti[ti.length-1],x));let i=0;while(i<ti.length-2&&x>ti[i+1])i++;const u=(x-ti[i])/(ti[i+1]-ti[i]),a=tg[i],b=tg[i+1];return{q:qmix(a.slice(0,4),b.slice(0,4),u),m:[4,5,6].map(j=>a[j]+(b[j]-a[j])*u)}}
 // 쉬는 자세에서 어깨뼈가 달라진 각도: 위쪽돌림, 뒤쪽기울임, 안쪽돌림(가시뿌리·봉우리각·아래각으로 잰다)
 scapAngles(F){const D=180/Math.PI,g=q=>{const[ts,aa,ai]=this.m.scap.lm.map(p=>qv(q,p)),z=unit(sub(aa,ts));let n=unit(cross(sub(ai,aa),sub(ai,ts)));if(qv(qc(q),n)[1]>0)n=mul(n,-1);const h=unit([z[0],z[1],0]);let f=cross(Z,h);if(f[1]>0)f=mul(f,-1);return[Math.asin(z[2])*D,Math.atan2(n[2],dot(n,f))*D,Math.atan2(-z[1],-z[0])*D]},a=g(F.S.q),b=g([0,0,0,1]);return{up:a[0]-b[0],tilt:a[1]-b[1],irot:a[2]-b[2]}}
 pose(p){const J=this.J,s=scapOf(p),g=this.grid(s.prot,s.lift,s.up);
  const t=this.tilt(s.tilt),S=fr(qm(g.q,t.q),J.scc,add(g.m,qv(g.q,sub(t.m,J.scc))));
  // Optional rigid fit for this mesh only. No vertex scaling or change in rotation.
  if(this.fit){
   const u=Math.min(1,Math.max(0,(s.up-13)/11));
   S.o=add(S.o,mul([-.00085,.00145,.00045],u*u));
  }
  const a0=sub(J.ac,J.sc),a1=sub(at(S,J.ac),J.sc),C=fr(qft(a0,a1),J.sc,J.sc);
  if(this.fit){
   // Rotate the clavicle about the sternoclavicular end, preserving length.
   const a=Math.max(0,1-Math.max(0,s.up)/5);
   C.q=qm(qax(Y,.36*a*a),C.q);
  }
  // 위팔: 가슴우리를 기준으로 한 방향. plane 0=앞(굽힘) 90=옆(벌림), rot +는 가쪽돌림
  // hz(수평외전·수평내전): 앞으로 든 팔을 몸의 세로축으로만 돌린 각도. plane으로 하면 위팔 돌림이 함께 섞인다(90°에서 약 75°). 이때는 자동 가쪽돌림도 넣지 않는다
  const pl=p.plane*D2,axis=[-Math.cos(pl),Math.sin(pl),0];
  const hz=p.hz!==undefined,H0=hz?qm(qax(Z,-p.hz),qax([-1,0,0],p.elev)):qax(axis,p.elev),er=p.rot+(p.follow&&!hz?45*Math.max(0,Math.min(1,(p.elev-60)/90))*Math.max(0,Math.min(1,p.plane/90)):0),Hq=qm(H0,qax(this.upAxis,-er)),H=fr(Hq,J.gh,at(S,J.gh));
  const Uq=qm(Hq,qax(X,-p.elbow)),U=fr(Uq,J.elb,at(H,J.elb));
  if(this.fit){
   const pivot=add(J.elb,[0,-.00355,.00047]);
   U.c=pivot; U.o=at(H,pivot);
  }
  return{T:ID,C,S,H,U,s,H0,p}}
 obst(k,F,n){const J=this.J;
  if(k==='T')return{c:this.m.tho.c,r:this.m.tho.r};
  if(k==='S')return{c:F.H.o,R:this.m.Rh+.002};
  if(k==='J'){const a=at(F.H,this.shaft[0]);return{c:a,u:unit(sub(at(F.H,this.shaft[1]),a)),R:.012}}
  return{c:at(F.H,J.elb),u:qv(F.H.q,X),R:(n&&n[3])||.0135}}
 // 쉬는 자세에서 가슴우리 가까이 지나는 가닥이 타원체 안에 걸리지 않도록 마디마다 크기를 맞춘다(척추 옆 오목한 곳은 타원체보다 안쪽)
 clear(s,obs,F){const o={},n=s.p.length;if(obs.T){const b=this.obst('T',F),d=s.p.map(p=>len([0,1,2].map(j=>(p[j]-b.c[j])/b.r[j])));o.T=d.map((x,i)=>{const q=Math.min(...d.slice(Math.max(0,i-1),i+2));return Math.max(.35,Math.min(1.1,q))})}
  return o}
 // 가슴우리를 넘는 가닥: 마디를 당겨 가장 짧은 길을 찾는다
 tho(P,Q,rest,A,B,K,sweeps=90){const n=rest.length,r=[],o=this.m.tho,rm=Math.min(...o.r);
  for(let i=0;i<n;i++){const u=i/(n-1),a=at(A,rest[i]),b=at(B,rest[i]);r.push([a[0]+(b[0]-a[0])*u,a[1]+(b[1]-a[1])*u,a[2]+(b[2]-a[2])*u])}
  r[0]=P;r[n-1]=Q;let last=0;
  for(let it=0;it<sweeps;it++){const w=it<sweeps-25?1.6:1;last=0;
   for(let i=1;i<n-1;i++){const p=r[i],a=r[i-1],b=r[i+1];for(let j=0;j<3;j++)p[j]+=w*((a[j]+b[j])/2-p[j]);
    if(i>1&&i<n-2){const x=(p[0]-o.c[0])/o.r[0],y=(p[1]-o.c[1])/o.r[1],z=(p[2]-o.c[2])/o.r[2],k=K[i],d=Math.hypot(x,y,z)/k;
     if(d<1){last=i;const g=unit([x/o.r[0],y/o.r[1],z/o.r[2]]),t=(1-d)*k*rm;for(let j=0;j<3;j++)p[j]+=g[j]*t}}}}
  return{r,last}}
 /* 위팔뼈머리(공)와 뼈몸통·팔꿈치(원기둥)는 접선과 호로 바로 계산한다. 마디 사이로 뼈가 빠져나가 값이 튀는 일이 없다.
    도는 쪽(N)은 해부학에 맞춰 근육마다 정해 둔다. 원기둥은 쉬는 자세의 도는 각을 기억해 두고 이어서 센다. */
 solve(s,obs,F){const A=F[s.a],B=F[s.b],n=s.p.length,P=at(A,s.p[0]),Q=at(B,s.p[n-1]),ks=Object.keys(obs).filter(k=>k!=='T');
  if(!s.ref)s.ref={};
  const flex=F.p.elbow*D2,wr=(k,p,q)=>{const o=this.obst(k,F,obs[k]),N=qv(k==='S'?F.S.q:k==='J'?F.H0:F.H.q,unit(obs[k].slice(0,3)));
   if(k==='S')return sph(p,q,o,N);
   const g=cyl(p,q,o,N,s.ref[k]===undefined?undefined:s.ref[k]+(k==='E'?-flex:0));if(s.ref[k]===undefined)s.ref[k]=g.d;return g};
  let head=[P],start=P;
  if(obs.T){const X0=s.X||Q;let X=Q,t;for(let c=0;c<(ks.length?2:1);c++){t=this.tho(P,X,s.rest||s.p,A,B,s.scale.T);const a=t.last?t.r[t.last]:P;if(ks.length){const g=wr(ks[0],a,Q);X=g.x.length?g.x[0]:Q}}
   if(!ks.length)return fin(t.r,n);head=t.r.slice(0,t.last+1);start=head[head.length-1]}
  if(s.via&&ks[0]==='S'){const v=at(F.H,s.p[s.via]),g=wr('S',P,v);head=[P,...g.x,v];start=v;ks.shift()}
  // 남은 뼈를 차례로 감는다. 둘이면 서로의 접점을 끝점으로 번갈아 맞춘다
  const W=ks.map(()=>null);for(let c=0;c<(ks.length>1?6:1);c++)for(let i=ks.length-1;i>=0;i--){let p=start,q=Q;for(let j=0;j<i;j++)if(W[j]&&W[j].length)p=W[j][W[j].length-1];for(let j=ks.length-1;j>i;j--)if(W[j]&&W[j].length)q=W[j][0];W[i]=wr(ks[i],p,q).x}
  return fin([...head,...W.flat().filter(Boolean),Q],n)}
 lengths(p,only){const F=this.pose(p);return this.m.mus.map(mu=>{if(only&&!only.includes(mu.id))return null;const st=mu.st.map(s=>{const r=this.solve(s,mu.obs,F);r.d=(r.L/s.L0-1)*100;return r}),d=st.map(r=>r.d);return{id:mu.id,st,mean:d.reduce((a,b)=>a+b,0)/d.length,min:Math.min(...d),max:Math.max(...d)}})}
}
// 이은 점들의 길이와, 그림에 쓸 n개의 고른 점
function fin(P,n){const c=[0];for(let i=1;i<P.length;i++)c.push(c[i-1]+len(sub(P[i],P[i-1])));const L=c[c.length-1],p=[];let k=0;for(let i=0;i<n;i++){const t=L*i/(n-1);while(k<P.length-2&&c[k+1]<t)k++;const u=c[k+1]>c[k]?(t-c[k])/(c[k+1]-c[k]):0;p.push([0,1,2].map(j=>P[k][j]+(P[k+1][j]-P[k][j])*Math.min(1,u)))}return{p,L}}
const ARC=24,wrap=a=>a-2*Math.PI*Math.round(a/2/Math.PI);
function rot(v,k,a){const c=Math.cos(a),s=Math.sin(a),x=cross(k,v),d=dot(k,v)*(1-c);return[0,1,2].map(i=>v[i]*c+x[i]*s+k[i]*d)}
/* 공을 감는 길. 정해 둔 쪽(N)으로 지나면 공 중심과 두 끝이 만드는 면 위의 접선-호-접선이다.
   반대쪽으로 넘어가려 하면 뼈가 그쪽으로 이어져 있다고 보고(N을 축으로 한 원기둥) 옆으로만 비켜 가게 한다. 둘 사이는 부드럽게 섞는다. */
function sph(P,Q,o,N){const a=sub(P,o.c),b=sub(Q,o.c),la=len(a),lb=len(b),R=Math.min(o.R,la*.999,lb*.999),ab=sub(b,a),t=Math.max(0,Math.min(1,-dot(a,ab)/dot(ab,ab))),m=add(a,mul(ab,t)),h=dot(m,N)/R;
 const ball=()=>{if(len(m)>=R)return[];const k=unit(cross(a,b)),pa=Math.acos(R/la),w=Math.acos(Math.max(-1,Math.min(1,dot(a,b)/la/lb)))-pa-Math.acos(R/lb);if(w<=0)return[];const u=mul(a,R/la),x=[];for(let i=0;i<=ARC;i++)x.push(add(o.c,rot(u,k,pa+w*i/ARC)));return x};
 if(h>=.35)return{x:ball()};
 const side=cyl(P,Q,{c:o.c,u:N,R},[N[1]||1,-N[0],N[2]*.5],0).x;if(h<=-.35)return{x:side};
 const A=ball();if(!A.length&&!side.length)return{x:[]};const u=(h+.35)/.7,w=u*u*(3-2*u),f=x=>fin([P,...x,Q],ARC+1).p,B1=f(A),B2=f(side);return{x:B1.map((p,i)=>[0,1,2].map(j=>p[j]*w+B2[i][j]*(1-w))).slice(1,-1)}}
// 원기둥을 감는 길: 축을 따라 본 접선-호-접선을 펼친 나선. ref는 이어서 셀 각도
function cyl(P,Q,o,N,ref){const f=p=>{const v=sub(p,o.c),h=dot(v,o.u);return{h,v:sub(v,mul(o.u,h))}},a=f(P),b=f(Q),nn=unit(f(add(o.c,N)).v),e=cross(o.u,nn),an=v=>Math.atan2(dot(v,e),dot(v,nn)),ta=an(a.v),raw=wrap(an(b.v)-ta);
 // 처음 한 번: 두 끝 사이에서 N(각도 0)을 지나는 쪽을 고른다
 let d;if(ref===undefined){const tb=an(b.v);d=tb-ta}else d=raw+2*Math.PI*Math.round((ref-raw)/2/Math.PI);
 const la=len(a.v),lb=len(b.v),R=Math.min(o.R,la*.999,lb*.999),g=Math.abs(d),s=Math.sign(d)||1,pa=Math.acos(R/la),pb=Math.acos(R/lb),w=g-pa-pb;if(w<=0)return{x:[],d};
 const t1=Math.sqrt(la*la-R*R),t2=Math.sqrt(lb*lb-R*R),L=t1+R*w+t2,x=[];for(let i=0;i<=ARC;i++){const y=ta+s*(pa+w*i/ARC),h=a.h+(b.h-a.h)*(t1+R*w*i/ARC)/L;x.push(add(o.c,add(mul(o.u,h),add(mul(nn,R*Math.cos(y)),mul(e,R*Math.sin(y))))))}return{x,d}}
G.MuscleModel={Model,NEUTRAL,scapOf,at,qv,qm,qft,qmix,sub,add,unit,len,qc};
})(typeof window!=='undefined'?window:globalThis);

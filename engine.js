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
/* 팔을 올릴 때 어깨뼈가 함께 움직이는 양(옆으로 올릴 때는 위팔 가쪽돌림도 최대 45° 함께): fix=1이면 어깨뼈를 멈추고 위팔만 움직인다. 올림각 30°부터 전체의 1/3을 위쪽돌림으로, 끝에서 뒤쪽기울임 20°. 교과서 비율(2:1)을 단순화한 값. */
function scapOf(p){const on=p.follow&&!p.fix;let e=on?Math.max(0,p.elev):0,u=e<=30?e*.1:3+(e-30)*.38,t=-20*Math.max(0,(e-30)/140);if(on&&p.elev<0)t+=-p.elev*.15;return{up:p.up+u,tilt:p.tilt*-1+t,prot:p.prot,lift:p.lift}}
class Model{
 constructor(m){this.m=m;const J=this.J=m.J;this.upAxis=unit(sub(J.gh,J.elb));this.shaft=[add(J.gh,mul(this.upAxis,-.035)),add(J.elb,mul(this.upAxis,.03))];
  const T0=this.pose(NEUTRAL);
  m.mus.forEach(mu=>mu.st.forEach(s=>{s.rest=null;s.scale=null;s.scale=this.clear(s,mu.obs,T0);const r=this.solve(s,mu.obs,T0);s.rest=r.p;s.L0=r.L}))}
 grid(pr,el,up){const g=this.m.scap,loc=(A,x)=>{x=Math.max(A[0],Math.min(A[A.length-1],x));let i=0;while(i<A.length-2&&x>A[i+1])i++;return[i,(x-A[i])/(A[i+1]-A[i])]};
  const[a,s]=loc(g.pr,pr),[b,t]=loc(g.el,el),[c,u]=loc(g.up,up),nb=g.el.length,nc=g.up.length,q=[0,0,0,0],m=[0,0,0];
  for(let i=0;i<2;i++)for(let j=0;j<2;j++)for(let k=0;k<2;k++){const w=(i?s:1-s)*(j?t:1-t)*(k?u:1-u),r=g.g[((a+i)*nb+b+j)*nc+c+k];for(let n=0;n<4;n++)q[n]+=w*r[n];for(let n=0;n<3;n++)m[n]+=w*r[4+n]}
  return{q:qn(q),m}}
 pose(p){const J=this.J,s=scapOf(p),g=this.grid(s.prot,s.lift,s.up);
  // 앞뒤 기울임: 어깨뼈 가시 방향(좌우축)을 따라 봉우리빗장관절 근처를 축으로
  const S0=fr(g.q,J.scc,g.m),ax=qv(g.q,unit([.86,.5,0])),tq=qax(ax,s.tilt),pv=at(S0,J.ac);
  const S=fr(qm(tq,g.q),J.scc,add(qv(tq,sub(g.m,pv)),pv));
  const a0=sub(J.ac,J.sc),a1=sub(at(S,J.ac),J.sc),C=fr(qft(a0,a1),J.sc,J.sc);
  // 위팔: 가슴우리를 기준으로 한 방향. plane 0=앞(굽힘) 90=옆(벌림), rot +는 가쪽돌림
  const pl=p.plane*D2,axis=[-Math.cos(pl),Math.sin(pl),0];
  const H0=qax(axis,p.elev),er=p.rot+(p.follow?45*Math.max(0,Math.min(1,(p.elev-60)/90))*Math.max(0,Math.min(1,p.plane/90)):0),Hq=qm(H0,qax(this.upAxis,-er)),H=fr(Hq,J.gh,at(S,J.gh));
  const Uq=qm(Hq,qax(X,-p.elbow)),U=fr(Uq,J.elb,at(H,J.elb));
  return{T:ID,C,S,H,U,s,H0}}
 obst(k,F,n){const J=this.J;
  if(k==='T')return{c:this.m.tho.c,r:this.m.tho.r};
  if(k==='S')return{c:F.H.o,r:[1,1,1].map(()=>this.m.Rh+.002)};
  if(k==='J'){return{a:at(F.H,this.shaft[0]),b:at(F.H,this.shaft[1]),R:.0115}}
  return{a:at(F.H,add(J.elb,[-.02,-.002,0])),b:at(F.H,add(J.elb,[.02,-.002,0])),R:(n&&n[3])||.0135}}
 // 쉬는 자세에서 가닥이 장애물 안에 걸리지 않도록 가닥마다 장애물 크기를 맞춘다
 clear(s,obs,F){const o={},n=s.p.length;for(const k in obs){const b=this.obst(k,F,obs[k]),d=s.p.map(p=>b.r?len([0,1,2].map(j=>(p[j]-b.c[j])/b.r[j])):capd(p,b).d/b.R);
  // 가슴우리는 마디마다(척추 옆 오목한 곳은 타원체보다 안쪽), 나머지는 가닥에 하나
  if(k==='T')o[k]=d.map((x,i)=>{const q=Math.min(...d.slice(Math.max(0,i-1),i+2));return Math.max(.35,Math.min(1.1,q))});else o[k]=Math.max(.35,Math.min(1,...d.slice(3,n-3)))}return o}
 solve(s,obs,F,sweeps=90){const n=s.p.length,A=F[s.a],B=F[s.b],r=[];
  for(let i=0;i<n;i++){const u=i/(n-1),p=(s.rest||s.p)[i],a=at(A,p),b=at(B,p);r.push([a[0]+(b[0]-a[0])*u,a[1]+(b[1]-a[1])*u,a[2]+(b[2]-a[2])*u])}
  if(s.via)r[s.via]=at(F.H,s.p[s.via]);
  const O=Object.keys(obs).map(k=>[this.obst(k,F,obs[k]),s.scale[k],obs[k]===1?null:qv(k==='S'?F.S.q:k==='J'&&s.b==='H'?F.H0:F.H.q,unit(obs[k].slice(0,3))),k]);
  for(let it=0;it<sweeps;it++){const w=it<sweeps-25?1.6:1;
   for(let i=1;i<n-1;i++){if(i===s.via)continue;const p=r[i],a=r[i-1],b=r[i+1];for(let j=0;j<3;j++)p[j]+=w*((a[j]+b[j])/2-p[j]);
    if(i>1&&i<n-2)for(const[o,k,N,key]of O){
     if(key==='S'&&s.via&&i>s.via)continue;
     if(!N){const x=(p[0]-o.c[0])/o.r[0],y=(p[1]-o.c[1])/o.r[1],z=(p[2]-o.c[2])/o.r[2],K=k[i],d=Math.hypot(x,y,z)/K;
      if(d<1){const g=unit([x/o.r[0],y/o.r[1],z/o.r[2]]),t=(1-d)*K*Math.min(...o.r);for(let j=0;j<3;j++)p[j]+=g[j]*t}}
     else{ // 공(위팔뼈머리)이나 기둥(뼈몸통): 정해 둔 쪽(N)으로만 돌아가게 한다
      const R=(o.R||o.r[0])*k,v=o.r?sub(p,o.c):capd(p,o).v,h=dot(v,N),l=sub(v,mul(N,h)),ll=len(l);
      if(h<0?(ll<R&&h>-1.3*R):Math.hypot(ll,h)<R){const q=h<0?0:h,m=Math.hypot(ll,q)||1e-6;
       const t=h<0?add(l,mul(N,Math.sqrt(R*R-ll*ll))):mul(v,R/m);for(let j=0;j<3;j++)p[j]+=t[j]-v[j]}}}}}
  let L=0;for(let i=1;i<n;i++)L+=len(sub(r[i],r[i-1]));return{p:r,L}}
 lengths(p,only){const F=this.pose(p);return this.m.mus.map(mu=>{if(only&&!only.includes(mu.id))return null;const st=mu.st.map(s=>{const r=this.solve(s,mu.obs,F);r.d=(r.L/s.L0-1)*100;return r}),d=st.map(r=>r.d);return{id:mu.id,st,mean:d.reduce((a,b)=>a+b,0)/d.length,min:Math.min(...d),max:Math.max(...d)}})}
}
function capd(p,o){const ab=sub(o.b,o.a),t=Math.max(0,Math.min(1,dot(sub(p,o.a),ab)/dot(ab,ab))),v=sub(p,add(o.a,mul(ab,t)));return{d:len(v),v,t}}
G.MuscleModel={Model,NEUTRAL,scapOf,at,qv,qm,qft,qmix,sub,add,unit,len,qc};
})(typeof window!=='undefined'?window:globalThis);

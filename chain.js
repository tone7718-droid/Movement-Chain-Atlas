/* 다리·아래팔·척추용 계산. 뼈는 관절로 이어진 틀(frame)이고, 근육 가닥은 마디마다 "사슬의 어디를 따라가는지(s)"를 가진다.
   s가 정수면 그 뼈에 고정, 소수면 두 뼈 움직임을 섞는다. 그래서 관절을 감아 도는 근육도 튀지 않고 이어진다. 길이는 마디를 곧게 이은 합. */
(function(G){
const{at,qv,qm,qmix,sub,add,len}=G.MuscleModel;
const qax=(u,deg)=>{const a=deg*Math.PI/360,s=Math.sin(a);return[u[0]*s,u[1]*s,u[2]*s,Math.cos(a)]},dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],mul=(a,k)=>a.map(x=>x*k),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],mix=(a,b,t)=>[0,1,2].map(i=>a[i]+(b[i]-a[i])*t);
class ChainModel{
 constructor(m,{fit=false}={}){this.fit=fit;this.m=m;m.mus.forEach(mu=>mu.st.forEach(s=>{const r=this.trace(s,this.pose({}));s.rest=r.p;s.L0=r.L}))}
 pose(p){const F={};
  for(const f of this.m.fr){const P=f.par?F[f.par]:{q:[0,0,0,1],c:f.c,o:f.c};let q=[0,0,0,1],o=f.c; // 부모 틀 안에서의 움직임: x -> q*(x-c)+o
   for(let i=f.ops.length-1;i>=0;i--){const[t,key,k,ax,c]=f.ops[i],v=(p[key]||0)*k;if(t==='t'){const w=(p[key]||0)/k;o=add(o,ax.map(x=>x*w));continue}if(!v)continue;const r=qax(ax,v);q=qm(r,q);o=add(qv(r,sub(o,c)),c)}
   // Shift the rotation centre and the resting registration separately.
   // All descendants and muscle attachments inherit the same rigid transform.
   let c=f.c;
   if(this.fit&&f.id==='F'&&f.par==='P'){
    const pivot=[-.00290,-.00147,.00040];
    c=add(c,pivot);
    o=add(add(o,pivot),[-.00145,.00008,.00026]);
   }
   if(this.fit&&f.id==="R"&&f.par==="U"){
    // Smooth radioulnar glide in the ulna frame. Zero at both endpoints.
    const t=Math.max(0,1-(((p.pron||0)-107)/41)**2);
    o=add(o,[.00125*t*t,0,0]);
   }
   F[f.id]={q:qm(P.q,q),c,o:at(P,o)}}
  return F}
 // 이음새의 중심은 두 틀 가운데 자식 쪽 관절
 seam(a,b){const f=this.par||(this.par=Object.fromEntries(this.m.fr.map(f=>[f.id,f.par])));return f[b]===a?b:a}
 trace(s,F){const n=s.k.length,q=[],P=[];
  for(const[u,x,y,z]of s.k){const p=[x,y,z],i=Math.min(s.ch.length-2,Math.floor(u)),t=u-i,A=F[s.ch[i]],B=F[s.ch[i+1]];
   if(t<1e-4){P.push(at(A,p));q.push(A.q)}else if(t>1-1e-4){P.push(at(B,p));q.push(B.q)}
   else{const c=F[this.seam(s.ch[i],s.ch[i+1])].c,Q=qmix(A.q,B.q,t);P.push(add(qv(Q,sub(p,c)),mix(at(A,c),at(B,c),t)));q.push(Q)}}
  if(s.w)return this.wind(s,F,P,q);
  let L=0;for(let i=1;i<n;i++)L+=len(sub(P[i],P[i-1]));
  return{L,p:s.n.map(([i,t])=>mix(P[i],P[i+1],t)),q:s.n.map(([i,t])=>qmix(q[i],q[i+1],t))}}
 /* 끝에서 뼈를 감는 힘줄(위팔두갈래근과 노뼈). 마지막 마디가 원기둥 w(c 중심, u 축, r 반지름, s 도는 쪽) 겉의 닿는곳에서 접선까지 호로 감고, 거기서 곧게 간다.
    닿는곳에서 잰 각이 -90°~270°라고 보고 이어서 센다. 살의 방향은 마지막 1/5에서만 끝 뼈를 따라 돈다 */
 wind(s,F,P,q){const w=s.w,n=P.length,E=F[s.b],c=at(E,w.c),u=qv(E.q,w.u),A=P[n-2],B=P[n-1],h=p=>dot(sub(p,c),u),f=p=>sub(sub(p,c),mul(u,h(p))),a=f(A),b=f(B),la=len(a),R=Math.min(w.r,la*.999),ex=mul(b,1/len(b)),ey=mul(cross(u,ex),w.s);
  let g=Math.atan2(dot(a,ey),dot(a,ex));if(g<-Math.PI/2)g+=2*Math.PI;
  const t=g-Math.acos(R/la),ha=h(A),hb=h(B),X=[A];if(t>0){const l1=Math.sqrt(la*la-R*R),l=l1+R*t;for(let i=0;i<12;i++){const y=t*(1-i/12);X.push(add(c,add(mul(u,ha+(hb-ha)*(l1+R*(t-y))/l),add(mul(ex,R*Math.cos(y)),mul(ey,R*Math.sin(y))))))}}
  X.push(B);const d=[0];for(let i=1;i<X.length;i++)d.push(d[i-1]+len(sub(X[i],X[i-1])));const T=d[d.length-1];let L=T;for(let i=1;i<n-1;i++)L+=len(sub(P[i],P[i-1]));
  const on=t=>{let i=1;while(i<X.length-1&&d[i]<T*t)i++;return mix(X[i-1],X[i],(T*t-d[i-1])/(d[i]-d[i-1]))};
  return{L,p:s.n.map(([i,t])=>i<n-2?mix(P[i],P[i+1],t):on(t)),q:s.n.map(([i,t])=>i<n-2?qmix(q[i],q[i+1],t):qmix(q[n-2],q[n-1],Math.max(0,t*5-4)))}}
 lengths(p,only){const F=this.pose(p);return this.m.mus.map(mu=>{if(only&&!only.includes(mu.id))return null;const st=mu.st.map(s=>{const r=this.trace(s,F);r.d=(r.L/s.L0-1)*100;return r}),d=st.map(r=>r.d);return{id:mu.id,st,mean:d.reduce((a,b)=>a+b,0)/d.length,min:Math.min(...d),max:Math.max(...d)}})}
}
G.ChainModel=ChainModel;
})(typeof window!=='undefined'?window:globalThis);

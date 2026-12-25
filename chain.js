/* 다리·아래팔·척추용 계산. 뼈는 관절로 이어진 틀(frame)이고, 근육 가닥은 마디마다 "사슬의 어디를 따라가는지(s)"를 가진다.
   s가 정수면 그 뼈에 고정, 소수면 두 뼈 움직임을 섞는다. 그래서 관절을 감아 도는 근육도 튀지 않고 이어진다. 길이는 마디를 곧게 이은 합. */
(function(G){
const{at,qv,qm,qmix,sub,add,len}=G.MuscleModel;
const qax=(u,deg)=>{const a=deg*Math.PI/360,s=Math.sin(a);return[u[0]*s,u[1]*s,u[2]*s,Math.cos(a)]},mix=(a,b,t)=>[0,1,2].map(i=>a[i]+(b[i]-a[i])*t);
class ChainModel{
 constructor(m){this.m=m;m.mus.forEach(mu=>mu.st.forEach(s=>{const r=this.trace(s,this.pose({}));s.rest=r.p;s.L0=r.L}))}
 pose(p){const F={};
  for(const f of this.m.fr){const P=f.par?F[f.par]:{q:[0,0,0,1],c:f.c,o:f.c};let q=[0,0,0,1],o=f.c; // 부모 틀 안에서의 움직임: x -> q*(x-c)+o
   for(let i=f.ops.length-1;i>=0;i--){const[t,key,k,ax,c]=f.ops[i],v=(p[key]||0)*k;if(t==='t'){const w=(p[key]||0)/k;o=add(o,ax.map(x=>x*w));continue}if(!v)continue;const r=qax(ax,v);q=qm(r,q);o=add(qv(r,sub(o,c)),c)}
   F[f.id]={q:qm(P.q,q),c:f.c,o:at(P,o)}}
  return F}
 // 이음새의 중심은 두 틀 가운데 자식 쪽 관절
 seam(a,b){const f=this.par||(this.par=Object.fromEntries(this.m.fr.map(f=>[f.id,f.par])));return f[b]===a?b:a}
 trace(s,F){const n=s.k.length,q=[],P=[];
  for(const[u,x,y,z]of s.k){const p=[x,y,z],i=Math.min(s.ch.length-2,Math.floor(u)),t=u-i,A=F[s.ch[i]],B=F[s.ch[i+1]];
   if(t<1e-4){P.push(at(A,p));q.push(A.q)}else if(t>1-1e-4){P.push(at(B,p));q.push(B.q)}
   else{const c=F[this.seam(s.ch[i],s.ch[i+1])].c,Q=qmix(A.q,B.q,t);P.push(add(qv(Q,sub(p,c)),mix(at(A,c),at(B,c),t)));q.push(Q)}}
  let L=0;for(let i=1;i<n;i++)L+=len(sub(P[i],P[i-1]));
  return{L,p:s.n.map(([i,t])=>mix(P[i],P[i+1],t)),q:s.n.map(([i,t])=>qmix(q[i],q[i+1],t))}}
 lengths(p,only){const F=this.pose(p);return this.m.mus.map(mu=>{if(only&&!only.includes(mu.id))return null;const st=mu.st.map(s=>{const r=this.trace(s,F);r.d=(r.L/s.L0-1)*100;return r}),d=st.map(r=>r.d);return{id:mu.id,st,mean:d.reduce((a,b)=>a+b,0)/d.length,min:Math.min(...d),max:Math.max(...d)}})}
}
G.ChainModel=ChainModel;
})(typeof window!=='undefined'?window:globalThis);

/* 3D 화면: 뼈는 틀대로 옮기고, 근육 살은 계산된 가닥을 따라 붙여 움직인다. */
(function(G){
const{at,qv,qm,qft,qmix,sub,add,unit,len}=G.MuscleModel,T=G.THREE;
const LONG=[.16,.62,1],SHORT=[1,.42,.16],REST=[.80,.60,.54];
function bytes(b){const s=atob(b),u=new Uint8Array(s.length);for(let i=0;i<s.length;i++)u[i]=s.charCodeAt(i);return u}
function unpack(m){const q=new Uint16Array(bytes(m.v).buffer),p=new Float32Array(q.length);for(let i=0;i<q.length;i+=3)for(let j=0;j<3;j++)p[i+j]=q[i+j]*m.s+m.o[j];return{p,f:new Uint16Array(bytes(m.f).buffer)}}
// f: 그 관절에서 거의 그대로로 보는 폭(%)
function color(d,f=3){d*=3/f;const k=Math.max(0,Math.min(1,(Math.abs(d)-1.5)/28)),c=d>0?LONG:SHORT;const e=Math.abs(d)<3?0:.35+.65*Math.pow(k,.7);return REST.map((r,i)=>r+(c[i]-r)*e)}
const tan=(p,i)=>unit(sub(p[Math.min(p.length-1,i+1)],p[Math.max(0,i-1)]));
class View{
 constructor(el){this.el=el;this.sets=new Map();const R=this.R=new T.WebGLRenderer({antialias:true,alpha:true});R.setPixelRatio(Math.min(2,G.devicePixelRatio||1));R.outputEncoding=T.sRGBEncoding;el.appendChild(R.domElement);
  this.scene=new T.Scene();this.cam=new T.PerspectiveCamera(26,1,.05,20);this.mus=[];
  this.scene.add(new T.HemisphereLight(0xffffff,0x3a5a60,.5));const k=new T.DirectionalLight(0xffffff,.62);k.position.set(-1,2,1.2);this.cam.add(k);this.scene.add(this.cam);
  this.az=150;this.pol=8;this.zoom=1;this.aim=[-.1,.01,1.3];this.lift=0;this.focus=null;this.vw=null;this.drag();new ResizeObserver(()=>this.size()).observe(el);this.size()}
 // 부위 바꾸기: 뼈와 근육 그림은 부위마다 한 번만 만든다
 use(model){if(this.M===model)return;this.sets.forEach(s=>s.root.visible=false);this.M=model;const old=this.sets.get(model);if(old){old.root.visible=true;Object.assign(this,old);return}
  this.root=new T.Group();this.scene.add(this.root);
  const bm=new T.MeshStandardMaterial({color:0xe9dfc9,roughness:.85});this.bones=model.m.bone.map(b=>{const u=unpack(b.mesh),g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(u.p,3));g.setIndex(new T.BufferAttribute(u.f,1));g.computeVertexNormals();const o=new T.Mesh(g,bm);o.matrixAutoUpdate=false;this.root.add(o);return{o,fr:b.fr}});
  this.mus=model.m.mus.map((mu,mi)=>{const u=unpack(mu.mesh),g=new T.BufferGeometry(),n=u.p.length/3;g.setAttribute('position',new T.BufferAttribute(new Float32Array(u.p),3));g.setIndex(new T.BufferAttribute(u.f,1));g.computeVertexNormals();
   const mat=new T.MeshStandardMaterial({color:0xffffff,roughness:.7,side:T.DoubleSide}),o=new T.Mesh(g,mat);o.frustumCulled=false;o.userData.i=mi;this.root.add(o);
   // 꼭짓점마다 가장 가까운 가닥 마디 4개
   const nodes=[];mu.st.forEach((s,k)=>s.rest.forEach((p,i)=>nodes.push({k,i,p})));// 부채꼴 근육(big)은 더 많은 마디를 부드럽게 섞는다
   const big=mu.soft,K=big?10:4,eps=big?3e-4:2e-5,ix=new Uint16Array(n*K),w=new Float32Array(n*K);
   for(let v=0;v<n;v++){const p=[u.p[v*3],u.p[v*3+1],u.p[v*3+2]],best=[];for(let j=0;j<nodes.length;j++){const q=nodes[j].p,d=(q[0]-p[0])**2+(q[1]-p[1])**2+(q[2]-p[2])**2;if(best.length<K||d<best[K-1][0]){best.push([d,j]);best.sort((a,b)=>a[0]-b[0]);if(best.length>K)best.pop()}}
    let W=0;best.forEach((b,j)=>{const x=1/(b[0]+eps);w[v*K+j]=x;ix[v*K+j]=b[1];W+=x});for(let j=0;j<K;j++)w[v*K+j]/=W}
   mu.st.forEach(s=>s.tan=s.rest.map((_,i)=>tan(s.rest,i)));
   const lg=new T.BufferGeometry();lg.setAttribute('position',new T.BufferAttribute(new Float32Array(mu.st.reduce((a,s)=>a+s.rest.length-1,0)*6),3));const ln=new T.LineSegments(lg,new T.LineBasicMaterial({color:0xffc933,depthTest:false}));ln.renderOrder=5;ln.frustumCulled=false;ln.visible=false;this.root.add(ln);
   // 살이 갈비뼈를 뚫지 않게 하는 바깥 경계(그림에만 쓰고 길이 계산에는 쓰지 않는다)
   let cap=null;if(mu.obs.T){const o=model.m.tho;cap=new Float32Array(n);for(let v=0;v<n;v++)cap[v]=Math.min(1.2,Math.hypot((u.p[v*3]-o.c[0])/o.r[0],(u.p[v*3+1]-o.c[1])/o.r[1],(u.p[v*3+2]-o.c[2])/o.r[2]))}
   return{K,cap,mu,o,g,rest:u.p,nodes,ix,w,n,ln}});
  this.sets.set(model,{root:this.root,bones:this.bones,mus:this.mus})}
 /* 먼 부위 연결 점선. 길이 색(파랑·주황)이나 계산 가닥(노랑)과 헷갈리지 않게 연보라 점으로만 그린다. l.q: 지금 계산된 가닥(m) 또는 고정된 좌표(k, pt) */
 setLink(l,P){this.lk=l;this.lp=P;if(!this.dots){const c=document.createElement('canvas');c.width=c.height=32;const x=c.getContext('2d');x.fillStyle='#fff';x.beginPath();x.arc(16,16,15,0,7);x.fill();const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(new Float32Array(900),3));
   this.dots=new T.Points(g,new T.PointsMaterial({size:7*this.R.getPixelRatio(),sizeAttenuation:false,map:new T.CanvasTexture(c),color:0xe3c4ff,transparent:true,alphaTest:.4,depthTest:false}));this.dots.frustumCulled=false;this.dots.renderOrder=6;this.scene.add(this.dots);this.tag=document.createElement('div');this.tag.className='ltag';this.el.appendChild(this.tag)}
  this.dots.visible=!!l;this.tag.hidden=!l;if(l){this.tag.textContent=l.e;if(this.last)this.linkPts(...this.last)}}
 linkPts(F,res){const pts=[];for(const s of this.lk.q){let a;if(s.m){const i=this.M.m.mus.findIndex(u=>u.id===s.m);a=res[i].st[s.j].p}else a=(s.pt||this.lp[s.k]).map(p=>at(F[s.f],p));pts.push(...(s.r?[...a].reverse():a))}
  const o=[pts[0]],gap=.021;let left=gap;for(let i=1;i<pts.length;i++){let a=pts[i-1];const b=pts[i];let d=len(sub(b,a));while(d>=left){a=a.map((x,j)=>x+(b[j]-x)*left/d);o.push(a);d-=left;left=gap}left-=d}
  this.lpts=o;const A=this.dots.geometry.attributes.position,n=Math.min(300,o.length);for(let i=0;i<n;i++)A.setXYZ(i,...o[i]);A.needsUpdate=true;this.dots.geometry.setDrawRange(0,n)}
 // 점선 전체가 들어오는 카메라
 linkView(){const lo=[9,9,9],hi=[-9,-9,-9];for(const p of this.lpts)for(let j=0;j<3;j++){lo[j]=Math.min(lo[j],p[j]);hi[j]=Math.max(hi[j],p[j])}const h=Math.max(hi[2]-lo[2],(hi[0]-lo[0])*1.2,.5);return{aim:lo.map((x,j)=>(x+hi[j])/2),d:Math.max(1.6,h*3.1+.45)}}
 ghost(bones,name){this.ghostOf=name||null;if(this.gh)this.gh.visible=false;if(!bones){this.draw();return}this.ghs=this.ghs||{};let g=this.ghs[name];if(!g){g=this.ghs[name]=new T.Group();const m=new T.MeshStandardMaterial({color:0xbfc9c0,roughness:.9,transparent:true,opacity:.38});bones.forEach(b=>{const u=unpack(b.mesh),e=new T.BufferGeometry();e.setAttribute('position',new T.BufferAttribute(u.p,3));e.setIndex(new T.BufferAttribute(u.f,1));e.computeVertexNormals();g.add(new T.Mesh(e,m))});this.scene.add(g)}g.visible=true;this.gh=g;this.draw()}
 size(){const w=this.el.clientWidth||1,h=this.el.clientHeight||1;this.R.setSize(w,h,false);this.cam.aspect=w/h;if(w>620)this.cam.setViewOffset(w,h,-w*.05,-h*.03,w,h);else this.cam.setViewOffset(w,h,0,-h*.06,w,h);this.cam.updateProjectionMatrix();this.draw()}
 drag(){const c=this.R.domElement;let p=null,mv=0;c.style.touchAction='pan-y';
  c.addEventListener('pointerdown',e=>{p=[e.clientX,e.clientY];mv=0;if(e.pointerType==='mouse')c.setPointerCapture(e.pointerId)});
  c.addEventListener('pointermove',e=>{if(!p)return;const dx=e.clientX-p[0],dy=e.clientY-p[1];mv+=Math.abs(dx)+Math.abs(dy);p=[e.clientX,e.clientY];this.az-=dx*.5;if(e.pointerType==='mouse')this.pol=Math.max(-50,Math.min(70,this.pol+dy*.4));this.draw()});
  c.addEventListener('pointerup',e=>{if(p&&mv<6&&this.onpick){const r=c.getBoundingClientRect(),v=new T.Vector2((e.clientX-r.left)/r.width*2-1,1-(e.clientY-r.top)/r.height*2),rc=new T.Raycaster();rc.setFromCamera(v,this.cam);const h=rc.intersectObjects(this.mus.map(m=>m.o).filter(o=>o.material.opacity>.5))[0];this.onpick(h?this.mus[h.object.userData.i].mu.id:null)}p=null});
  c.addEventListener('pointercancel',()=>p=null)}
 look(az,pol=8,zoom=1){this.az=az;this.pol=pol;this.zoom=zoom;this.draw()}
 // pose: 뼈 틀, res: 근육별 가닥
 update(F,res,focus,flat=3){this.last=[F,res];if(this.lk)this.linkPts(F,res);this.focus=focus;this.lift=this.vw?0:Math.max(0,Math.min(1,(F.U.o[2]-1.1)/.5));
  this.bones.forEach(b=>{const f=F[b.fr],q=f.q,m=new T.Matrix4().makeRotationFromQuaternion(new T.Quaternion(q[0],q[1],q[2],q[3])),t=at(f,[0,0,0]);m.setPosition(t[0],t[1],t[2]);b.o.matrix.copy(m)});
  this.mus.forEach((m,i)=>{const r=res[i],Q=[],P=[];
   m.mu.st.forEach((s,k)=>{const p=r.st[k].p,qs=r.st[k].q;if(qs){const n=p.length;for(let j=0;j<n;j++){const e=Math.min(1,Math.min(j,n-1-j)/3),t=qft(qv(qs[j],s.tan[j]),tan(p,j));Q.push(qm(qmix([0,0,0,1],t,e),qs[j]));P.push(p[j])}return}const qa=F[s.a].q,qb=F[s.b].q,n=p.length;for(let j=0;j<n;j++){const t=tan(p,j),u=j/(n-1),A=qm(qft(qv(qa,s.tan[j]),t),qa),B=qm(qft(qv(qb,s.tan[j]),t),qb);Q.push(qmix(A,B,u));P.push(p[j])}});
   const a=m.g.attributes.position.array,R=m.rest,K=m.K;
   for(let v=0;v<m.n;v++){let x=0,y=0,z=0;for(let j=0;j<K;j++){const k=m.ix[v*K+j],w=m.w[v*K+j],q=Q[k],c=m.nodes[k].p,o=P[k],vx=R[v*3]-c[0],vy=R[v*3+1]-c[1],vz=R[v*3+2]-c[2];
     const tx=2*(q[1]*vz-q[2]*vy),ty=2*(q[2]*vx-q[0]*vz),tz=2*(q[0]*vy-q[1]*vx);
     x+=w*(o[0]+vx+q[3]*tx+q[1]*tz-q[2]*ty);y+=w*(o[1]+vy+q[3]*ty+q[2]*tx-q[0]*tz);z+=w*(o[2]+vz+q[3]*tz+q[0]*ty-q[1]*tx)}
    if(m.cap){const o=this.M.m.tho,X=(x-o.c[0])/o.r[0],Y=(y-o.c[1])/o.r[1],Z=(z-o.c[2])/o.r[2],d=Math.hypot(X,Y,Z),c=m.cap[v];if(d<c){const k=c/(d||1);x=o.c[0]+X*k*o.r[0];y=o.c[1]+Y*k*o.r[1];z=o.c[2]+Z*k*o.r[2]}}
    a[v*3]=x;a[v*3+1]=y;a[v*3+2]=z}
   m.g.attributes.position.needsUpdate=true;m.g.computeVertexNormals();
   const c=color(r.mean,flat),on=!focus||focus===m.mu.id;m.o.material.color.setRGB(c[0],c[1],c[2]).convertSRGBToLinear();const tr=!on;if(m.o.material.transparent!==tr){m.o.material.transparent=tr;m.o.material.needsUpdate=true}m.o.material.opacity=on?1:.1;m.o.material.depthWrite=on;m.o.renderOrder=on?0:2;
   m.ln.visible=focus===m.mu.id;if(m.ln.visible){const l=m.ln.geometry.attributes.position.array;let k=0;r.st.forEach(s=>{for(let j=1;j<s.p.length;j++){for(const q of[s.p[j-1],s.p[j]]){l[k++]=q[0];l[k++]=q[1];l[k++]=q[2]}}});m.ln.geometry.attributes.position.needsUpdate=true}});
  this.draw()}
 draw(){if(this.q)return;this.q=requestAnimationFrame(()=>{this.q=0;const a=this.az*Math.PI/180,p=this.pol*Math.PI/180,as=this.cam.aspect,w=this.vw,d=w?w.d*(as<1?.95/Math.max(.62,as):1)/this.zoom:((as<1?1.75/Math.max(.62,as):2.0)+this.lift*.45)/this.zoom,c=w?w.aim:[this.aim[0],this.aim[1],this.aim[2]+.03+this.lift*.09-Math.max(0,this.zoom-1)*.22];
  this.cam.up.set(0,0,1);this.cam.position.set(c[0]+Math.sin(a)*Math.cos(p)*d,c[1]-Math.cos(a)*Math.cos(p)*d,c[2]+Math.sin(p)*d);this.cam.lookAt(c[0],c[1],c[2]);if(this.lk){this.cam.updateMatrixWorld();const e=this.lpts[this.lpts.length-1],q=new T.Vector3(e[0],e[1],e[2]).project(this.cam),W=this.el.clientWidth,H=this.el.clientHeight,tw=this.tag.offsetWidth;this.tag.style.transform=`translate(${Math.max(8,Math.min(W-tw-8,(q.x+1)/2*W+8))}px,${Math.max(8,Math.min(H-34,(1-q.y)/2*H-14))}px)`}this.R.render(this.scene,this.cam)})}
}
G.MuscleView={View,color};
})(window);

/* 정사영 화면에 삼각형을 그리고 재질과 음영을 입힌다. render.py가 부른다.
   색, 음영 값과 주변 가림 방식은 ChatGPT가 만든 전거근 v2의 shade.cpp를 옮긴 것이다.
   근육 결은 쉬는 자세의 좌표와 fld만 사용한다. 힘줄의 양 끝 길이는 아래에서 조절한다. */
#include <math.h>
#include <stdlib.h>
#include <string.h>
typedef float F;
static F sat(F x){return x<0?0:x>1?1:x;}
static F sm(F t){t=sat(t);return t*t*(3-2*t);}
static F h2(int x,int y){unsigned h=x*37619u+y*1376312589u;h=(h^(h>>16))*0x7feb352du;h=(h^(h>>15))*0x846ca68bu;return (h^(h>>16))*(1.f/4294967296.f);}
static F h3(int x,int y,int z){return h2(x+z*7919,y^(z*104729));}
static F n2(F x,F y){int i=floorf(x),j=floorf(y);F a=sm(x-i),b=sm(y-j);return (h2(i,j)*(1-a)+a*h2(i+1,j))*(1-b)+b*(h2(i,j+1)*(1-a)+a*h2(i+1,j+1))-.5f;}
/* 격자 방향이 무늬로 보이지 않게 좌표를 비스듬히 돌려 읽는다 */
static F n3(const F*p,F s){F x=(.36f*p[0]+.48f*p[1]-.8f*p[2])*s,y=(-.8f*p[0]+.6f*p[1])*s,z=(.48f*p[0]+.64f*p[1]+.6f*p[2])*s;int i=floorf(x),j=floorf(y),k=floorf(z);F a=sm(x-i),b=sm(y-j),c=sm(z-k),r=0;
 for(int t=0;t<8;t++)r+=((t&1)?a:1-a)*((t&2)?b:1-b)*((t&4)?c:1-c)*h3(i+(t&1),j+((t>>1)&1),k+(t>>2));return r-.5f;}
static void dir(const F*g,const int*gn,const F*go,F gh,const F*p,F*d){F q[3];int i[3];for(int j=0;j<3;j++){q[j]=(p[j]-go[j])/gh;if(q[j]<0)q[j]=0;if(q[j]>gn[j]-1.001f)q[j]=gn[j]-1.001f;i[j]=q[j];q[j]-=i[j];}
 d[0]=d[1]=d[2]=0;for(int t=0;t<8;t++){int a=t&1,b=(t>>1)&1,c=t>>2;F w=(a?q[0]:1-q[0])*(b?q[1]:1-q[1])*(c?q[2]:1-q[2]);const F*v=g+3*(((i[0]+a)*gn[1]+i[1]+b)*gn[2]+i[2]+c);for(int j=0;j<3;j++)d[j]+=w*v[j];}
 F l=sqrtf(d[0]*d[0]+d[1]*d[1]+d[2]*d[2])+1e-9f;for(int j=0;j<3;j++)d[j]/=l;}
/* Muscle material only. Coordinates are metres in the rest pose.
   u=0 and u=1 refer to the two ends, independent of anatomical naming.
   Fractions denote the centres of the two transition zones. 0 disables an end.
   Change defaults here, or set per muscle before draw on the same thread.
   Example: shade_set_tendon(.04f,.12f);
   If several muscles share a draw, use zero-based triangle ranges [first,end):
       shade_tendon_range(120,420,.03f,.08f);
   Later matches win. shade_set_tendon clears ranges. Reset between scenes
   with shade_set_tendon(SHADE_START, SHADE_END). No caller changes required. */
#define SHADE_START 0.f
#define SHADE_END   .075f
#define SHADE_RANGES 128
typedef struct { F start, end; } Tendon;
typedef struct { int first, limit; Tendon length; } TendonRange;
static _Thread_local Tendon baseLength={SHADE_START,SHADE_END};
static _Thread_local TendonRange ranges[SHADE_RANGES];
static _Thread_local int rangeCount;
static Tendon lengths(F a,F b){
    Tendon t={fminf(.45f,fmaxf(a,0)), fminf(.45f,fmaxf(b,0))};
    return t;
}
void shade_set_tendon(F start,F end){
    baseLength=lengths(start,end);
    rangeCount=0;
}
int shade_tendon_range(int first,int limit,F start,F end){
    if(first<0 || limit<=first || rangeCount>=SHADE_RANGES) return -1;
    ranges[rangeCount++]=(TendonRange){first,limit,lengths(start,end)};
    return 0;
}
static Tendon lengthAt(int tri){
    for(int i=rangeCount-1;i>=0;--i)
        if(tri>=ranges[i].first && tri<ranges[i].limit) return ranges[i].length;
    return baseLength;
}
static F tendonMask(F distance,F length,F variation){
    if(length<=0) return 0;
    F edge=length+fminf(.031f,.48f*length)*variation;
    F width=fminf(.051f,.73f*length);
    return sm(.5f+(edge-distance)/width*.5f);
}
/* 쉬는 자세의 표면 법선. 결의 방향을 표면에 눕혀, 가닥이 표면을 비스듬히 뚫는 곳에서 결이 점으로 끊기지 않게 한다 */
static _Thread_local F RN[3];
static void flat(F*d){F k=d[0]*RN[0]+d[1]*RN[1]+d[2]*RN[2],l=0;for(int j=0;j<3;j++){d[j]-=k*RN[j];l+=d[j]*d[j];}l=sqrtf(l)+1e-9f;for(int j=0;j<3;j++)d[j]/=l;}
static F dot3(const F*a,const F*b){
    return a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
}
/* Midpoint streamline integration. Keep the tangent oriented along the
   previous step. A vanishing field cannot define a fibre: fade detail there
   instead of accumulating a stationary point of high-frequency noise. */
static void traceDir(const F*fld,const int*gn,const F*go,F gh,
                     const F*p,const F*prev,F*d){
    dir(fld,gn,go,gh,p,d);flat(d);
    if(dot3(d,d)<.25f){ memcpy(d,prev,3*sizeof(F)); return; }
    if(dot3(d,prev)<0) for(int j=0;j<3;j++) d[j]=-d[j];
}
typedef struct { F relief,edge; } Texture;
static Texture fibres(const F*r,const F*fld,const int*gn,const F*go,F gh){
    F axis[3]; dir(fld,gn,go,gh,r,axis);flat(axis);
    if(dot3(axis,axis)<.25f) return (Texture){0,0};
    /* Smooth compact window, zero slope at both the centre and the tips.
       0.5 mm samples, 24 mm each way. Sample the centre exactly once. */
    const F step=.00050f;
    enum { STEPS=48 };
    F small=n3(r,1030),mid=n3(r,415),wide=n3(r,182),sum=1;
    for(int side=-1;side<=1;side+=2){
        F p[3],d[3]; memcpy(p,r,sizeof p); memcpy(d,axis,sizeof d);
        F h=side*step;
        for(int k=1;k<STEPS;k++){
            F half[3],t[3];
            for(int j=0;j<3;j++) half[j]=p[j]+.5f*h*d[j];
            traceDir(fld,gn,go,gh,half,d,t);
            for(int j=0;j<3;j++) p[j]+=h*t[j];
            traceDir(fld,gn,go,gh,p,t,d);
            F w=sm(1.f-k/(F)STEPS);
            small+=w*n3(p,1030);
            mid+=w*n3(p,415);
            wide+=w*n3(p,182);
            sum+=w;
        }
    }
    /* Nonperiodic contours of a broad field group the finer strands.
       The narrow low contour and the wider shoulder are diffuse relief. */
    F strand=small*32.f/sum, bundle=mid*19.f/sum, broad=wide*13.f/sum;
    F phase=bundle+.34f*broad;
    F groove=1-sm(fabsf(phase)/.83f);
    F crown=sm(fabsf(phase)/1.15f);
    F value=.067f*strand*(.86f+.22f*crown)+.028f*broad
            +.024f*bundle+.047f*crown-.087f*groove;
    F edge=.54f*broad+.42f*bundle+.24f*strand;
    return (Texture){fminf(.18f,fmaxf(-.23f,value)),edge/sqrtf(1+edge*edge)};
}
static void muscleColor(F*col,const F*o,int tri,const F*fld,const int*gn,
                        const F*go,F gh,F sh,F ao,F spec,F rim){
    Texture tex=fibres(o+3,fld,gn,go,gh);
    Tendon ends=lengthAt(tri);
    F u=sat(o[6]);
    F tn=fmaxf(tendonMask(u,ends.start,tex.edge),
               tendonMask(1-u,ends.end,-tex.edge));
    const F ivory[3]={246,237,212};
    /* Keep RGB ratios in the belly; attenuate relief on the tendon.
       A small neutral glint replaces the old warm additive fibre highlight. */
    F diffuse=sh*(1+tex.relief*(1-.65f*tn));
    F glint=(4.f*spec+3.f*rim)*ao;
    for(int j=0;j<3;j++){
        F base=o[7+j]*(1-tn)+ivory[j]*tn;
        col[j]=base*diffuse+glint;
    }
}
/* V: 꼭짓점마다 13개 [화면x,y,깊이(px), 법선3, 쉬는자세 좌표3(m), 가닥 위치 u, 색3(0..255)]. T: 삼각형, K: 삼각형의 종류(0 뼈, 1 근육) */
int draw(int N,int nt,const F*V,const int*T,const int*K,const F*fld,const int*gn,const F*go,F gh,const F*fade,unsigned char*out,F*zb,int*id){
 F*A=malloc(sizeof(F)*N*N*10);for(int i=0;i<N*N;i++){zb[i]=-1e6;id[i]=-1;}
 for(int t=0;t<nt;t++){const F*a=V+13*T[3*t],*b=V+13*T[3*t+1],*c=V+13*T[3*t+2];F bx=b[0]-a[0],by=b[1]-a[1],cx=c[0]-a[0],cy=c[1]-a[1],det=bx*cy-by*cx;if(fabsf(det)<1e-6f)continue;
  int x0=ceilf(fminf(a[0],fminf(b[0],c[0]))),x1=floorf(fmaxf(a[0],fmaxf(b[0],c[0]))),y0=ceilf(fminf(a[1],fminf(b[1],c[1]))),y1=floorf(fmaxf(a[1],fmaxf(b[1],c[1])));
  if(x0<0)x0=0;if(y0<0)y0=0;if(x1>N-1)x1=N-1;if(y1>N-1)y1=N-1;
  for(int y=y0;y<=y1;y++)for(int x=x0;x<=x1;x++){F u=((x-a[0])*cy-(y-a[1])*cx)/det,v=((y-a[1])*bx-(x-a[0])*by)/det,w=1-u-v;if(u<0||v<0||w<0)continue;
   F d=a[2]*w+b[2]*u+c[2]*v;int i=y*N+x;if(d<=zb[i])continue;zb[i]=d;id[i]=t;F*o=A+10*i;for(int j=0;j<10;j++)o[j]=a[3+j]*w+b[3+j]*u+c[3+j]*v;}}
 int nv=0;for(int t=0;t<3*nt;t++)if(T[t]>=nv)nv=T[t]+1;F*M=calloc(3*nv,sizeof(F));
 for(int t=0;t<nt;t++){const F*a=V+13*T[3*t]+6,*b=V+13*T[3*t+1]+6,*c=V+13*T[3*t+2]+6;F e[3],f[3];for(int j=0;j<3;j++){e[j]=b[j]-a[j];f[j]=c[j]-a[j];}F g[3]={e[1]*f[2]-e[2]*f[1],e[2]*f[0]-e[0]*f[2],e[0]*f[1]-e[1]*f[0]};for(int k=0;k<3;k++)for(int j=0;j<3;j++)M[3*T[3*t+k]+j]+=g[j]*1e6f;}
 enum{L=80};F dx[L],dy[L],S=N/1620.f;for(int i=0;i<L;i++){F r=(3+200*powf((i+.5f)/L,1.85f))*S;dx[i]=r*cosf(i*2.39996f);dy[i]=r*sinf(i*2.39996f);}
 F l0[3]={.48f,-.75f,.59f},ln=sqrtf(.48f*.48f+.75f*.75f+.59f*.59f);for(int j=0;j<3;j++)l0[j]/=ln;F hf[3]={l0[0],l0[1],l0[2]+1};ln=sqrtf(hf[0]*hf[0]+hf[1]*hf[1]+hf[2]*hf[2]);for(int j=0;j<3;j++)hf[j]/=ln;
 for(int y=0;y<N;y++)for(int x=0;x<N;x++){int i=y*N+x;F col[3]={251,251,249};
  if(id[i]>=0){F*o=A+10*i,n[3]={o[0],o[1],o[2]},l=sqrtf(n[0]*n[0]+n[1]*n[1]+n[2]*n[2])+1e-9f;if(n[2]<0)l=-l;for(int j=0;j<3;j++)n[j]/=l;
   F ang=h2(x,y)*6.283f,ca=cosf(ang),sa=sinf(ang),oc=0;
   for(int j=0;j<L;j++){int a=roundf(dx[j]*ca-dy[j]*sa),b=roundf(dy[j]*ca+dx[j]*sa);if(x+a<0||x+a>=N||y+b<0||y+b>=N)continue;F h=zb[i+b*N+a]-zb[i];if(fabsf(h)>480*S)continue;F ll=sqrtf(a*a+b*b+h*h)+1e-6f;oc+=fmaxf(0,(n[0]*a+n[1]*b+n[2]*h-.75f*S)/ll-.025f)*fmaxf(0,1-.0019f*ll/S);}
   F ao=expf(-3.6f*oc/L),key=n[0]*l0[0]+n[1]*l0[1]+n[2]*l0[2],rim=powf(1-n[2],3),spec=powf(sat(n[0]*hf[0]+n[1]*hf[1]+n[2]*hf[2]),20),sh=(.76f+.29f*key+.07f*rim)*(.21f+.79f*ao);
   if(K[id[i]]==1){
    {const int*tt=T+3*id[i];const F*a=V+13*tt[0],*b=V+13*tt[1],*c=V+13*tt[2];F cx=c[0]-a[0],cy=c[1]-a[1],bx=b[0]-a[0],by=b[1]-a[1],det=bx*cy-by*cx,uu=((x-a[0])*cy-(y-a[1])*cx)/det,vv=((y-a[1])*bx-(x-a[0])*by)/det;for(int j=0;j<3;j++)RN[j]=M[3*tt[0]+j]*(1-uu-vv)+M[3*tt[1]+j]*uu+M[3*tt[2]+j]*vv;F q=sqrtf(dot3(RN,RN))+1e-12f;for(int j=0;j<3;j++)RN[j]/=q;}
    muscleColor(col,o,id[i],fld,gn,go,gh,sh,ao,spec,rim);
   }else{F X=x/S,Y=y/S,g=(h2(x,y)-.5f)*.03f+n2(X*.38f,Y*.38f)*.03f,*r=o+3;g+=n3(r,700)*.07f+n3(r,190)*.06f+n3(r,60)*.05f;for(int j=0;j<3;j++)col[j]=o[7+j]*(sh+g)+(14*spec+12*rim)*ao;}
   F bg[3]={9,7,6};for(int j=0;j<3;j++)col[j]+=bg[j]*(1-ao);
   F v=y/(F)N,f=sat(sm((v-fade[2])/(fade[3]-fade[2]))+sm((fade[1]-v)/(fade[1]-fade[0])));F w[3]={251,251,249};for(int j=0;j<3;j++)col[j]=col[j]*(1-f)+w[j]*f;}
  for(int j=0;j<3;j++)out[3*i+j]=col[j]<0?0:col[j]>255?255:col[j];}
 free(M);free(A);return 0;}
/* 점이 닫힌 표면 안에 있는지: 감은 수(winding number). 안쪽이면 약 1 */
void winding(int np,const F*P,int nt,const F*V,const int*T,F*o){
 for(int i=0;i<np;i++){double s=0;for(int t=0;t<nt;t++){double q[3][3],l[3];for(int k=0;k<3;k++){for(int j=0;j<3;j++)q[k][j]=V[3*T[3*t+k]+j]-P[3*i+j];l[k]=sqrt(q[k][0]*q[k][0]+q[k][1]*q[k][1]+q[k][2]*q[k][2]);}
  #define DT(a,b) (q[a][0]*q[b][0]+q[a][1]*q[b][1]+q[a][2]*q[b][2])
  double d=q[0][0]*(q[1][1]*q[2][2]-q[1][2]*q[2][1])-q[0][1]*(q[1][0]*q[2][2]-q[1][2]*q[2][0])+q[0][2]*(q[1][0]*q[2][1]-q[1][1]*q[2][0]);
  s+=2*atan2(d,l[0]*l[1]*l[2]+DT(0,1)*l[2]+DT(1,2)*l[0]+DT(2,0)*l[1]);}o[i]=s/(4*M_PI);}}

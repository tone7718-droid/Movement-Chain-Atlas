/* 정사영 화면에 삼각형을 그리고 재질과 음영을 입힌다. render.py가 부른다.
   색, 음영 값과 주변 가림 방식은 ChatGPT가 만든 전거근 v2의 shade.cpp를 옮긴 것이다.
   근섬유 결은 새로 짰다: 쉬는 자세의 좌표에서 가닥 방향(fld)을 따라 잡음을 이어 붙이므로 근육이 짧아져도 결이 꺾이지 않는다. */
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
/* V: 꼭짓점마다 13개 [화면x,y,깊이(px), 법선3, 쉬는자세 좌표3(m), 가닥 위치 u, 색3(0..255)]. T: 삼각형, K: 삼각형의 종류(0 뼈, 1 근육) */
int draw(int N,int nt,const F*V,const int*T,const int*K,const F*fld,const int*gn,const F*go,F gh,const F*fade,unsigned char*out,F*zb,int*id){
 F*A=malloc(sizeof(F)*N*N*10);for(int i=0;i<N*N;i++){zb[i]=-1e6;id[i]=-1;}
 for(int t=0;t<nt;t++){const F*a=V+13*T[3*t],*b=V+13*T[3*t+1],*c=V+13*T[3*t+2];F bx=b[0]-a[0],by=b[1]-a[1],cx=c[0]-a[0],cy=c[1]-a[1],det=bx*cy-by*cx;if(fabsf(det)<1e-6f)continue;
  int x0=ceilf(fminf(a[0],fminf(b[0],c[0]))),x1=floorf(fmaxf(a[0],fmaxf(b[0],c[0]))),y0=ceilf(fminf(a[1],fminf(b[1],c[1]))),y1=floorf(fmaxf(a[1],fmaxf(b[1],c[1])));
  if(x0<0)x0=0;if(y0<0)y0=0;if(x1>N-1)x1=N-1;if(y1>N-1)y1=N-1;
  for(int y=y0;y<=y1;y++)for(int x=x0;x<=x1;x++){F u=((x-a[0])*cy-(y-a[1])*cx)/det,v=((y-a[1])*bx-(x-a[0])*by)/det,w=1-u-v;if(u<0||v<0||w<0)continue;
   F d=a[2]*w+b[2]*u+c[2]*v;int i=y*N+x;if(d<=zb[i])continue;zb[i]=d;id[i]=t;F*o=A+10*i;for(int j=0;j<10;j++)o[j]=a[3+j]*w+b[3+j]*u+c[3+j]*v;}}
 enum{L=80};F dx[L],dy[L],S=N/1620.f;for(int i=0;i<L;i++){F r=(3+200*powf((i+.5f)/L,1.85f))*S;dx[i]=r*cosf(i*2.39996f);dy[i]=r*sinf(i*2.39996f);}
 F l0[3]={.48f,-.75f,.59f},ln=sqrtf(.48f*.48f+.75f*.75f+.59f*.59f);for(int j=0;j<3;j++)l0[j]/=ln;F hf[3]={l0[0],l0[1],l0[2]+1};ln=sqrtf(hf[0]*hf[0]+hf[1]*hf[1]+hf[2]*hf[2]);for(int j=0;j<3;j++)hf[j]/=ln;
 for(int y=0;y<N;y++)for(int x=0;x<N;x++){int i=y*N+x;F col[3]={251,251,249};
  if(id[i]>=0){F*o=A+10*i,n[3]={o[0],o[1],o[2]},l=sqrtf(n[0]*n[0]+n[1]*n[1]+n[2]*n[2])+1e-9f;if(n[2]<0)l=-l;for(int j=0;j<3;j++)n[j]/=l;
   F ang=h2(x,y)*6.283f,ca=cosf(ang),sa=sinf(ang),oc=0;
   for(int j=0;j<L;j++){int a=roundf(dx[j]*ca-dy[j]*sa),b=roundf(dy[j]*ca+dx[j]*sa);if(x+a<0||x+a>=N||y+b<0||y+b>=N)continue;F h=zb[i+b*N+a]-zb[i];if(fabsf(h)>480*S)continue;F ll=sqrtf(a*a+b*b+h*h)+1e-6f;oc+=fmaxf(0,(n[0]*a+n[1]*b+n[2]*h-.75f*S)/ll-.025f)*fmaxf(0,1-.0019f*ll/S);}
   F ao=expf(-3.6f*oc/L),key=n[0]*l0[0]+n[1]*l0[1]+n[2]*l0[2],rim=powf(1-n[2],3),spec=powf(sat(n[0]*hf[0]+n[1]*hf[1]+n[2]*hf[2]),20),sh=(.76f+.29f*key+.07f*rim)*(.21f+.79f*ao);
   if(K[id[i]]==1){F fb=0,fc=0,W=0,*r=o+3;
    for(int s=-1;s<=1;s+=2){F p[3]={r[0],r[1],r[2]};for(int k=(s>0);k<14;k++){F w=1-k/15.f;fb+=w*n3(p,900);fc+=w*n3(p,330);W+=w;F d[3];dir(fld,gn,go,gh,p,d);for(int j=0;j<3;j++)p[j]+=s*.0013f*d[j];}}
    F fib=(fb*1.75f+fc*1.05f)/W*1.7f,u=o[6],tn=sm((.09f-u+fib*.05f)/.15f)*.6f+sm((u-.93f+fib*.04f)/.12f)*.35f;
    for(int j=0;j<3;j++){F td[3]={250,216,193},hl[3]={1,.92f,.87f},c=o[7+j]*(1-tn)+td[j]*tn;col[j]=c*(sh+.33f*fib)+hl[j]*(20*spec+10*rim+fib*40)*ao;}
   }else{F X=x/S,Y=y/S,g=(h2(x,y)-.5f)*.03f+n2(X*.38f,Y*.38f)*.03f,*r=o+3;g+=n3(r,700)*.07f+n3(r,190)*.06f+n3(r,60)*.05f;for(int j=0;j<3;j++)col[j]=o[7+j]*(sh+g)+(14*spec+12*rim)*ao;}
   F bg[3]={9,7,6};for(int j=0;j<3;j++)col[j]+=bg[j]*(1-ao);
   F v=y/(F)N,f=sat(sm((v-fade[2])/(fade[3]-fade[2]))+sm((fade[1]-v)/(fade[1]-fade[0])));F w[3]={251,251,249};for(int j=0;j<3;j++)col[j]=col[j]*(1-f)+w[j]*f;}
  for(int j=0;j<3;j++)out[3*i+j]=col[j]<0?0:col[j]>255?255:col[j];}
 free(A);return 0;}
/* 점이 닫힌 표면 안에 있는지: 감은 수(winding number). 안쪽이면 약 1 */
void winding(int np,const F*P,int nt,const F*V,const int*T,F*o){
 for(int i=0;i<np;i++){double s=0;for(int t=0;t<nt;t++){double q[3][3],l[3];for(int k=0;k<3;k++){for(int j=0;j<3;j++)q[k][j]=V[3*T[3*t+k]+j]-P[3*i+j];l[k]=sqrt(q[k][0]*q[k][0]+q[k][1]*q[k][1]+q[k][2]*q[k][2]);}
  #define DT(a,b) (q[a][0]*q[b][0]+q[a][1]*q[b][1]+q[a][2]*q[b][2])
  double d=q[0][0]*(q[1][1]*q[2][2]-q[1][2]*q[2][1])-q[0][1]*(q[1][0]*q[2][2]-q[1][2]*q[2][0])+q[0][2]*(q[1][0]*q[2][1]-q[1][1]*q[2][0]);
  s+=2*atan2(d,l[0]*l[1]*l[2]+DT(0,1)*l[2]+DT(1,2)*l[0]+DT(2,0)*l[1]);}o[i]=s/(4*M_PI);}}

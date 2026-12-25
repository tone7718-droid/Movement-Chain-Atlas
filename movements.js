/* 관절 움직임 목록. 툴의 기준이 되는 자료다. 화면과 검사 스크립트가 같은 파일을 쓴다.
   from -> to: 엔진 자세. 길이 변화는 언제나 "그 움직임을 시작하는 자세"와 비교한다.
   key: 근육 작용 도감의 관절/방향. movers: 도감에서 그 작용을 가진 근육(이 모형에 있는 것만).
   state: draft = 계산은 됐고 물리치료사의 판정 전, done = 판정까지 끝남. */
(function(G){
const JOINTS=[['shoulder','견관절','어깨'],['scapula','견갑골','어깨뼈'],['elbow','주관절','팔꿈치']];
const B=(id,joint,ko,lay,key,from,to,def,cam,movers,x={})=>({id,joint,ko,lay,key,from,to,def,cam,movers,state:'draft',...x});
// from/to의 숫자 자세 사이를 0..max도로 나눈다. 각도 표시는 k축의 값
const LIST=[
B('shoulder-flexion','shoulder','굴곡','팔을 앞으로 들기','glenohumeral/flexion',{},{elev:160},150,[222,6],['pmaj_c','delt_a','cbr','bic_l','bic_s'],{k:'elev'}),
B('shoulder-extension','shoulder','신전','팔을 뒤로 뻗기','glenohumeral/extension',{},{elev:-40},40,[250,6,1.15],['lat','tmaj','delt_p','pmaj_s','tri_o'],{k:'elev'}),
B('shoulder-abduction','shoulder','외전','팔을 옆으로 들기','glenohumeral/abduction',{plane:90},{plane:90,elev:120},90,[205,6],['delt_m','supra'],{k:'elev'}),
B('shoulder-adduction','shoulder','내전','옆으로 든 팔 내리기','glenohumeral/adduction',{plane:90,elev:90},{plane:90,elev:0},90,[205,6],['lat','tmaj','pmaj_s','cbr','tri_o'],{k:'elev',start:'팔을 옆으로 90° 든 자세에서 시작'}),
B('shoulder-external-rotation','shoulder','외회전','위팔을 바깥으로 돌리기','glenohumeral/external rotation',{},{rot:60},60,[222,8,1.35],['infra','tmin','delt_p'],{k:'rot'}),
B('shoulder-internal-rotation','shoulder','내회전','위팔을 안으로 돌리기','glenohumeral/internal rotation',{},{rot:-60},60,[222,8,1.35],['subs','lat','tmaj','pmaj_c','pmaj_s','delt_a'],{k:'rot'}),
B('shoulder-horizontal-abduction','shoulder','수평외전','앞으로 든 팔을 옆으로 벌리기','glenohumeral/horizontal abduction',{elev:90,plane:0},{elev:90,plane:110},90,[190,14,1.1],['delt_p','infra'],{k:'plane',start:'팔을 앞으로 90° 든 자세에서 시작'}),
B('shoulder-horizontal-adduction','shoulder','수평내전','옆으로 든 팔을 앞으로 모으기','glenohumeral/horizontal adduction',{elev:90,plane:90},{elev:90,plane:0},90,[325,10,1.1],['pmaj_c','pmaj_s','delt_a'],{k:'plane',start:'팔을 옆으로 90° 든 자세에서 시작'}),
B('scapula-elevation','scapula','거상','어깨를 으쓱 올리기','scapulothoracic/elevation',{},{lift:35},35,[190,6,1.35],['trap_u','lev'],{k:'lift'}),
B('scapula-depression','scapula','하강','어깨를 아래로 내리기','scapulothoracic/depression',{},{lift:-12},12,[190,6,1.35],['trap_l','pmin'],{k:'lift'}),
B('scapula-protraction','scapula','전인','어깨뼈를 앞으로 벌리기','scapulothoracic/protraction',{},{prot:18},18,[205,8,1.35],['serr','pmin'],{k:'prot'}),
B('scapula-retraction','scapula','후인','어깨뼈를 뒤로 모으기','scapulothoracic/retraction',{},{prot:-12},12,[190,8,1.35],['trap_m','rhom'],{k:'prot'}),
B('scapula-upward-rotation','scapula','상방회전','어깨뼈 아래각을 바깥으로 돌리기','scapulothoracic/upward rotation',{},{up:30},30,[190,6,1.35],['serr','trap_u','trap_l'],{k:'up'}),
B('scapula-downward-rotation','scapula','하방회전','위로 돌아간 어깨뼈를 되돌리기','scapulothoracic/downward rotation',{up:30},{up:0},30,[190,6,1.35],['rhom','lev','pmin'],{k:'up',start:'어깨뼈가 위로 30° 돌아간 자세에서 시작'}),
B('scapula-posterior-tilt','scapula','후방경사','어깨뼈 위쪽을 뒤로 젖히기','scapulothoracic/posterior tilt',{},{tilt:20},20,[318,8,1.4],[],{k:'tilt'}),
B('scapula-anterior-tilt','scapula','전방경사','어깨뼈 위쪽을 앞으로 숙이기','scapulothoracic/anterior tilt',{},{tilt:-20},20,[318,8,1.4],['pmin'],{k:'tilt'}),
B('elbow-flexion','elbow','굴곡','팔꿈치 굽히기','elbow/flexion',{},{elbow:135},120,[250,6,1.25],['bic_l','bic_s','bra'],{k:'elbow'}),
B('elbow-extension','elbow','신전','굽힌 팔꿈치 펴기','elbow/extension',{elbow:120},{elbow:0},120,[232,6,1.25],['tri_o','tri_lat','tri_med'],{k:'elbow',start:'팔꿈치를 120° 굽힌 자세에서 시작'})];
// 도감과 어긋나는 곳에 붙이는 설명. 원인은 모두 추정이다.
const WHY={
'shoulder-extension/lat':'갈래에 따라 늘어나기도 하고 짧아지기도 해서 평균이 0에 가까워요. 앞으로 든 팔을 되돌리는 동안에는 모든 갈래가 짧아져요.',
'shoulder-extension/pmaj_s':'이 갈래는 앞으로 든 팔을 중립까지 내릴 때 신전을 도와요. 중립보다 뒤로 가면 늘어나는 게 자연스러워서, 모형보다 비교 기준의 문제로 보여요.',
'shoulder-extension/tri_o':'중립에서 뒤로 40°까지만 재서 변화가 작아요. 앞으로 든 팔을 되돌리는 동안에는 더 짧아져요.',
'shoulder-internal-rotation/lat':'힘줄이 위팔뼈를 감아 도는 모양을 단순하게 그려서 돌림에 거의 반응하지 않는 것 같아요. 먼저 고칠 곳이에요.',
'shoulder-horizontal-abduction/infra':'두 갈래는 짧아지고 두 갈래는 늘어나서 평균이 0에 가까워요.',
'scapula-depression/trap_l':'내린 각도가 12°로 작고, 갈래마다 방향이 달라요.',
'scapula-upward-rotation/trap_l':'두 갈래는 짧아지는데 한 갈래가 크게 늘어나서 평균이 0에 가까워요. 어깨뼈 회전축 가까이에 붙는 근육이라 축 위치에 민감해요.',
'scapula-anterior-tilt/pmin':'부리돌기가 이 모형의 기울임 축 바로 아래에 있어, 앞으로 숙여도 거의 움직이지 않아요. 축 위치를 다시 봐야 해요.'};
// 서로 반대인 움직임. 둘 다 같은 방향으로 변하는 근육은 모형을 의심해 볼 곳이다
const PAIRS=[['shoulder-external-rotation','shoulder-internal-rotation'],['shoulder-flexion','shoulder-extension'],['scapula-elevation','scapula-depression'],['scapula-protraction','scapula-retraction'],['scapula-posterior-tilt','scapula-anterior-tilt']];
// 시작 자세에서 deg도 움직인 자세
function poseOf(mv,deg,fix){const N=G.MuscleModel.NEUTRAL,a={...N,...mv.from},b={...N,...mv.to},k=mv.k,s=Math.sign(b[k]-a[k]);return{a:{...a,fix:fix?1:0},p:{...b,[k]:a[k]+s*deg,fix:fix?1:0}}}
const maxOf=mv=>{const N=G.MuscleModel.NEUTRAL,a={...N,...mv.from},b={...N,...mv.to};return Math.abs(b[mv.k]-a[mv.k])};
const memo=new Map();
function base(M,mv,fix){const k=mv.id+(fix?1:0);if(!memo.has(k))memo.set(k,M.lengths(poseOf(mv,0,fix).a).map(r=>r.st.map(s=>s.L)));return memo.get(k)}
// 근육별 길이 변화(%): 시작 자세 기준
function run(M,mv,deg,fix,only){const B0=base(M,mv,fix),q=poseOf(mv,deg,fix).p,R=M.lengths(q,only);return R.map((r,i)=>{if(!r)return null;const d=r.st.map((s,j)=>(s.L/B0[i][j]-1)*100);r.st.forEach((s,j)=>s.d=d[j]);r.mm=r.st.reduce((t,s,j)=>t+s.L-B0[i][j],0)/d.length*1000;r.mean=d.reduce((a,b)=>a+b,0)/d.length;r.min=Math.min(...d);r.max=Math.max(...d);return r})}
// 갈래가 서로 반대로 변하면 평균만으로 말하지 않는다
const mixed=r=>r.min<=-3&&r.max>=3;
const verdict=r=>r.mean<=-3?'ok':r.mean<3?(mixed(r)?'mix':'small'):'opp';
G.Movements={JOINTS,LIST,WHY,poseOf,maxOf,run,verdict,mixed,PAIRS,FLAT:3,FIXMAX:90};
})(typeof window!=='undefined'?window:globalThis);

/* 관절 움직임 목록. 툴의 기준이 되는 자료다. 화면과 검사 스크립트가 같은 파일을 쓴다.
   from -> to: 엔진 자세. 길이 변화는 언제나 "그 움직임을 시작하는 자세"와 비교한다.
   key: 근육 작용 도감의 관절/방향. movers: 도감에서 그 작용을 가진 근육(이 모형에 있는 것만).
   state: draft = 계산은 됐고 물리치료사의 판정 전, done = 판정까지 끝남. */
(function(G){
// flat: 이만큼(%)까지는 "거의 그대로"로 본다. 힘줄이 길거나 움직이는 각도가 작은 관절은 같은 mm라도 %가 작게 나와서 1%로 낮춰 둔다.
const JOINTS=[['neck','경추','목',3],['trunk','체간','몸통',1],['hip','고관절','엉덩이',3],['knee','무릎관절','슬관절',3],['ankle','발목관절','족관절',1],
['shoulder','견관절','어깨',3],['scapula','견갑골','어깨뼈',3],['elbow','주관절','팔꿈치',3],['forearm','전완','아래팔',1],['wrist','손목관절','수관절',1]];
// 처음 열 때 필요한 부위만 받는다. arm은 engine.js, 나머지는 chain.js로 계산한다
const REGION={shoulder:'arm',scapula:'arm',elbow:'arm',hip:'leg',knee:'leg',ankle:'leg',forearm:'fore',wrist:'fore',neck:'spine',trunk:'spine'},FILES={arm:'model.json',leg:'regions/leg.json',fore:'regions/fore.json',spine:'regions/spine.json'};
const NOTE={
 'shoulder-extension':'팔을 내린 중립에서 뒤로 뻗어요. 대흉근 흉골부는 굴곡위 신전에서 따로 확인하세요.',
 'shoulder-extension-from-flexion':'각도는 시작점에서 이동한 양이에요. 작용 도감과 두 끝의 팔 각도를 맞췄어요. 어깨뼈의 움직임은 도감마다 다릅니다.',
 'hip-internal-rotation':'소둔근 앞섬유의 방향은 검토 중이에요. 고관절을 편 자세와 90° 굽힌 자세를 바꿔 보세요.','scapula-upward-rotation':'조절값은 모형에 넣는 값이에요. 뼈로 잰 실제 상방회전은 조절값 24°에서 19°(영상 정점), 30°에서 23°예요. 팔은 내린 채 견갑골만 돌려서, 대원근과 후면 삼각근은 팔을 들 때와 다르게 짧아져요.','forearm-supination':'팔꿈치를 펴면 이두근의 회외 지레팔이 줄어 길이 변화가 작게 나옵니다. 회외 작용이 없다는 뜻은 아닙니다.',neck:'오른쪽 근육만 색으로 보여요. 돌림은 살아 있는 사람을 MRI로 잰 마디별 각도(Ishii 2004)의 비율이고, 굽힘·폄·옆굽힘의 비율은 가정한 값이에요.',trunk:'오른쪽 근육만 색으로 보여요. 돌림은 살아 있는 사람을 잰 마디별 각도(등뼈 Fujimori 2012, 허리뼈 Fujii 2007)의 비율이고, 나머지 움직임의 비율은 가정한 값이에요.',scapula:'후방경사는 빗장뼈를 멈추고 계산해요. 아래각이 갈비뼈를 파고들지 않도록 어깨뼈가 안쪽으로 9°쯤 함께 도는데, 사람을 잰 값보다 커요. 하부 승모근, 능형근, 견갑거근이 길어지는 것은 이 돌림 때문이에요. 전방경사도 빗장뼈를 멈추고 계산해요. 10° 기울이면 어깨뼈가 갈비뼈에서 15mm쯤 뜨고, 소흉근은 1%만 짧아져요.'};
const B=(id,joint,ko,lay,key,from,to,def,cam,movers,x={})=>({id,joint,ko,lay,key,from,to,def,cam,movers,state:'draft',...x});
/* 다리·아래팔·척추. from에서 to까지 max도로 나눈다. aux: 함께 정하는 다른 관절의 자세(두 관절 근육 때문에 필요). 첫 값이 기본.
   movers에서 뺀 것: 도감에서 굽힌 자세의 작용이거나 다른 섬유(앞·뒤, 위·아래)의 작용인 근육. */
const C=(id,joint,ko,lay,key,from,to,max,def,cam,movers,x={})=>({id,joint,ko,lay,key,from,to,max,def,cam,movers,state:'draft',...x});
const KNEE0=['무릎 펴고',{knee:0}],KNEE90=['무릎 90° 굽히고',{knee:90}],HIP0=['고관절 펴고',{hip:0}],HIP90=['고관절 90° 굽히고',{hip:90}],EL0=['팔꿈치 펴고',{elbow:0}],EL90=['팔꿈치 90° 굽히고',{elbow:90}],FO=['손가락 펴고',{mcp:0,pip:0,dip:0}],FC=['주먹 쥐고',{mcp:75,pip:95,dip:55}];
const CH=[
C('hip-flexion','hip','굴곡','허벅지를 앞으로 들기','hip/flexion',{},{hip:120},120,100,[285,6],['iliacus','psoas','rf','sart','tfl','pect','addl','addb'],{aux:[[KNEE90,[...KNEE0,80]]],aim:[-.09,-.2,.86]}),
C('hip-extension','hip','신전','허벅지를 뒤로 뻗기','hip/extension',{},{hip:-20},20,20,[235,6],['gmax_u','gmax_l','bfl','st','sm','addh','gmed_p'],{aux:[[KNEE0,KNEE90]]}),
C('hip-abduction','hip','외전','다리를 옆으로 벌리기','hip/abduction',{},{abd:45},45,40,[195,6],['gmed_a','gmed_m','gmed_p','gmin_a','gmin_p','gmax_u','tfl','sart']),
C('hip-adduction','hip','내전','벌린 다리를 모으기','hip/adduction',{abd:40},{abd:-20},60,60,[340,6],['addl','addb','addm','addh','grac','pect','gmax_l'],{start:'다리를 40° 벌린 자세에서 시작해 반대쪽으로 20°까지'}),
C('hip-external-rotation','hip','외회전','허벅지를 바깥으로 돌리기','hip/external rotation',{},{irot:-45},45,40,[215,6],['piri','obint','obext','qf','gmax_u','gmax_l','gmed_p','sart'],{aux:[[['고관절 펴고',{hip:0,knee:90}],['고관절 90° 굽히고',{hip:90,knee:90}]]]}),
C('hip-internal-rotation','hip','내회전','허벅지를 안으로 돌리기','hip/internal rotation',{},{irot:45},45,40,[215,6],['gmed_a','gmin_a','tfl'],{aux:[[['고관절 펴고',{hip:0,knee:90}],['고관절 90° 굽히고',{hip:90,knee:90}]]]}),
C('knee-flexion','knee','굴곡','무릎 굽히기','knee/flexion',{},{knee:135},135,120,[250,6],['bfl','bfs','st','sm','grac','sart','gcm','gcl'],{aux:[[HIP0,HIP90]]}),
C('knee-extension','knee','신전','굽힌 무릎 펴기','knee/extension',{knee:120},{knee:0},120,120,[290,6],['rf','vl','vi','vm'],{aux:[[HIP0,HIP90]],start:'무릎을 120° 굽힌 자세에서 시작'}),
C('ankle-dorsiflexion','ankle','배측굴곡','발등을 위로 당기기','ankle/dorsiflexion',{},{ank:20},20,20,[270,6],['ta','ehl','edl','pt'],{aux:[[KNEE0,KNEE90]]}),
C('ankle-plantarflexion','ankle','저측굴곡','발끝을 아래로 밀기','ankle/plantarflexion',{},{ank:-50},50,45,[270,6],['gcm','gcl','sol','tp','fdl','fhl','pl','pb'],{aux:[[KNEE0,KNEE90]]}),
C('ankle-inversion','ankle','내번','발바닥을 안쪽으로 돌리기','subtalar/inversion',{},{inv:30},30,30,[330,8],['tp','ta']),
C('ankle-eversion','ankle','외번','발바닥을 바깥으로 돌리기','subtalar/eversion',{},{inv:-15},15,15,[300,8],['pl','pb','pt']),
C('forearm-pronation','forearm','회내','손바닥을 아래로 돌리기','radioulnar/pronation',{pron:75},{pron:150},75,75,[330,16],['pt','pq'],{aux:[[EL90,EL0]],start:'엄지가 위를 보는 중간 자세에서 시작'}),
C('forearm-supination','forearm','회외','손바닥을 위로 돌리기','radioulnar/supination',{pron:75},{pron:0},75,75,[230,16],['supi','bicr'],{aux:[[EL90,EL0]],start:'엄지가 위를 보는 중간 자세에서 시작'}),
C('wrist-flexion','wrist','굴곡','손바닥 쪽으로 굽히기','wrist/flexion',{},{wr:80},80,70,[290,6],['fcr','fcu','pal','fds'],{aux:[[FO,FC],[EL0,EL90]]}),
C('wrist-extension','wrist','신전','손등 쪽으로 젖히기','wrist/extension',{},{wr:-70},70,60,[250,6],['ecrl','ecrb','ecu','ed'],{aux:[[FO,FC],[EL0,EL90]]}),
C('wrist-radial-deviation','wrist','요측편위','엄지 쪽으로 기울이기','wrist/radial deviation',{},{rad:20},20,20,[190,6],['fcr','ecrl','ecrb','apl']),
C('wrist-ulnar-deviation','wrist','척측편위','새끼손가락 쪽으로 기울이기','wrist/ulnar deviation',{},{rad:-30},30,30,[190,6],['fcu','ecu']),
C('neck-flexion','neck','굴곡','고개 숙이기','cervical/flexion',{},{nf:45},45,45,[250,6],['scm','lcol','lcap']),
C('neck-extension','neck','신전','고개 젖히기','cervical/extension',{},{nf:-45},45,45,[270,6],['spcap','spcol','sscol','lgcap','lgcol','mfcol']),
C('neck-side-bending-right','neck','오른쪽 측굴','오른쪽으로 기울이기','cervical/lateral flexion',{},{nl:45},45,40,[200,6],['scm','sca','scm2','scp','lev','trap_u','spcap','lgcap','lgcol']),
C('neck-side-bending-left','neck','왼쪽 측굴','왼쪽으로 기울이기','',{},{nl:-45},45,40,[240,6],[]),
C('neck-rotation-right','neck','오른쪽 회전','오른쪽 돌아보기','cervical/ipsilateral rotation',{},{nr:60},60,60,[200,8],['spcap','spcol','lgcap','lev']),
C('neck-rotation-left','neck','왼쪽 회전','왼쪽 돌아보기','cervical/contralateral rotation',{},{nr:-60},60,60,[270,8],['scm','trap_u','sscol','mfcol']),
C('trunk-flexion','trunk','굴곡','허리 숙이기','spine/flexion',{},{lf:52,tf:18},70,60,[270,6],['ra','eo','io'],{aim:[0,-.14,1.14]}),
C('trunk-extension','trunk','신전','허리 젖히기','spine/extension',{},{lf:-18,tf:-7},25,25,[235,6],['icl','ict','lgt','spt','sst','mfl','mft','ql']),
C('trunk-side-bending-right','trunk','오른쪽 측굴','오른쪽으로 기울이기','spine/lateral flexion',{},{ll:27,tl:8},35,30,[190,6],['ql','eo','io','icl','lgt']),
C('trunk-side-bending-left','trunk','왼쪽 측굴','왼쪽으로 기울이기','',{},{ll:-27,tl:-8},35,30,[215,6],[]),
C('trunk-rotation-right','trunk','오른쪽 회전','오른쪽으로 몸통 돌리기','spine/ipsilateral rotation',{},{tr:30},30,30,[325,8],['io']),
C('trunk-rotation-left','trunk','왼쪽 회전','왼쪽으로 몸통 돌리기','spine/contralateral rotation',{},{tr:-30},30,30,[325,8],['eo','mfl','mft','sst'])];
// from/to의 숫자 자세 사이를 0..max도로 나눈다. 각도 표시는 k축의 값
const LIST=[
B('shoulder-flexion','shoulder','굴곡','팔을 앞으로 들기','glenohumeral/flexion',{},{elev:160},150,[222,6],['pmaj_c','delt_a','cbr','bic_l','bic_s'],{k:'elev'}),
B('shoulder-extension','shoulder','신전','팔을 뒤로 뻗기','glenohumeral/extension',{},{elev:-40},40,[250,6,1.15],['lat','tmaj','delt_p','tri_o'],{k:'elev'}),
B('shoulder-extension-from-flexion','shoulder','굴곡위 신전','95° 든 팔을 내리기','glenohumeral/extension',{elev:95},{elev:-12},95,[250,6,1.15],['lat','tmaj','pmaj_s','tri_o'],{k:'elev',start:'굴곡 95°에서 시작 · 95° 이동하면 중립'}),
B('shoulder-abduction','shoulder','외전','팔을 옆으로 들기','glenohumeral/abduction',{plane:90},{plane:90,elev:120},90,[205,6],['delt_m','supra'],{k:'elev'}),
B('shoulder-adduction','shoulder','내전','옆으로 든 팔 내리기','glenohumeral/adduction',{plane:90,elev:90},{plane:90,elev:0},90,[205,6],['lat','tmaj','pmaj_s','cbr','tri_o'],{k:'elev',start:'팔을 옆으로 90° 든 자세에서 시작'}),
B('shoulder-external-rotation','shoulder','외회전','위팔을 바깥으로 돌리기','glenohumeral/external rotation',{},{rot:60},60,[222,8,1.35],['infra','tmin','delt_p'],{k:'rot'}),
B('shoulder-internal-rotation','shoulder','내회전','위팔을 안으로 돌리기','glenohumeral/internal rotation',{},{rot:-60},60,[222,8,1.35],['subs','lat','tmaj','pmaj_c','pmaj_s','delt_a'],{k:'rot'}),
B('shoulder-horizontal-abduction','shoulder','수평외전','앞으로 든 팔을 옆으로 벌리기','glenohumeral/horizontal abduction',{elev:90,hz:0},{elev:90,hz:110},90,[190,14,1.1],['delt_p','infra'],{k:'hz',start:'팔을 앞으로 90° 든 자세에서 시작'}),
B('shoulder-horizontal-adduction','shoulder','수평내전','옆으로 든 팔을 앞으로 모으기','glenohumeral/horizontal adduction',{elev:90,hz:90},{elev:90,hz:0},90,[325,10,1.1],['pmaj_c','pmaj_s','delt_a'],{k:'hz',start:'팔을 옆으로 90° 든 자세에서 시작'}),
B('scapula-elevation','scapula','거상','어깨를 으쓱 올리기','scapulothoracic/elevation',{},{lift:35},35,[190,6,1.35],['trap_u','lev'],{k:'lift'}),
B('scapula-depression','scapula','하강','어깨를 아래로 내리기','scapulothoracic/depression',{},{lift:-12},12,[190,6,1.35],['trap_l','pmin'],{k:'lift'}),
B('scapula-protraction','scapula','전인','어깨뼈를 앞으로 벌리기','scapulothoracic/protraction',{},{prot:18},18,[205,8,1.35],['serr','pmin'],{k:'prot'}),
B('scapula-retraction','scapula','후인','어깨뼈를 뒤로 모으기','scapulothoracic/retraction',{},{prot:-12},12,[190,8,1.35],['trap_m','rhom'],{k:'prot'}),
B('scapula-upward-rotation','scapula','상방회전','어깨뼈 아래각을 바깥으로 돌리기','scapulothoracic/upward rotation',{},{up:30},30,[190,6,1.35],['serr','trap_u','trap_l'],{k:'up'}),
B('scapula-downward-rotation','scapula','하방회전','위로 돌아간 어깨뼈를 되돌리기','scapulothoracic/downward rotation',{up:30},{up:0},30,[190,6,1.35],['rhom','lev','pmin'],{k:'up',start:'어깨뼈가 위로 30° 돌아간 자세에서 시작'}),
B('scapula-posterior-tilt','scapula','후방경사','어깨뼈 위쪽을 뒤로 젖히기','scapulothoracic/posterior tilt',{},{tilt:8},6,[318,8,1.4],[],{k:'tilt'}),
B('scapula-anterior-tilt','scapula','전방경사','어깨뼈 위쪽을 앞으로 숙이기','scapulothoracic/anterior tilt',{},{tilt:-10},10,[318,8,1.4],['pmin'],{k:'tilt'}),
B('elbow-flexion','elbow','굴곡','팔꿈치 굽히기','elbow/flexion',{},{elbow:135},120,[250,6,1.25],['bic_l','bic_s','bra'],{k:'elbow'}),
B('elbow-extension','elbow','신전','굽힌 팔꿈치 펴기','elbow/extension',{elbow:120},{elbow:0},120,[232,6,1.25],['tri_o','tri_lat','tri_med'],{k:'elbow',start:'팔꿈치를 120° 굽힌 자세에서 시작'}),
...CH];
// 도감과 어긋나는 곳에 붙이는 설명. 원인은 모두 추정이다.
const WHY={
'neck-rotation-left/sscol':'짧아지지만 기준에 조금 못 미쳐요. 아래쪽 목뼈는 돌림이 마디마다 몇 도뿐이에요.',
'neck-rotation-right/spcol':'짧아지지만 기준에 조금 못 미쳐요. 목 돌림의 대부분이 이 근육 위쪽(고리뼈와 중쇠뼈 사이)에서 일어나서예요.',
'knee-flexion/sart':'무릎을 편 자세에서는 힘줄이 굽힘 축보다 앞을 지나 길어지다가, 60°를 넘기면 짧아져요. 이 모형의 봉공근이 앞쪽으로 지나는 탓일 수 있어요.',
'hip-extension/st':'짧아지지만 신전 각도가 20°로 작아 기준에 조금 못 미쳐요.',
'shoulder-extension/pmaj_s':'이 갈래는 앞으로 든 팔을 중립까지 내릴 때 신전을 도와요. 중립보다 뒤로 가면 늘어나는 게 자연스러워서, 모형보다 비교 기준의 문제로 보여요.',
'shoulder-extension/tri_o':'중립에서 뒤로 40°까지만 재서 변화가 작아요. 앞으로 든 팔을 되돌리는 동안에는 더 짧아져요.',
'shoulder-internal-rotation/lat':'닿는곳을 고친 뒤 모든 갈래가 짧아지는 쪽으로 맞았어요. 약 5mm 짧아지지만 근육이 30cm쯤으로 길어서 %로는 작게 나와요.',
'scapula-depression/trap_l':'등뼈 아래쪽에서 온 네 갈래는 짧아지고, 가장 위 갈래(등뼈 4번 근처)는 옆으로 지나서 길어져요.',
'scapula-anterior-tilt/pmin':'방향은 맞지만 변화가 아주 작아요. 빗장뼈가 멈춘 채 봉우리를 축으로 돌면 소흉근이 닿는 부리돌기가 조금만 움직여요. 빗장뼈가 함께 앞으로 가면 더 짧아져요.',
'scapula-upward-rotation/trap_l':'아래쪽 세 갈래는 짧아지고 위쪽 두 갈래는 길어져요. 닿는곳이 어깨뼈 회전축 가까이 있어서 축 위치에 민감해요.',
'hip-extension/sm':'짧아지지만 신전 각도가 20°로 작아 기준에 조금 못 미쳐요.',
'hip-extension/gmax_u':'위쪽 갈래는 옆으로 눕다시피 지나서, 뒤로 뻗는 것보다 벌리고 바깥으로 돌리는 데 더 많이 짧아져요.',
'hip-extension/addh':'고치지 않았어요. 사체와 CT 연구에서도 중립 자세의 지레팔이 15mm로 작고, 고관절을 굽힐수록 커져요. 굽힌 다리를 펼 때 크게 짧아지는 근육이에요.',
'hip-external-rotation/sart':'고치지 않았어요. 방향은 맞지만 돌림축 가까이를 지나서 변화가 작아요.',
'hip-internal-rotation/gmed_a':'부착점을 고친 뒤 처음 20°까지는 조금 짧아지고 그 뒤로 되돌아와요. 사체 연구에서도 중립 자세의 내회전 지레팔은 작아요. 고관절을 90° 굽히면 크게 짧아져요.',
'hip-internal-rotation/gmin_a':'처음 10°까지는 그대로이고 그 뒤로 조금 길어져요. 고관절을 90° 굽히면 크게 짧아져요.',
'hip-internal-rotation/tfl':'이는곳을 고친 뒤 방향은 맞지만, 중립 자세에서는 변화가 아주 작아요.',
'ankle-plantarflexion/tp':'고치지 않았어요. 사체 연구에서도 저측굴곡 작용이 다른 근육보다 훨씬 작았어요.',
'ankle-inversion/ta':'고치지 않았어요. 사체 10개를 잰 연구에서도 내번 지레팔이 평균 3.8mm로 아주 작고, 일부 표본에서는 외번 쪽이었어요.',
'wrist-radial-deviation/fcr':'짧아지지만 손목 축 가까이를 지나서 변화가 작아요.',
'neck-rotation-right/lev':'짧아지지만 2~3%로 작아요. 목 돌림에서 이 근육의 몫이 작다는 뜻이에요. 40~50°를 넘으면 더 짧아지지 않아요.',
'neck-rotation-right/lgcap':'한 갈래는 짧아지고 한 갈래는 길어져서 평균이 0에 가까워요.'};
// 몸통 움직임에서 목 근육은 따지지 않는다(빗장뼈와 어깨뼈를 T5에 묶어 둔 탓에 생기는 가짜 변화를 막는다)
const SKIP={trunk:new Set('scm sca scm2 scp lcol lcap spcap spcol sscol lgcap lgcol mfcol rcpm oci trap_u lev'.split(' '))};
// 서로 반대인 움직임. 둘 다 같은 방향으로 변하는 근육은 모형을 의심해 볼 곳이다
const PAIRS=[['shoulder-external-rotation','shoulder-internal-rotation'],['shoulder-flexion','shoulder-extension'],['scapula-elevation','scapula-depression'],['scapula-protraction','scapula-retraction'],['scapula-posterior-tilt','scapula-anterior-tilt'],
['hip-flexion','hip-extension'],['hip-external-rotation','hip-internal-rotation'],['ankle-dorsiflexion','ankle-plantarflexion'],['ankle-inversion','ankle-eversion'],['forearm-pronation','forearm-supination'],['wrist-flexion','wrist-extension'],['wrist-radial-deviation','wrist-ulnar-deviation'],
['neck-flexion','neck-extension'],['neck-side-bending-right','neck-side-bending-left'],['neck-rotation-right','neck-rotation-left'],['trunk-flexion','trunk-extension'],['trunk-side-bending-right','trunk-side-bending-left'],['trunk-rotation-right','trunk-rotation-left']];
const FLATS=Object.fromEntries(JOINTS.map(j=>[j[0],j[3]])),flat=mv=>FLATS[mv.joint],region=mv=>REGION[mv.joint];
/* 겹치기: 첫 움직임에 더할 수 있는 둘째 움직임과 그 각도 한도. 같은 부위 모형 안에서, 둘 다 중립에서 시작하고 서로 다른 축을 쓰는 것만 넣는다.
   뺀 것: 견갑골끼리(갈비뼈에 맞춘 표가 한 움직임씩만 있음), 벌리며 모으기처럼 시작 자세가 다른 것, 골반·정강뼈 돌림이 필요한 자세. */
const ER='shoulder-external-rotation',IR='shoulder-internal-rotation',EF='elbow-flexion',SF='shoulder-flexion',SE='shoulder-extension',HE='hip-external-rotation',HI='hip-internal-rotation';
const spine=j=>{const r=[[`${j}-rotation-right`,j==='neck'?45:20],[`${j}-rotation-left`,j==='neck'?45:20]],s=[[`${j}-side-bending-right`,j==='neck'?30:20],[`${j}-side-bending-left`,j==='neck'?30:20]];return{[`${j}-flexion`]:[...s,...r],[`${j}-extension`]:[...s,...r],[`${j}-side-bending-right`]:r,[`${j}-side-bending-left`]:r}};
const ADD={[SF]:[[ER,45],[IR,45],[EF,120]],[SE]:[[ER,45],[IR,45],[EF,120]],'shoulder-abduction':[[ER,45],[IR,30],[EF,120]],'shoulder-adduction':[[ER,45],[IR,45]],'shoulder-horizontal-abduction':[[ER,45],[IR,45]],'shoulder-horizontal-adduction':[[ER,45],[IR,45]],
[ER]:[[SF,110],['shoulder-abduction',90]],[IR]:[[SF,110],[SE,40]],[EF]:[[SF,150],[SE,40]],'elbow-extension':[[SF,150],[SE,40]],
'hip-flexion':[[HE,40],[HI,30],['hip-abduction',40]],'hip-extension':[[HE,30],[HI,30],['hip-abduction',30]],'hip-abduction':[[HE,40],[HI,30]],'hip-adduction':[[HE,40],[HI,30]],
'ankle-dorsiflexion':[['ankle-inversion',20],['ankle-eversion',15]],'ankle-plantarflexion':[['ankle-inversion',20],['ankle-eversion',15]],
'wrist-flexion':[['wrist-radial-deviation',15],['wrist-ulnar-deviation',25]],'wrist-extension':[['wrist-radial-deviation',15],['wrist-ulnar-deviation',25]],...spine('neck'),...spine('trunk')};
const byId=Object.fromEntries(LIST.map(x=>[x.id,x]));
// p에 둘째 움직임(opt.add={id,deg})을 더한다. 시작 자세(비교 기준)는 그대로 둔다
function plus(p,add){if(!add||!add.deg)return p;const m=byId[add.id],q={...p};if(m.max){for(const k in m.to)q[k]=(q[k]||0)+m.to[k]*add.deg/m.max}else{const N=G.MuscleModel.NEUTRAL,a={...N,...m.from},b={...N,...m.to};if(m.k==='elev')q.plane=b.plane;q[m.k]=(q[m.k]||0)+Math.sign(b[m.k]-a[m.k])*add.deg}return q}
// opt.fix: 어깨뼈를 멈춤(팔), opt.ax: aux마다 고른 번호
const auxOf=(mv,ax)=>(mv.aux||[]).map((g,i)=>g[(ax&&ax[i])||0]);
// 시작 자세(a)와 거기서 deg도 움직인 자세(p)
function poseOf(mv,deg,opt={}){
 if(mv.max){const ex=Object.assign({},...auxOf(mv,opt.ax).map(o=>o[1])),t=deg/mv.max,p={...ex},a={...ex,...mv.from};for(const k of new Set([...Object.keys(mv.from),...Object.keys(mv.to)])){const x=mv.from[k]||0,y=mv.to[k]||0;a[k]=x;p[k]=x+(y-x)*t}return{a,p:plus(p,opt.add)}}
 const fix=opt.fix?1:0,N=G.MuscleModel.NEUTRAL,a={...N,...mv.from},b={...N,...mv.to},k=mv.k,s=Math.sign(b[k]-a[k]);return{a:{...a,fix},p:plus({...b,[k]:a[k]+s*deg,fix},opt.add)}}
const maxOf=(mv,opt={})=>{if(mv.max)return Math.min(mv.max,...auxOf(mv,opt.ax).map(o=>o[2]||999));const N=G.MuscleModel.NEUTRAL,a={...N,...mv.from},b={...N,...mv.to},m=Math.abs(b[mv.k]-a[mv.k]);return opt.fix?Math.min(FIXMAX,m):m};
const FIXMAX=90,models=new WeakMap();
function cacheFor(M){if(!models.has(M))models.set(M,new Map());return models.get(M)}
function base(M,mv,opt){const memo=cacheFor(M),k=mv.id+(opt.fix?1:0)+(opt.ax||'');if(!memo.has(k))memo.set(k,M.lengths(poseOf(mv,0,opt).a).map(r=>r.st.map(s=>s.L)));return memo.get(k)}
// 근육별 길이 변화(%): 시작 자세 기준
function run(M,mv,deg,opt={},only){const B0=base(M,mv,opt),q=poseOf(mv,deg,opt).p,R=M.lengths(q,only);return R.map((r,i)=>{if(!r)return null;const no=SKIP[mv.joint]&&SKIP[mv.joint].has(r.id);if(no)r.st.forEach((s,j)=>s.L=B0[i][j]);const d=r.st.map((s,j)=>(s.L/B0[i][j]-1)*100);r.st.forEach((s,j)=>s.d=d[j]);r.mm=r.st.reduce((t,s,j)=>t+s.L-B0[i][j],0)/d.length*1000;r.mean=d.reduce((a,b)=>a+b,0)/d.length;r.min=Math.min(...d);r.max=Math.max(...d);return r})}
/* 두 움직임의 몫: 첫 움직임만 했을 때, 거기에 둘째를 더해 달라진 만큼. 순서를 바꾸면 몫이 조금 달라질 수 있다.
   상대 자세에서 시작하는 움직임(예: 팔꿈치 펴기)도 언제나 첫 움직임의 시작 자세가 0%다. */
function parts(M,mv,deg,opt,R=run(M,mv,deg,opt)){const A=run(M,mv,deg,{...opt,add:null});return Object.fromEntries(R.map((r,i)=>[r.id,{a:A[i].mean,b:r.mean-A[i].mean,mm:r.mm-A[i].mm}]))}
// 함께 정한 다른 관절의 자세만으로 이미 달라진 길이(%): 해부학 자세 기준. 두 관절 근육을 견줄 때 쓴다
function pre(M,mv,opt={}){if(!mv.aux)return null;const memo=cacheFor(M),k='pre'+mv.id+(opt.ax||'');if(!memo.has(k))memo.set(k,Object.fromEntries(M.lengths(Object.assign({},...auxOf(mv,opt.ax).map(o=>o[1]))).map(r=>[r.id,r.mean])));return memo.get(k)}
// 갈래가 서로 반대로 변하면 평균만으로 말하지 않는다. f = 그 관절의 "거의 그대로" 폭
const mixed=(r,f=3)=>r.min<=-f&&r.max>=f;
const verdict=(r,f=3)=>r.mean<=-f?'ok':r.mean<f?(mixed(r,f)?'mix':'small'):'opp';
G.Movements={JOINTS,LIST,ADD,WHY,NOTE,REGION,FILES,region,flat,poseOf,maxOf,run,parts,pre,verdict,mixed,PAIRS,FIXMAX};
})(typeof window!=='undefined'?window:globalThis);

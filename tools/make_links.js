// 먼 부위 연결 점선의 좌표를 만든다: 해부학 자세의 근육 가운데 가닥. node tools/make_links.js > links.js
const fs=require('fs'),R=__dirname+'/../',J=f=>JSON.parse(fs.readFileSync(R+f)),arm=J('model.json'),leg=J('regions/leg.json'),fore=J('regions/fore.json'),spine=J('regions/spine.json');
const pts=(m,id,j,mir)=>{const s=m.mus.find(x=>x.id===id).st[j],p=s.p||s.n.map(([a,t])=>[0,1,2].map(k=>s.k[a][k+1]*(1-t)+s.k[a+1][k+1]*t));return[0,1,2,3,4,5].map(i=>p[Math.round(i*(p.length-1)/5)].map((v,k)=>+(k||!mir?v:-v).toFixed(3)))},rev=a=>[...a].reverse();
// L: 반대쪽(왼쪽), 이름 뒤 숫자는 가닥 번호
const D={lat:pts(arm,'lat',3),latL:pts(arm,'lat',3,1),gmax:pts(leg,'gmax_l',3),gmaxL:pts(leg,'gmax_l',3,1),pmaj:rev(pts(arm,'pmaj_s',1)),pmajL:rev(pts(arm,'pmaj_s',1,1)),raR:rev(pts(spine,'ra',1)),raL:rev(pts(spine,'ra',1)).map(p=>[-p[0],p[1],p[2]]),addL:pts(leg,'addl',0,1),addR:pts(leg,'addl',0),
gc:rev(pts(leg,'gcm',0)),st:rev(pts(leg,'st',0)),es:pts(spine,'lgt',4),ecu:pts(fore,'ecu',0),tri:pts(arm,'tri_lat',1),infra:pts(arm,'infra',3)};
console.log('/* 먼 부위 연결 점선의 좌표(해부학 자세, m). tools/make_links.js가 만든다. 길이 계산에는 쓰지 않는다. */\nwindow.LINKPTS='+JSON.stringify(D)+';');

'use strict';
const $ = id => document.getElementById(id);
const W = 384, H = 352;
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

const ST = {
  decision:{t:'等你決定', c:'#c92a5f'},
  help:    {t:'等你幫忙', c:'#b4540a'},
  talk:    {t:'討論中',   c:'#6a4ba3'},
  think:   {t:'思考中',   c:'#2f5fa8'},
  work:    {t:'做事中',   c:'#0f7a70'},
  wait:    {t:'等外部',   c:'#7a6200'},
  done:    {t:'剛做完',   c:'#3d7a1f'},
  rest:    {t:'待命',     c:'#6d6677'},
  sleep:   {t:'睡覺',     c:'#6d6677'},
};

/* ── 人物造型 ───────────────────────────── */
const LOOK = {
  boss:     {skin:'#f2c79b',hair:'#3b2a26',top:'#34344e',dark:'#25253a',pants:'#25253a',acc:'crown'},
  chief:    {skin:'#f0c090',hair:'#2f2a3a',top:'#2f4a8a',dark:'#20356a',pants:'#22264a',acc:'cap',cap:'#2f4a8a',brim:'#17223f',star:1},
  app:      {skin:'#f6d0a8',hair:'#5a3a22',top:'#0f8a7c',dark:'#0a675d',pants:'#39405a',acc:'phones'},
  feedback: {skin:'#e8b182',hair:'#7a3f22',top:'#ef7f6b',dark:'#cc5f4c',pants:'#5a4a6a',acc:'headset',long:1},
  words:    {skin:'#f6d0a8',hair:'#23222e',top:'#8a6bc0',dark:'#6a4ba3',pants:'#3f3a55',acc:'glasses',pencil:1},
  youtube:  {skin:'#d99d6c',hair:'#2a2024',top:'#f5f0e6',dark:'#d5cbb8',pants:'#39405a',acc:'cap',cap:'#d6303a',brim:'#a11f2a'},
  tech:     {skin:'#f0c090',hair:'#4a3020',top:'#4f79b8',dark:'#3a5e95',pants:'#2f3a55',acc:'cap',cap:'#f2b632',brim:'#c98e17'},
  marketing:{skin:'#f6d0a8',hair:'#a8542a',top:'#f2a03c',dark:'#cc7f22',pants:'#5a3a3a',acc:'bun',long:1},
  android:  {skin:'#c98a5c',hair:'#1f1c26',top:'#6aa84f',dark:'#4c8436',pants:'#3a4a3a',acc:'beanie',cap:'#3f8f5a',brim:'#2d6d43'},
  builder:  {skin:'#f0c090',hair:'#6b4a2a',top:'#d8697f',dark:'#b54c62',pants:'#3f6aa0',acc:'beret',cap:'#b13a4f',brim:'#8a2a3c'},
  vwriter:  {skin:'#f2c79b',hair:'#4a2f4a',top:'#d9a441',dark:'#b5832a',pants:'#4a3f5a',acc:'glasses',pencil:1,long:1},
  veditor:  {skin:'#e8b182',hair:'#23222e',top:'#5a4a9a',dark:'#44377a',pants:'#2f2f45',acc:'phones'},
  vreview:  {skin:'#f6d0a8',hair:'#6b3a2a',top:'#3f8fa8',dark:'#2d6d82',pants:'#3a3f55',acc:'glasses'},
  patrol:   {robot:1,top:'#b9c4d4',dark:'#8593a8',pants:'#5f6b80'},
};
const HAIRS=['#3b2a26','#5a3a22','#23222e','#a8542a'], TOPS=[['#4aa3a0','#33807d'],['#c0739b','#99557a'],['#8f9a45','#6f7932'],['#7c86d0','#5c66ad']];
function look(k){
  if(LOOK[k])return LOOK[k];
  let h=0; for(const c of k)h=(h*31+c.charCodeAt(0))>>>0;
  const t=TOPS[h%4]; return LOOK[k]={skin:'#f0c090',hair:HAIRS[(h>>3)%4],top:t[0],dark:t[1],pants:'#39405a',acc:'none'};
}
const cache=new Map();
/* pose: stand walk0 walk1 type0 type1 sleep raise；dir: down up right left */
function sprite(k,dir,pose,blink,talk){
  const id=[k,dir,pose,blink,talk].join();
  if(cache.has(id))return cache.get(id);
  const c=document.createElement('canvas'); c.width=22;c.height=30;
  const g=c.getContext('2d'), L=look(k);
  if(dir==='left'){g.translate(22,0);g.scale(-1,1)}
  const d=dir==='left'?'right':dir;
  const p=(x,y,w,h,col)=>{g.fillStyle=col;g.fillRect(x+3,y+5,w,h)};
  const step=pose==='walk0'?1:pose==='walk1'?-1:0;
  // 腿
  const s1=step>0?2:0, s2=step<0?2:0;
  if(d==='right'){
    p(6-(step?2:0),17,4,4-s1,L.pants);p(7+(step?2:0),17,4,4-s2,L.pants);
    p(6-(step?2:0),21-s1,5,2,'#2b2433');p(7+(step?2:0),21-s2,5,2,'#2b2433');
  }else{
    p(4,17,3,4-s1,L.pants);p(9,17,3,4-s2,L.pants);
    p(4,21-s1,3,2,'#2b2433');p(9,21-s2,3,2,'#2b2433');
  }
  const y=pose==='sleep'?2:0;
  // 身體
  if(d==='right'){p(4,11+y,8,7,L.top);p(4,16+y,8,2,L.dark)}
  else{p(3,11+y,10,7,L.top);p(3,16+y,10,2,L.dark)}
  // 手
  const skin=L.robot?'#d9e1ec':L.skin;
  if(pose==='raise'){p(1,12+y,2,5,L.dark);p(1,17+y,2,1,skin);p(13,5,2,7,L.dark);p(13,2,2,3,skin)}
  else if(pose==='type0'||pose==='type1'){const a=pose==='type0'?0:1;p(1,12,2,4,L.dark);p(13,12,2,4,L.dark);p(3,15+a,2,2,skin);p(11,16-a,2,2,skin)}
  else if(d==='right'){p(7+step,12+y,3,4,L.dark);p(7+step,16+y,3,2,skin)}
  else{p(1,12+y+(step>0?-1:0),2,4,L.dark);p(1,16+y+(step>0?-1:0),2,2,skin);p(13,12+y+(step<0?-1:0),2,4,L.dark);p(13,16+y+(step<0?-1:0),2,2,skin)}
  // 頭
  if(L.robot){
    p(7,-3+y,2,3,'#5f6b80');p(6,-5+y,4,2,'#ff6b6b');
    p(2,0+y,12,11,'#cfd8e6');p(2,9+y,12,2,'#a9b6c9');
    if(d==='down'){p(4,3+y,8,5,'#26314a');if(blink||pose==='sleep'){p(5,6+y,2,1,'#7ff0d0');p(9,6+y,2,1,'#7ff0d0')}else{p(5,4+y,2,3,'#7ff0d0');p(9,4+y,2,3,'#7ff0d0')}}
    if(d==='right'){p(8,3+y,6,5,'#26314a');p(10,4+y,2,3,'#7ff0d0')}
  }else{
    p(3,1+y,10,10,L.skin);
    p(3,0+y,10,3,L.hair);p(2,1+y,12,3,L.hair);
    if(d==='up'){p(2,1+y,12,9,L.hair);if(L.long)p(2,9+y,12,4,L.hair)}
    else if(d==='right'){p(2,1+y,5,8,L.hair);p(4,4+y,3,3,L.hair);if(L.long)p(2,8+y,4,5,L.hair);
      if(blink)p(10,7+y,2,1,'#2b2433');else p(10,5+y,2,3,'#2b2433'); p(9,9+y,1,1,'#f0988a');if(talk)p(11,9+y,2,1,'#a33a3a')}
    else{
      p(2,3+y,2,4,L.hair);p(12,3+y,2,4,L.hair);if(L.long){p(1,4+y,2,8,L.hair);p(13,4+y,2,8,L.hair)}
      if(blink||pose==='sleep'){p(5,7+y,2,1,'#2b2433');p(9,7+y,2,1,'#2b2433')}
      else{p(5,5+y,2,3,'#2b2433');p(9,5+y,2,3,'#2b2433');p(5,5+y,1,1,'#fff');p(9,5+y,1,1,'#fff')}
      p(4,8+y,1,1,'#f0988a');p(11,8+y,1,1,'#f0988a');
      if(talk)p(7,9+y,2,1,'#a33a3a');
    }
    const a=L.acc;
    if(a==='crown'){p(3,-2+y,10,3,'#f6c945');p(3,-4+y,2,2,'#f6c945');p(7,-4+y,2,2,'#f6c945');p(11,-4+y,2,2,'#f6c945');p(7,-1+y,2,1,'#d6303a')}
    if(a==='cap'){p(2,-2+y,12,4,L.cap);p(3,-3+y,10,1,L.cap);if(d==='down')p(2,2+y,12,1,L.brim);if(d==='right')p(9,1+y,7,2,L.brim);if(L.star&&d!=='up')p(d==='right'?10:7,-1+y,2,2,'#f6c945')}
    if(a==='beanie'){p(2,-2+y,12,3,L.cap);p(2,1+y,12,2,L.brim);p(7,-4+y,2,2,'#fff4d6')}
    if(a==='beret'){p(1,-2+y,12,3,L.cap);p(2,1+y,11,1,L.brim);p(6,-3+y,2,1,L.cap)}
    if(a==='bun'){p(6,-4+y,5,4,L.hair)}
    if(a==='phones'){p(3,-1+y,10,1,'#2b2433');if(d!=='right'){p(1,3+y,2,5,'#f2b632');p(13,3+y,2,5,'#f2b632')}else p(5,3+y,3,5,'#f2b632')}
    if(a==='headset'){p(3,-1+y,10,1,'#4a4458');if(d==='down'){p(1,4+y,2,3,'#4a4458');p(13,4+y,2,3,'#4a4458');p(2,8+y,3,1,'#4a4458')}if(d==='right'){p(5,4+y,2,3,'#4a4458');p(7,8+y,4,1,'#4a4458')}}
    if(a==='glasses'){if(d==='down'){for(const x of[4,8]){p(x,4+y,4,1,'#e9e3f5');p(x,8+y,4,1,'#e9e3f5');p(x,4+y,1,5,'#e9e3f5');p(x+3,4+y,1,5,'#e9e3f5')}}if(d==='right'){p(9,4+y,4,1,'#e9e3f5');p(9,8+y,4,1,'#e9e3f5');p(9,4+y,1,5,'#e9e3f5');p(12,4+y,1,5,'#e9e3f5')}}
    if(L.pencil&&d==='down'){p(13,1+y,1,4,'#e2483d');p(13,5+y,1,1,'#f6d9a0')}
  }
  // 自動描邊
  const im=g.getImageData(0,0,22,30), a=im.data, o=new Uint8Array(660);
  for(let i=0;i<660;i++)o[i]=a[i*4+3]>0;
  for(let i=0;i<660;i++)if(!o[i]){const x=i%22;if((x>0&&o[i-1])||(x<21&&o[i+1])||(i>21&&o[i-22])||(i<638&&o[i+22])){a[i*4]=43;a[i*4+1]=36;a[i*4+2]=51;a[i*4+3]=255}}
  g.putImageData(im,0,0);
  cache.set(id,c); return c;
}

/* ── 辦公室擺設 ─────────────────────────── */
const DESKS=[]; for(let r=0;r<2;r++)for(let i=0;i<5;i++)DESKS.push({x:12+i*52,y:158+r*52});
for(let i=0;i<4;i++)DESKS.push({x:12+i*52,y:316});   // 影片室
const SEAT=['chief','app','feedback','words','patrol','tech','marketing','android','builder',null,'youtube','vwriter','veditor','vreview'];   // null：留給新加入的人
const SLOT={
  decision:[[212,96,'right'],[300,96,'left'],[238,122,'up'],[272,122,'up'],[206,122,'right'],[306,122,'left']],
  help:[[150,104,'up'],[174,104,'up'],[162,124,'up'],[138,124,'up'],[186,124,'up']],
  talk:[[38,78,'down'],[82,78,'down'],[14,98,'right'],[108,98,'left'],[38,124,'up'],[82,124,'up'],[60,78,'down'],[60,124,'up']],
  film:[[280,334,'right'],[348,334,'left'],[299,317,'down'],[329,317,'down']],
  wait:[[327,92,'up'],[366,92,'up'],[347,131,'up'],[374,131,'up'],[318,131,'up']],
  rest:[[307,176,'down'],[327,176,'down'],[347,176,'down'],[298,232,'right'],[346,236,'left'],[368,212,'up'],[322,254,'up'],[300,258,'right']],
};
const BLOCK=[[24,84,72,26],[222,84,68,18],[142,72,40,18],[322,58,62,14],[296,160,60,16],[308,216,28,14],[360,164,24,28],
  [0,270,128,22],[164,270,220,22],[294,322,40,14],[360,328,16,10],[242,328,12,10]]
  .concat(DESKS.map(d=>[d.x,d.y,40,16]));
const GX=48,GY=H/8, grid=new Uint8Array(GX*GY);
for(let y=0;y<GY;y++)for(let x=0;x<GX;x++){
  const cx=x*8+4,cy=y*8+4;
  if(cy<62||cy>H-6)grid[y*GX+x]=1;
  for(const b of BLOCK)if(cx>b[0]-3&&cx<b[0]+b[2]+3&&cy>b[1]-2&&cy<b[1]+b[3]+4)grid[y*GX+x]=1;
}
function free(px,py){ // 離這裡最近、走得過去的格子
  let best=0,bd=1e9;
  for(let i=0;i<GX*GY;i++)if(!grid[i]){const dx=(i%GX)*8+4-px,dy=((i/GX)|0)*8+4-py,d=dx*dx+dy*dy;if(d<bd){bd=d;best=i}}
  return best;
}
function route(x0,y0,x1,y1){
  const s=free(x0,y0),e=free(x1,y1),prev=new Int32Array(GX*GY).fill(-1),q=[s];prev[s]=s;
  for(let h=0;h<q.length&&prev[e]<0;h++){const c=q[h],x=c%GX;
    for(const n of[x>0?c-1:-1,x<GX-1?c+1:-1,c-GX,c+GX])if(n>=0&&n<GX*GY&&!grid[n]&&prev[n]<0){prev[n]=c;q.push(n)}}
  const out=[[x1,y1]]; let c=e; while(prev[c]>=0&&c!==s){out.push([(c%GX)*8+4,((c/GX)|0)*8+4]);c=prev[c]}
  return out.reverse();
}
const cv=$('cv'), ctx=cv.getContext('2d');
const buf=document.createElement('canvas');buf.width=W;buf.height=H;const g=buf.getContext('2d');
const R=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(x|0,y|0,w,h)};
const box=(x,y,w,h,c,o='#2b2433')=>{R(x,y,w,h,o);R(x+1,y+1,w-2,h-2,c)};

let room=null, roomHour=-1;
function sky(h){return h<5||h>=19?['#1e2447','#2f3870',1]:h<7?['#f0a37a','#f8d3a0',0]:h<17?['#8fd0ee','#cdeefa',0]:['#e88862','#f6c27e',0]}
function buildRoom(){
  const h=new Date().getHours(); if(room&&h===roomHour)return; roomHour=h;
  const [s1,s2,night]=sky(h);
  // 牆
  R(0,0,W,56,'#7fb3a8');R(0,0,W,4,'#5f9389');for(let x=0;x<W;x+=16)R(x,4,1,46,'#77aa9f');
  R(0,46,W,8,'#e9d3a4');R(0,46,W,1,'#fbeecb');R(0,54,W,2,'#9a7447');
  // 地板
  for(let y=56;y<H;y+=8){R(0,y,W,8,(y/8)&1?'#d9ab72':'#d3a368');R(0,y+7,W,1,'#bf8e55');for(let x=((y/8)&1)*24;x<W;x+=48)R(x,y,1,7,'#bf8e55')}
  // 窗
  for(const x of[14,60,300]){box(x,8,38,32,'#fbf3df');R(x+3,11,32,26,s1);R(x+3,25,32,12,s2);
    if(night){R(x+8,14,1,1,'#fff');R(x+22,17,1,1,'#fff');R(x+28,13,1,1,'#fff');R(x+13,20,1,1,'#fff')}else{R(x+7,16,10,3,'#fff');R(x+10,14,5,2,'#fff');R(x+20,21,9,2,'#fff')}
    R(x+18,11,2,26,'#fbf3df');R(x+3,23,32,2,'#fbf3df');R(x-2,39,42,3,'#c99a5e')}
  // 白板
  box(134,8,56,32,'#fdfdf8');R(139,14,22,2,'#0f7a70');R(139,19,34,2,'#c9ccd6');R(139,24,28,2,'#c9ccd6');R(139,29,18,2,'#c92a5f');R(174,12,10,8,'#f6c945');R(176,24,8,8,'#ef9fb0');R(150,40,24,2,'#8a6a44');
  // 書櫃
  box(224,4,60,46,'#8a5a34');for(let r=0;r<3;r++){R(226,6+r*15,56,12,'#5f3b20');let x=227;for(let i=0;x<278;i++){const w=2+(i*7+r*3)%3,hh=8+(i*5+r)%4;R(x,18+r*15-hh,w,hh,['#c92a5f','#0f7a70','#f2b632','#2f5fa8','#efe3c8','#8a6bc0'][(i+r*2)%6]);x+=w+((i%5)===4?3:0)}}
  // 地毯
  box(6,68,114,68,'#7a6aa8','#5a4c85');R(9,71,108,62,'#8878b8');for(let x=12;x<116;x+=8){R(x,73,4,1,'#a99bd3');R(x,130,4,1,'#a99bd3')}
  box(200,68,112,66,'#b84a52','#8a2f3a');R(203,71,106,60,'#c85b60');for(let x=206;x<308;x+=8){R(x,73,4,1,'#f0b27e');R(x,128,4,1,'#f0b27e')}
  box(288,150,92,118,'#5f9a86','#44786a');R(291,153,86,112,'#6fab96');for(let y=158;y<262;y+=10)R(294,y,80,1,'#7fbaa5');
  // 影片室：矮牆、門、深色地板
  R(0,292,W,H-292,'#5d5680');for(let y=292;y<H;y+=10){R(0,y+9,W,1,'#514a72');for(let x=(y/10&1)*20;x<W;x+=40)R(x,y,1,9,'#514a72')}
  R(0,270,W,22,'#3b3556');R(0,270,W,2,'#6b6394');R(0,290,W,2,'#2b2640');
  R(130,270,32,22,'#d3a368');R(130,282,32,10,'#8f7a86');R(128,268,2,24,'#8a5a34');R(162,268,2,24,'#8a5a34');
  box(12,274,30,14,'#f5f0e6');for(let i=0;i<5;i++)R(13+i*6,275,3,3,'#2b2433');R(16,281,16,1,'#9aa3b5');R(16,284,11,1,'#9aa3b5');   // 場記板
  for(let i=0;i<4;i++){box(56+i*16,275,13,11,['#8fd0ee','#f2b632','#ef9fb0','#7ed8a8'][i]);R(58+i*16,282,9,2,'rgba(43,36,51,.35)')}   // 分鏡圖
  box(288,272,52,18,'#1c1a2e');R(290,274,48,14,'#2f2b4a');R(310,277,2,8,'#ff5a5f');R(312,278,2,6,'#ff5a5f');R(314,279,2,4,'#ff5a5f');R(316,280,2,2,'#ff5a5f');   // 螢幕
  box(262,320,116,30,'#8a4a72','#6a3557');R(265,323,110,24,'#9a5a82');
  room=document.createElement('canvas');room.width=W;room.height=H;room.getContext('2d').drawImage(buf,0,0);
}
function plant(x,y,t){const s=reduce?0:Math.round(Math.sin(t/900+x)*.6);box(x,y-8,12,9,'#c96b45');R(x+1,y-7,10,2,'#e08a60');R(x+4,y-18,4,10,'#2f7a4a');R(x-2+s,y-20,6,6,'#3f9a5c');R(x+8+s,y-21,6,7,'#3f9a5c');R(x+2+s,y-26,8,8,'#55b873')}
function desk(d,i,t,who){
  const st=who&&who.atDesk?who.a.status:null, on=st==='work'||st==='think'||st==='done';
  box(d.x,d.y,40,7,'#c98f55');R(d.x+1,d.y+1,38,1,'#e5b57d');box(d.x+1,d.y+6,38,11,'#a56d3a');R(d.x+4,d.y+9,13,6,'#8f5b2d');R(d.x+23,d.y+9,13,6,'#8f5b2d');R(d.x+10,d.y+11,2,1,'#f2d9a5');R(d.x+29,d.y+11,2,1,'#f2d9a5');
  // 筆電背面，開著時會發光
  box(d.x+13,d.y-6,14,9,on?'#e7ecf4':'#8d94a3');R(d.x+19,d.y-3,2,2,on?((t/400|0)%2?'#7ff0d0':'#38c9a8'):'#6d7482');
  if(i%2)box(d.x+31,d.y-3,5,6,['#c92a5f','#2f5fa8','#f2b632'][i%3]);else{R(d.x+4,d.y-2,7,1,'#fff');R(d.x+3,d.y-1,8,2,'#fff');R(d.x+4,d.y,5,1,'#9aa3b5')}
}
const PROPS=[
  {y:112,f:()=>{box(26,86,68,22,'#d9a566');R(28,88,64,3,'#efc48c');box(28,107,6,6,'#a56d3a');box(86,107,6,6,'#a56d3a');R(38,94,9,7,'#fff');R(40,96,5,1,'#9aa3b5');R(40,98,4,1,'#9aa3b5');R(70,93,8,6,'#fffdf2');R(72,95,4,1,'#c92a5f');box(56,92,5,6,'#0f7a70')}},
  {y:104,f:()=>{box(222,84,68,9,'#8a4f2c');R(223,85,66,2,'#b06b3f');box(224,92,64,14,'#6f3d20');R(228,95,24,8,'#5a2f17');R(260,95,24,8,'#5a2f17');R(254,95,4,4,'#f6c945');box(230,79,5,7,'#fff');R(235,81,2,3,'#fff');R(272,83,12,2,'#fdfdf8');R(273,81,12,2,'#fdfdf8')}},
  {y:90,f:t=>{box(142,74,40,8,'#e8c07c');box(144,81,36,11,'#c4572f');R(148,84,28,5,'#e07a4a');R(158,70,8,2,'#a57b1e');R(159,67,6,3,'#f6c945');R(161,65,2,2,'#f6c945')}},
  {y:74,f:()=>{box(322,58,62,8,'#e6d7b8');box(324,65,60,10,'#4f6fa8');R(328,68,14,4,'#7f9bcc');box(363,46,18,14,'#d6303a');R(366,50,12,2,'#5a1018');R(381,47,2,8,'#f6c945');R(328,54,10,4,'#fff');R(329,51,10,4,'#fdfdf8')}},
  {y:170,f:()=>{box(294,150,64,14,'#3f6a9a');R(296,152,60,3,'#5f8abb');box(290,156,8,20,'#35597f');box(354,156,8,20,'#35597f');box(297,162,58,12,'#4f7bab');R(316,163,1,10,'#35597f');R(335,163,1,10,'#35597f')}},
  {y:192,f:t=>{box(362,158,20,34,'#4a4458');R(364,160,16,8,'#2b2433');R(366,162,4,2,'#e2483d');R(372,162,4,2,'#7ff0d0');R(366,172,12,12,'#2b2433');box(369,178,6,6,'#fff');if(!reduce)for(let i=0;i<3;i++){const q=(t/60+i*9)%26;R(371+Math.round(Math.sin(q/4+i)),176-q*.5,1,1,'rgba(255,255,255,'+(1-q/26)+')')}}},
  {y:232,f:()=>{box(308,216,28,10,'#d9a566');R(309,217,26,2,'#efc48c');box(311,225,4,6,'#a56d3a');box(329,225,4,6,'#a56d3a');box(314,212,5,6,'#c92a5f');R(322,215,8,3,'#2f5fa8')}},
  {y:336,f:()=>{box(294,322,40,10,'#d9a566');R(296,323,36,2,'#efc48c');box(296,331,5,6,'#a56d3a');box(327,331,5,6,'#a56d3a');box(307,316,13,9,'#e7ecf4');R(312,319,3,3,'#ff5a5f');R(323,325,7,3,'#fff')}},
  {y:340,f:t=>{R(371,326,2,8,'#2b2433');R(366,334,2,6,'#2b2433');R(371,334,2,6,'#2b2433');R(376,334,2,6,'#2b2433');box(364,317,17,10,'#4a4458');box(359,319,6,6,'#7f9bcc');if(data&&data.agents.some(a=>a.team==='video'&&a.busy)&&(reduce||(t/600|0)%2))R(377,319,2,2,'#ff5a5f')}},
  {y:340,f:()=>{R(247,320,2,17,'#2b2433');R(243,337,10,2,'#2b2433');box(240,308,16,13,'#fff3c4');R(242,310,12,9,'#ffe08a')}},
  {y:142,f:t=>plant(126,142,t)},{y:142,f:t=>plant(316,142,t)},{y:266,f:t=>plant(272,266,t)},{y:264,f:t=>plant(366,264,t)},
];

/* ── 人物移動 ──────────────────────────── */
const actors=new Map(); let data=null, picked=null;
const doneKeys=new Set(JSON.parse(localStorage.getItem('officeDone')||'[]'));
const seatOf=k=>{let i=SEAT.indexOf(k);if(i<0){i=SEAT.indexOf(null);if(i<0)i=SEAT.length;SEAT[i]=k}return i};
const crew=k=>!!data&&data.agents.some(a=>a.key===k&&a.team==='video');
function eff(a){ // 使用者標示處理過的，就回到原本的狀態
  return a.needId&&doneKeys.has(a.needId)?Object.assign({},a,{needId:null,items:[]},a.after||{status:'rest'}):a;
}
function place(){
  const used={};
  // 先保留還站在同一區的人的位子，才不會跳來跳去
  for(const ac of actors.values()){const z=zoneOf(ac.a);if(ac.zone===z&&ac.slot!=null&&z!=='desk')(used[z]=used[z]||new Set()).add(ac.slot)}
  for(const ac of actors.values()){
    const z=zoneOf(ac.a), i=seatOf(ac.a.key);
    let spot;
    if(z==='desk'||(ac.zone!==z&&(used[z]||new Set()).size>=SLOT[z].length)){
      const d=DESKS[i]; spot=d?[d.x+20,d.y+3,'down']:[290,140+(i*17)%100,'down']; ac.zone='desk';ac.slot=null;
    }else{
      if(ac.zone!==z){const u=used[z]=used[z]||new Set();let s=0;while(u.has(s))s++;u.add(s);ac.zone=z;ac.slot=s}
      spot=SLOT[z][ac.slot];
    }
    if(!ac.goal||ac.goal[0]!==spot[0]||ac.goal[1]!==spot[1]){
      ac.goal=spot; ac.atDesk=false;
      if(ac.x==null||reduce){ac.x=spot[0];ac.y=spot[1];ac.path=[]}else ac.path=route(ac.x,ac.y,spot[0],spot[1]);
    }
  }
}
// 影片室的人：自己人討論就在影片室，沒事就待在自己位子
const zoneOf=a=>a.team==='video'&&a.status==='rest'?'desk':a.team==='video'&&a.status==='talk'&&crew(a.partner)?'film':({decision:'decision',help:'help',talk:'talk',wait:'wait',rest:'rest'})[a.status]||'desk';
let lastT=0;
function step(t){
  const dt=Math.min(120,t-lastT); lastT=t;
  for(const ac of actors.values()){
    let left=dt*.05; ac.walk=false;
    while(ac.path.length&&left>0){
      const [tx,ty]=ac.path[0],dx=tx-ac.x,dy=ty-ac.y,d=Math.hypot(dx,dy);
      if(d<=left){ac.x=tx;ac.y=ty;ac.path.shift();left-=d}
      else{ac.x+=dx/d*left;ac.y+=dy/d*left;left=0}
      ac.walk=true; if(d>.5)ac.dir=Math.abs(dx)>Math.abs(dy)?(dx>0?'right':'left'):(dy>0?'down':'up');
    }
    if(!ac.path.length){ac.dir=ac.goal[2];ac.atDesk=ac.zone==='desk'}
  }
}
function icon(x,y,s,t){ // 頭上的小圖示
  const b=reduce?0:Math.round(Math.sin(t/260)*1.2); y+=b;
  if(s==='decision'||s==='help'){const c=s==='decision'?'#e0356d':'#e07a1f';box(x-5,y-13,10,12,'#fff');if(s==='decision'){R(x-1,y-11,2,5,c);R(x-1,y-5,2,2,c)}else{R(x-2,y-11,4,1,c);R(x+1,y-10,2,2,c);R(x-1,y-8,2,2,c);R(x-1,y-5,2,2,c)}R(x-1,y-1,2,1,'#2b2433')}
  if(s==='think'){box(x-8,y-11,16,9,'#fff');const n=reduce?3:(t/350|0)%4;for(let i=0;i<3;i++)R(x-5+i*4,y-8,2,2,i<n?'#2f5fa8':'#d5dbe6');R(x-3,y-1,2,2,'#fff')}
  if(s==='sleep'){const q=reduce?4:(t/90)%24;g.font='bold 8px monospace';g.fillStyle='rgba(255,255,255,'+(1-q/26)+')';g.fillText('Z',x+4+q/5,y-2-q/2);g.fillText('z',x+1,y)}
  if(s==='talk'){box(x-7,y-11,14,9,'#fff');if(reduce||(t/300|0)%2){R(x-4,y-8,8,1,'#6a4ba3');R(x-4,y-6,5,1,'#6a4ba3')}else{R(x-4,y-8,5,1,'#6a4ba3');R(x-4,y-6,7,1,'#6a4ba3')}}
  if(s==='wait'){box(x-5,y-13,10,12,'#fff');R(x-3,y-11,6,1,'#7a6200');R(x-3,y-4,6,1,'#7a6200');R(x-2,y-10,4,2,'#f2b632');R(x-1,y-8,2,2,'#f2b632');R(x-2,y-6,4,2,'#f2b632')}
  if(s==='done'){box(x-6,y-12,12,10,'#fff');R(x-3,y-7,2,2,'#3d7a1f');R(x-1,y-6,2,2,'#3d7a1f');R(x+1,y-8,2,2,'#3d7a1f');R(x+2,y-10,2,2,'#3d7a1f')}
}
const boss={a:{key:'boss'},x:256,y:84,dir:'down'};
function person(ac,t){
  const a=ac.a,s=a.status,h=(a.key.length*733+a.key.charCodeAt(1)*97)%4000;
  let pose='stand',dir=ac.dir||'down'; const blink=(t+h)%3700<130;
  if(ac.walk)pose=(t/140|0)%2?'walk0':'walk1';
  else if(ac.atDesk&&s==='work')pose=!reduce&&(t/160|0)%2?'type0':'type1';
  else if(ac.atDesk&&s==='sleep')pose='sleep';
  else if(s==='help')pose='raise';
  const talk=!reduce&&s==='talk'&&!ac.walk&&((t+h)/220|0)%2;
  const up=ac.atDesk?4:0, br=!reduce&&!ac.walk&&(t+h)%1600<800&&pose!=='sleep'?1:0;
  if(!ac.atDesk){g.fillStyle='rgba(43,36,51,.25)';g.fillRect(Math.round(ac.x)-6,Math.round(ac.y)-1,12,2)}
  g.drawImage(sprite(a.key,dir,pose,blink,talk),Math.round(ac.x)-11,Math.round(ac.y)-28-up+br);
  ac.top=Math.round(ac.y)-26-up;
}
const SHORT={android:'Android',builder:'裝潢',youtube:'總監',vwriter:'編劇',veditor:'剪輯',vreview:'審查'};   // 手機上名牌放不下的用短名
let scale=2,css=2;
function fit(){
  const dpr=window.devicePixelRatio||1,w=$('stageWrap').clientWidth-8;
  const snap=v=>v<2.5?Math.max(.8,v):Math.floor(v*2)/2; scale=snap(w*dpr/W);
  const maxH=innerWidth>760?Math.max(380,innerHeight-($('stageWrap').getBoundingClientRect().top+scrollY)-22):1e9; if(scale*H/dpr>maxH)scale=snap(maxH*dpr/H);
  css=scale/dpr; cv.width=Math.round(W*scale);cv.height=Math.round(H*scale);$('stage').classList.toggle('tiny',css<1.25);cv.style.width=W*css+'px';cv.style.height=H*css+'px';
  for(const z of document.querySelectorAll('.zone')){z.style.left=z.dataset.x*css+'px';z.style.top=z.dataset.y*css+'px'}
}
for(const [t,x,y] of[['會議桌',60,62],['協助櫃台',162,61],['你的辦公桌',256,111],['審查櫃台',340,51],['休息區',334,146],['影片室',226,281]]){
  const z=document.createElement('div');z.className='zone';z.textContent=t;z.dataset.x=x;z.dataset.y=y;$('layer').append(z)}

function draw(t){
  buildRoom(); step(t);
  g.drawImage(room,0,0);
  // 牆上的時鐘照現在時間走
  const n=new Date(),m=n.getMinutes()/60*6.283,hr=(n.getHours()%12+n.getMinutes()/60)/12*6.283;
  box(202,12,16,16,'#fffdf2');R(209,14,2,1,'#2b2433');R(209,25,2,1,'#2b2433');R(204,19,1,2,'#2b2433');R(215,19,1,2,'#2b2433');
  for(let i=0;i<5;i++)R(209.5+Math.sin(m)*i,19.5-Math.cos(m)*i,1,1,'#2b2433');for(let i=0;i<3.5;i++)R(209.5+Math.sin(hr)*i,19.5-Math.cos(hr)*i,1,1,'#c92a5f');
  const list=PROPS.map(p=>({y:p.y,f:()=>p.f(t)}));
  const bySeat={}; for(const ac of actors.values()){const i=seatOf(ac.a.key);bySeat[i]=ac;list.push({y:ac.atDesk?ac.y+1:ac.y+(ac.zone==='rest'&&ac.slot<3&&!ac.walk?.5:0),f:()=>person(ac,t)})}
  DESKS.forEach((d,i)=>list.push({y:d.y+15,f:()=>desk(d,i,t,bySeat[i])}));
  list.push({y:boss.y,f:()=>person(boss,t)});
  if(data&&data.goals){   // 牆上的獎盃：iPhone 現在第幾名
    const r=data.goals.rank.find(r=>r.name==='iPhone'), n=r&&r.pos?String(r.pos):'–', c=r&&r.pos===1?'#f2b632':'#c9a24a';
    box(105,8,24,32,'#fdf3d8');R(112,11,10,8,c);R(109,12,3,4,c);R(122,12,3,4,c);R(110,13,2,2,'#fdf3d8');R(122,13,2,2,'#fdf3d8');R(114,19,6,2,c);R(116,21,2,3,c);R(112,24,10,2,'#6f3d20');R(114,12,2,5,'#ffe9a8');
    g.font='bold 10px monospace';g.fillStyle='#2b2433';g.textAlign='center';g.fillText(n,117,37);g.textAlign='left'}
  if(data&&data.board){
    // 白板：一列是一張大卡，一格是一件小任務
    R(136,10,52,28,'#fdfdf8'); const CC={done:'#5a9a3a',doing:'#0f9a8c',hold:'#f2b632',todo:'#c9ccd6'};
    data.board.cards.filter(c=>c.state!=='done'&&c.state!=='drop').slice(0,4).forEach((c,r)=>{R(138,12+r*7,2,4,'#2b2433');
      (c.kids.length?c.kids:[c]).slice(0,9).forEach((k,i)=>R(142+i*5,12+r*7,4,4,k.state==='doing'&&!reduce&&(t/600|0)%2?'#7ed8cc':CC[k.state]))});
    // 公文匣：等你同意的疊在你桌上
    const n=Math.min(5,waiting()); if(n)list.push({y:104.5,f:()=>{box(241,81,18,5,'#6f3d20');for(let i=0;i<n;i++){R(243,79-i*2,14,2,i%2?'#fdfdf8':'#ffe3ea');R(243,80-i*2,14,1,'#d9a0b0')}R(248,78-(n-1)*2,5,1,'#c92a5f')}});
  }
  list.sort((a,b)=>a.y-b.y).forEach(o=>o.f());
  for(const ac of actors.values())if(!ac.walk)icon(Math.round(ac.x),ac.top,ac.a.status,t+ac.a.key.length*200);
  drawMail();
  ctx.imageSmoothingEnabled=false;ctx.drawImage(buf,0,0,cv.width,cv.height);
  overlay();
}
function overlay(){
  const SW=W*css, boxes=[];
  const order=[...actors.values()].sort((a,b)=>a.y-b.y);
  for(const ac of order){
    const w=ac.tag.offsetWidth,h=ac.tag.offsetHeight,x=Math.max(2,Math.min(SW-w-2,ac.x*css-w/2));let y=(ac.y+(ac.atDesk?16:1))*css;
    for(let k=0;k<4;k++){const hit=boxes.find(b=>x<b[0]+b[2]+2&&x+w+2>b[0]&&y<b[1]+b[3]&&y+h>b[1]);if(!hit)break;y=hit[1]+hit[3]+1}
    ac.tag.style.transform=`translate(${x}px,${y}px)`; boxes.push([x,y,w,h]);
  }
  // 人物本身也不能被泡泡擋住
  for(const ac of [...order,{x:256,y:84,top:52}])boxes.push([(ac.x-9)*css,(ac.top-12)*css,18*css,(ac.y-ac.top+10)*css]);
  // 等你的優先，其他人每 5 秒輪流；放不下的這一輪先不說話
  const turn=performance.now()/5000|0, urgent=a=>a.status==='decision'||a.status==='help';
  const say=order.filter(ac=>ac.text&&!ac.walk&&!picked), first=say.filter(ac=>urgent(ac.a)), rest=say.filter(ac=>!urgent(ac.a));
  if(rest.length)rest.push(...rest.splice(0,turn%rest.length));
  const tiny=$('stage').classList.contains('tiny');
  if(tiny&&first.length)first.push(...first.splice(0,turn%first.length));   // 手機放不下全部，等你的也輪流
  const shown=new Set();
  for(const ac of [...first,...rest]){
    const w=ac.say.offsetWidth,h=ac.say.offsetHeight,cx=ac.x*css,top=(ac.top-14)*css-h;
    let spot=null;
    for(const up of[0,h*.5,h+4,h*1.6]){
      for(const dx of[0,-w*.3,w*.3,-w*.45,w*.45]){
        const x=Math.max(3,Math.min(SW-w-3,cx-w/2+dx)),y=tiny&&top-up>-h*.3?Math.max(1,top-up):top-up;
        if(y<(tiny?1:2))continue;
        if(!boxes.some(b=>x<b[0]+b[2]+2&&x+w+2>b[0]&&y<b[1]+b[3]+1&&y+h+1>b[1])){spot=[x,y];break}
      }
      if(spot)break;
    }
    if(!spot&&tiny){   // 手機上面放不下，改放旁邊或腳下
      const mid=(ac.top+ac.y)/2*css-h/2, low=(ac.y+(ac.atDesk?16:1))*css+15;
      spot=[[cx+11*css,mid],[cx-11*css-w,mid],[cx-w/2,low],[cx-w*.2,low],[cx-w*.8,low]].map(([x,y])=>[Math.max(3,Math.min(SW-w-3,x)),y])
        .find(([x,y])=>y>2&&y+h<H*css-2&&!boxes.some(b=>x<b[0]+b[2]+1&&x+w+1>b[0]&&y<b[1]+b[3]+1&&y+h+1>b[1]));
    }
    if(!spot&&tiny){   // 還是放不下：在人物附近找最近的空位，太遠就看不出是誰說的，寧可不放
      let near=26; const l=ac.x*css-8*css,r=ac.x*css+8*css,t=(ac.top-12)*css,m=ac.y*css;
      for(let y=2;y+h<H*css-2;y+=5)for(let x=3;x+w<=SW-3;x+=6){
        const far=Math.max(0,l-x-w,x-r)+Math.max(0,t-y-h,y-m);
        if(far<near&&!boxes.some(b=>x<b[0]+b[2]+1&&x+w+1>b[0]&&y<b[1]+b[3]+1&&y+h+1>b[1])){near=far;spot=[x,y]}
      }
    }
    if(!spot)continue;
    boxes.push([spot[0],spot[1],w,h]); shown.add(ac);
    ac.say.style.transform=`translate(${spot[0]}px,${spot[1]}px)`;
  }
  for(const ac of order)ac.say.style.visibility=shown.has(ac)?'visible':'hidden';
}

/* ── 清單 ─────────────────────────────── */
const el=(tag,cls,txt)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(txt!=null)e.textContent=txt;return e};
function ago(t){const s=Math.max(0,data.now-t);return s<60?'剛剛':s<3600?(s/60|0)+' 分鐘前':s<86400?(s/3600|0)+' 小時前':(s/86400|0)+' 天前'}
const nameOf=k=>{const a=data.agents.find(a=>a.key===k);return a?a.name:k};
const opened={};   // 剛按過「打開這個對話」的人：按鈕上暫時顯示結果
async function openTalk(key,say){   // 內建瀏覽器打不開 claude:// 連結，請辦公室程式幫忙打開
  say('打開中…');let ok=false;
  try{ok=(await fetch('/api/open?key='+encodeURIComponent(key),{method:'POST',headers:{'X-Office':'1'}})).ok}catch(e){}
  say(ok?'已在 Claude 打開':'打不開，請從 Claude 左邊的清單點');setTimeout(()=>say(''),4000);return ok;
}
function buttons(a){
  const b=el('div','btns');
  if(window.OfficeRemote){
    if(/按「允許」/.test(a.headline||''))b.append(el('span','hint','要回 Mac 按'));
    else if(a.needId){const l=el('button','btn main','在這裡回覆');l.onclick=()=>{picked=null;$('dialog').hidden=true;
      orderBox.value=`回覆${a.name}的問題「${(a.items||[])[0]||a.headline}」：\n`;orderBox.oninput();orderBox.focus();orderBox.scrollIntoView({block:'center'})};b.append(l)}}
  else if(a.link){const l=el('button','btn main',opened[a.key]||'打開這個對話');l.disabled=!!opened[a.key];
    l.onclick=()=>openTalk(a.key,t=>{if(t)opened[a.key]=t;else delete opened[a.key];l.disabled=!!t;l.textContent=t||'打開這個對話';if(!t)render()});
    b.append(l)}
  if(a.needId){const d=el('button','btn','標示已處理');d.onclick=()=>{doneKeys.add(a.needId);localStorage.setItem('officeDone',JSON.stringify([...doneKeys].slice(-200)));picked=null;$('dialog').hidden=true;render()};b.append(d)}
  return b;
}
function bubble(a){
  if(['decision','help','talk','think','work','wait'].indexOf(a.status)<0)return'';
  if(a.status==='talk'&&!a.speaking)return'';   // 兩個人討論，只有開口的人有泡泡
  return a.headline;
}
const JOB={sent:['還沒讀','#6d6677'],read:['已收到','#7a6200'],doing:['進行中','#0f7a70'],ask:['等你回答','#c92a5f'],done:['已回報','#3d7a1f']};
const orderBox=$('order');
orderBox.value=localStorage.getItem('officeOrder')||'';
orderBox.oninput=()=>localStorage.setItem('officeOrder',orderBox.value);
$('orderGo').onclick=async e=>{
  const c=data&&data.agents.find(a=>a.key==='chief'), v=orderBox.value.trim(), h=$('orderHint');
  e.preventDefault(); if(!c)return;
  h.className='hint';
  if(!v){h.textContent='先寫下要交代的事。';orderBox.focus();return}
  if(REMOTE){
    if(v.length>2000){h.textContent=`太長了，最多 2000 字，現在 ${v.length} 字。`;return}
    if(REMOTE.sending)return; REMOTE.sending=true; $('orderGo').textContent='送出中…';
    try{await REMOTE.send(v);orderBox.value='';orderBox.oninput();h.className='hint ok';h.textContent='已送出，總司令收到後會回覆在下面。'}
    catch(err){h.textContent=(REMOTE.why(err)||'送不出去，請再試一次。')+'內容還在，沒有不見。'}
    REMOTE.sending=false; $('orderGo').textContent='送出'; return;
  }
  let ok=true; try{await navigator.clipboard.writeText(v)}catch(_){orderBox.select();ok=document.execCommand('copy')}
  if(!ok){h.textContent='這個瀏覽器不讓網頁複製，請自己選取文字複製。';orderBox.select();return}
  h.className='hint ok'; h.textContent='已複製。到總司令的對話按 ⌘V 貼上，再送出。';
  if(!await openTalk('chief',()=>{}))h.textContent='已複製，但總司令的對話打不開。請從 Claude 左邊的清單點它，按 ⌘V 貼上，再送出。';
};
const REMOTE=window.OfficeRemote||null;   // 手機版才有
if(REMOTE){$('orderGo').textContent='送出';$('orders').hidden=false}
const sig={};
const once=(k,v,f)=>{const s=JSON.stringify(v);if(sig[k]!==s){sig[k]=s;f()}};
function render(){
  const list=data.agents.map(eff), keys=new Set(list.map(a=>a.key));
  for(const [k,ac] of actors)if(!keys.has(k)){ac.tag.remove();ac.say.remove();actors.delete(k)}
  for(const a of list){
    let ac=actors.get(a.key);
    if(!ac){ac={a,path:[],x:null,y:null,dir:'down',tag:el('div','tag'),say:el('div','say')};$('layer').append(ac.tag,ac.say);actors.set(a.key,ac)}
    ac.a=a; ac.text=bubble(a);
    ac.tag.textContent=$('stage').classList.contains('tiny')?SHORT[a.key]||a.name:a.name; ac.tag.classList.toggle('need',a.status==='decision'||a.status==='help');
    if(ac.text){ac.say.style.setProperty('--c',ST[a.status].c);const s=el('span');s.append(el('em','',(a.status==='talk'&&a.partner?`對${nameOf(a.partner)}說`:ST[a.status].t)+'　'),ac.text);ac.say.replaceChildren(s)}
  }
  place();
  const need=list.filter(a=>a.status==='decision'||a.status==='help').sort((a,b)=>(a.status>b.status)-(a.status<b.status)||a.since-b.since);
  // 總司令問的通常就是簽核匣那幾件，不重複算
  const todo=data.board&&data.board.mine||[];
  const mine=waiting(), n=need.filter(a=>!(mine&&a.key==='chief')).length+mine;
  document.title=(n?`(${n}) `:'')+'課約辦公室';
  $('goalBox').style.setProperty('--o',n?3:0);   // 手機上：有人等你回覆時，目標往後排
  renderGoals(); renderBots(); renderRelease(); renderFilm(); renderBoard(); renderHand(); renderCost();
  const count={};list.forEach(a=>count[a.status]=(count[a.status]||0)+1);
  once('chips',count,()=>$('chips').replaceChildren(...Object.entries(ST).map(([k,s])=>{const c=el('span','chip'+(count[k]?'':' zero'));c.style.setProperty('--c',s.c);c.append(el('i'),s.t,el('b','',count[k]||0));return c})));
  once('asks',[need.map(a=>[a.key,a.needId,a.items,a.status,ago(a.since)]),todo,mine],()=>{
    $('askN').textContent=[need.length?`${need.length} 件要回覆`:'',todo.length?`${todo.length} 件待辦`:''].filter(Boolean).join('，');
    const rest=todo.map(c=>{const x=el('div','todo');x.append(el('p','',c.title));const s=[c.top,c.step||c.note].filter(Boolean).join('・');if(s)x.append(el('small','',s));return x});
    $('asks').replaceChildren(...need.map(a=>{
      const c=el('div','ask');c.style.setProperty('--c',ST[a.status].c);
      const top=el('div','top');top.append(el('span','badge',ST[a.status].t),el('b','',a.name),el('time','',ago(a.since)));c.append(top);
      if(a.items.length>1){const u=el('ul');a.items.forEach(i=>u.append(el('li','',i)));c.append(u)}else c.append(el('p','',a.items[0]||a.headline));
      c.append(buttons(a));return c}),...rest,...(need.length+rest.length?[]:[el('p','empty',mine?'其他沒有事在等你。':'現在沒有事在等你。')]));
  });
  if(data.chief)once('chief',data.chief,()=>{const p=$('chiefLast');p.replaceChildren();
    if(data.chief.reply)p.append(el('b','','總司令最後說：'),data.chief.reply)});
  if(REMOTE)once('orders',[data.orders.map(o=>[o.id,o.taken,o.done,o.replies,ago(o.at)]),data.deaf],()=>$('orders').replaceChildren(
    ...(data.deaf?[el('li','','總司令現在沒在看收件匣，Mac 或 Claude 可能關了。你的交代會先留著。')]:[]),
    ...data.orders.map(o=>{const l=el('li'),top=el('div','top'),j=o.done?['處理完','#3d7a1f']:o.taken?['總司令收到了','#0f7a70']:['等總司令收','#6d6677'];
      const s=el('span','badge',j[0]);s.style.background=j[1];top.append(s,el('time','',ago(o.at)));l.append(top,el('p','',o.body));
      o.replies.forEach(r=>l.append(el('p','re',r.text)));return l})));
  once('jobs',data.jobs.map(j=>[j.at,j.state,j.reply,j.more,ago(j.at)]),()=>{const was=$('jobs').querySelector('details'),row=jobRow;
    // 回報超過 6 小時的收起來，先看還在做的
    const old=data.jobs.filter(j=>j.state==='done'&&data.now-(j.doneAt||j.at)>21600), now=data.jobs.filter(j=>!old.includes(j)).sort((a,b)=>(a.state==='done')-(b.state==='done')||b.at-a.at);
    const out=now.length?now.map(row):[el('li','job',old.length?'派出去的都回報了。':'還沒有派工。')];
    if(old.length){const l=el('li'),d=el('details','more'),u=el('ul','rows');d.open=!!(was&&was.open);u.append(...old.map(row));d.append(el('summary','',`較早回報的 ${old.length} 件`),u);l.append(d);out.push(l)}
    $('jobs').replaceChildren(...out)});
  const rank=Object.keys(ST), rows=[...list].sort((a,b)=>rank.indexOf(a.status)-rank.indexOf(b.status)||b.since-a.since);
  once('rows',rows.map(a=>[a.key,a.status,a.headline,a.tool,ago(a.since)]),()=>$('rows').replaceChildren(...rows.map(a=>{
    const r=el('li','row');r.style.setProperty('--c',ST[a.status].c);
    const c=el('canvas');c.width=22;c.height=30;c.setAttribute('aria-hidden','true');c.getContext('2d').drawImage(sprite(a.key,'down',a.status==='sleep'?'sleep':'stand',false,false),0,0);
    const top=el('div','top'),n=el('button','nm',a.name);n.onclick=()=>pick(a.key);
    if(a.team==='video')n.append(el('small','team','影片室'));
    top.append(n,el('span','st',a.status==='talk'&&a.partner?`跟${nameOf(a.partner)}討論`:ST[a.status].t),el('time','',ago(a.since)));
    r.append(c,top,el('p','',a.status==='work'&&a.tool&&a.headline!==a.tool?`${a.headline}（${a.tool}）`:a.headline||(a.scheduled?'排程時間到才會上工。':'還沒有紀錄。')));return r})));
  once('talks',data.talks.map(t=>[t.at,ago(t.at)]),()=>$('talks').replaceChildren(...(data.talks.length?data.talks.map(t=>{
    const l=el('li'),top=el('div','top');top.append(el('b','',`${nameOf(t.frm)} → ${nameOf(t.to)}`),el('time','',ago(t.at)));top.lastChild.style.cssText='margin-left:auto;color:var(--mute);font-size:12px';
    l.append(top,el('p','',t.text||'（只有檔案或代碼，沒有文字）'));return l}):[el('li','','最近沒有人傳訊息。')])));
  if(picked)pick(picked,true);
}
function jobRow(j){
  const l=el('li','job'),top=el('div','top'),s=el('span','badge',JOB[j.state][0]);s.style.background=JOB[j.state][1];
  top.append(s,el('b','',nameOf(j.to)),j.more?el('span','re',`前面還有 ${j.more} 則`):'',el('time','',ago(j.at)));l.append(top,el('p','',j.title));
  if(j.reply)l.append(el('p','re','回報：'+j.reply.replace(/^\s*回報\s*[：:]\s*/,'')));return l;
}
function renderFilm(){
  const f=data.film; $('filmBox').hidden=!f; if(!f)return;
  once('film',[f,f.jobs.map(j=>ago(j.at)),ago(f.at)],()=>{
    $('filmJobs').replaceChildren(...(f.jobs.length?f.jobs.map(jobRow):[el('li','job','總監最近三天沒有派工。')]));
    const was=[...$('films').querySelectorAll('details')].map(d=>d.open), todo=f.videos.filter(v=>!v.live), pub=f.videos.filter(v=>v.live);
    const fold=(name,list,open)=>{const d=el('details'),u=el('ul');d.open=open;d.append(el('summary','',name),u);
      list.forEach(v=>{const l=el('li');l.append(el('b',v.live?'pub':'',v.name),el('p','',v.state),el('p','',v.next?`下一步：${v.next}`:''));u.append(l)});return d};
    $('films').hidden=!f.videos.length;
    $('films').replaceChildren(...(todo.length?[fold(`還沒公開或還要處理　${todo.length} 支`,todo,was.length?was[0]:true)]:[]),...(pub.length?[fold(`已經公開　${pub.length} 支`,pub,!!was[1])]:[]))});
}
const waiting=()=>data&&data.board?data.board.signs.filter(s=>s.state==='wait').length:0;
const when=t=>new Date(t*1000).toLocaleString('zh-TW',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hour12:false});
async function replySign(s,word,btn){
  const text=`${s.id} ${word}：${s.what}`; let ok=true;
  try{await navigator.clipboard.writeText(text)}catch(_){ok=false}
  btn.textContent=ok?'已複製，按 ⌘V 貼上送出':`複製不了，請輸入「${s.id} ${word}」`;
  openTalk('chief',()=>{});
}
function changed(list,open){
  const d=el('details','moved'),u=el('ul');d.open=!!open;d.append(el('summary','','看是哪幾件'),u);
  list.forEach(c=>{const [m,col,name]=MARK[c.state],l=el('li'),i=el('span','m',m);i.style.color=col;i.setAttribute('role','img');i.setAttribute('aria-label',name);l.append(i,el('span','',c.title+(c.state!=='done'&&c.step?`：${c.step}`:'')));u.append(l)});return d;
}
function renderHand(){
  const h=data.handoff; $('handBox').hidden=!h; if(!h)return;
  const moved=h.moved||[], old=data.now-h.at>86400&&moved.length;
  once('hand',[h,ago(h.at)],()=>{const was=$('hand').querySelector('details');$('handAt').textContent=`${when(h.at)}・${ago(h.at)}`;
    $('hand').replaceChildren(...(moved.length?[el('p','foot',`${old?'超過一天沒寫新的。':''}寫完之後又變了 ${moved.length} 件，跟下面不一樣的，以任務卡為準。`),changed(moved,was&&was.open)]:[]),...[['先做','接手後先做'],['沒做完','還沒做完'],['決定','你決定的事'],['注意','要注意'],['做完','這一班做完的']].filter(([k])=>(h[k]||[]).length)
      .flatMap(([k,t])=>{const u=el('ul');u.append(...h[k].map(x=>el('li','',x)));return [el('h3','',t),u]}))});
}
const usd=n=>'US$'+(n<9.995?n.toFixed(2):Math.round(n).toLocaleString('en-US'));
const mday=d=>{const [,m,x]=d.split('-');return `${+m}/${+x}`};
let span=0;
function renderCost(){
  const u=data.usage; $('costBox').hidden=!u; if(!u)return;
  if(!u.ready&&!u.sum[2]){once('cost','wait',()=>$('cost').replaceChildren(el('p','foot','第一次要讀完所有紀錄，約幾秒。')));return}
  once('cost',[u,span],()=>{
    const names=['今天','最近 7 天',`${u.first?mday(u.first)+' 起':'全部'}`];
    const sums=el('div','sums'),bars=el('div','bars'),axis=el('div','axis'),who=el('dl','who');
    names.forEach((n,i)=>{const b=el('button','',n);b.setAttribute('aria-pressed',i===span);b.prepend(el('b','',usd(u.sum[i])));b.onclick=()=>{span=i;renderCost()};sums.append(b)});
    const top=Math.max(...u.days.map(d=>d[1]),.01), mid=el('span','',`14 天，最高一天 ${usd(top)}`);
    u.days.forEach(([d,v])=>{const s=el('span'),i=el('i');s.title=`${mday(d)}　${usd(v)}`;s.tabIndex=0;s.setAttribute('role','img');s.setAttribute('aria-label',s.title);
      i.style.height=v?Math.max(2,v/top*60)+'px':'0';s.onmouseenter=s.onfocus=()=>{mid.textContent=s.title};s.onmouseleave=s.onblur=()=>{mid.textContent=`14 天，最高一天 ${usd(top)}`};s.append(i);bars.append(s)});
    axis.append(el('span','',mday(u.days[0][0])),mid,el('span','','今天'));
    const rows=u.people.map(p=>[p[0]==='other'?'其他舊對話':nameOf(p[0]),p[1+span]]).filter(p=>p[1]>=.01).sort((a,b)=>b[1]-a[1]), most=rows.length?rows[0][1]:1;
    rows.forEach(([n,v])=>{const i=el('i');i.style.width=v/most*100+'%';const d=el('dd');d.append(i);who.append(el('dt','',n),d,el('dd','n',usd(v)))});
    $('cost').replaceChildren(sums,bars,axis,rows.length?who:el('p','empty','這段時間沒有用量。'),
      el('p','foot',`這是換算金額，你付的是 Claude 方案的月費，不會照這個數字收錢。定價查於 ${mday(u.priced)}。`+(u.unknown.length?`有些模型查不到定價，沒算進去：${u.unknown.join('、')}`:'')));
  });
}
const GOAL={rank:'搜尋排名',paid:'有人付費',start:'加了學生'};
function renderGoals(){
  const o=data.goals; $('goalBox').hidden=!o; if(!o)return;
  const cards=k=>(data.board?data.board.cards:[]).filter(c=>c.goal===k&&c.state!=='done'&&c.state!=='drop'&&c.state!=='hold').map(c=>c.title);
  const late=x=>x&&data.now-x.at>8*86400, K=['paid','start','rank'];
  once('goals',[o,K.map(cards),late(o.paid),late(o.started)],()=>{
    $('goalAt').textContent=o.at?`名次每天自動查，${when(o.at)}`:'';
    const box=(t,big,to,lines,work)=>{const d=el('div','goal'),n=el('div','now');n.append(el('b','',big),el('span','',to));d.append(el('h3','',t),n,...lines);
      if(work.length)d.append(el('p','',`正在為它做：${work.join('、')}`));return d};
    const from=x=>el('p',late(x)?'late':'',x.how+(late(x)?'。超過一週沒更新了。':''));
    const pos=r=>!r?'還沒查':r.pos?`第 ${r.pos}`:'榜外', main=n=>o.rank.find(r=>r.name===n), ip=main('iPhone'), an=main('Android'), top=ip&&an&&ip.pos===1&&an.pos===1;
    const s=o.started, bar=[]; if(s){const m=el('div','meter'),i=el('i');i.style.width=Math.min(100,s.n/s.of*100)+'%';m.append(i);bar.push(m,from(s))}
    const t=el('table','ranks'),row=(w,a,b,goal,tag='td')=>{const r=el('tr');r.append(el(tag==='th'?'th':'td','',w));
      for(const x of[a,b]){const c=el(tag,'',tag==='th'?x:pos(x));if(tag==='td')c.className=x&&x.pos&&x.pos<=goal?'ok':'no';r.append(c)}r.append(el(tag,'',tag==='th'?goal:goal===1?'第 1':`前 ${goal}`));t.append(r)};
    row('搜尋的詞','iPhone','Google Play','目標','th'); row(o.word,ip,an,1); (o.words||[]).forEach(w=>row(w.word,w.iPhone,w.Android,o.near));
    const cells=(o.words||[]).flatMap(w=>[w.iPhone,w.Android]), hit=cells.filter(x=>x&&x.pos&&x.pos<=o.near).length;
    const first=[]; if(ip&&ip.first)first.push(el('p','',`「${o.word}」${mday(ip.first[0])} 在 iPhone 是${ip.first[1]?`第 ${ip.first[1]} 名`:'榜外'}`));
    $('goals').replaceChildren(
      box('主要目標：有外部用戶付費',o.paid?`${o.paid.n} 人`:'還沒記','先有第 1 位',o.paid?[from(o.paid)]:[],cards('paid')),
      box('中間目標：老師裝了有加學生',s?`${s.n} 台`:'還沒記',s?`近 30 天用過、已加學生，${mday(s.by)} 前要有 ${s.of} 台`:'',bar,cards('start')),
      box('搜尋目標：守住第 1，其他詞進前 '+o.near,top?'守住第 1 名':ip&&ip.pos?`第 ${ip.pos} 名`:'榜外',cells.length?`其他詞 ${cells.length} 個名次，${hit} 個達標`:'',[t,...first],cards('rank')))});
}
function renderBots(){
  const o=data.bots; $('botBox').hidden=!o; if(!o)return;
  once('bots',[o,o.bots.map(b=>ago(b.at)),o.news.map(n=>ago(n.at))],()=>{
    const li=(b,t,p,late)=>{const l=el('li'),top=el('div','top');top.append(el('b','',b),el('time','',t));top.lastChild.style.cssText='margin-left:auto;color:var(--mute);font-size:12px';l.append(top,...p.map(x=>el('p','',x)));if(late)l.lastChild.style.color='#b4540a';return l};
    $('bots').replaceChildren(...o.bots.map(b=>li(b.name,b.at?ago(b.at):'還沒查',[b.does,b.late?'很久沒查到新的，要看一下。':b.said],b.late)));
    $('botNews').replaceChildren(...(o.news.length?o.news.map(n=>li(n.bot,ago(n.at),[n.text])):[el('li','','還沒有變化。')]))});
}
const MARK={done:['✓','#3d7a1f','完成'],doing:['▶','#0f7a70','進行中'],hold:['‖','#7a6200','暫停'],todo:['○','#6d6677','待辦'],drop:['–','#6d6677','取消']};
const CHK={pass:['✓','#3d7a1f','過'],na:['–','#6d6677','不適用'],fail:['✕','#c92a5f','沒過'],again:['↻','#b4540a','要重看'],todo:['○','#6d6677','還沒做']};
function checkBox(c,open){
  const k=c.check,d=el('details','check'),s=el('summary'),chips=el('div','chips'),u=el('ul');
  const lack=k.rows.filter(r=>r.state!=='pass'&&r.state!=='na');
  d.dataset.id=c.id;d.open=open;
  s.append(el('b','',`驗收 ${k.build}`),el('span',lack.length?'lack':'good',lack.length?`還缺 ${lack.length} 項`:'六項都好了'));
  k.rows.forEach(r=>{const m=CHK[r.state],p=el('span','',`${m[0]} ${r.name}`);p.style.color=m[1];p.setAttribute('aria-label',`${r.name}，${m[2]}`);chips.append(p);
    const l=el('li'),i=el('span','m',m[0]),b=el('div');i.style.color=m[1];i.setAttribute('aria-hidden','true');
    b.append(r.name,el('small','',r.at&&r.state!=='again'?`${m[2]}・${when(r.at)}`:m[2]),
      el('p','',r.state==='again'?`${r.build} 看過，換成 ${k.build} 要再看一次。`:r.proof||`要看：${r.hint}。`));l.append(i,b);u.append(l)});
  s.append(chips);d.append(s,u);return d;
}
function renderRelease(){
  const r=data.board&&data.board.release; $('relBox').hidden=!r; if(!r)return;
  once('rel',r,()=>$('rel').replaceChildren(...r.map(p=>{
    const d=el('div'),on=el('dd','on');on.append('線上　',el('b','',p.live||'還沒有標記'));d.append(el('dt','',p.name),on);
    if(p.store)d.append(el('dd','late',`商店上已經是 ${p.store}，還沒登記和加標記`));
    p.next.forEach((n,i)=>{const x=el('dd');x.append(i?'再來　':'下一版　',el('b','',n.build),el('span','',`　${n.step}`));d.append(x)});return d})));
  const t=data.board.then||[]; $('then').hidden=!t.length;
  once('then',t,()=>{const was=[...$('then').querySelectorAll('details')].map(d=>[d.dataset.v,d.open]);
    $('then').replaceChildren(...t.map((g,i)=>{const d=el('details'),u=el('ul'),go=g.items.filter(x=>x.ready).length,old=was.find(w=>w[0]===g.version);
    d.dataset.v=g.version;d.open=old?old[1]:!i||go>0;d.append(el('summary','',`${g.version} 上架後接著做　${g.items.length} 件${go?`，${go} 件可以做了`:''}`),u);
    g.items.forEach(x=>{const l=el('li',x.ready?'go':''),w={both:'要兩個平台都上架',iPhone:'要 iPhone 上架',Android:'要 Android 上架'}[x.need];
      l.append(el('b','',x.owner==='you'?'你':x.owner?nameOf(x.owner):'沒指定'),el('span','',x.title),...(x.ready?[el('small','','可以做了')]:w?[el('small','',w)]:[]));u.append(l)});return d}))});
}
function renderBoard(){
  const b=data.board; $('signBox').hidden=$('cardBox').hidden=!b; if(!b)return;
  const wait=b.signs.filter(s=>s.state==='wait'), old=b.signs.filter(s=>s.state!=='wait');
  once('signs',[wait.map(s=>[s.id,s.what,s.lack,ago(s.at)]),old.map(s=>[s.id,s.state])],()=>{
    $('signN').textContent=wait.length?`${wait.length} 件等你同意`:'沒有要你同意的事';
    const was=$('signs').querySelector('details'), out=wait.map(s=>{
      const c=el('div','sign'),top=el('div','top'),dl=el('dl'),bt=el('div','btns');
      top.append(el('b','',s.id),el('span','',s.cardTitle),el('time','',ago(s.at)));
      for(const [t,v] of[['影響',s.effect],['復原',s.undo]])dl.append(el('dt','',t),el('dd','',v));
      if(REMOTE)bt.append(el('span','no','同意要在 Mac 的總司令對話裡說。'));
      else for(const [w,k] of[['同意','btn main'],['不同意','btn']]){const x=el('button',k,`${w}，到總司令送出`);x.onclick=()=>replySign(s,w,x);bt.append(x)}
      c.append(top,el('h3','',s.what),dl);if(s.lack&&s.lack.length)c.append(el('p','lack',`這一版驗收還缺：${s.lack.join('、')}`));c.append(bt);return c});
    if(old.length){
      const d=el('details','signed'),u=el('ul','rows');d.open=!!(was&&was.open);d.append(el('summary','',`最近簽過的 ${old.length} 件`));
      old.forEach(s=>{const l=el('li');l.append(el('p','',`${s.state==='yes'?'✓ 同意':'✕ 不同意'}　${s.id} ${s.what}`),el('p','q',`你說「${s.quote}」・${when(s.answeredAt)}`));u.append(l)});
      d.append(u);out.push(d)}
    $('signs').replaceChildren(...out);
  });
  const fresh=c=>ago(Math.max(c.touched,...c.kids.map(k=>k.touched)));
  once('cards',[b.cards,wait.map(s=>s.id),b.cards.map(fresh)],()=>{const opened=[...$('cards').querySelectorAll('details[open]')].map(d=>d.dataset.id);
    const fold=(id,name,nodes)=>{const d=el('details','more');d.dataset.id=id;d.open=opened.includes(id);d.append(el('summary','',name),...nodes);return d};
    const all=b.cards.map(c=>{
    const x=el('div','card'),h=el('div','head'),u=el('ul'),done=c.kids.filter(k=>k.state==='done').length;
    const st=c.state==='todo'&&c.kids.some(k=>k.state!=='todo')?'進行中':MARK[c.state][2];
    h.append(el('b','',c.title),...(c.goal?[el('span','for',GOAL[c.goal])]:[]),el('span','',c.kids.length?`${st}，${c.kids.length} 件完成 ${done} 件`:st),el('time','',fresh(c)));
    const row=(m,col,name,text,who,sub,to=u)=>{const l=el('li'),i=el('span','m',m),d=el('div');i.style.color=col;i.setAttribute('role','img');i.setAttribute('aria-label',name);
      d.append(text);if(who)d.append(el('small','',who==='you'?'你':nameOf(who)));if(sub)d.append(el('p','',sub));l.append(i,d);to.append(l)};
    const fin=el('ul'), one=(k,to)=>{const odd=k.state==='done'&&!k.checked, m=odd?['?','#b4540a','待核對']:MARK[k.state];
      row(m[0],m[1],m[2],k.title,k.owner,k.state==='done'?(odd?'待核對，沒看到負責的人回報。':'')+(k.proof||''):[k.state==='hold'?'暫停中':'',k.step,k.waits.length?`等「${k.waits.join('」「')}」完成`:''].filter(Boolean).join('・'),to)};
    const live=c.state!=='done'&&c.state!=='drop';
    if(c.kids.length)c.kids.forEach(k=>one(k,live&&k.state==='done'&&k.checked?fin:u));else if(c.owner||c.step||c.proof)one(c);
    const ids=[c.id,...c.kids.map(k=>k.id)];wait.filter(s=>ids.includes(s.card)).forEach(s=>row('✋','#c92a5f','等你同意','等你同意：'+s.what));
    x.append(h);if(c.check)x.append(checkBox(c,opened.includes(c.id)));if(c.note)x.append(el('p','note',c.note));if(u.children.length)x.append(u);if(fin.children.length)x.append(fold(c.id+'/做完',`做完的 ${fin.children.length} 件`,[fin]));return x});
    // 只給使用者的單張待辦已經在「等你處理」，這裡不再列
    const own=c=>!c.kids.length&&(b.mine||[]).some(m=>m.id===c.id);
    const shut=c=>c.state==='done'||c.state==='drop', now=all.filter((_,i)=>!shut(b.cards[i])&&!own(b.cards[i])), past=all.filter((_,i)=>shut(b.cards[i]));
    $('cards').replaceChildren(...(now.length?now:[el('p','empty','沒有進行中的任務卡。')]),...(past.length?[fold('結案',`最近結案或取消的 ${past.length} 張`,past)]:[]))});
}
function pick(k,keep){
  const d=$('dialog'), a=data.agents.map(eff).find(a=>a.key===k);
  if(!a){picked=null;d.hidden=true;return}
  const s=JSON.stringify([k,a.status,a.headline,a.items,a.tool]); if(keep&&d.dataset.s===s)return; d.dataset.s=s;
  picked=k; d.hidden=false;
  const h=el('h2','',a.name);h.append(el('small','',a.model?`${a.role}・${a.model}`:a.role));
  const x=el('button','x','×');x.setAttribute('aria-label','關閉');x.onclick=()=>{picked=null;d.hidden=true};
  const line=(t,v,c)=>{const p=el('p');const b=el('span','k',t);if(c){b.style.color=c;b.style.fontWeight=700}p.append(b,v);return p};
  const out=[x,h];
  const head=a.status==='talk'&&a.partner?`跟${nameOf(a.partner)}討論`:ST[a.status].t;
  if((a.items||[]).length>1){out.push(line(head,'',ST[a.status].c));const u=el('ul');u.style.margin='2px 0';a.items.forEach(i=>u.append(el('li','',i)));out.push(u)}
  else out.push(line(head,a.headline||'',ST[a.status].c));
  if(a.tool&&a.status==='work')out.push(line('正在',a.tool));
  if(a.task)out.push(line('你上次交代',a.task));
  if(!a.busy&&a.final&&a.final!==a.headline)out.push(line('最後回報',a.final));
  if(a.alsoWait)out.push(line('同時在等',a.alsoWait));
  const cost=data.usage&&data.usage.people.find(p=>p[0]===k); if(cost)out.push(line('用量',`今天 ${usd(cost[1])}，7 天 ${usd(cost[2])}`));
  if(a.away)out.push(line('換帳號了','這個對話在另一個 Claude 帳號裡，這裡打不開。在目前帳號開一個同名的對話就會接手。'));
  const b=buttons(a);b.style.marginTop='8px';
  if(k==='chief'){const o=el('button','btn','交代工作');o.onclick=()=>{picked=null;d.hidden=true;orderBox.focus();orderBox.scrollIntoView({block:'center'})};b.append(o)}out.push(b);d.replaceChildren(...out);
}
cv.onclick=e=>{
  const r=cv.getBoundingClientRect(),x=(e.clientX-r.left)/css,y=(e.clientY-r.top)/css;
  let hit=null;for(const ac of actors.values())if(Math.abs(x-ac.x)<11&&y>ac.top-14&&y<ac.y+12&&(!hit||ac.y>hit.y))hit=ac;
  const go=!hit&&data&&data.board&&(x>222&&x<288&&y>74&&y<108?'signBox':x>134&&x<190&&y>8&&y<40?'cardBox':data.goals&&x>104&&x<130&&y>8&&y<40?'goalBox':'');
  if(go)$(go).scrollIntoView({behavior:reduce?'auto':'smooth',block:'start'});
  if(hit)pick(hit.a.key);else{picked=null;$('dialog').hidden=true}
};
addEventListener('keydown',e=>{if(e.key==='Escape'){picked=null;$('dialog').hidden=true}});

// 有人傳訊息，就有一封信飛過去
const mail=[]; let mailSeen=null;
function newMail(){
  const newest=data.talks.length?data.talks[0].at:0;
  if(mailSeen!==null)for(const t of data.talks)if(t.at>mailSeen)mail.push({frm:t.frm,to:t.to,t0:performance.now()+mail.length*350});
  mailSeen=Math.max(mailSeen||0,newest);
}
function drawMail(){
  const n=performance.now();
  for(let i=mail.length-1;i>=0;i--){
    const m=mail[i],a=actors.get(m.frm),b=actors.get(m.to),q=(n-m.t0)/2200;
    if(!a||!b||q>1||reduce){mail.splice(i,1);continue}
    if(q<0)continue;
    const x=Math.round(a.x+(b.x-a.x)*q),y=Math.round(a.y-18+(b.y-a.y)*q-Math.sin(q*Math.PI)*34);
    box(x-7,y-5,14,10,'#fff');for(let k=0;k<5;k++){R(x-5+k,y-3+k*.8,1,1,'#c92a5f');R(x+4-k,y-3+k*.8,1,1,'#c92a5f')}
  }
}
let fails=0;
async function poll(){
  try{
    let next;
    if(REMOTE){next=await REMOTE.read();if(!next){setTimeout(poll,REMOTE.every);return}}
    else{const r=await fetch('/api/state',{cache:'no-store'}); if(!r.ok)throw 0; next=await r.json()}
    data=next; fails=0; render(); newMail();
    $('live').className='';if(!cv.dataset.ok){cv.dataset.ok=1;fit()}$('live').textContent='更新 '+new Date().toLocaleTimeString('zh-TW',{hour12:false});
    const ph=data.phone;if(!REMOTE&&ph&&ph.bad&&data.now-ph.bad>180){$('live').className='off';$('live').textContent+=`，手機版 ${(data.now-ph.bad)/60|0} 分鐘沒更新（${ph.why}）`}
    if(REMOTE&&data.stale){$('live').className='off';$('live').textContent=`Mac 已經 ${data.stale} 分鐘沒回報，可能關機或睡著了`}
  }catch(e){ if(++fails>1){$('live').className='off';$('live').textContent=REMOTE?'連不上，請檢查網路':'連不上辦公室，請重新打開「打開辦公室」'} if(e&&!REMOTE)console.error(e) }
  setTimeout(poll,REMOTE?REMOTE.every:2000);
}
fit();addEventListener('resize',fit);new ResizeObserver(fit).observe($('stageWrap'));
poll();
let prev=0;
(function loop(t){ if(t-prev>=(reduce?500:50)){prev=t;draw(t)} requestAnimationFrame(loop) })(0);

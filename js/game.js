
(()=>{'use strict';
const C=document.querySelector('#world'),ctx=C.getContext('2d',{alpha:false,desynchronized:true}),$=id=>document.getElementById(id);
let VW=1440,VH=810;
const spriteSheet=new Image();spriteSheet.src='assets/tide-spirit-sheet.svg';
const tileSheet=new Image();tileSheet.onload=()=>buildPlatformCache();tileSheet.src='assets/reef-tiles.svg';
const propSheet=new Image();propSheet.src='assets/reef-props.svg';
const environmentSheet=new Image();environmentSheet.src='assets/drift-environment-atlas.svg';
window.TIDEBREAK_ASSET_STATUS=()=>({sprite:{loaded:spriteSheet.complete&&spriteSheet.naturalWidth>=704,width:spriteSheet.naturalWidth},tiles:{loaded:tileSheet.complete&&tileSheet.naturalWidth>=512,width:tileSheet.naturalWidth},props:{loaded:propSheet.complete&&propSheet.naturalWidth>=512,width:propSheet.naturalWidth},environment:{loaded:environmentSheet.complete&&environmentSheet.naturalWidth>=1024,width:environmentSheet.naturalWidth,height:environmentSheet.naturalHeight}});
window.TIDEBREAK_LAYOUT=()=>({viewport:{width:VW,height:VH},worldHeight:WORLD_HEIGHT,platforms:platforms.map(p=>({x:p.x,y:p.y,w:p.w,h:p.h,kind:p.kind})),hazards:hazards.map(h=>({x:h.x,y:h.y,w:h.w,h:h.h,type:h.type})),collectibles:[...shards,...relics,...tideSeeds].map(o=>({x:o.x,y:o.y,w:o.w||14,h:o.h||18,kind:shards.includes(o)?'shard':relics.includes(o)?'relic':'seed'})),checkpoints:checkpoints.map(c=>({x:c.x,y:c.y}))});
const frameElement=$('frame');
const STORAGE_KEY='tidebreak.save.v1';
const saveData=(()=>{try{return JSON.parse(localStorage.getItem(STORAGE_KEY)||'{}')||{}}catch(e){return {}}})();
let LOW_EFFECTS=saveData.settings?.reducedEffects??(matchMedia('(pointer: coarse)').matches||(navigator.deviceMemory||8)<=4);
function resizeCanvas(){
 // Fixed vertical span, adaptive horizontal view: fill landscape screens without bars.
 const viewport=window.visualViewport,screenWidth=Math.max(1,viewport?.width||window.innerWidth||1440),screenHeight=Math.max(1,viewport?.height||window.innerHeight||810);
 const aspect=Math.max(.9,Math.min(2.45,screenWidth/screenHeight));
 // Short landscape screens zoom in instead of shrinking the traveller to fit an 810-WU vertical view.
 VH=Math.round(Math.max(540,Math.min(810,screenHeight*1.36)));
 VW=VH*aspect;
 const scale=Math.min(1.5,window.devicePixelRatio||1)*(LOW_EFFECTS?.78:1);
 const width=Math.round(VW*scale),height=Math.round(VH*scale);
 if(C.width!==width||C.height!==height){C.width=width;C.height=height}
 ctx.setTransform(scale,0,0,scale,0,0);ctx.imageSmoothingEnabled=true;
}
resizeCanvas();
const ui={veil:$('veil'),start:$('startBtn'),text:$('panelText'),title:$('subtitle'),toast:$('toast'),shards:$('shards'),relics:$('relics'),best:$('best'),flow:$('flow'),zone:$('zoneTag'),audio:$('audioBtn'),pause:$('pauseBtn'),progress:$('progressFill')};
const REGION_COUNT=5,LEVELS_PER_REGION=10,CAMPAIGN_LEVEL_LENGTH=25000,LEVEL_LENGTH=5000,REGION_NAME='THE DRIFT';
// WU are abstract simulation coordinates, never physical pixels or metres. At zoom 1 the 16:9 landscape reference camera sees 1440 x 810 WU; portrait and landscape viewports adapt without changing world geometry.
const WORLD=LEVEL_LENGTH,WORLD_HEIGHT=810,GRAV=.48,MAX_FALL=12.5,WORLD_UNIT=1,SEEDS_REQUIRED=8;
const CAMPAIGN=Array.from({length:REGION_COUNT},(_,region)=>({name:region===0?REGION_NAME:'UNDISCOVERED REGION '+String(region+1).padStart(2,'0'),levels:Array.from({length:LEVELS_PER_REGION},(_,level)=>({number:level+1,length:CAMPAIGN_LEVEL_LENGTH}))}));
let mode='title',tick=0,cam=0,camY=0,shake=0,muted=!!saveData.settings?.muted,ac=null,amb=null,toastTimer=0,elapsed=0,runShards=0,best=Math.max(0,Number(saveData.best)||0),lastFrame=0,accumulator=0;
const FIXED_STEP=1000/60;
function persistSave(){try{saveData.best=best;saveData.settings={...(saveData.settings||{}),muted,reducedEffects:LOW_EFFECTS};localStorage.setItem(STORAGE_KEY,JSON.stringify(saveData))}catch(e){}}
ui.best.textContent=best;
const keys=Object.create(null),tap=Object.create(null);
const player={x:100,y:668,vx:0,vy:0,w:28,h:42,face:1,ground:false,wall:0,coyote:0,jumpBuffer:0,jumps:0,dashFrames:0,dashCooldown:0,dashReady:true,drop:0,wasGround:false,platform:null,groundSurface:null,dropSurface:null,trail:[],squash:0,landFrames:0,invuln:0};
const platforms=[],moving=[],springs=[],hazards=[],currents=[],waterPockets=[],shards=[],relics=[],flowRings=[],tideSeeds=[],checkpoints=[],particles=[],bubbles=[],decor=[],flora=[],ruins=[],zones=[];let sealGate=null,gateUnlocked=false,runSeeds=0;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),lerp=(a,b,k)=>a+(b-a)*k,overlap=(a,b)=>a.x<b.x+b.w&&a.x+a.w>b.x&&a.y<b.y+b.h&&a.y+a.h>b.y;
const palette=[['#102a2c','#244943','#66866b','#d6b477'],['#172f32','#34534a','#80916e','#e6c88d'],['#183a37','#42664f','#91a17a','#e5c58a'],['#263b36','#5a6650','#a68b65','#d98b77'],['#102b2b','#36584a','#77916c','#e7d5ac']];
const zoneData=[['THE DRIFT',0]];
const platform=(x,y,w,h=22,kind='rock')=>platforms.push({x,y,w,h,kind});
function buildWorld(){
 // Level 01 is a hand-authored 5,000 WU course. Gameplay objects belong to a route beat or a real support surface.
 const floorSpans=[[0,760],[835,610],[1515,620],[2205,635],[2910,635],[3625,650],[4360,640]];
 floorSpans.forEach(([x,w])=>platform(x,710,w,100,'floor'));
 const ledges=[
  // Fourteen deliberate landing shelves: seven hazard-bearing route anchors and
  // seven alternate-height shelves. Removed redundant intermediate ledges to
  // create longer sightlines, clearer jumps and more negative space.
  [430,500,150,'rock'],[650,390,150,'glass'],
  [900,560,170,'rock'],[1340,350,165,'float'],
  [1580,560,160,'rock'],[2040,380,155,'glass'],
  [2280,560,180,'rock'],[2740,355,170,'float'],
  [2990,560,170,'rock'],[3460,355,165,'glass'],
  [3720,555,170,'rock'],[4200,345,175,'float'],
  [4460,560,180,'rock'],[4840,330,140,'glass']
 ];
 ledges.forEach(([x,y,w,kind])=>platform(x,y,w,18,kind));
 const movers=[
  [760,535,110,42,0],[1460,475,112,0,52],[2155,505,116,48,38],
  [2860,455,118,0,62],[3570,500,118,52,42],[4310,465,120,0,58]
 ];
 movers.forEach(([x,y,w,ampX,ampY],i)=>moving.push({
  isMoving:true,x,y,baseX:x,baseY:y,w,h:18,ampX,ampY,
  phase:i*.91,speed:.012+(i%2)*.002,oldX:x,oldY:y,vx:0,vy:0
 }));
 [590,1900,3290,4620].forEach(x=>springs.push({x,y:685,w:42,h:25,pulse:0}));
 [[1040,390],[2380,390],[3540,385],[4740,380]].forEach(([x,y],i)=>
  flowRings.push({x,y,r:27,phase:i*.83,got:false})
 );
 // Spikes are anchored to specific ledge tops, with safe landing margins.
 const spikeOn=(supportX,offset,w=42)=>{
  const surface=platforms.find(p=>p.x===supportX);
  if(!surface)throw new Error('Missing spike support surface '+supportX);
  hazards.push({x:surface.x+offset,y:surface.y-20,w,h:20,type:'spike',supportX});
 };
 spikeOn(430,78,42);spikeOn(900,112,42);spikeOn(1580,92,48);
 spikeOn(2280,112,42);spikeOn(2990,104,48);spikeOn(3720,108,42);spikeOn(4460,116,48);
 // Main-route floor spikes force deliberate jump timing instead of allowing a passive run-through.
 spikeOn(0,430,48);spikeOn(1515,220,48);spikeOn(2910,180,48);spikeOn(4360,110,48);
 [[1210,315],[2600,285],[3890,300],[4810,255]].forEach(([x,y],i)=>
  hazards.push({x,y,baseY:y,w:58,h:34,type:'drone',phase:i*.8,baseX:x,oldX:x,oldY:y})
 );
 currents.push(
  {x:980,y:210,w:520,h:390,dx:.075,dy:-.018,phase:0},
  {x:2320,y:185,w:520,h:410,dx:-.085,dy:-.022,phase:1},
  {x:3540,y:190,w:540,h:410,dx:.09,dy:-.02,phase:2},
  {x:4550,y:175,w:420,h:420,dx:-.07,dy:-.018,phase:3}
 );
 waterPockets.push(
  {x:1060,y:455,w:350,h:235,drag:.985,lift:-.055},
  {x:3370,y:445,w:390,h:245,drag:.982,lift:-.065}
 );
 const anchors=[
  {x:100,surface:floorSpans[0]},{x:1120,surface:floorSpans[1]},
  {x:2460,surface:floorSpans[3]},{x:3820,surface:floorSpans[5]},
  {x:4610,surface:floorSpans[6]}
 ];
 anchors.forEach((a,i)=>checkpoints.push({x:a.x,y:710,active:i===0,surface:a.surface,visualX:i===0?a.x+84:a.x}));
 // Collectible trails trace authored arcs through the critical route and optional upper lines.
 const trails=[
  [[145,555],[280,455],[510,390],[690,470],[820,555]],
  [[940,520],[1100,460],[1290,430],[1450,400],[1540,370]],
  [[1640,470],[1810,400],[2010,335],[2150,340],[2260,535]],
  [[2350,515],[2520,450],[2700,410],[2860,260],[3000,485]],
  [[3060,520],[3230,390],[3420,310],[3590,320],[3690,535]],
  [[3790,515],[3960,385],[4140,300],[4310,300],[4410,350]],
  [[4500,515],[4680,380],[4850,370],[4950,430]]
 ];
 for(const route of trails)for(let seg=0;seg<route.length-1;seg++){
  const a=route[seg],b=route[seg+1];
  for(let n=0;n<2;n++){const t=n/2;shards.push({x:a[0]+(b[0]-a[0])*t,y:a[1]+(b[1]-a[1])*t,got:false,phase:shards.length*.31})}
 }
 [[735,235],[2065,245],[3430,225],[4555,230]].forEach(([x,y],i)=>relics.push({x,y,got:false,phase:i}));
 [[260,550],[505,390],[820,290],[1080,440],[1320,315],[1650,470],[1950,330],[2240,410],[2580,420],[3000,470],[3790,390],[4480,380]].forEach(([x,y],i)=>tideSeeds.push({x,y,got:false,phase:i*.63}));
 sealGate={x:4780,y:0,w:34,h:810,kind:'seal'};platforms.push(sealGate);
 // Randomness is restricted to decorative background dressing, never gameplay geometry.
 for(let i=0;i<90;i++)decor.push({x:Math.random()*WORLD,y:Math.random()*690,size:2+Math.random()*10,kind:Math.random()});
 for(let i=0;i<48;i++)bubbles.push({x:Math.random()*WORLD,y:Math.random()*760,r:1+Math.random()*4,speed:.3+Math.random()*.8,phase:Math.random()*7});
 for(const [start,width] of floorSpans)for(let n=0;n<4;n++){
  const x=start+45+(width-90)*n/3;
  flora.push({x,y:710,height:46+(n%4)*17,width:8+(n%3)*2,lean:Math.sin(x*.013)*18,kind:(n+Math.floor(start/700))%5,phase:x*.007});
 }
 // Landmark silhouettes are intentionally placed behind the traversable route.
 [
  [260,118,0],[620,146,5],[1010,176,1],[1370,124,2],[1770,158,6],
  [2130,188,0],[2510,142,3],[2860,174,7],[3260,130,4],[3610,182,1],
  [3990,152,5],[4330,196,6],[4650,146,2],[4890,170,3]
 ].forEach(([x,h,kind],i)=>ruins.push({x,y:710,w:92+(i%3)*16,h,kind}));
 zones.push(
  {x:0,name:'THE SUNKEN APPROACH',idx:0},
  {x:835,name:'THE KELP GALLERY',idx:1},
  {x:2205,name:'THE BROKEN CAUSEWAY',idx:2},
  {x:3625,name:'THE FAR SHORE',idx:3}
 );
}

buildWorld();

function validateWorldLayout(){
 const issues=[];
 const within=(o,label)=>{if(o.x<0||o.x+(o.w||0)>WORLD)issues.push(label+' outside [0, '+WORLD+'] WU')};
 for(const p of platforms)within(p,'Platform');
 for(const m of moving)if(m.baseX-m.ampX<0||m.baseX+m.ampX+m.w>WORLD)issues.push('Moving platform travel exceeds level bounds');
 for(const h of hazards){
  within(h,'Hazard');
  if(h.type==='spike'){
   const support=platforms.find(p=>p.x===h.supportX);
   if(!support||Math.abs(h.y+h.h-support.y)>.001||h.x<support.x+16||h.x+h.w>support.x+support.w-16)issues.push('Spike is not safely anchored to its authored ledge');
  }
 }
 for(const cp of checkpoints){
  const floor=platforms.find(p=>p.kind==='floor'&&cp.x>=p.x&&cp.x<=p.x+p.w&&Math.abs(cp.y-p.y)<.001);
  if(!floor)issues.push('Checkpoint lacks a stable floor support at x='+cp.x);
 }
 for(const group of [shards,relics,flowRings,tideSeeds,springs,currents,waterPockets])for(const o of group)within(o,'Gameplay object');
 const floors=platforms.filter(p=>p.kind==='floor').sort((a,b)=>a.x-b.x);
 for(let i=1;i<floors.length;i++)if(floors[i].x-(floors[i-1].x+floors[i-1].w)>110)issues.push('Main route gap exceeds the authored traversal limit');
 const report={ok:issues.length===0,issues,counts:{platforms:platforms.length,movingPlatforms:moving.length,hazards:hazards.length,shards:shards.length,relics:relics.length,tideSeeds:tideSeeds.length,flowGates:flowRings.length,checkpoints:checkpoints.length}};
 if(issues.length)console.error('TIDEBREAK placement validation failed',report);
 else console.info('TIDEBREAK placement validation passed',report);
 return report;
}

const placementReport=validateWorldLayout();
window.TIDEBREAK_DIAGNOSTICS={worldUnit:'WU',levelLength:WORLD,cameraWidth:VW,cameraHeight:VH,campaignLevelLength:CAMPAIGN_LEVEL_LENGTH,progression:{seedsRequired:SEEDS_REQUIRED,seedsTotal:tideSeeds.length,gateUnlocked},placement:placementReport};
// Static collision broad-phase: bucket platforms once instead of scanning every ledge on every physics tick.
const COLLISION_CELL=256,collisionBuckets=new Map(),collisionCandidates=[];
let collisionQueryId=0;
function buildCollisionIndex(){
 collisionBuckets.clear();
 for(const p of platforms){
  const x0=Math.floor(p.x/COLLISION_CELL),x1=Math.floor((p.x+p.w)/COLLISION_CELL),y0=Math.floor(p.y/COLLISION_CELL),y1=Math.floor((p.y+p.h)/COLLISION_CELL);
  for(let cx=x0;cx<=x1;cx++)for(let cy=y0;cy<=y1;cy++){const key=cx+','+cy;let bucket=collisionBuckets.get(key);if(!bucket)collisionBuckets.set(key,bucket=[]);bucket.push(p)}
 }
}
function queryCollisionCandidates(left,top,right,bottom){
 collisionCandidates.length=0;const stamp=++collisionQueryId;
 const x0=Math.floor(left/COLLISION_CELL),x1=Math.floor(right/COLLISION_CELL),y0=Math.floor(top/COLLISION_CELL),y1=Math.floor(bottom/COLLISION_CELL);
 for(let cx=x0;cx<=x1;cx++)for(let cy=y0;cy<=y1;cy++){const bucket=collisionBuckets.get(cx+','+cy);if(bucket)for(const p of bucket)if(p._queryStamp!==stamp){p._queryStamp=stamp;collisionCandidates.push(p)}}
 for(const p of moving)if(p._queryStamp!==stamp&&p.x<=right&&p.x+p.w>=left&&p.y<=bottom&&p.y+p.h>=top){p._queryStamp=stamp;collisionCandidates.push(p)}
 return collisionCandidates;
}
buildCollisionIndex();

const platformCache=[];
function buildPlatformCache(){
 platformCache.length=0;const chunkWidth=512,pad=40;
 for(let start=0;start<WORLD;start+=chunkWidth){
  const surface=document.createElement('canvas');surface.width=chunkWidth+pad*2;surface.height=WORLD_HEIGHT;
  const g=surface.getContext('2d');g.translate(pad-start,0);
  for(const p of platforms){
   if(p.x+p.w<start-pad||p.x>start+chunkWidth+pad)continue;
   const top=p.y,base=p.y+p.h;
   g.save();g.shadowColor='#091a18';g.shadowBlur=LOW_EFFECTS?3:12;g.shadowOffsetY=7;
   const gr=g.createLinearGradient(0,top,0,base);
   if(p.kind==='glass'){gr.addColorStop(0,'#9ebd91');gr.addColorStop(.18,'#698c75');gr.addColorStop(1,'#314d45')}
   else if(p.kind==='float'){gr.addColorStop(0,'#d2b47c');gr.addColorStop(.18,'#788e70');gr.addColorStop(1,'#3d5a4d')}
   else if(p.kind==='seal'){gr.addColorStop(0,'#e1c28b');gr.addColorStop(.18,'#826b4b');gr.addColorStop(1,'#3d4134')}
   else{gr.addColorStop(0,'#789477');gr.addColorStop(.16,'#526f5d');gr.addColorStop(.55,'#314e44');gr.addColorStop(1,'#1b342f')}
   g.fillStyle=gr;g.beginPath();g.roundRect(p.x,p.y,p.w,p.h,6);g.fill();g.restore();
   if(tileSheet.complete&&tileSheet.naturalWidth>=512){
    const variant=p.kind==='glass'?2:p.kind==='float'?1:p.kind==='seal'?3:0;
    g.save();g.beginPath();g.roundRect(p.x,p.y-3,p.w,p.h+6,6);g.clip();g.globalAlpha=.82;
    g.drawImage(tileSheet,variant*128,0,128,32,p.x,p.y-3,p.w,p.h+6);g.restore();
   }
   // Layered bevel, moss lips and hand-cut stone joints.
   g.fillStyle=p.kind==='seal'?'#e6c88d':'#c0b58a';g.globalAlpha=.78;g.fillRect(p.x+5,top,p.w-10,3);g.globalAlpha=1;
   g.fillStyle='#203a31';g.fillRect(p.x+7,top+5,p.w-14,2);
   g.strokeStyle='#d5c28f';g.globalAlpha=.3;g.lineWidth=1;
   for(let x=p.x+22;x<p.x+p.w-10;x+=42){g.beginPath();g.moveTo(x,top+8);g.lineTo(x+5,Math.min(base-2,top+15));g.stroke()}
   g.globalAlpha=.25;g.strokeStyle='#d6d0a5';g.beginPath();g.moveTo(p.x+12,top+2);g.quadraticCurveTo(p.x+18,top-5,p.x+30,top+2);g.stroke();
   // Small deterministic mineral flecks keep surfaces tactile without visual noise.
   for(let k=0;k<Math.floor(p.w/28);k++){const x=p.x+13+k*28+((Math.floor(p.x/17)+k*7)%9),y=top+8+((k*11+Math.floor(p.x))%Math.max(5,p.h-10));g.fillStyle=k%3===0?'#e1c58a':'#9bb18a';g.globalAlpha=.12;g.fillRect(x,y,2+(k%3),1)}
   g.globalAlpha=1;
   if(p.kind==='glass'){g.fillStyle='#dce9c4';g.globalAlpha=.55;g.fillRect(p.x+12,top+5,p.w*.22,2);g.globalAlpha=1}
   if(p.kind==='seal'){g.strokeStyle='#e5c68b';g.lineWidth=2;g.strokeRect(p.x+7,top+5,p.w-14,Math.max(5,p.h-10))}
  }
  platformCache.push({x:start-pad,canvas:surface});
 }
}

buildPlatformCache();
window.addEventListener('resize',()=>{resizeCanvas();syncOrientation()},{passive:true});
window.visualViewport?.addEventListener('resize',()=>{resizeCanvas();syncOrientation()},{passive:true});
function notify(s){ui.toast.textContent=s;ui.toast.style.opacity=1;toastTimer=135}
function syncHud(){if(runShards>best){best=runShards;persistSave()}ui.shards.textContent=String(runShards).padStart(3,'0');ui.relics.textContent=relics.filter(r=>r.got).length+'/'+relics.length;const seedNode=$('seeds');if(seedNode)seedNode.textContent=runSeeds+'/'+SEEDS_REQUIRED;ui.best.textContent=String(best)}
function startAudio(){
 if(muted)return;try{ac??=new(window.AudioContext||window.webkitAudioContext)();if(ac.state==='suspended')ac.resume();
 if(!amb){const master=ac.createGain();master.gain.value=.12;master.connect(ac.destination);
 const low=ac.createOscillator(),high=ac.createOscillator(),lfo=ac.createOscillator(),mod=ac.createGain(),gain=ac.createGain();
 low.type='sine';low.frequency.value=54;high.type='sine';high.frequency.value=82;lfo.frequency.value=.07;mod.gain.value=11;gain.gain.value=.2;
 lfo.connect(mod);mod.connect(high.frequency);low.connect(gain);high.connect(gain);gain.connect(master);low.start();high.start();lfo.start();
 const noise=ac.createBufferSource(),buf=ac.createBuffer(1,ac.sampleRate*2,ac.sampleRate),data=buf.getChannelData(0);for(let i=0;i<data.length;i++)data[i]=(Math.random()*2-1)*.14;noise.buffer=buf;noise.loop=true;const filter=ac.createBiquadFilter();filter.type='lowpass';filter.frequency.value=260;const ng=ac.createGain();ng.gain.value=.11;noise.connect(filter);filter.connect(ng);ng.connect(master);noise.start();amb={master,low,high,lfo,gain,noise,filter,ng}}
 }catch(e){}
}
function tone(freq=440,dur=.1,wave='sine',vol=.055){if(muted)return;try{startAudio();let o=ac.createOscillator(),v=ac.createGain();o.type=wave;o.frequency.setValueAtTime(freq,ac.currentTime);o.frequency.exponentialRampToValueAtTime(Math.max(35,freq*.72),ac.currentTime+dur);v.gain.setValueAtTime(vol,ac.currentTime);v.gain.exponentialRampToValueAtTime(.001,ac.currentTime+dur);o.connect(v);v.connect(ac.destination);o.start();o.stop(ac.currentTime+dur)}catch(e){}}
function burst(x,y,color,n=12,power=4){for(let i=0;i<n;i++){if(particles.length>=360)particles.shift();let a=Math.random()*Math.PI*2,s=(.5+Math.random())*power;particles.push({x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s,life:28+Math.random()*20,max:48,r:1.5+Math.random()*3,color})}}
function setCheckpoint(cp){if(cp.active)return;checkpoints.forEach(c=>c.active=false);cp.active=true;player.spawnX=cp.x;player.spawnY=cp.y-player.h;notify('ANCHOR STABILIZED // CHECKPOINT SAVED');tone(560,.25,'sine',.07);tone(840,.32,'sine',.04);burst(cp.x,cp.y-20,'#d6b477',28,5)}
player.spawnX=100;player.spawnY=668;camY=clamp(player.spawnY-VH*.55,0,WORLD_HEIGHT-VH);
function respawn(){player.x=player.spawnX;player.y=player.spawnY;player.vx=player.vy=0;player.ground=false;player.platform=null;player.groundSurface=null;player.dropSurface=null;player.jumps=0;player.coyote=0;player.jumpBuffer=0;player.drop=0;player.dashFrames=0;player.invuln=70;player.trail=[];shake=9;burst(player.x+14,player.y+20,'#d98b77',20,5);notify('CURRENT LOST // RETURNING TO ANCHOR')}
function restart(){runShards=0;runSeeds=0;gateUnlocked=false;if(sealGate&&!platforms.includes(sealGate)){platforms.push(sealGate);buildCollisionIndex();buildPlatformCache()}shards.forEach(s=>s.got=false);relics.forEach(r=>r.got=false);tideSeeds.forEach(s=>s.got=false);flowRings.forEach(r=>r.got=false);checkpoints.forEach((c,i)=>c.active=i===0);player.spawnX=100;player.spawnY=668;player.x=100;player.y=668;player.vx=player.vy=0;player.jumps=0;player.ground=false;player.platform=null;player.groundSurface=null;player.dropSurface=null;player.coyote=0;player.jumpBuffer=0;player.drop=0;player.dashFrames=0;player.dashCooldown=0;cam=0;camY=clamp(player.spawnY-VH*.55,0,WORLD_HEIGHT-VH);lastFrame=0;accumulator=0;syncHud();notify('THE DRIFT // A FRESH DESCENT')}
function begin(){if(mode==='win')restart();mode='play';ui.veil.style.display='none';ui.pause.textContent='Ⅱ PAUSE';startAudio();tone(320,.35,'sine',.06);notify('LET THE CURRENT CARRY YOU')}
function showPanel(kind){ui.veil.style.display='grid';if(kind==='pause'){ui.title.textContent='THE WATER IS WAITING';ui.veil.querySelector('h1').innerHTML='PAU<em>SE</em>';ui.text.textContent='Take a breath. The world will hold its place until you are ready to move again.';ui.start.textContent='RETURN TO THE CURRENT';}else if(kind==='win'){ui.title.textContent='YOU FOUND THE FAR SHORE';ui.veil.querySelector('h1').innerHTML='DRIFT<em>ER</em>';ui.text.textContent='You crossed the open current. There are still quiet corners, hidden relics and better lines to find. The sea is not finished with you.';ui.start.textContent='BEGIN AGAIN';}else{ui.title.textContent='THE DRIFT // THE FIRST CURRENT';ui.veil.querySelector('h1').innerHTML='TIDE<em>BREAK</em>';ui.text.textContent='Something has gone quiet beneath the drowned world. Follow the current through broken places, find what the water has kept, and uncover the first fragments of a much older story.';ui.start.textContent='DIVE IN ↗'}}
function pause(){if(mode==='play'){mode='pause';showPanel('pause');ui.pause.textContent='▶ RESUME';clearInputs()}else if(mode==='pause'){mode='play';ui.veil.style.display='none';ui.pause.textContent='Ⅱ PAUSE';clearInputs()}}
function input(){
 const p=player,left=keys.ArrowLeft||keys.KeyA,right=keys.ArrowRight||keys.KeyD,up=keys.ArrowUp||keys.KeyW;
 const direction=left===right?0:left?-1:1;
 if(p.dashFrames<=0){
  if(direction){const reversing=p.vx!==0&&Math.sign(p.vx)!==direction;p.vx+=direction*(p.ground?(reversing?.92:.72):.42);p.face=direction}
  else{const grip=p.ground?(p.groundSurface?.kind==='glass'?.82:p.groundSurface?.kind==='float'?.84:.80):.985;p.vx*=grip;if(Math.abs(p.vx)<.035)p.vx=0}
  p.vx=clamp(p.vx,-7.6,7.6);
 }
 if(tap.Space||tap.ArrowUp||tap.KeyW)p.jumpBuffer=10;else if(p.jumpBuffer>0)p.jumpBuffer--;
 if(p.jumpBuffer>0&&(p.ground||p.coyote>0||p.jumps<2||p.wall)){
  if(p.wall&&!p.ground){p.vx=-p.wall*8.8;p.face=-p.wall;p.vy=-11.8;p.jumps=1}
  else{p.vy=p.jumps===0||p.ground||p.coyote>0?-12.5:-11.2;p.jumps++}
  p.ground=false;p.platform=null;p.coyote=0;p.jumpBuffer=0;p.landFrames=0;
  if(p.jumps===1){p.dashReady=true;p.dashCooldown=0}
  p.squash=-.22;tone(p.jumps===1?420:620,.09,'triangle');burst(p.x+p.w/2,p.y+p.h,'#d6c08e',6,2)
 }
 if((tap.ShiftLeft||tap.ShiftRight)&&p.dashReady&&p.dashCooldown<=0){
  p.dashFrames=8;p.dashCooldown=36;
  if(up){p.vy=-14.5;p.vx*=.12}else{p.vx=(direction||p.face)*14.8;p.vy*=.12}
  p.dashReady=false;tone(145,.17,'sawtooth',.045);burst(p.x+p.w/2,p.y+p.h/2,'#d6b477',13,5)
 }
 if(p.dashFrames>0){p.dashFrames--;if(p.dashFrames===0){p.vx*=.88;p.vy*=.75}}
 if(p.dashCooldown>0)p.dashCooldown--;
}
function physics(){
 const p=player,wasGround=p.ground,wasPlatform=p.platform,oldX=p.x,oldY=p.y;
 // Move platforms first and retain their previous transforms for carry and relative collision.
 for(const m of moving){
  m.oldX=m.x;m.oldY=m.y;
  m.x=m.baseX+Math.sin(tick*m.speed+m.phase)*m.ampX;
  m.y=m.baseY+Math.sin(tick*m.speed*.73+m.phase*1.7)*m.ampY;
  m.vx=m.x-m.oldX;m.vy=m.y-m.oldY;
 }
 if(wasGround&&wasPlatform){p.x+=wasPlatform.vx;p.y+=wasPlatform.vy}
 p.wasGround=wasGround;p.ground=false;p.wall=0;p.platform=null;
 // Environmental forces are sampled at the player's centre for stable boundary behaviour.
 const cx=p.x+p.w*.5,cy=p.y+p.h*.5;
 let water=null,current=null,submersion=0;
 for(const w of waterPockets){const horizontal=Math.max(0,Math.min(p.x+p.w,w.x+w.w)-Math.max(p.x,w.x));const vertical=Math.max(0,Math.min(p.y+p.h,w.y+w.h)-Math.max(p.y,w.y));if(horizontal>0&&vertical>0){water=w;submersion=clamp(horizontal/p.w,0,1)*clamp(vertical/p.h,0,1);break}}
 for(const f of currents)if(cx>=f.x&&cx<=f.x+f.w&&cy>=f.y&&cy<=f.y+f.h){current=f;break}
 if(water&&submersion>0){const drag=lerp(1,water.drag,submersion);p.vx*=drag;p.vy=p.vy*drag+water.lift*submersion}
 if(current){p.vx+=current.dx*(.75+Math.sin(tick*.02+current.phase)*.25);p.vy+=current.dy}
 if(p.dashFrames===0){const jumpHeld=keys.Space||keys.ArrowUp||keys.KeyW;const gravityScale=p.vy<0&&jumpHeld?.58:1;p.vy=Math.min(MAX_FALL,p.vy+GRAV*gravityScale*(1-submersion*.42))}
 const incomingVy=p.vy;
 p.vx=clamp(p.vx,-19,19);p.vy=clamp(p.vy,-19,MAX_FALL);
 // Adaptive microsteps keep collision displacement below ~5 world units, even during a dash.
 const totalX=p.vx,totalY=p.vy,steps=clamp(Math.ceil(Math.max(Math.abs(totalX),Math.abs(totalY))/5),1,8);
 let stepX=totalX/steps,stepY=totalY/steps;
 const skipPlatforms=false;
 let landedOn=null,wall=0;
 const isSkipped=()=>false;
 for(let step=0;step<steps;step++){
  const left=Math.min(p.x,p.x+stepX)-3,top=Math.min(p.y,p.y+stepY)-3;
  const right=Math.max(p.x+p.w,p.x+stepX+p.w)+3,bottom=Math.max(p.y+p.h,p.y+stepY+p.h)+3;
  const candidates=queryCollisionCandidates(left,top,right,bottom);
  // A single previous-position recovery handles platform carry into nearby geometry.
  // Unlike the old repeated shallowest-face solver, it never keeps nudging the
  // traveller between two surfaces on successive passes.
  for(const q of candidates){
   if(p.x+p.w<=q.x+.001||p.x>=q.x+q.w-.001||p.y+p.h<=q.y+.001||p.y>=q.y+q.h-.001)continue;
   const qx=q.isMoving?(q.oldX??q.x):q.x,qy=q.isMoving?(q.oldY??q.y):q.y;
   if(oldY+p.h<=qy+.001&&p.vy>=0){p.y=q.y-p.h;p.vy=0;p.ground=true;landedOn=q}
   else if(oldY>=qy+q.h-.001&&p.vy<0){p.y=q.y+q.h;p.vy=0}
   else if(oldX+p.w<=qx+.001&&p.vx>0){p.x=q.x-p.w;p.vx=0;wall=1}
   else if(oldX>=qx+q.w-.001&&p.vx<0){p.x=q.x+q.w;p.vx=0;wall=-1}
  }
  // Horizontal sweep, selecting the nearest crossed face.
  const dx=stepX,fromX=p.x,toX=fromX+dx;
  if(dx!==0){let nearest=Infinity,contact=null;
   for(const q of candidates){if(isSkipped(q)||p.y+p.h<=q.y+.001||p.y>=q.y+q.h-.001)continue;
    if(dx>0&&fromX+p.w<=q.x+.001&&toX+p.w>=q.x){const d=q.x-(fromX+p.w);if(d<nearest){nearest=d;contact={x:q.x-p.w,side:1}}}
    else if(dx<0&&fromX>=q.x+q.w-.001&&toX<=q.x+q.w){const d=fromX-(q.x+q.w);if(d<nearest){nearest=d;contact={x:q.x+q.w,side:-1}}}
   }
   if(contact){p.x=contact.x;p.vx=0;wall=contact.side;stepX=0;if(p.dashFrames>0){p.dashFrames=0;burst(p.x+(contact.side>0?0:p.w),p.y+p.h*.5,'#d6c08e',7,2)}}else p.x=toX;
  }
  // Vertical sweep after horizontal resolution. This prevents corner tunnelling.
  const dy=stepY,fromY=p.y,toY=fromY+dy;
  if(dy!==0){let nearest=Infinity,contact=null;
   for(const q of candidates){if(isSkipped(q)||p.x+p.w<=q.x+.001||p.x>=q.x+q.w-.001)continue;
    if(dy>0&&fromY+p.h<=q.y+.001&&toY+p.h>=q.y){const d=q.y-(fromY+p.h);if(d<nearest){nearest=d;contact={y:q.y-p.h,ground:true,surface:q}}}
    else if(dy<0&&fromY>=q.y+q.h-.001&&toY<=q.y+q.h){const d=fromY-(q.y+q.h);if(d<nearest){nearest=d;contact={y:q.y+q.h,ground:false}}}
   }
   if(contact){p.y=contact.y;p.vy=0;stepY=0;if(p.dashFrames>0)p.dashFrames=0;if(contact.ground){p.ground=true;landedOn=contact.surface;p.jumps=0;p.coyote=8}}
   else p.y=toY;
  }
  // Ground probes preserve contact when vertical velocity is exactly zero.
  if(!p.ground&&p.vy>=0){for(const q of candidates)if(!isSkipped(q)&&p.x+p.w>q.x+.01&&p.x<q.x+q.w-.01&&p.y+p.h<=q.y+.75&&p.y+p.h>=q.y-.75){p.y=q.y-p.h;p.vy=0;p.ground=true;landedOn=q;p.jumps=0;p.coyote=8;break}}
 }
 p.wall=wall;
 if(p.ground){p.platform=landedOn&&landedOn.isMoving?landedOn:null;p.groundSurface=landedOn;p.coyote=8;p.jumps=0;
  if(!wasGround&&incomingVy>4.5){const impact=clamp((incomingVy-4.5)*.8,2,8);p.landFrames=8;p.squash=.18;burst(p.x+p.w*.5,p.y+p.h,'#d6c08e',Math.round(impact),impact*.42);if(incomingVy>11){shake=Math.max(shake,Math.min(3,incomingVy*.12));tone(92,.07,'sine',.018)}}
 }
 else{p.platform=null;p.groundSurface=null;if(p.coyote>0)p.coyote--;if(p.wall&&p.vy>2)p.vy=Math.min(p.vy,2.6)}
 
 // Springs activate only on a downward crossing of their top face.
 for(const spring of springs){spring.pulse=Math.max(0,spring.pulse-1);if(p.vy>=0&&oldY+p.h<=spring.y+2&&p.y+p.h>=spring.y&&p.x+p.w>spring.x&&p.x<spring.x+spring.w){p.y=spring.y-p.h;p.vy=-16.5;p.ground=false;p.platform=null;p.jumps=0;p.coyote=0;spring.pulse=12;tone(245,.22,'triangle');burst(spring.x+spring.w/2,spring.y,'#e5c58a',18,5)}}
 // Swept AABB hazard test: tests the actual path rather than its overly broad diagonal bounding box.
 const sweptHazard=(h)=>{
  const dx=p.x-oldX-(h.x-h.oldX),dy=p.y-oldY-(h.y-h.oldY);
  const minX=h.oldX-p.w,maxX=h.oldX+h.w,minY=h.oldY-p.h,maxY=h.oldY+h.h;
  let enterX=-Infinity,exitX=Infinity,enterY=-Infinity,exitY=Infinity;
  if(Math.abs(dx)<1e-9){if(oldX<minX||oldX>maxX)return false}else{const a=(minX-oldX)/dx,b=(maxX-oldX)/dx;enterX=Math.min(a,b);exitX=Math.max(a,b)}
  if(Math.abs(dy)<1e-9){if(oldY<minY||oldY>maxY)return false}else{const a=(minY-oldY)/dy,b=(maxY-oldY)/dy;enterY=Math.min(a,b);exitY=Math.max(a,b)}
  const enter=Math.max(enterX,enterY),exit=Math.min(exitX,exitY);return enter<=exit&&exit>=0&&enter<=1;
 };
 for(const h of hazards){
  h.oldX=h.x;h.oldY=h.y;
  if(h.type==='drone'){h.x=h.baseX+Math.sin(tick*.012+h.phase)*38;h.y=h.baseY+Math.sin(tick*.032+h.phase)*65}
  if(p.invuln<=0&&sweptHazard(h)){respawn();break}
 }
 p.x=clamp(p.x,0,WORLD-p.w);
 if(p.y>WORLD_HEIGHT+330)respawn();
 if(p.invuln>0)p.invuln--;
 // Collectibles are close-range checked; cheap axis rejection precedes squared distance.
 const pcx=p.x+p.w*.5,pcy=p.y+p.h*.5;
 for(const item of shards)if(!item.got&&Math.abs(item.x-pcx)<27&&Math.abs(item.y-pcy)<27&&(item.x-pcx)**2+(item.y-pcy)**2<729){item.got=true;runShards++;tone(760+(runShards%5)*75,.065,'sine',.035);burst(item.x,item.y,'#b8d6a0',7,2);syncHud()}
 for(const item of tideSeeds)if(!item.got&&Math.abs(item.x-pcx)<32&&Math.abs(item.y-pcy)<32&&(item.x-pcx)**2+(item.y-pcy)**2<1024){item.got=true;runSeeds++;tone(650+(runSeeds%5)*90,.12,'triangle',.05);burst(item.x,item.y,'#e6c88d',18,3);notify('TIDEGLASS SEED // '+runSeeds+'/'+SEEDS_REQUIRED);if(runSeeds>=SEEDS_REQUIRED&&!gateUnlocked){gateUnlocked=true;const i=platforms.indexOf(sealGate);if(i>=0)platforms.splice(i,1);buildCollisionIndex();buildPlatformCache();notify('THE ANCIENT SEAL HAS OPENED');tone(420,.35,'sine',.07);tone(630,.45,'triangle',.05)}syncHud()}
 for(const item of relics)if(!item.got&&Math.abs(item.x-pcx)<35&&Math.abs(item.y-pcy)<35&&(item.x-pcx)**2+(item.y-pcy)**2<1225){item.got=true;tone(920,.23,'sine',.07);tone(1380,.38,'triangle',.035);burst(item.x,item.y,'#f4d18d',34,6);notify('ANCIENT RELIC // FOUND');syncHud()}
 for(const ring of flowRings)if(!ring.got&&(ring.x-pcx)**2+(ring.y-pcy)**2<(ring.r+18)**2){ring.got=true;p.dashCooldown=0;p.dashReady=true;p.vx=clamp(p.vx+p.face*4.2,-19,19);p.vy=Math.min(p.vy,-5.8);p.dashFrames=Math.max(p.dashFrames,3);tone(520,.12,'sine',.06);tone(880,.2,'triangle',.04);burst(ring.x,ring.y,'#d6b477',24,5);notify('FLOW GATE // DASH RESTORED')}
 for(const cp of checkpoints)if(!cp.active&&Math.abs(p.x-cp.x)<55&&Math.abs(p.y+ p.h-cp.y)<90)setCheckpoint(cp);
 if(gateUnlocked&&p.x>WORLD-210&&mode==='play'){mode='win';saveData.completedLevels=Array.from(new Set([...(Array.isArray(saveData.completedLevels)?saveData.completedLevels:[]),'01-01']));persistSave();refreshLevelStatus();showPanel('win');ui.pause.textContent='Ⅱ PAUSE';tone(520,.3);tone(780,.5);notify('THE FAR SHORE')}
}
function update(){
 tick++;if(mode!=='play')return;
 player.prevX=player.x;player.prevY=player.y;input();physics();
 for(const q of particles){q.x+=q.vx;q.y+=q.vy;q.vy+=.08;q.vx*=.985;q.life--}
 for(let i=particles.length-1;i>=0;i--)if(particles[i].life<=0)particles.splice(i,1);
 for(const b of bubbles){b.y-=b.speed;if(b.y<-10){b.y=VH+20;b.x=(b.x+137)%WORLD}}
 player.trail.unshift({x:player.x+14,y:player.y+21,life:10});if(player.trail.length>10)player.trail.pop();if(player.landFrames>0)player.landFrames--;
 for(const tr of player.trail)tr.life--;
 if(toastTimer>0){toastTimer--;if(!toastTimer)ui.toast.style.opacity=0}
 shake=Math.max(0,shake-.42);player.squash*=.88;
 cam=lerp(cam,clamp(player.x-VW*.39,0,Math.max(0,WORLD-VW)),.12);
 camY=lerp(camY,clamp(player.y-VH*.55,0,WORLD_HEIGHT-VH),.085);
 ui.flow.textContent=(Math.abs(player.vx)*.55).toFixed(1);const z=zones.reduce((a,b)=>player.x>=b.x?b:a,zones[0]);ui.zone.textContent='REGION 01 // '+z.name+' · LEVEL 01 / '+String(LEVELS_PER_REGION).padStart(2,'0');ui.progress.style.width=(clamp(player.x/WORLD,0,1)*100).toFixed(2)+'%';
}
function pathRound(x,y,w,h,r){ctx.beginPath();ctx.roundRect(x,y,w,h,r)}
function drawSky(){
 const g=ctx.createLinearGradient(0,0,0,VH);
 g.addColorStop(0,'#0b2730');g.addColorStop(.34,'#17434a');g.addColorStop(.72,'#24534d');g.addColorStop(1,'#102a2c');
 ctx.fillStyle=g;ctx.fillRect(0,0,VW,VH);
 const sx=VW*.76-cam*.035,sy=115-camY*.08;
 const halo=ctx.createRadialGradient(sx,sy,8,sx,sy,310);
 halo.addColorStop(0,'#ffe4a866');halo.addColorStop(.24,'#e9b97732');halo.addColorStop(1,'#e9b97700');
 ctx.fillStyle=halo;ctx.fillRect(sx-320,sy-320,640,640);
 ctx.save();ctx.globalAlpha=.9;ctx.fillStyle='#f0c98d';ctx.shadowColor='#e7b879';ctx.shadowBlur=24;ctx.beginPath();ctx.arc(sx,sy,36,0,Math.PI*2);ctx.fill();ctx.restore();
 // Broad, soft sunbeams and drifting caustic patches.
 ctx.save();ctx.globalCompositeOperation='screen';
 for(let i=0;i<7;i++){const x=120+i*220-cam*.045+Math.sin(tick*.003+i)*18;ctx.globalAlpha=.035+(i%3)*.009;ctx.fillStyle=i%2?'#f0d5a1':'#9ed2b2';ctx.beginPath();ctx.moveTo(x,-20);ctx.lineTo(x+36,-20);ctx.lineTo(x+245,VH);ctx.lineTo(x+40,VH);ctx.closePath();ctx.fill()}
 for(let i=0;i<9;i++){const x=(i*197+tick*.22)%1640-100;const y=130+(i%4)*132+Math.sin(tick*.008+i)*12;ctx.globalAlpha=.025;ctx.fillStyle='#f7e5bd';ctx.beginPath();ctx.ellipse(x,y,65+(i%3)*24,12,Math.sin(i)*.2,0,Math.PI*2);ctx.fill()}
 ctx.restore();
 // Layered distant reef silhouettes; each layer moves at a different parallax rate.
 const layers=[
  {base:360,amp:56,step:10,rate:.055,color:'#315c56',peaks:150},
  {base:455,amp:66,step:12,rate:.095,color:'#244943',peaks:205},
  {base:560,amp:48,step:9,rate:.15,color:'#1b3c38',peaks:260},
  {base:665,amp:34,step:8,rate:.21,color:'#142f2e',peaks:315}
 ];
 for(let li=0;li<layers.length;li++){
  const L=layers[li],shift=cam*L.rate;
  ctx.beginPath();ctx.moveTo(0,VH);
  for(let x=-20;x<=VW+20;x+=L.step){
   const wx=x+shift,undulation=Math.sin(wx*.003+li*1.7)*L.amp+Math.sin(wx*.008-li)*L.amp*.28;
   const ridge= Math.pow(Math.max(0,Math.sin(wx*.0017+li*2.1)),5)*L.peaks;
   const y=L.base+undulation-ridge-camY*(.08+li*.035);
   if(x===-20)ctx.moveTo(x,y);else ctx.lineTo(x,y);
  }
  ctx.lineTo(VW,VH);ctx.closePath();ctx.fillStyle=L.color;ctx.fill();
 }
 // Tiny distant window lights make the ruins feel inhabited by history.
 for(let i=0;i<22;i++){const x=(i*173-cam*.17+WORLD*2)%(WORLD+300)-cam*.0;const sx2=x-cam*.17;if(sx2<0||sx2>VW)continue;const y=420+(i%5)*39+Math.sin(i*4)*15;ctx.globalAlpha=.12+(Math.sin(tick*.025+i)*.04);ctx.fillStyle=i%4===0?'#eac78b':'#b2d4ad';ctx.fillRect(sx2,y,3,6)}
 ctx.globalAlpha=1;
 // Foreground water haze and soft vignette.
 const haze=ctx.createLinearGradient(0,VH*.58,0,VH);haze.addColorStop(0,'#7db39a00');haze.addColorStop(1,'#0b2427a8');ctx.fillStyle=haze;ctx.fillRect(0,VH*.55,VW,VH*.45);
 for(const b of bubbles){const x=b.x-cam*.72;if(x<0||x>VW)continue;ctx.globalAlpha=.18;ctx.strokeStyle='#d9ead2';ctx.lineWidth=1;ctx.beginPath();ctx.arc(x,b.y,b.r,0,Math.PI*2);ctx.stroke();ctx.fillStyle='#fff0cc';ctx.globalAlpha=.24;ctx.fillRect(x-b.r*.3,b.y-b.r*.55,1,1)}
 ctx.globalAlpha=1;
 const vignette=ctx.createRadialGradient(VW*.5,VH*.45,VH*.18,VW*.5,VH*.48,VW*.78);vignette.addColorStop(.5,'#06171700');vignette.addColorStop(1,'#07181988');ctx.fillStyle=vignette;ctx.fillRect(0,0,VW,VH);
}
function drawWorld(){
 const pal=['#234b43','#66866b','#d6b477','#132d2b'];
 ctx.save();ctx.translate(-cam,-camY);
 // Distant monumental architecture: arches, broken towers and carved lintels.
 for(const r of ruins){
  if(r.x+r.w<cam-150||r.x>cam+VW+150)continue;
  ctx.save();ctx.globalAlpha=.86;
  if(environmentSheet.complete&&environmentSheet.naturalWidth>=1024){
   const propHeight=Math.max(112,r.h+24),propWidth=propHeight*(128/192);
   ctx.drawImage(environmentSheet,(r.kind%8)*128,0,128,192,r.x+r.w*.5-propWidth*.5,r.y-propHeight,propWidth,propHeight);
   ctx.restore();continue;
  }
  if(propSheet.complete&&propSheet.naturalWidth>=512){
   const propHeight=Math.max(112,r.h+38),propWidth=propHeight*.8;
   ctx.drawImage(propSheet,(r.kind%4)*128,0,128,160,r.x+r.w*.5-propWidth*.5,r.y-propHeight,propWidth,propHeight);
   ctx.restore();continue;
  }
  const base=r.y,top=base-r.h,mid=r.x+r.w*.5;
  ctx.fillStyle='#203d38';ctx.beginPath();ctx.moveTo(r.x,base);ctx.lineTo(r.x+5,top+18);ctx.lineTo(r.x+r.w*.25,top);ctx.lineTo(r.x+r.w*.75,top+7);ctx.lineTo(r.x+r.w-4,top+25);ctx.lineTo(r.x+r.w,base);ctx.closePath();ctx.fill();
  ctx.fillStyle='#47665a';ctx.fillRect(r.x+7,top+24,r.w-14,base-top-24);
  ctx.fillStyle='#1a332f';ctx.fillRect(r.x+14,top+34,Math.max(8,r.w-28),base-top-34);
  ctx.strokeStyle='#9a9871';ctx.globalAlpha=.32;ctx.lineWidth=2;ctx.strokeRect(r.x+4,top+22,r.w-8,base-top-22);
  for(let k=0;k<3;k++){const wx=r.x+12+k*((r.w-30)/2);ctx.fillStyle='#bba477';ctx.globalAlpha=.35;ctx.fillRect(wx,top+8+(k%2)*5,4,base-top-18)}
  ctx.strokeStyle='#d6c08e';ctx.globalAlpha=.22;ctx.beginPath();ctx.moveTo(mid,top+6);ctx.lineTo(mid+4,top+24);ctx.stroke();
  ctx.restore();
 }
 // Kelp fronds with broad leaves and subtle light edges.
 for(const f of flora){
  if(f.x<cam-70||f.x>cam+VW+70)continue;
  ctx.save();ctx.translate(f.x,f.y);const sway=Math.sin(tick*.018+f.phase)*11;
  const hue=['#477b62','#5d8b68','#9a9568','#3d7668','#75966c'][f.kind];
  for(let strand=0;strand<3;strand++){
   const lean=f.lean+(strand-1)*12+sway;
   ctx.strokeStyle=hue;ctx.lineWidth=f.width*(strand===1?1:.72);ctx.lineCap='round';
   ctx.beginPath();ctx.moveTo((strand-1)*5,0);ctx.quadraticCurveTo(lean*.6,-f.height*.5,lean,-f.height);ctx.stroke();
   for(let leaf=0;leaf<3;leaf++){
    const t=.28+leaf*.2,px=(strand-1)*5+lean*t,py=-f.height*t;
    ctx.save();ctx.translate(px,py);ctx.rotate((strand-1)*.48+Math.sin(tick*.02+f.phase+leaf)*.12);
    ctx.fillStyle=hue;ctx.beginPath();ctx.moveTo(0,0);ctx.quadraticCurveTo(12,-10,22,-3);ctx.quadraticCurveTo(12,6,0,0);ctx.fill();
    ctx.strokeStyle='#c5c18a';ctx.globalAlpha=.24;ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(1,0);ctx.lineTo(18,-3);ctx.stroke();ctx.restore();
   }
  }
  ctx.restore();
 }
 // Water volumes and currents are visible as translucent ribbons, not flat rectangles.
 for(const w of waterPockets){
  if(w.x+w.w<cam-40||w.x>cam+VW+40)continue;
  ctx.save();ctx.fillStyle='#8fc5a322';ctx.fillRect(w.x,w.y,w.w,w.h);
  for(let row=0;row<7;row++){ctx.beginPath();for(let x=w.x;x<=w.x+w.w;x+=18){const y=w.y+22+row*31+Math.sin(x*.018+tick*.025+row)*5;x===w.x?ctx.moveTo(x,y):ctx.lineTo(x,y)}ctx.strokeStyle='#c5dfb733';ctx.lineWidth=1.4;ctx.stroke()}
  ctx.strokeStyle='#d8d6a577';ctx.lineWidth=2;ctx.beginPath();for(let x=w.x;x<=w.x+w.w;x+=16){const y=w.y+Math.sin(x*.025+tick*.035)*4;x===w.x?ctx.moveTo(x,y):ctx.lineTo(x,y)}ctx.stroke();ctx.restore();
 }
 for(const f of currents){
  if(f.x+f.w<cam-40||f.x>cam+VW+40)continue;
  ctx.save();ctx.globalAlpha=.09;ctx.fillStyle='#c3d69b';ctx.fillRect(f.x,f.y,f.w,f.h);
  for(let row=0;row<6;row++){ctx.beginPath();for(let x=f.x;x<f.x+f.w;x+=20){const y=f.y+25+row*62+Math.sin(x*.012+tick*.035+f.phase)*16;x===f.x?ctx.moveTo(x,y):ctx.lineTo(x,y)}ctx.strokeStyle='#d9e3b2';ctx.globalAlpha=.16;ctx.lineWidth=2;ctx.stroke()}
  ctx.restore();
 }
 // Cached stone/reef geometry.
 for(const chunk of platformCache)if(chunk.x+chunk.canvas.width>cam&&chunk.x<cam+VW)ctx.drawImage(chunk.canvas,chunk.x,0);
 // Moving platforms read as little carved rafts.
 for(const m of moving){if(m.x+m.w<cam-80||m.x>cam+VW+80)continue;const mx=lerp(m.oldX,m.x,renderAlpha),my=lerp(m.oldY,m.y,renderAlpha);ctx.save();ctx.shadowColor='#d5b477';ctx.shadowBlur=LOW_EFFECTS?3:9;ctx.fillStyle='#6d8062';pathRound(mx,my,m.w,m.h,7);ctx.fill();ctx.shadowBlur=0;ctx.fillStyle='#d5c08c';ctx.fillRect(mx+8,my,m.w-16,3);ctx.fillStyle='#314d40';ctx.fillRect(mx+12,my+7,m.w-24,4);ctx.strokeStyle='#a6a17a';ctx.globalAlpha=.55;ctx.strokeRect(mx+3,my+3,m.w-6,m.h-6);ctx.restore()}
 // Springs: brass-and-shell launch pads.
 for(const p of springs){ctx.save();ctx.translate(p.x,p.y+(p.pulse?8:0));ctx.fillStyle='#5c7960';pathRound(0,5,p.w,p.h-5,7);ctx.fill();ctx.fillStyle='#d4ad70';pathRound(3,0,p.w-6,9,4);ctx.fill();ctx.strokeStyle='#f1d49a';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(8,5);ctx.quadraticCurveTo(p.w/2,-5,p.w-8,5);ctx.stroke();ctx.restore()}
 // Spikes and drone enemies use distinct, readable silhouettes.
 for(const h of hazards){
  if(h.x+h.w<cam-80||h.x>cam+VW+80)continue;
  if(h.type==='spike'){
   ctx.save();ctx.fillStyle='#b76f70';ctx.strokeStyle='#e5b08b';ctx.lineWidth=1.2;
   for(let x=h.x;x<h.x+h.w;x+=17){ctx.beginPath();ctx.moveTo(x,h.y+h.h);ctx.quadraticCurveTo(x+5,h.y+8,x+8.5,h.y);ctx.quadraticCurveTo(x+13,h.y+8,x+17,h.y+h.h);ctx.closePath();ctx.fill();ctx.stroke()}
   ctx.restore();
  }else{
   ctx.save();const bob=Math.sin(tick*.07+h.phase)*3;ctx.translate(h.x,h.y+bob);
   ctx.shadowColor='#d98b77';ctx.shadowBlur=LOW_EFFECTS?3:10;ctx.fillStyle='#5c4a49';ctx.beginPath();ctx.ellipse(29,17,31,19,0,0,Math.PI*2);ctx.fill();ctx.shadowBlur=0;
   ctx.fillStyle='#c58e74';ctx.beginPath();ctx.ellipse(29,15,22,11,0,0,Math.PI*2);ctx.fill();
   ctx.fillStyle='#f3d8aa';ctx.beginPath();ctx.arc(21,14,4,0,Math.PI*2);ctx.arc(37,14,4,0,Math.PI*2);ctx.fill();
   ctx.fillStyle='#293a34';ctx.beginPath();ctx.arc(22,14,1.7,0,Math.PI*2);ctx.arc(38,14,1.7,0,Math.PI*2);ctx.fill();
   ctx.strokeStyle='#e0ae86';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(9,26);ctx.quadraticCurveTo(29,35,49,26);ctx.stroke();
   ctx.restore();
  }
 }
 // Checkpoint beacons resemble small tide lanterns.
 for(const cp of checkpoints){
  const beaconX=cp.visualX??cp.x;
  ctx.save();ctx.strokeStyle=cp.active?'#e3c58b':'#708c72';ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(beaconX,cp.y);ctx.lineTo(beaconX,cp.y-67);ctx.stroke();
  ctx.fillStyle=cp.active?'#f1d49b':'#80977a';ctx.shadowColor=cp.active?'#e5c58a':'transparent';ctx.shadowBlur=cp.active?18:0;ctx.beginPath();ctx.arc(beaconX,cp.y-72,cp.active?10:7,0,Math.PI*2);ctx.fill();ctx.shadowBlur=0;
  ctx.fillStyle='#d7c49b';ctx.globalAlpha=.55;ctx.fillRect(beaconX-10,cp.y-7,20,3);ctx.restore();
 }
 // Tideglass Seeds: warm, petal-cut crystals with a clear collection silhouette.
 for(const s of tideSeeds)if(!s.got&&s.x>cam-30&&s.x<cam+VW+30){
  const y=s.y+Math.sin(tick*.045+s.phase)*7;ctx.save();ctx.translate(s.x,y);ctx.rotate(Math.sin(tick*.018+s.phase)*.14);
  ctx.shadowColor='#f0c77f';ctx.shadowBlur=LOW_EFFECTS?6:15;ctx.fillStyle='#edc985';ctx.beginPath();ctx.moveTo(0,-15);ctx.quadraticCurveTo(7,-9,9,-2);ctx.lineTo(5,10);ctx.lineTo(0,14);ctx.lineTo(-5,10);ctx.lineTo(-9,-2);ctx.quadraticCurveTo(-7,-9,0,-15);ctx.fill();
  ctx.strokeStyle='#fff0ca';ctx.lineWidth=1.5;ctx.stroke();ctx.fillStyle='#fff5d7';ctx.globalAlpha=.72;ctx.fillRect(-1, -8,2,12);ctx.restore();
 }
 for(const s of shards)if(!s.got&&s.x>cam-30&&s.x<cam+VW+30){const y=s.y+Math.sin(tick*.055+s.phase)*5;ctx.save();ctx.translate(s.x,y);ctx.rotate(tick*.018);ctx.fillStyle='#b8d6a0';ctx.shadowColor='#b8d6a0';ctx.shadowBlur=LOW_EFFECTS?4:9;ctx.beginPath();ctx.moveTo(0,-7);ctx.lineTo(5,0);ctx.lineTo(0,7);ctx.lineTo(-5,0);ctx.closePath();ctx.fill();ctx.restore()}
 for(const ring of flowRings)if(!ring.got&&ring.x>cam-60&&ring.x<cam+VW+60){
  ctx.save();const pulse=1+Math.sin(tick*.06+ring.phase)*.1;ctx.translate(ring.x,ring.y);ctx.scale(pulse,pulse);
  ctx.strokeStyle='#e5c58a';ctx.lineWidth=6;ctx.beginPath();ctx.ellipse(0,0,ring.r,ring.r*1.25,0,0,Math.PI*2);ctx.stroke();
  ctx.strokeStyle='#fff0c7';ctx.lineWidth=1.5;ctx.beginPath();ctx.ellipse(0,0,ring.r-7,(ring.r-7)*1.25,0,0,Math.PI*2);ctx.stroke();
  ctx.fillStyle='#d7c18b';ctx.beginPath();ctx.arc(0,0,4,0,Math.PI*2);ctx.fill();ctx.restore();
 }
 for(const r of relics)if(!r.got&&r.x>cam-40&&r.x<cam+VW+40){
  ctx.save();ctx.translate(r.x,r.y+Math.sin(tick*.035+r.phase)*8);ctx.rotate(tick*.012);ctx.shadowColor='#f4d18d';ctx.shadowBlur=LOW_EFFECTS?8:18;ctx.fillStyle='#f4d18d';ctx.beginPath();ctx.moveTo(0,-18);ctx.lineTo(7,-7);ctx.lineTo(17,0);ctx.lineTo(7,7);ctx.lineTo(0,18);ctx.lineTo(-7,7);ctx.lineTo(-17,0);ctx.lineTo(-7,-7);ctx.closePath();ctx.fill();ctx.strokeStyle='#fff2d0';ctx.stroke();ctx.restore();
 }
 // The seal is a monumental carved arch; its collision barrier remains invisible to neither eye nor player.
 if(!gateUnlocked){const x=WORLD-220;ctx.save();ctx.fillStyle='#31473c';ctx.fillRect(x,130,18,580);ctx.fillRect(x+104,130,18,580);ctx.fillRect(x,130,122,18);ctx.strokeStyle='#d4b57b';ctx.lineWidth=3;ctx.strokeRect(x+8,142,106,568);for(let k=0;k<4;k++){ctx.fillStyle='#b79c6e';ctx.fillRect(x+27+k*23,160,5,530)}ctx.fillStyle='#e8cb8e';ctx.beginPath();ctx.arc(x+61,220,19,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#f5e2b8';ctx.beginPath();ctx.arc(x+61,220,29,0,Math.PI*2);ctx.stroke();ctx.restore()}
 // Far-shore landmark beyond the sealed passage.
 ctx.save();ctx.globalAlpha=.85;ctx.fillStyle='#d8c08c';ctx.beginPath();ctx.arc(WORLD-110,330+Math.sin(tick*.04)*6,15,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#e7d4a5';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(WORLD-110,345);ctx.lineTo(WORLD-110,710);ctx.stroke();ctx.restore();
 ctx.restore();
}
function drawPlayer(){
 const p=player;ctx.save();ctx.translate(-cam,-camY);
 for(let i=p.trail.length-1;i>=0;i--){const tr=p.trail[i],a=Math.max(0,tr.life/13);ctx.globalAlpha=a*.22;ctx.fillStyle='#f2d49a';ctx.beginPath();ctx.ellipse(tr.x,tr.y,5+a*4,8+a*5,0,0,Math.PI*2);ctx.fill()}ctx.globalAlpha=1;
 if(p.invuln>0&&Math.floor(tick/4)%2===0){ctx.restore();return}
 const speed=Math.min(1,Math.abs(p.vx)/8),submerged=waterPockets.some(w=>p.x+p.w>w.x&&p.x<w.x+w.w&&p.y+p.h>w.y&&p.y<w.y+w.h);
 const state=p.dashFrames>0?'dash':submerged?'swim':p.wall&&!p.ground?'wall':!p.ground?(p.vy< -2?'rise':p.vy>2?'fall':'apex'):speed>.08?'run':'idle';
 const stride=Math.sin(tick*.24)*speed+(state==='idle'?Math.sin(tick*.055)*.12:0);
 if(spriteSheet.complete&&spriteSheet.naturalWidth>=704){
  let frame=0;
  if(state==='run')frame=2+(Math.floor(tick/6)%4);else if(state==='swim')frame=10;else if(state==='rise')frame=6;else if(state==='fall'||state==='wall')frame=7;else if(state==='dash')frame=8;else if(p.landFrames>0)frame=9;else if(state==='idle'&&tick%210>202)frame=1;
  ctx.save();ctx.translate(lerp(p.prevX??p.x,p.x,renderAlpha)+p.w/2,lerp(p.prevY??p.y,p.y,renderAlpha)+p.h/2);
  const bob=state==='idle'?Math.sin(tick*.045)*1.2:state==='run'?Math.abs(Math.sin(tick*.24))*1.2:0;
  ctx.translate(0,bob);ctx.scale(p.face,1);ctx.globalAlpha=p.invuln>0&&Math.floor(tick/4)%2===0?.35:1;
  ctx.drawImage(spriteSheet,frame*64,0,64,64,-27,-31,54,62);ctx.restore();ctx.restore();return;
 }
 const bob=state==='idle'?Math.sin(tick*.055)*1.4:state==='swim'?Math.sin(tick*.09)*2:Math.abs(stride)*1.2;
 const lean=state==='dash'?0:state==='wall'?-p.face*.12:state==='rise'?-0.09:state==='fall'?.1:clamp(p.vx*.008,-.08,.08);
 const dx=lerp(p.prevX??p.x,p.x,renderAlpha),dy=lerp(p.prevY??p.y,p.y,renderAlpha);
 ctx.translate(dx+p.w/2,dy+p.h/2+bob);ctx.rotate(lean);
 const stretch=state==='dash'?1.12:1+p.squash*.08;
 ctx.scale(p.face*stretch,state==='dash'?.82:1-p.squash*.08);
 // A small tide-spirit: soft pear-shaped body, swept mantle, expressive eyes and little fin-feet.
 ctx.save();ctx.globalAlpha=.35;ctx.fillStyle='#f1d39a';ctx.shadowColor='#f1d39a';ctx.shadowBlur=state==='dash'?22:10;ctx.beginPath();ctx.ellipse(0,7,17,25,0,0,Math.PI*2);ctx.fill();ctx.restore();
 ctx.fillStyle='#456f5d';ctx.beginPath();ctx.moveTo(-8,-13);ctx.quadraticCurveTo(-23,-20-Math.abs(p.vx)*.35,-29-stride*4,-7);ctx.quadraticCurveTo(-24,1,-12,4);ctx.quadraticCurveTo(-8,-2,-8,-13);ctx.fill();
 ctx.fillStyle='#e8c58b';ctx.beginPath();ctx.moveTo(-10,-15);ctx.quadraticCurveTo(-20,-27,-25,-18);ctx.quadraticCurveTo(-20,-7,-10,-8);ctx.fill();
 const body=ctx.createLinearGradient(-13,-21,14,24);body.addColorStop(0,'#fff0ce');body.addColorStop(.38,'#e8d5a8');body.addColorStop(.72,'#9dbb91');body.addColorStop(1,'#426e62');
 ctx.fillStyle=body;ctx.strokeStyle='#fff1d2';ctx.lineWidth=1.3;ctx.beginPath();ctx.moveTo(0,-24);ctx.bezierCurveTo(14,-24,19,-8,16,8);ctx.bezierCurveTo(14,24,7,28,0,28);ctx.bezierCurveTo(-9,26,-17,16,-17,3);ctx.bezierCurveTo(-18,-10,-12,-23,0,-24);ctx.closePath();ctx.fill();ctx.stroke();
 // Forehead crest and side fins add a memorable silhouette without hiding the face.
 ctx.fillStyle='#c68f66';ctx.beginPath();ctx.moveTo(-5,-22);ctx.quadraticCurveTo(-12,-34,-4,-32);ctx.quadraticCurveTo(1,-31,2,-23);ctx.fill();
 ctx.fillStyle='#6b9475';ctx.beginPath();ctx.moveTo(-15,-5);ctx.quadraticCurveTo(-28,-14,-27,-2);ctx.quadraticCurveTo(-23,6,-15,5);ctx.fill();
 // Eyes follow the direction of travel; highlights and tiny brows convey expression.
 ctx.fillStyle='#29433d';ctx.beginPath();ctx.ellipse(-5,-5,2.3,4,0,0,Math.PI*2);ctx.ellipse(7,-5,2.3,4,0,0,Math.PI*2);ctx.fill();
 ctx.fillStyle='#fff3d7';ctx.beginPath();ctx.arc(-5.6,-6, .8,0,Math.PI*2);ctx.arc(6.4,-6,.8,0,Math.PI*2);ctx.fill();
 ctx.strokeStyle='#6e6650';ctx.lineWidth=1.3;ctx.beginPath();ctx.moveTo(-8,-11);ctx.lineTo(-3,-12);ctx.moveTo(4,-12);ctx.lineTo(9,-11);ctx.stroke();
 ctx.strokeStyle='#7d7b5c';ctx.lineWidth=1;ctx.beginPath();ctx.arc(1,3,3,.2,Math.PI-.2);ctx.stroke();
 // Arms and fin-like feet animate with movement.
 ctx.strokeStyle='#557e6c';ctx.lineWidth=3.2;ctx.lineCap='round';ctx.beginPath();
 ctx.moveTo(-13,5);ctx.quadraticCurveTo(-20,8+stride*3,-17,13+stride*4);
 ctx.moveTo(13,5);ctx.quadraticCurveTo(20,8-stride*3,17,13-stride*4);ctx.stroke();
 ctx.fillStyle='#d2ad7c';ctx.beginPath();ctx.ellipse(-8,25+stride*3,7,3,-.25,0,Math.PI*2);ctx.ellipse(8,25-stride*3,7,3,.25,0,Math.PI*2);ctx.fill();
 if(state==='dash'){ctx.strokeStyle='#fff0c8';ctx.globalAlpha=.75;ctx.lineWidth=2;for(let i=0;i<5;i++){ctx.beginPath();ctx.moveTo(-18-i*4,-12+i*6);ctx.lineTo(-31-i*7,-12+i*6);ctx.stroke()}ctx.globalAlpha=1}
 if(state==='swim'){ctx.fillStyle='#f2d49a';ctx.globalAlpha=.75;for(let i=0;i<3;i++){ctx.beginPath();ctx.arc(18+i*4,-20-i*8,1.8,0,Math.PI*2);ctx.fill()}ctx.globalAlpha=1}
 ctx.restore();
}
function drawParticles(){ctx.save();ctx.translate(-cam,-camY);for(const q of particles){ctx.globalAlpha=q.life/q.max;ctx.fillStyle=q.color;ctx.beginPath();ctx.arc(q.x,q.y,q.r,0,7);ctx.fill()}ctx.globalAlpha=1;ctx.restore()}
function render(){ctx.save();if(shake)ctx.translate((Math.random()-.5)*shake,(Math.random()-.5)*shake);drawSky();drawWorld();drawParticles();drawPlayer();ctx.restore()}
let lastRender=0,renderAlpha=0;function frame(now){if(!lastFrame)lastFrame=now;accumulator=Math.min(50,accumulator+Math.min(50,now-lastFrame));lastFrame=now;while(accumulator>=FIXED_STEP){update();for(const k in tap)tap[k]=false;accumulator-=FIXED_STEP}renderAlpha=accumulator/FIXED_STEP;if(now-lastRender>=16.5){render();lastRender=now}requestAnimationFrame(frame)}requestAnimationFrame(frame);
window.addEventListener('keydown',e=>{if(['ArrowLeft','ArrowRight','ArrowUp','Space','ShiftLeft','ShiftRight'].includes(e.code))e.preventDefault();if(!keys[e.code])tap[e.code]=true;keys[e.code]=true;if(e.code==='Escape')pause();if(e.code==='KeyR'&&mode==='play')restart();if(e.code==='KeyM')toggleAudio()});
window.addEventListener('keyup',e=>{keys[e.code]=false});
function clearInputs(){for(const k in keys)keys[k]=false;for(const b of document.querySelectorAll('[data-key]'))b.classList.remove('pressed')}
let orientationPaused=false,resumeAfterOrientation='title';
function syncOrientation(){
 const portrait=matchMedia('(pointer: coarse)').matches&&matchMedia('(orientation: portrait)').matches&&Math.min(screen.width||innerWidth,screen.height||innerHeight)<900;
 const notice=$('orientationNotice');if(!notice)return;
 if(!portrait)camY=clamp(player.y-VH*.55,0,WORLD_HEIGHT-VH);
 if(portrait){
  if(!orientationPaused){orientationPaused=true;resumeAfterOrientation=mode;if(mode==='play')mode='orientation';clearInputs()}
  notice.hidden=false;
 }else{
  notice.hidden=true;
  if(orientationPaused){orientationPaused=false;if(resumeAfterOrientation==='play')mode='play';else mode=resumeAfterOrientation}
 }
}
window.addEventListener('orientationchange',syncOrientation,{passive:true});

window.addEventListener('blur',clearInputs);
document.addEventListener('visibilitychange',()=>{clearInputs();if(document.hidden&&mode==='play')pause()});
window.addEventListener('pagehide',clearInputs);
document.querySelectorAll('[data-key]').forEach(b=>{
 const k=b.dataset.key;
 const release=()=>{keys[k]=false;b.classList.remove('pressed')};
 b.addEventListener('contextmenu',e=>e.preventDefault());
 b.addEventListener('pointerdown',e=>{e.preventDefault();if(mode!=='play')return;if(!keys[k])tap[k]=true;keys[k]=true;b.classList.add('pressed');try{b.setPointerCapture(e.pointerId)}catch(_){}},{passive:false});
 ['pointerup','pointercancel','lostpointercapture'].forEach(ev=>b.addEventListener(ev,e=>{e.preventDefault?.();release()}));
 b.addEventListener('pointerleave',e=>{if(e.buttons===0)release()});
});
function toggleAudio(){muted=!muted;persistSave();ui.audio.textContent=muted?'♫ AUDIO OFF':'♫ AUDIO ON';if(!muted){startAudio();tone(480,.1)}else if(amb)amb.master.gain.setTargetAtTime(0,ac.currentTime,.1);if(!muted&&amb)amb.master.gain.setTargetAtTime(.12,ac.currentTime,.2)}
ui.start.addEventListener('click',()=>{if(mode==='pause'){mode='play';ui.veil.style.display='none';ui.pause.textContent='Ⅱ PAUSE';clearInputs()}else begin()});
ui.pause.addEventListener('click',pause);$('resetBtn').addEventListener('click',()=>{restart();clearInputs();if(mode!=='play'){mode='play';ui.veil.style.display='none';ui.pause.textContent='Ⅱ PAUSE'}});
ui.audio.addEventListener('click',toggleAudio);
const settingsPanel=document.getElementById('settingsPanel'),levelSelect=document.getElementById('levelSelect');
function refreshLevelStatus(){const status=document.getElementById('level01Status');if(status)status.textContent=(Array.isArray(saveData.completedLevels)&&saveData.completedLevels.includes('01-01')?'COMPLETED':'AVAILABLE')+' · 5,000 WU';}
refreshLevelStatus();
function updateSettingsLabels(){
 document.getElementById('settingsAudioToggle').textContent='AUDIO: '+(muted?'OFF':'ON');
 document.getElementById('settingsEffectsToggle').textContent='REDUCED EFFECTS: '+(LOW_EFFECTS?'ON':'OFF');
 ui.audio.textContent=muted?'♫ AUDIO OFF':'♫ AUDIO ON';
}
document.getElementById('settingsOpenBtn').addEventListener('click',()=>{updateSettingsLabels();settingsPanel.hidden=false});
document.getElementById('settingsCloseBtn').addEventListener('click',()=>settingsPanel.hidden=true);
document.getElementById('settingsAudioToggle').addEventListener('click',()=>{toggleAudio();updateSettingsLabels()});
document.getElementById('settingsEffectsToggle').addEventListener('click',()=>{LOW_EFFECTS=!LOW_EFFECTS;persistSave();resizeCanvas();updateSettingsLabels();buildPlatformCache()});
document.getElementById('levelSelectBtn').addEventListener('click',()=>{levelSelect.hidden=false});
document.getElementById('levelBackBtn').addEventListener('click',()=>{levelSelect.hidden=true});
document.getElementById('levelStartBtn').addEventListener('click',()=>{levelSelect.hidden=true;begin()});
updateSettingsLabels();syncHud();syncOrientation();
})();

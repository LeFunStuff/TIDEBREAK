
(()=>{'use strict';
const C=document.querySelector('#world'),ctx=C.getContext('2d',{alpha:false,desynchronized:true}),$=id=>document.getElementById(id);
let VW=1440,VH=810;
const frameElement=$('frame');
const STORAGE_KEY='tidebreak.save.v1';
const saveData=(()=>{try{return JSON.parse(localStorage.getItem(STORAGE_KEY)||'{}')||{}}catch(e){return {}}})();
let LOW_EFFECTS=saveData.settings?.reducedEffects??(matchMedia('(pointer: coarse)').matches||(navigator.deviceMemory||8)<=4);
function resizeCanvas(){
 const rect=frameElement.getBoundingClientRect(),aspect=rect.width/Math.max(1,rect.height);
 VH=810;VW=Math.max(280,Math.round(VH*aspect));
 const scale=Math.min(1,window.devicePixelRatio||1,LOW_EFFECTS?.78:1);
 C.width=Math.round(VW*scale);C.height=Math.round(VH*scale);
 ctx.setTransform(scale,0,0,scale,0,0);ctx.imageSmoothingEnabled=true
}
resizeCanvas();
const ui={veil:$('veil'),start:$('startBtn'),text:$('panelText'),title:$('subtitle'),toast:$('toast'),shards:$('shards'),relics:$('relics'),best:$('best'),flow:$('flow'),zone:$('zoneTag'),audio:$('audioBtn'),pause:$('pauseBtn'),progress:$('progressFill')};
const REGION_COUNT=5,LEVELS_PER_REGION=10,CAMPAIGN_LEVEL_LENGTH=25000,LEVEL_LENGTH=5000,REGION_NAME='THE DRIFT';
// WU are abstract simulation coordinates, never physical pixels or metres. At zoom 1 the 16:9 landscape reference camera sees 1440 x 810 WU; portrait and landscape viewports adapt without changing world geometry.
const WORLD=LEVEL_LENGTH,GRAV=.58,MAX_FALL=15.5,WORLD_UNIT=1,SEEDS_REQUIRED=8;
const CAMPAIGN=Array.from({length:REGION_COUNT},(_,region)=>({name:region===0?REGION_NAME:'UNDISCOVERED REGION '+String(region+1).padStart(2,'0'),levels:Array.from({length:LEVELS_PER_REGION},(_,level)=>({number:level+1,length:CAMPAIGN_LEVEL_LENGTH}))}));
let mode='title',tick=0,cam=0,camY=0,shake=0,muted=!!saveData.settings?.muted,ac=null,amb=null,toastTimer=0,elapsed=0,runShards=0,best=Math.max(0,Number(saveData.best)||0),lastFrame=0,accumulator=0;
const FIXED_STEP=1000/60;
function persistSave(){try{saveData.best=best;saveData.settings={...(saveData.settings||{}),muted,reducedEffects:LOW_EFFECTS};localStorage.setItem(STORAGE_KEY,JSON.stringify(saveData))}catch(e){}}
ui.best.textContent=best;
const keys=Object.create(null),tap=Object.create(null);
const player={x:100,y:668,vx:0,vy:0,w:28,h:42,face:1,ground:false,wall:0,coyote:0,jumpBuffer:0,jumps:0,dashFrames:0,dashCooldown:0,dashReady:true,wasGround:false,platform:null,groundSurface:null,trail:[],squash:0,invuln:0};
const platforms=[],moving=[],springs=[],hazards=[],currents=[],waterPockets=[],shards=[],relics=[],flowRings=[],tideSeeds=[],checkpoints=[],particles=[],bubbles=[],decor=[],flora=[],ruins=[],zones=[];let sealGate=null,gateUnlocked=false,runSeeds=0;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),lerp=(a,b,k)=>a+(b-a)*k,overlap=(a,b)=>a.x<b.x+b.w&&a.x+a.w>b.x&&a.y<b.y+b.h&&a.y+a.h>b.y;
const palette=[['#18251f','#344a3c','#64775d','#d3b77b'],['#202b2c','#3b4b43','#7e8770','#e3c58c'],['#1b2b29','#405b4b','#778b68','#e8cf92'],['#302b2b','#66503d','#9a7651','#e6bd7d'],['#182721','#365144','#758368','#d9c18b']];
const zoneData=[['THE DRIFT',0]];
const platform=(x,y,w,h=22,kind='rock')=>platforms.push({x,y,w,h,kind});
function buildWorld(){
 // Level 01 is a hand-authored 5,000 WU course. Gameplay objects belong to a route beat or a real support surface.
 const floorSpans=[[0,760],[835,610],[1515,620],[2205,635],[2910,635],[3625,650],[4360,640]];
 floorSpans.forEach(([x,w])=>platform(x,710,w,100,'floor'));
 const ledges=[
  [210,590,145,'rock'],[430,500,150,'rock'],[650,420,130,'glass'],
  [900,560,170,'rock'],[1130,465,150,'glass'],[1340,365,150,'float'],
  [1580,560,160,'rock'],[1810,470,170,'rock'],[2040,380,145,'glass'],
  [2280,560,180,'rock'],[2520,465,160,'glass'],[2740,355,170,'float'],
  [2990,560,170,'rock'],[3230,465,170,'rock'],[3460,355,160,'glass'],
  [3720,555,170,'rock'],[3960,455,180,'glass'],[4200,345,170,'float'],
  [4460,560,180,'rock'],[4700,450,170,'rock'],[4840,330,130,'glass']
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
  {x:1060,y:455,w:350,h:235,drag:.94,lift:-.13},
  {x:3370,y:445,w:390,h:245,drag:.93,lift:-.15}
 );
 const anchors=[
  {x:100,surface:floorSpans[0]},{x:1120,surface:floorSpans[1]},
  {x:2460,surface:floorSpans[3]},{x:3820,surface:floorSpans[5]},
  {x:4610,surface:floorSpans[6]}
 ];
 anchors.forEach((a,i)=>checkpoints.push({x:a.x,y:710,active:i===0,surface:a.surface}));
 // Collectible trails trace authored arcs through the critical route and optional upper lines.
 const trails=[
  [[145,555],[280,455],[510,390],[690,470],[820,555]],
  [[940,520],[1100,390],[1290,315],[1450,430],[1540,535]],
  [[1640,520],[1810,400],[2010,335],[2180,450],[2260,535]],
  [[2350,515],[2520,390],[2700,310],[2860,430],[2960,535]],
  [[3060,520],[3230,390],[3420,310],[3590,430],[3690,535]],
  [[3790,515],[3960,385],[4140,300],[4310,425],[4410,535]],
  [[4500,515],[4680,380],[4850,285],[4950,430]]
 ];
 for(const route of trails)for(let seg=0;seg<route.length-1;seg++){
  const a=route[seg],b=route[seg+1];
  for(let n=0;n<4;n++){const t=n/4;shards.push({x:a[0]+(b[0]-a[0])*t,y:a[1]+(b[1]-a[1])*t,got:false,phase:shards.length*.31})}
 }
 [[735,235],[2065,245],[3430,225],[4555,230]].forEach(([x,y],i)=>relics.push({x,y,got:false,phase:i}));
 // Vertical route shelves: each cluster is a climb with safe intermediate landings, not decorative platforms.
 [[300,520,145],[480,370,135],[720,220,150],[1010,520,145],[1190,370,140],[1390,220,150],[1650,520,150],[1840,365,140],[2040,215,150],[2350,520,150],[2530,370,140],[2720,220,150],[3050,520,150],[3240,365,145],[3440,215,150],[3850,520,150],[4030,365,145],[4230,215,150],[4480,520,150],[4660,365,140]].forEach(([x,y,w])=>platform(x,y,w,20,'reef'));
 [[260,550],[505,390],[820,290],[1080,440],[1320,315],[1650,520],[1950,330],[2240,410],[2580,285],[3000,470],[3860,315],[4430,400]].forEach(([x,y],i)=>tideSeeds.push({x,y,got:false,phase:i*.63}));
 sealGate={x:4780,y:0,w:34,h:810,kind:'seal'};platforms.push(sealGate);
 // Randomness is restricted to decorative background dressing, never gameplay geometry.
 for(let i=0;i<90;i++)decor.push({x:Math.random()*WORLD,y:Math.random()*690,size:2+Math.random()*10,kind:Math.random()});
 for(let i=0;i<48;i++)bubbles.push({x:Math.random()*WORLD,y:Math.random()*760,r:1+Math.random()*4,speed:.3+Math.random()*.8,phase:Math.random()*7});
 for(const [start,width] of floorSpans)for(let n=0;n<5;n++){
  const x=start+35+(width-70)*n/4;
  flora.push({x,y:710,height:38+(n%3)*18,width:8+(n%3)*2,lean:Math.sin(x*.013)*18,kind:(n+Math.floor(start/700))%5,phase:x*.007});
 }
 [350,1180,1900,2780,3900,4760].forEach((x,i)=>ruins.push({x,y:710,w:54+(i%3)*18,h:90+(i%4)*18,kind:i%4}));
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
window.TIDEBREAK_DIAGNOSTICS={worldUnit:'WU',levelLength:WORLD,cameraWidth:VW,cameraHeight:VH,campaignLevelLength:CAMPAIGN_LEVEL_LENGTH,progression:{seedsRequired:SEEDS_REQUIRED,seedsTotal:tideSeeds.length,get gateUnlocked(){return gateUnlocked},get seedsFound(){return runSeeds}},placement:placementReport};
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
 platformCache.length=0;
 const chunkWidth=512,pad=32;
 for(let start=0;start<WORLD;start+=chunkWidth){
  const surface=document.createElement('canvas');surface.width=chunkWidth+pad*2;surface.height=VH;
  const g=surface.getContext('2d');g.translate(pad-start,0);
  for(const s of platforms){
   if(s.x+s.w<start-pad||s.x>start+chunkWidth+pad)continue;
   const gr=g.createLinearGradient(0,s.y,0,s.y+s.h);
   gr.addColorStop(0,s.kind==='glass'?'#a7a17b':s.kind==='float'?'#71866c':'#69765d');
   gr.addColorStop(.16,'#4a5d4d');gr.addColorStop(.55,'#2d4038');gr.addColorStop(1,'#1a2924');
   g.shadowColor='#020b14';g.shadowBlur=LOW_EFFECTS?2:12;g.shadowOffsetY=LOW_EFFECTS?2:7;
   g.fillStyle=s.kind==='seal'?'#76503a':gr;g.beginPath();g.roundRect(s.x,s.y,s.w,s.h,5);g.fill();
   g.shadowBlur=0;g.shadowOffsetY=0;g.fillStyle=s.kind==='seal'?'#e7b76d':'#d8bd858c';g.fillRect(s.x+5,s.y,s.w-10,2);
   g.fillStyle='#a7e8dc22';g.fillRect(s.x+8,s.y+5,Math.max(10,s.w*.23),1);
   g.fillStyle='#05182799';for(let x=s.x+13;x<s.x+s.w-8;x+=31){g.fillRect(x,s.y+8,3,4);g.fillRect(x+8,s.y+13,8,1)}
   if(s.kind==='glass'){g.strokeStyle='#c4fff077';g.beginPath();g.moveTo(s.x+12,s.y+5);g.lineTo(s.x+s.w-15,s.y+5);g.stroke();g.fillStyle='#c4fff02a';g.fillRect(s.x+16,s.y+8,s.w*.18,2)}
  }
  platformCache.push({x:start-pad,canvas:surface});
 }
}

buildPlatformCache();
window.addEventListener('resize',()=>{resizeCanvas();buildPlatformCache()},{passive:true});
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
function setCheckpoint(cp){if(cp.active)return;checkpoints.forEach(c=>c.active=false);cp.active=true;player.spawnX=cp.x;player.spawnY=cp.y-player.h;notify('ANCHOR STABILIZED // CHECKPOINT SAVED');tone(560,.25,'sine',.07);tone(840,.32,'sine',.04);burst(cp.x,cp.y-20,'#9affec',28,5)}
player.spawnX=100;player.spawnY=668;
function respawn(){player.x=player.spawnX;player.y=player.spawnY;player.vx=player.vy=0;player.ground=false;player.platform=null;player.groundSurface=null;player.jumps=0;player.coyote=0;player.jumpBuffer=0;player.dashFrames=0;player.invuln=70;player.trail=[];shake=9;burst(player.x+14,player.y+20,'#ff91ae',20,5);notify('CURRENT LOST // RETURNING TO ANCHOR')}
function restart(){runShards=0;runSeeds=0;gateUnlocked=false;if(sealGate&&!platforms.includes(sealGate)){platforms.push(sealGate);buildCollisionIndex();buildPlatformCache()}shards.forEach(s=>s.got=false);relics.forEach(r=>r.got=false);tideSeeds.forEach(s=>s.got=false);flowRings.forEach(r=>r.got=false);checkpoints.forEach((c,i)=>c.active=i===0);player.spawnX=100;player.spawnY=668;player.x=100;player.y=668;player.vx=player.vy=0;player.jumps=0;player.ground=false;player.platform=null;player.groundSurface=null;player.coyote=0;player.jumpBuffer=0;player.dashFrames=0;player.dashCooldown=0;cam=0;camY=0;lastFrame=0;accumulator=0;syncHud();notify('THE DRIFT // A FRESH DESCENT')}
function begin(){if(mode==='win')restart();mode='play';ui.veil.style.display='none';ui.pause.textContent='Ⅱ PAUSE';startAudio();tone(320,.35,'sine',.06);notify('LET THE CURRENT CARRY YOU')}
function showPanel(kind){ui.veil.style.display='grid';if(kind==='pause'){ui.title.textContent='THE WATER IS WAITING';ui.veil.querySelector('h1').innerHTML='PAU<em>SE</em>';ui.text.textContent='Take a breath. The world will hold its place until you are ready to move again.';ui.start.textContent='RETURN TO THE CURRENT';}else if(kind==='win'){ui.title.textContent='YOU FOUND THE FAR SHORE';ui.veil.querySelector('h1').innerHTML='DRIFT<em>ER</em>';ui.text.textContent='You gathered enough Tideglass to wake the ancient seal. Beyond it, the current opens into a much larger story. Four Ancient Relics remain hidden for those who want to find everything.';ui.start.textContent='BEGIN AGAIN';}else{ui.title.textContent='THE DRIFT // THE FIRST CURRENT';ui.veil.querySelector('h1').innerHTML='TIDE<em>BREAK</em>';ui.text.textContent='The Drift is sealed. Find eight of the twelve Tideglass Seeds scattered through the reef to open the ancient passage. Climb, swim, ride the currents, and look beyond the obvious path. Four Ancient Relics are hidden for the curious.';ui.start.textContent='DIVE IN ↗'}}
function pause(){if(mode==='play'){mode='pause';showPanel('pause');ui.pause.textContent='▶ RESUME';clearInputs()}else if(mode==='pause'){mode='play';ui.veil.style.display='none';ui.pause.textContent='Ⅱ PAUSE';clearInputs()}}
function input(){
 const p=player,left=keys.ArrowLeft||keys.KeyA,right=keys.ArrowRight||keys.KeyD,up=keys.ArrowUp||keys.KeyW;
 const dashActive=p.dashFrames>0;
 const accel=p.ground?1.05:.58,maxSpeed=dashActive?19:p.ground?8.2:7.8;
 if(left&&!right){p.vx-=accel;p.face=-1}
 else if(right&&!left){p.vx+=accel;p.face=1}
 else if(p.ground){const surface=p.groundSurface,grip=surface?.kind==='glass'?.91:surface?.kind==='float'?.86:surface?.kind==='floor'?.72:.79;p.vx*=grip;}
 else p.vx*=.992;
 p.vx=clamp(p.vx,-maxSpeed,maxSpeed);
 if((tap.Space||tap.ArrowUp||tap.KeyW)&&!((tap.ShiftLeft||tap.ShiftRight)&&up))p.jumpBuffer=9;
 else if(p.jumpBuffer>0)p.jumpBuffer--;
 if(p.jumpBuffer>0&&(p.ground||p.coyote>0||p.jumps<2||p.wall)){
  if(p.wall&&!p.ground){p.vx=-p.wall*10.8;p.face=-p.wall;p.vy=-13.1;p.jumps=1}
  else{p.vy=p.jumps===0||p.ground||p.coyote>0?-14.4:-12.4;p.jumps++}
  p.ground=false;p.platform=null;p.coyote=0;p.jumpBuffer=0;if(p.jumps===1){p.dashReady=true;p.dashCooldown=0}p.squash=-.6;
  tone(p.jumps===1?420:620,.09,'triangle');burst(p.x+p.w/2,p.y+p.h,'#e7d9b5',6,2)
 }
 // Directional dash: horizontal by default; hold up to dash vertically.
 if((tap.ShiftLeft||tap.ShiftRight)&&p.dashReady&&p.dashCooldown<=0){p.dashFrames=9;p.dashCooldown=42;if(up){p.vy=-18.5;p.vx*=.22}else{p.vx=(left&&!right?-1:right&&!left?1:p.face)*18.5;p.vy*=.22}p.dashReady=false;
  tone(145,.17,'sawtooth',.045);burst(p.x+p.w/2,p.y+p.h/2,'#c9a56a',13,5)
 }
 if(p.dashFrames>0){p.dashFrames--;if(p.dashFrames===0){p.vx*=.84;p.vy=Math.max(p.vy,-2)}}
 if(p.dashCooldown>0)p.dashCooldown--;
 // Variable-height jump: releasing jump cuts upward velocity smoothly.
 if(!keys.Space&&!keys.ArrowUp&&!keys.KeyW&&p.vy< -5)p.vy+=.42;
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
 if(p.dashFrames===0)p.vy=Math.min(MAX_FALL,p.vy+GRAV*(1-submersion*.52));
 const incomingVy=p.vy;
 p.vx=clamp(p.vx,-19,19);p.vy=clamp(p.vy,-19,MAX_FALL);
 // Adaptive microsteps keep collision displacement below ~5 world units, even during a dash.
 const totalX=p.vx,totalY=p.vy,steps=clamp(Math.ceil(Math.max(Math.abs(totalX),Math.abs(totalY))/5),1,8);
 let stepX=totalX/steps,stepY=totalY/steps;
 let landedOn=null,wall=0;
 for(let step=0;step<steps;step++){
  const left=Math.min(p.x,p.x+stepX)-3,top=Math.min(p.y,p.y+stepY)-3;
  const right=Math.max(p.x+p.w,p.x+stepX+p.w)+3,bottom=Math.max(p.y+p.h,p.y+stepY+p.h)+3;
  const candidates=queryCollisionCandidates(left,top,right,bottom);
  // Correct any pre-existing overlap by the shallowest separating translation.
  for(let pass=0;pass<4;pass++){
   let best=Infinity,hit=null;
   for(const q of candidates){
    if(p.x+p.w<=q.x+.001||p.x>=q.x+q.w-.001||p.y+p.h<=q.y+.001||p.y>=q.y+q.h-.001)continue;
    const l=p.x+p.w-q.x,rgt=q.x+q.w-p.x,t=p.y+p.h-q.y,b=q.y+q.h-p.y,m=Math.min(l,rgt,t,b);
    if(m<best){best=m;hit={q,l,rgt,t,b,m}}
   }
   if(!hit)break;
   const {q,l,rgt,t,b,m}=hit;
   // Prefer a top landing when the player is descending; otherwise eject along the least-penetrating face.
   if(t===m&&(p.vy>=0||t<=l&&t<=rgt)){p.y=q.y-p.h;p.vy=Math.min(0,p.vy);p.ground=true;landedOn=q;p.jumps=0;p.coyote=8}
   else if(b===m){p.y=q.y+q.h;p.vy=Math.max(0,p.vy)}
   else if(l<=rgt){p.x=q.x-p.w;p.vx=Math.min(0,p.vx);wall=1}
   else{p.x=q.x+q.w;p.vx=Math.max(0,p.vx);wall=-1}
  }
  // Horizontal sweep, selecting the nearest crossed face.
  const dx=stepX,fromX=p.x,toX=fromX+dx;
  if(dx!==0){let nearest=Infinity,contact=null;
   for(const q of candidates){if(p.y+p.h<=q.y+.001||p.y>=q.y+q.h-.001)continue;
    if(dx>0&&fromX+p.w<=q.x+.001&&toX+p.w>=q.x){const d=q.x-(fromX+p.w);if(d<nearest){nearest=d;contact={x:q.x-p.w,side:1}}}
    else if(dx<0&&fromX>=q.x+q.w-.001&&toX<=q.x+q.w){const d=fromX-(q.x+q.w);if(d<nearest){nearest=d;contact={x:q.x+q.w,side:-1}}}
   }
   if(contact){p.x=contact.x;p.vx=0;wall=contact.side;stepX=0;if(p.dashFrames>0){p.dashFrames=0;burst(p.x+(contact.side>0?0:p.w),p.y+p.h*.5,'#e7d9b5',7,2)}}else p.x=toX;
  }
  // Vertical sweep after horizontal resolution. This prevents corner tunnelling.
  const dy=stepY,fromY=p.y,toY=fromY+dy;
  if(dy!==0){let nearest=Infinity,contact=null;
   for(const q of candidates){if(p.x+p.w<=q.x+.001||p.x>=q.x+q.w-.001)continue;
    if(dy>0&&fromY+p.h<=q.y+.001&&toY+p.h>=q.y){const d=q.y-(fromY+p.h);if(d<nearest){nearest=d;contact={y:q.y-p.h,ground:true,surface:q}}}
    else if(dy<0&&fromY>=q.y+q.h-.001&&toY<=q.y+q.h){const d=fromY-(q.y+q.h);if(d<nearest){nearest=d;contact={y:q.y+q.h,ground:false}}}
   }
   if(contact){p.y=contact.y;p.vy=0;stepY=0;if(p.dashFrames>0)p.dashFrames=0;if(contact.ground){p.ground=true;landedOn=contact.surface;p.jumps=0;p.coyote=8}}
   else p.y=toY;
  }
  // Ground probes preserve contact when vertical velocity is exactly zero.
  if(!p.ground&&p.vy>=0){for(const q of candidates)if(p.x+p.w>q.x+.01&&p.x<q.x+q.w-.01&&p.y+p.h<=q.y+.75&&p.y+p.h>=q.y-.75){p.y=q.y-p.h;p.vy=0;p.ground=true;landedOn=q;p.jumps=0;p.coyote=8;break}}
 }
 p.wall=wall;
 if(p.ground){p.platform=landedOn&&landedOn.isMoving?landedOn:null;p.groundSurface=landedOn;p.coyote=8;p.jumps=0;
  if(!wasGround&&incomingVy>4.5){const impact=clamp((incomingVy-4.5)*1.15,3,13);p.squash=.28;burst(p.x+p.w*.5,p.y+p.h,'#e7d9b5',Math.round(impact),impact*.42);if(incomingVy>11){shake=Math.max(shake,Math.min(3,incomingVy*.12));tone(92,.07,'sine',.018)}}
 }
 else{p.platform=null;p.groundSurface=null;if(p.coyote>0)p.coyote--;if(p.wall&&p.vy>2)p.vy=Math.min(p.vy,3.5)}
 
 // Springs activate only on a downward crossing of their top face.
 for(const spring of springs){spring.pulse=Math.max(0,spring.pulse-1);if(p.vy>=0&&oldY+p.h<=spring.y+2&&p.y+p.h>=spring.y&&p.x+p.w>spring.x&&p.x<spring.x+spring.w){p.y=spring.y-p.h;p.vy=-19.2;p.ground=false;p.platform=null;p.jumps=0;p.coyote=0;spring.pulse=12;tone(245,.22,'triangle');burst(spring.x+spring.w/2,spring.y,'#ffdc8c',18,5)}}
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
 p.x=clamp(p.x,0,WORLD-p.w);if(p.y<0){p.y=0;p.vy=Math.max(0,p.vy)}
 if(p.y>VH+330)respawn();
 if(p.invuln>0)p.invuln--;
 // Collectibles are close-range checked; cheap axis rejection precedes squared distance.
 const pcx=p.x+p.w*.5,pcy=p.y+p.h*.5;
 for(const item of shards)if(!item.got&&Math.abs(item.x-pcx)<27&&Math.abs(item.y-pcy)<27&&(item.x-pcx)**2+(item.y-pcy)**2<729){item.got=true;runShards++;tone(760+(runShards%5)*75,.065,'sine',.035);burst(item.x,item.y,'#e4c88b',7,2);syncHud()}
 for(const item of tideSeeds)if(!item.got&&Math.abs(item.x-pcx)<32&&Math.abs(item.y-pcy)<32&&(item.x-pcx)**2+(item.y-pcy)**2<1024){item.got=true;runSeeds++;tone(650+(runSeeds%5)*90,.12,'triangle',.05);burst(item.x,item.y,'#f1c77c',18,3);notify('TIDEGLASS SEED // '+runSeeds+'/'+SEEDS_REQUIRED);if(runSeeds>=SEEDS_REQUIRED&&!gateUnlocked){gateUnlocked=true;const i=platforms.indexOf(sealGate);if(i>=0)platforms.splice(i,1);buildCollisionIndex();buildPlatformCache();notify('THE ANCIENT SEAL HAS OPENED');tone(420,.35,'sine',.07);tone(630,.45,'triangle',.05)}syncHud()}
 for(const item of relics)if(!item.got&&Math.abs(item.x-pcx)<35&&Math.abs(item.y-pcy)<35&&(item.x-pcx)**2+(item.y-pcy)**2<1225){item.got=true;tone(920,.23,'sine',.07);tone(1380,.38,'triangle',.035);burst(item.x,item.y,'#ffd991',34,6);notify('ANCIENT RELIC // FOUND');syncHud()}
 for(const ring of flowRings)if(!ring.got&&(ring.x-pcx)**2+(ring.y-pcy)**2<(ring.r+18)**2){ring.got=true;p.dashCooldown=0;p.dashReady=true;p.vx=clamp(p.vx+p.face*4.2,-19,19);p.vy=Math.min(p.vy,-5.8);p.dashFrames=Math.max(p.dashFrames,3);tone(520,.12,'sine',.06);tone(880,.2,'triangle',.04);burst(ring.x,ring.y,'#d9bc7b',24,5);notify('FLOW GATE // DASH RESTORED')}
 for(const cp of checkpoints)if(!cp.active&&Math.abs(p.x-cp.x)<55&&Math.abs(p.y+ p.h-cp.y)<90)setCheckpoint(cp);
 if(gateUnlocked&&p.x>WORLD-210&&mode==='play'){mode='win';saveData.completedLevels=Array.from(new Set([...(Array.isArray(saveData.completedLevels)?saveData.completedLevels:[]),'01-01']));persistSave();refreshLevelStatus();showPanel('win');ui.pause.textContent='Ⅱ PAUSE';tone(520,.3);tone(780,.5);notify('THE FAR SHORE')}
}
function update(){
 tick++;if(mode!=='play')return;
 player.prevX=player.x;player.prevY=player.y;input();physics();
 for(const q of particles){q.x+=q.vx;q.y+=q.vy;q.vy+=.08;q.vx*=.985;q.life--}
 for(let i=particles.length-1;i>=0;i--)if(particles[i].life<=0)particles.splice(i,1);
 for(const b of bubbles){b.y-=b.speed;if(b.y<-10){b.y=VH+20;b.x=(b.x+137)%WORLD}}
 player.trail.unshift({x:player.x+14,y:player.y+21,life:13});if(player.trail.length>14)player.trail.pop();
 for(const tr of player.trail)tr.life--;
 if(toastTimer>0){toastTimer--;if(!toastTimer)ui.toast.style.opacity=0}
 shake=Math.max(0,shake-.55);player.squash*=.78;
 cam=lerp(cam,clamp(player.x-VW*.39,0,WORLD-VW),.075);
 camY=lerp(camY,clamp(player.y-VH*.55,-180,160),.065);
 ui.flow.textContent=(Math.abs(player.vx)*.55).toFixed(1);const z=zones.reduce((a,b)=>player.x>=b.x?b:a,zones[0]);ui.zone.textContent='REGION 01 // '+z.name+' · LEVEL 01 / '+String(LEVELS_PER_REGION).padStart(2,'0');ui.progress.style.width=(clamp(player.x/WORLD,0,1)*100).toFixed(2)+'%';
}
function pathRound(x,y,w,h,r){ctx.beginPath();ctx.roundRect(x,y,w,h,r)}
function drawSky(){
 const grad=ctx.createLinearGradient(0,0,0,VH);grad.addColorStop(0,'#17231f');grad.addColorStop(.3,'#35483c');grad.addColorStop(.68,'#2b4038');grad.addColorStop(1,'#101a18');ctx.fillStyle=grad;ctx.fillRect(0,0,VW,VH);
 const sx=VW*.72-cam*.07,sy=112-camY*.12;ctx.save();let halo=ctx.createRadialGradient(sx,sy,5,sx,sy,245);halo.addColorStop(0,'#e8c78a7a');halo.addColorStop(.22,'#c5a46b38');halo.addColorStop(1,'#c5a46b00');ctx.fillStyle=halo;ctx.fillRect(sx-245,sy-245,490,490);ctx.restore();
 ctx.save();ctx.globalCompositeOperation='screen';for(let i=0;i<9;i++){let x=70+i*175-cam*.105+Math.sin(tick*.002+i)*16;ctx.globalAlpha=.025+Math.sin(tick*.004+i*1.4)*.009;ctx.fillStyle=i%2?'#c7b58b':'#e7d9b5';ctx.beginPath();ctx.moveTo(x,-40);ctx.lineTo(x+25,-40);ctx.lineTo(x+230,VH);ctx.lineTo(x-100,VH);ctx.closePath();ctx.fill()}ctx.restore();
 ctx.save();ctx.globalAlpha=.105;ctx.strokeStyle='#ddc99b';ctx.lineWidth=1;for(let row=0;row<8;row++){ctx.beginPath();for(let x=-20;x<VW+30;x+=14){let y=92+row*45+Math.sin(x*.012+tick*.012+row)*8+Math.sin(x*.025-tick*.008)*4;if(x===-20)ctx.moveTo(x,y);else ctx.lineTo(x,y)}ctx.stroke()}ctx.restore();
 for(let layer=0;layer<4;layer++){ctx.beginPath();ctx.moveTo(0,VH);for(let x=0;x<=VW+20;x+=12){let wx=x+cam*(.065+layer*.055),y=370+layer*86+Math.sin(wx*.00135+layer*1.8)*54+Math.sin(wx*.0037+tick*.0014)*18-camY*(.12+layer*.08);ctx.lineTo(x,y)}ctx.lineTo(VW,VH);ctx.closePath();ctx.fillStyle=['#4a5145b8','#303e38','#202e2d','#101d20'][layer];ctx.fill()}
 for(const d of decor){let x=d.x-cam*(.2+d.kind*.13),y=d.y-camY*.18;if(x<-25||x>VW+25)continue;ctx.globalAlpha=.035+d.kind*.045;ctx.fillStyle=d.kind>.72?'#b2fff0':'#6bc4c0';if(d.kind>.72){ctx.fillRect(x,y,d.size*.25,d.size*2.4)}else{ctx.beginPath();ctx.arc(x,y,d.size*.32,0,Math.PI*2);ctx.fill()}}ctx.globalAlpha=1;
 for(const b of bubbles){let x=b.x-cam;if(x<0||x>VW)continue;ctx.globalAlpha=.13;ctx.strokeStyle='#b4fff3';ctx.lineWidth=1;ctx.beginPath();ctx.arc(x,b.y,b.r,0,Math.PI*2);ctx.stroke();ctx.fillStyle='#d4fff4';ctx.globalAlpha=.12;ctx.fillRect(x-b.r*.35,b.y-b.r*.55,1,1)}ctx.globalAlpha=1;
 let vignette=ctx.createRadialGradient(VW*.5,VH*.48,VH*.18,VW*.5,VH*.48,VW*.72);vignette.addColorStop(.45,'#00000000');vignette.addColorStop(1,'#01071199');ctx.fillStyle=vignette;ctx.fillRect(0,0,VW,VH);
}
function drawWorld(){
 const z=zones[0],pal=palette[0];ctx.save();ctx.translate(-cam,-camY);
 // Eroded pylons and kelp clusters establish depth around the playable geometry.
 for(const r of ruins){if(r.x+r.w<cam-120||r.x>cam+VW+120)continue;ctx.save();ctx.globalAlpha=.42;ctx.fillStyle='#35473b';ctx.fillRect(r.x,r.y-r.h,r.w,r.h);ctx.fillStyle='#b58e58';ctx.globalAlpha=.2;ctx.fillRect(r.x+5,r.y-r.h+8,3,r.h-8);ctx.fillStyle='#1c2a25';for(let k=0;k<3;k++)ctx.fillRect(r.x+10+k*13,r.y-r.h+18+(k%2)*13,5,7);ctx.restore()}
 for(const f of flora){if(f.x<cam-50||f.x>cam+VW+50)continue;ctx.save();ctx.translate(f.x,f.y);ctx.globalAlpha=.45;ctx.strokeStyle=['#6d8060','#87936b','#a49a6d','#536d5a','#c0a879'][f.kind];ctx.lineWidth=f.width;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(0,0);ctx.quadraticCurveTo(f.lean+Math.sin(tick*.025+f.phase)*12,-f.height*.55,f.lean*.4+Math.sin(tick*.018+f.phase)*20,-f.height);ctx.stroke();ctx.lineWidth=1.5;ctx.strokeStyle='#e2c990';ctx.globalAlpha=.18;ctx.beginPath();ctx.moveTo(0,-4);ctx.quadraticCurveTo(f.lean,-f.height*.55,f.lean*.4,-f.height);ctx.stroke();ctx.restore()}
 // Water pockets have readable boundaries and a soft refractive shimmer.
 for(const w of waterPockets){if(w.x+w.w<cam-30||w.x>cam+VW+30)continue;ctx.save();ctx.fillStyle=pal[3]+'12';ctx.fillRect(w.x,w.y,w.w,w.h);ctx.strokeStyle=pal[3]+'55';ctx.lineWidth=2;ctx.beginPath();for(let x=w.x;x<=w.x+w.w;x+=18){let y=w.y+Math.sin(x*.025+tick*.035)*4;x===w.x?ctx.moveTo(x,y):ctx.lineTo(x,y)}ctx.stroke();ctx.restore()}
 // flowing ribbons are subtle, spatial, and animated
 for(const f of currents){ctx.fillStyle=pal[3]+'0b';ctx.fillRect(f.x,f.y,f.w,f.h);for(let row=0;row<5;row++){ctx.beginPath();for(let x=f.x;x<f.x+f.w;x+=24){let y=f.y+35+row*70+Math.sin(x*.014+tick*.035+f.phase)*15;x===f.x?ctx.moveTo(x,y):ctx.lineTo(x,y)}ctx.strokeStyle=pal[3]+'26';ctx.lineWidth=2;ctx.stroke()}}
 for(const chunk of platformCache)if(chunk.x+chunk.canvas.width>cam&&chunk.x<cam+VW)ctx.drawImage(chunk.canvas,chunk.x,0);
 for(const m of moving){if(m.x+m.w<cam-80||m.x>cam+VW+80)continue;const mx=lerp(m.oldX,m.x,renderAlpha),my=lerp(m.oldY,m.y,renderAlpha);ctx.save();ctx.shadowColor=pal[3];ctx.shadowBlur=LOW_EFFECTS?5:18;ctx.fillStyle='#347f8b';pathRound(mx,my,m.w,m.h,5);ctx.fill();ctx.shadowBlur=0;ctx.fillStyle='#e7d9b5';ctx.fillRect(mx+9,my,m.w-18,2);ctx.fillStyle='#061b2b';ctx.fillRect(mx+14,my+7,m.w-28,4);ctx.restore()}
 for(const s of springs){ctx.fillStyle=s.pulse?'#fff0b3':'#bd8752';pathRound(s.x,s.y+(s.pulse?8:0),s.w,s.h-(s.pulse?8:0),6);ctx.fill();ctx.fillStyle='#f3dba6';ctx.fillRect(s.x+7,s.y+4,s.w-14,3)}
 for(const h of hazards){if(h.x+h.w<cam-80||h.x>cam+VW+80)continue;if(h.type==='spike'){ctx.save();ctx.shadowColor='#ff7da1';ctx.shadowBlur=10;ctx.fillStyle='#c96b88';for(let x=h.x;x<h.x+h.w;x+=17){ctx.beginPath();ctx.moveTo(x,h.y+h.h);ctx.lineTo(x+8.5,h.y);ctx.lineTo(x+17,h.y+h.h);ctx.closePath();ctx.fill()}ctx.restore()}else{ctx.save();ctx.shadowColor='#ff719f';ctx.shadowBlur=LOW_EFFECTS?7:24;ctx.fillStyle='#b64e7c';pathRound(h.x,h.y,h.w,h.h,12);ctx.fill();ctx.strokeStyle='#ffb5c8';ctx.globalAlpha=.55;ctx.stroke();ctx.globalAlpha=1;ctx.fillStyle='#ffe9ed';ctx.beginPath();ctx.arc(h.x+17,h.y+16,4,0,7);ctx.arc(h.x+h.w-17,h.y+16,4,0,7);ctx.fill();ctx.strokeStyle='#ff8eae';ctx.beginPath();ctx.moveTo(h.x+12,h.y+27);ctx.lineTo(h.x+h.w-12,h.y+27);ctx.stroke();ctx.restore()}}
 for(const cp of checkpoints){ctx.strokeStyle=cp.active?pal[3]:'#557d8a';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(cp.x,cp.y);ctx.lineTo(cp.x,cp.y-75);ctx.stroke();ctx.fillStyle=cp.active?pal[3]:'#668d9b';ctx.shadowColor=pal[3];ctx.shadowBlur=cp.active?25:0;ctx.beginPath();ctx.arc(cp.x,cp.y-78,cp.active?12:7,0,7);ctx.fill();ctx.shadowBlur=0}
 for(const s of tideSeeds)if(!s.got&&s.x>cam-30&&s.x<cam+VW+30){const y=s.y+Math.sin(tick*.045+s.phase)*7;ctx.save();ctx.translate(s.x,y);ctx.rotate(Math.sin(tick*.018+s.phase)*.2);ctx.shadowColor='#e7b76d';ctx.shadowBlur=20;ctx.fillStyle='#e9c47f';ctx.beginPath();ctx.moveTo(0,-13);ctx.lineTo(9,-3);ctx.lineTo(6,10);ctx.lineTo(-6,10);ctx.lineTo(-9,-3);ctx.closePath();ctx.fill();ctx.strokeStyle='#fff0c8';ctx.lineWidth=1.5;ctx.stroke();ctx.restore()}
 for(const s of shards)if(!s.got&&s.x>cam-30&&s.x<cam+VW+30){let y=s.y+Math.sin(tick*.055+s.phase)*5;ctx.save();ctx.translate(s.x,y);ctx.rotate(tick*.018);ctx.shadowColor=pal[3];ctx.shadowBlur=15;ctx.fillStyle='#e4c88b';ctx.beginPath();ctx.moveTo(0,-8);ctx.lineTo(6,0);ctx.lineTo(0,8);ctx.lineTo(-6,0);ctx.closePath();ctx.fill();ctx.restore()}
 for(const ring of flowRings)if(!ring.got&&ring.x>cam-60&&ring.x<cam+VW+60){ctx.save();const pulse=1+Math.sin(tick*.06+ring.phase)*.12;ctx.translate(ring.x,ring.y);ctx.rotate(Math.sin(tick*.018+ring.phase)*.12);ctx.scale(pulse,pulse);ctx.shadowColor='#6effee';ctx.shadowBlur=LOW_EFFECTS?8:22;ctx.strokeStyle='#8efff2';ctx.lineWidth=5;ctx.beginPath();ctx.ellipse(0,0,ring.r,ring.r*1.28,0,0,Math.PI*2);ctx.stroke();ctx.shadowBlur=0;ctx.strokeStyle='#d6fff5';ctx.lineWidth=1.5;ctx.beginPath();ctx.ellipse(0,0,ring.r-7,(ring.r-7)*1.28,0,0,Math.PI*2);ctx.stroke();ctx.restore()}
 for(const r of relics)if(!r.got&&r.x>cam-40&&r.x<cam+VW+40){ctx.save();ctx.translate(r.x,r.y+Math.sin(tick*.035+r.phase)*8);ctx.rotate(tick*.012);ctx.shadowColor='#ffcc78';ctx.shadowBlur=28;ctx.fillStyle='#ffd98a';ctx.beginPath();ctx.moveTo(0,-16);ctx.lineTo(12,0);ctx.lineTo(0,16);ctx.lineTo(-12,0);ctx.closePath();ctx.fill();ctx.restore()}
 // far-shore marker
 ctx.strokeStyle=pal[3];ctx.lineWidth=3;ctx.shadowColor=pal[3];ctx.shadowBlur=26;ctx.beginPath();ctx.moveTo(WORLD-160,360);ctx.lineTo(WORLD-160,710);ctx.stroke();ctx.fillStyle=pal[3];ctx.beginPath();ctx.arc(WORLD-160,360+Math.sin(tick*.04)*8,19,0,7);ctx.fill();ctx.shadowBlur=0;
 ctx.restore();
}
function drawPlayer(){
 const p=player;ctx.save();ctx.translate(-cam,-camY);
 for(let i=p.trail.length-1;i>=0;i--){const tr=p.trail[i],a=Math.max(0,tr.life/13);ctx.globalAlpha=a*.16;ctx.fillStyle='#d7c28e';ctx.beginPath();ctx.ellipse(tr.x,tr.y,5+a*4,9+a*5,0,0,Math.PI*2);ctx.fill()}ctx.globalAlpha=1;
 if(p.invuln>0&&Math.floor(tick/4)%2===0){ctx.restore();return}
 const movingSpeed=Math.min(1,Math.abs(p.vx)/8);
 const submerged=waterPockets.some(w=>p.x+p.w>w.x&&p.x<w.x+w.w&&p.y+p.h>w.y&&p.y<w.y+w.h);
 const state=p.dashFrames>0?'dash':submerged?'swim':p.wall&&!p.ground?'wall':!p.ground?(p.vy< -2?'rise':p.vy>2?'fall':'apex'):movingSpeed>.08?'run':'idle';
 p.animState=state;
 const stride=Math.sin(tick*.24)*movingSpeed+(state==='idle'?Math.sin(tick*.055)*.18:0);
 const bob=state==='idle'?Math.sin(tick*.055)*1.4:state==='swim'?Math.sin(tick*.09)*2:Math.abs(stride)*1.2;
 const lean=state==='dash'?0:state==='wall'?-p.face*.12:state==='rise'?-0.07:state==='fall'?0.08:clamp(p.vx*.008,-.08,.08);
 const drawX=lerp(p.prevX??p.x,p.x,renderAlpha),drawY=lerp(p.prevY??p.y,p.y,renderAlpha);
 ctx.translate(drawX+p.w/2,drawY+p.h/2+bob);ctx.rotate(lean);
 let bodyW=26,bodyH=41;
 if(state==='dash'){bodyW=34;bodyH=29}
 else if(state==='swim'){bodyW=30;bodyH=35}
 else if(state==='rise'){bodyW=23;bodyH=46}
 else if(state==='fall'){bodyW=28;bodyH=37}
 else if(state==='wall'){bodyW=24;bodyH=42}
 const stretchX=state==='dash'?1.08:1+p.squash*.1;
 const stretchY=state==='dash'?.92:1-p.squash*.1;
 ctx.scale(p.face*stretchX,stretchY);
 ctx.save();ctx.globalAlpha=state==='dash'?.82:.22;ctx.shadowColor='#c4ae78';ctx.shadowBlur=state==='dash'?38:20;ctx.fillStyle='#b7a36d';ctx.beginPath();ctx.ellipse(0,1,state==='dash'?25:state==='swim'?20:17,state==='dash'?19:26,0,0,Math.PI*2);ctx.fill();ctx.restore();
 // The trailing mantle changes shape with movement and gives the traveller a readable silhouette.
 ctx.fillStyle='#318f98';ctx.beginPath();ctx.moveTo(-9,-8);ctx.quadraticCurveTo(-23,-15-Math.abs(p.vx)*.4,-24-stride*5,-4);ctx.quadraticCurveTo(-19,3,-12,5);ctx.closePath();ctx.fill();
 if(state==='swim'||state==='dash'){ctx.strokeStyle='#8df0e4';ctx.lineWidth=3;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(-bodyW*.35,4);ctx.quadraticCurveTo(-bodyW*.8,10+stride*5,-bodyW*.9,17+stride*7);ctx.moveTo(bodyW*.35,4);ctx.quadraticCurveTo(bodyW*.8,10-stride*5,bodyW*.9,17-stride*7);ctx.stroke()}
 const body=ctx.createLinearGradient(-bodyW*.55,-bodyH*.5,bodyW*.55,bodyH*.5);
 body.addColorStop(0,'#fff0cf');body.addColorStop(.27,'#d8c89e');body.addColorStop(.62,state==='dash'?'#b9a56f':'#8b9a78');body.addColorStop(1,'#394d49');
 ctx.shadowColor='#58fff0';ctx.shadowBlur=state==='dash'?25:12;ctx.fillStyle=body;pathRound(-bodyW/2,-bodyH/2,bodyW,bodyH,Math.min(10,bodyW*.35));ctx.fill();ctx.shadowBlur=0;
 ctx.strokeStyle='#e1fff5a0';ctx.lineWidth=1;pathRound(-bodyW/2+2,-bodyH/2+2,bodyW-4,bodyH-4,Math.min(8,bodyW*.3));ctx.stroke();
 ctx.fillStyle='#e9fff5';ctx.globalAlpha=.7;ctx.beginPath();ctx.ellipse(-bodyW*.2,-bodyH*.25,3,7,-.3,0,Math.PI*2);ctx.fill();ctx.globalAlpha=1;
 ctx.fillStyle='#092b40';pathRound(bodyW*.02,-bodyH*.27,10,13,4);ctx.fill();ctx.fillStyle='#eafff8';ctx.shadowColor='#bafff2';ctx.shadowBlur=8;ctx.beginPath();ctx.arc(bodyW*.28,-bodyH*.14,2.3,0,Math.PI*2);ctx.fill();ctx.shadowBlur=0;
 ctx.strokeStyle='#8df0e4';ctx.lineWidth=4;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(-10,-5);ctx.quadraticCurveTo(-17,-1+stride*3,-14+stride*5,5);ctx.moveTo(10,-5);ctx.quadraticCurveTo(17,-1-stride*3,14-stride*5,5);ctx.stroke();
 if(state==='run'||state==='idle'||state==='fall'||state==='rise'){ctx.strokeStyle='#277c8a';ctx.lineWidth=5;ctx.beginPath();ctx.moveTo(-6,bodyH*.35);ctx.lineTo(-9+stride*5,bodyH*.5);ctx.moveTo(6,bodyH*.35);ctx.lineTo(9-stride*5,bodyH*.5);ctx.stroke();ctx.strokeStyle='#c5fff3';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(-9+stride*5,bodyH*.5);ctx.lineTo(-13+stride*5,bodyH*.5);ctx.moveTo(9-stride*5,bodyH*.5);ctx.lineTo(13-stride*5,bodyH*.5);ctx.stroke()}
 if(state==='dash'){ctx.globalAlpha=.7;ctx.strokeStyle='#c7fff5';ctx.lineWidth=2;for(let i=0;i<5;i++){ctx.beginPath();ctx.moveTo(-17-i*4,-12+i*6);ctx.lineTo(-28-i*7,-12+i*6);ctx.stroke()}ctx.globalAlpha=1}
 if(state==='swim'){ctx.globalAlpha=.42;ctx.fillStyle='#c5fff3';for(let i=0;i<3;i++){ctx.beginPath();ctx.arc(bodyW*.65+i*5,-bodyH*.35-i*9,1.8,0,Math.PI*2);ctx.fill()}ctx.globalAlpha=1}
 ctx.restore();
}
function drawParticles(){ctx.save();ctx.translate(-cam,-camY);for(const q of particles){ctx.globalAlpha=q.life/q.max;ctx.fillStyle=q.color;ctx.beginPath();ctx.arc(q.x,q.y,q.r,0,7);ctx.fill()}ctx.globalAlpha=1;ctx.restore()}
function render(){ctx.save();if(shake)ctx.translate((Math.random()-.5)*shake,(Math.random()-.5)*shake);drawSky();drawWorld();drawParticles();drawPlayer();ctx.restore()}
let lastRender=0,renderAlpha=0;function frame(now){if(!lastFrame)lastFrame=now;accumulator=Math.min(50,accumulator+Math.min(50,now-lastFrame));lastFrame=now;while(accumulator>=FIXED_STEP){update();for(const k in tap)tap[k]=false;accumulator-=FIXED_STEP}renderAlpha=accumulator/FIXED_STEP;if(now-lastRender>=16.5){render();lastRender=now}requestAnimationFrame(frame)}requestAnimationFrame(frame);
window.addEventListener('keydown',e=>{if(['ArrowLeft','ArrowRight','ArrowUp','Space','ShiftLeft','ShiftRight'].includes(e.code))e.preventDefault();if(!keys[e.code])tap[e.code]=true;keys[e.code]=true;if(e.code==='Escape')pause();if(e.code==='KeyR'&&mode==='play')restart();if(e.code==='KeyM')toggleAudio()});
window.addEventListener('keyup',e=>{keys[e.code]=false});
function clearInputs(){for(const k in keys)keys[k]=false;for(const b of document.querySelectorAll('[data-key]'))b.classList.remove('pressed')}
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
updateSettingsLabels();syncHud();
})();

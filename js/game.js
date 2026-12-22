
(()=>{'use strict';
const C=document.querySelector('#world'),ctx=C.getContext('2d',{alpha:false}),$=id=>document.getElementById(id);
let VW=1440,VH=810;
const spriteSheet=new Image();spriteSheet.src='assets/tide-spirit-sheet-v2.svg';
const hazardSheet=new Image();hazardSheet.src='assets/hazard-atlas.svg';
const tileSheet=new Image();tileSheet.onload=()=>buildPlatformCache();tileSheet.src='assets/reef-tiles.svg';
const propSheet=new Image();propSheet.src='assets/reef-props.svg';
const environmentSheet=new Image();environmentSheet.src='assets/drift-environment-atlas.svg';
const collectibleSheet=new Image();collectibleSheet.src='assets/collectibles.svg';
const floraSheet=new Image();floraSheet.src='assets/flora-coral.svg';
const ambientSheet=new Image();ambientSheet.src='assets/ambient-creatures.svg';
const backgroundSheet=new Image();backgroundSheet.src='assets/background-silhouettes.svg';
const particleSheet=new Image();particleSheet.src='assets/particles.svg';
window.TIDEBREAK_ASSET_STATUS=()=>({sprite:{loaded:spriteSheet.complete&&spriteSheet.naturalWidth>=768,width:spriteSheet.naturalWidth},hazards:{loaded:hazardSheet.complete&&hazardSheet.naturalWidth>=256,width:hazardSheet.naturalWidth},tiles:{loaded:tileSheet.complete&&tileSheet.naturalWidth>=512,width:tileSheet.naturalWidth},props:{loaded:propSheet.complete&&propSheet.naturalWidth>=512,width:propSheet.naturalWidth},environment:{loaded:environmentSheet.complete&&environmentSheet.naturalWidth>=1024,width:environmentSheet.naturalWidth,height:environmentSheet.naturalHeight},collectibles:{loaded:collectibleSheet.complete&&collectibleSheet.naturalWidth>0,width:collectibleSheet.naturalWidth},flora:{loaded:floraSheet.complete&&floraSheet.naturalWidth>0,width:floraSheet.naturalWidth},ambient:{loaded:ambientSheet.complete&&ambientSheet.naturalWidth>0,width:ambientSheet.naturalWidth},background:{loaded:backgroundSheet.complete&&backgroundSheet.naturalWidth>0,width:backgroundSheet.naturalWidth},particles:{loaded:particleSheet.complete&&particleSheet.naturalWidth>0,width:particleSheet.naturalWidth}});
window.TIDEBREAK_LAYOUT=()=>({version:'0.0.3.9',world:{width:WORLD,height:WORLD_HEIGHT},viewport:{width:VW,height:VH},platforms:platforms.map(p=>({x:p.x,y:p.y,w:p.w,h:p.h,kind:p.kind})),moving:moving.map(p=>({x:p.baseX,y:p.baseY,w:p.w,h:p.h,ampX:p.ampX,ampY:p.ampY})),hazards:hazards.map(h=>({x:h.x,y:h.y,w:h.w,h:h.h,type:h.type})),springs:springs.map(o=>({x:o.x,y:o.y,w:o.w,h:o.h})),currents:currents.map(o=>({x:o.x,y:o.y,w:o.w,h:o.h})),waterPockets:waterPockets.map(o=>({x:o.x,y:o.y,w:o.w,h:o.h})),flowRings:flowRings.map(o=>({x:o.x,y:o.y,r:o.r})),shards:shards.map(o=>({x:o.x,y:o.y})),relics:relics.map(o=>({x:o.x,y:o.y})),tideSeeds:tideSeeds.map(o=>({x:o.x,y:o.y})),checkpoints:checkpoints.map(o=>({x:o.x,y:o.y,w:o.surface?.w||0}))});
const frameElement=$('frame');
const STORAGE_KEY='tidebreak.save.v1';
const saveData=(()=>{try{return JSON.parse(localStorage.getItem(STORAGE_KEY)||'{}')||{}}catch(e){return {}}})();
let LOW_EFFECTS=saveData.settings?.reducedEffects??(matchMedia('(pointer: coarse)').matches||(navigator.deviceMemory||8)<=4||matchMedia('(prefers-reduced-motion: reduce)').matches);
let joystickX=0,joystickY=0;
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
const REGION_COUNT=5,LEVELS_PER_REGION=10,CAMPAIGN_LEVEL_LENGTH=25000,LEVEL_LENGTH=25000,REGION_NAME='THE DRIFT';
// WU are abstract simulation coordinates, never physical pixels or metres. At zoom 1 the 16:9 landscape reference camera sees 1440 x 810 WU; portrait and landscape viewports adapt without changing world geometry.
const WORLD=LEVEL_LENGTH,WORLD_HEIGHT=4800,GRAV=.48,MAX_FALL=12.5,WORLD_UNIT=1,SEEDS_REQUIRED=8;
const CAMPAIGN=Array.from({length:REGION_COUNT},(_,region)=>({name:region===0?REGION_NAME:'UNDISCOVERED REGION '+String(region+1).padStart(2,'0'),levels:Array.from({length:LEVELS_PER_REGION},(_,level)=>({number:level+1,length:CAMPAIGN_LEVEL_LENGTH}))}));
let mode='title',tick=0,cam=0,camY=0,shake=0,muted=!!saveData.settings?.muted,ac=null,amb=null,toastTimer=0,elapsed=0,runShards=0,best=Math.max(0,Number(saveData.best)||0),lastFrame=0,accumulator=0;
const FIXED_STEP=1000/60;
let boundaryPhase='',boundaryFade=0,boundaryReason='',lastVelocity={x:0,y:0},lastAcceleration={x:0,y:0};
const eventLog=[],performanceWindow=[],renderCostWindow=[];
function recordEvent(type,data={}){eventLog.push({time:Math.round(performance.now()),tick,type,data:{...data},player:{x:Math.round(player.x*10)/10,y:Math.round(player.y*10)/10}});if(eventLog.length>300)eventLog.shift()}
function persistSave(){try{saveData.best=best;saveData.checkpointIndex=Math.max(0,checkpoints.findIndex(c=>c.active));saveData.checkpointState=checkpoints.find(c=>c.active)?.snapshot||null;saveData.settings={...(saveData.settings||{}),muted,reducedEffects:LOW_EFFECTS};localStorage.setItem(STORAGE_KEY,JSON.stringify(saveData))}catch(e){}}
ui.best.textContent=best;
const keys=Object.create(null),tap=Object.create(null);
const player={x:100,y:1498,vx:0,vy:0,w:28,h:42,face:1,ground:false,wall:0,coyote:0,jumpBuffer:0,jumps:0,dashFrames:0,dashCooldown:0,dashBuffer:0,dashReady:true,drop:0,wasGround:false,platform:null,groundSurface:null,dropSurface:null,trail:[],squash:0,landFrames:0,invuln:0};
const platforms=[],moving=[],springs=[],hazards=[],currents=[],waterPockets=[],shards=[],relics=[],flowRings=[],tideSeeds=[],checkpoints=[],particles=[],bubbles=[],decor=[],flora=[],ruins=[],zones=[];let sealGate=null,gateUnlocked=false,runSeeds=0;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),lerp=(a,b,k)=>a+(b-a)*k,overlap=(a,b)=>a.x<b.x+b.w&&a.x+a.w>b.x&&a.y<b.y+b.h&&a.y+a.h>b.y;
const palette=[['#102a2c','#244943','#66866b','#d6b477'],['#172f32','#34534a','#80916e','#e6c88d'],['#183a37','#42664f','#91a17a','#e5c58a'],['#263b36','#5a6650','#a68b65','#d98b77'],['#102b2b','#36584a','#77916c','#e7d5ac']];
const zoneData=[['THE DRIFT',0]];
const platform=(x,y,w,h=22,kind='rock')=>platforms.push({x,y,w,h,kind});
function buildWorld(){
 // Level 01: 25,000 WU wide × 4,800 WU high. No continuous floor:
 // the critical route is a sequence of discrete reef shelves with open abyss between.
 const routeY=[1540,1180,940,1260,1620,1980,2340,2700,3060,3420,3780,4140,4300,3940,3580,3220,2860,2500,2140,1780,1420,1060,900,1260,1620,1980,2340,1940,1540,1200];
 const route=[];
 const step=840;
 for(let i=0;i<30;i++){
  const x=i===29?24360:i*step;
  const w=i===29?640:400;
  const y=routeY[i];
  platform(x,y,w,24,i%5===2?'glass':i%4===0?'float':'rock');
  route.push({x,y,w});
 }
 // Alternate shelves create optional high/low lines, never obstructing the landing face of the critical route.
 for(let i=0;i<30;i++){
  const r=route[i],dir=i%2===0?-1:1;
  const y=clamp(r.y+dir*(210+(i%3)*42),260,WORLD_HEIGHT-260);
  const shelfWidth=190+(i%3)*24;
  const x=Math.min(r.x+360+(i%3)*35,WORLD-shelfWidth);
  platform(x,y,shelfWidth,18,i%3===0?'glass':'ledge');
  if(i%4===1&&x+250+142<=WORLD)platform(x+250,clamp(y+dir*115,220,WORLD_HEIGHT-220),142,16,'float');
 }
 // Moving platforms bridge selected gaps or offer alternate vertical transfers.
 for(let i=0;i<15;i++){
  const left=route[i*2],right=route[i*2+1];
  const x=left.x+left.w+Math.max(40,(right.x-left.x-left.w)*.34);
  const y=clamp((left.y+right.y)*.5+(i%2?95:-95),230,WORLD_HEIGHT-230);
  moving.push({isMoving:true,x,y,baseX:x,baseY:y,w:132,h:18,ampX:70+(i%3)*18,ampY:34+(i%2)*18,phase:i*.71,speed:.008+(i%3)*.001,oldX:x,oldY:y,vx:0,vy:0});
 }
 // Springs are placed on stable route shelves with clear launch space above.
 [2,6,10,14,18,22,26].forEach((idx,i)=>{const r=route[idx];springs.push({x:r.x+r.w*.66,y:r.y-25,w:42,h:25,pulse:0})});
 // Flow Gate rings sit in the centre of deliberate traversal corridors.
 [1,4,7,10,13,16,19,22,25,28].forEach((idx,i)=>{const r=route[idx];flowRings.push({x:r.x+r.w*.48,y:clamp(r.y-190,180,WORLD_HEIGHT-180),r:27,phase:i*.83,got:false,cooldown:0,prevSide:0})});
 // Reef thorns are attached to alternate shelves, away from their safe landing edges.
 for(let i=0;i<18;i++){
  const p=platforms[30+i*1];
  if(!p)continue;
  const w=34+(i%3)*6;
  hazards.push({x:p.x+p.w*.55,y:p.y-19,w,h:19,type:'spike',supportX:p.x});
 }
 // Abyssal drifters patrol open water between, never directly over the critical landing centre.
 for(let i=0;i<15;i++){
  const left=route[i*2],right=route[i*2+1];
  const x=left.x+left.w+(right.x-left.x-left.w)*.5;
  const y=clamp((left.y+right.y)*.5+(i%2?170:-170),180,WORLD_HEIGHT-180);
  hazards.push({x,y,baseY:y,w:54,h:34,type:'drone',variant:1+(i%3),phase:i*.63,baseX:x,oldX:x,oldY:y});
 }
 // Currents and pockets are broad environmental lanes, not collision obstacles.
 for(let i=0;i<10;i++){
  const r=route[i*3];
  if(!r)continue;
  currents.push({x:r.x+220,y:clamp(r.y-420,80,WORLD_HEIGHT-480),w:520,h:390,dx:i%2?.075:-.075,dy:i%3===0?-.022:.014,phase:i});
  if(i%2===0)waterPockets.push({x:r.x+280,y:clamp(r.y-80,100,WORLD_HEIGHT-320),w:300,h:260,drag:.984,lift:-.045});
 }
 // Checkpoints are physically supported by every fifth major reef shelf.
 route.forEach((r,i)=>{if(i===0||i%5===4)checkpoints.push({x:r.x+r.w*.5,y:r.y,active:i===0,surface:{x:r.x,w:r.w,y:r.y},visualX:r.x+r.w*.5})});
 // Collectible lines: conservative main-route trails plus optional upper/lower arcs.
 for(let i=0;i<route.length;i++){
  const r=route[i];
  for(let n=0;n<2;n++)shards.push({x:r.x+145+n*205,y:r.y-95-(n%2)*24,got:false,phase:shards.length*.31});
  if(i%4===1)relics.push({x:r.x+r.w*.72,y:clamp(r.y-255,100,WORLD_HEIGHT-100),got:false,phase:i});
  if(i%2===0&&i<30)tideSeeds.push({x:r.x+r.w*.34,y:clamp(r.y-145,100,WORLD_HEIGHT-100),got:false,phase:i*.63});
 }
 sealGate={x:WORLD-80,y:0,w:34,h:WORLD_HEIGHT,kind:'seal'};platforms.push(sealGate);
 // Decoration is seeded deterministically from world position so QA and placement are reproducible.
 for(let i=0;i<300;i++){const x=(i*977)%WORLD;decor.push({x,y:90+((i*431)%(WORLD_HEIGHT-180)),size:2+(i%9),kind:(i%17)/17})}
 for(let i=0;i<130;i++){const x=(i*613)%WORLD;bubbles.push({x,y:80+((i*307)%(WORLD_HEIGHT-120)),r:1+i%4,speed:.3+(i%7)*.08,phase:i*.37})}
 for(const r of route){
  for(let n=0;n<6;n++)flora.push({x:r.x+36+n*(r.w-72)/5,y:r.y,height:38+(n%4)*17,width:7+(n%3)*2,lean:Math.sin(r.x*.013+n)*18,kind:(n+Math.floor(r.x/700))%5,phase:r.x*.007+n});
 }
 route.forEach((r,i)=>{if(i%2===0)ruins.push({x:r.x+r.w*.5-55,y:r.y,w:110,h:110+(i%4)*22,kind:i%8})});
 zones.push(
  {x:0,name:'THE SUNKEN APPROACH',idx:0},
  {x:5100,name:'THE KELP CATHEDRAL',idx:1},
  {x:10100,name:'THE BROKEN CAUSEWAY',idx:2},
  {x:15100,name:'THE ABYSSAL GARDENS',idx:3},
  {x:20100,name:'THE FAR SHORE',idx:4}
 );
}

const EDIT_LAYOUT_KEY='tidebreak.level01.layout.v1';
function applySavedLayout(layout){
 const data=layout||(()=>{try{return JSON.parse(localStorage.getItem(EDIT_LAYOUT_KEY)||'null')}catch(_){return null}})();
 if(!data)return;
 const groups={platforms,moving,hazards,springs,currents,waterPockets,flowRings,shards,relics,tideSeeds,checkpoints};
 for(const [name,items] of Object.entries(groups)){
  const saved=data[name];if(!Array.isArray(saved))continue;
  saved.forEach((patch,i)=>{const o=items[i];if(!o||!patch)return;
   for(const key of ['x','y','w','h','r','ampX','ampY'])if(Number.isFinite(patch[key]))o[key]=patch[key];
   if(name==='moving'||(name==='hazards'&&o.type==='drone')){if(Number.isFinite(patch.x))o.baseX=o.x=patch.x;if(Number.isFinite(patch.y))o.baseY=o.y=patch.y}
   if(name==='checkpoints'){o.visualX=o.x;if(o.surface){o.surface.x=o.x-(o.surface.w||0)/2;o.surface.y=o.y}}
  });
 }
}
buildWorld();
applySavedLayout();
// The opening anchor is a real rollback point before the first provisional pickup.
checkpoints[0].snapshot={shards:shards.map(o=>o.got),seeds:tideSeeds.map(o=>o.got),relics:relics.map(o=>o.got),runShards,runSeeds,gateUnlocked};
// Restore only the last stabilized anchor snapshot, never uncommitted pickups after it.
(()=>{const index=Number.isInteger(saveData.checkpointIndex)?clamp(saveData.checkpointIndex,0,checkpoints.length-1):0,cp=checkpoints[index],snap=saveData.checkpointState;if(index>0&&snap&&Array.isArray(snap.shards)&&Array.isArray(snap.seeds)&&Array.isArray(snap.relics)){checkpoints.forEach((c,i)=>c.active=i===index);cp.snapshot=snap;player.spawnX=cp.x;player.spawnY=cp.y-player.h;player.x=player.spawnX;player.y=player.spawnY;cam=clamp(player.x-VW*.39,0,Math.max(0,WORLD-VW));camY=clamp(player.y-VH*.55,0,WORLD_HEIGHT-VH);shards.forEach((o,i)=>o.got=!!snap.shards[i]);tideSeeds.forEach((o,i)=>o.got=!!snap.seeds[i]);relics.forEach((o,i)=>o.got=!!snap.relics[i]);runShards=Math.max(0,Number(snap.runShards)||0);runSeeds=Math.max(0,Number(snap.runSeeds)||0);gateUnlocked=!!snap.gateUnlocked;if(gateUnlocked&&sealGate){const i=platforms.indexOf(sealGate);if(i>=0)platforms.splice(i,1);buildCollisionIndex();buildPlatformCache()}}})();

function validateWorldLayout(quiet=false){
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
  const floor=platforms.find(p=>p!==sealGate&&cp.x>=p.x&&cp.x<=p.x+p.w&&Math.abs(cp.y-p.y)<.001);
  if(!floor)issues.push('Checkpoint lacks a stable floor support at x='+cp.x);
 }
 for(const group of [shards,relics,flowRings,tideSeeds,springs,currents,waterPockets])for(const o of group)within(o,'Gameplay object');
 const main=platforms.filter(p=>['rock','glass','float'].includes(p.kind)&&p.w>=400).sort((a,b)=>a.x-b.x);
 for(let i=1;i<main.length;i++){const gap=main[i].x-(main[i-1].x+main[i-1].w);if(gap>460)issues.push('Critical route gap exceeds 460 WU between x='+main[i-1].x+' and '+main[i].x)}
 for(let i=1;i<main.length;i++)if(Math.abs(main[i].y-main[i-1].y)>420)issues.push('Critical route elevation change exceeds 420 WU between x='+main[i-1].x+' and '+main[i].x)
 if(platforms.some(p=>p.kind==='floor'))issues.push('Continuous floor/floor span is not permitted');
 if(WORLD!==25000||WORLD_HEIGHT!==4800)issues.push('Level dimensions must be 25,000 × 4,800 WU');
 if(checkpoints.length<5)issues.push('Insufficient supported checkpoint cadence');
 const report={ok:issues.length===0,issues,counts:{platforms:platforms.length,movingPlatforms:moving.length,hazards:hazards.length,shards:shards.length,relics:relics.length,tideSeeds:tideSeeds.length,flowGates:flowRings.length,checkpoints:checkpoints.length}};
 if(!quiet){if(issues.length)console.error('TIDEBREAK placement validation failed',report);else console.info('TIDEBREAK placement validation passed',report)}
 return report;
}

const placementReport=validateWorldLayout();
window.TIDEBREAK_DIAGNOSTICS={version:'0.0.3.9',worldUnit:'WU',levelLength:WORLD,worldHeight:WORLD_HEIGHT,floorless:!platforms.some(p=>p.kind==='floor'),cameraWidth:VW,cameraHeight:VH,campaignLevelLength:CAMPAIGN_LEVEL_LENGTH,progression:{seedsRequired:SEEDS_REQUIRED,seedsTotal:tideSeeds.length,gateUnlocked},placement:placementReport};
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
let lastValidLayoutSnapshot=null;
window.TIDEBREAK_EDITOR={
 getLayout(){const copy=a=>a.map(o=>{const out={};for(const k of ['x','y','w','h','r','ampX','ampY'])if(Number.isFinite(o[k]))out[k]=o[k];if(Number.isFinite(o.baseX))out.x=o.baseX;if(Number.isFinite(o.baseY))out.y=o.baseY;return out});
  return {version:'0.0.3.9',world:{width:WORLD,height:WORLD_HEIGHT},platforms:copy(platforms),moving:copy(moving),hazards:copy(hazards),springs:copy(springs),currents:copy(currents),waterPockets:copy(waterPockets),flowRings:copy(flowRings),shards:copy(shards),relics:copy(relics),tideSeeds:copy(tideSeeds),checkpoints:copy(checkpoints)};
 },
 applyLayout(layout,persist=true){
  if(!layout||typeof layout!=='object')throw new Error('Invalid layout document');
  const previous=this.getLayout();
  applySavedLayout(layout);buildCollisionIndex();buildPlatformCache();
  const report=validateWorldLayout(true);window.TIDEBREAK_DIAGNOSTICS.placement=report;
  if(report.ok)lastValidLayoutSnapshot=this.getLayout();
  if(persist&&!report.ok){applySavedLayout(lastValidLayoutSnapshot||previous);buildCollisionIndex();buildPlatformCache();window.TIDEBREAK_DIAGNOSTICS.placement=validateWorldLayout(true);throw new Error('Layout rejected; fix validation issues before saving: '+report.issues.join('; '))}
  if(persist)localStorage.setItem(EDIT_LAYOUT_KEY,JSON.stringify(this.getLayout()));
  return this.getLayout();
 },
 clearSavedLayout(){localStorage.removeItem(EDIT_LAYOUT_KEY);location.reload()},
 validate(){return validateWorldLayout()},
 // Development Lab bridge: observe and control the real production simulation.
 getRuntimeState(){
  return {version:'0.0.3.9',mode,tick,boundary:{phase:boundaryPhase,fade:boundaryFade,reason:boundaryReason},physics:{gravity:GRAV,maxFall:MAX_FALL,acceleration:lastAcceleration},player:{x:player.x,y:player.y,vx:player.vx,vy:player.vy,w:player.w,h:player.h,ground:!!player.ground,wall:player.wall||0,jumps:player.jumps,dashReady:!!player.dashReady,dashFrames:player.dashFrames,dashCooldown:player.dashCooldown,dashBuffer:player.dashBuffer,invuln:player.invuln,currentSurface:player.groundSurface?.kind||null},camera:{x:cam,y:camY,width:VW,height:VH},progress:{shards:runShards,seeds:runSeeds,gateUnlocked},checkpoint:{index:checkpoints.findIndex(c=>c.active),x:player.spawnX??100,y:player.spawnY??1498,persisted:Number.isInteger(saveData.checkpointIndex)},zone:zones.reduce((a,b)=>player.x>=b.x?b:a,zones[0]).name};
 },
 startLiveTest(){if(mode!=='play')begin();return this.getRuntimeState()},
 setLabInput(action,pressed){
  const map={left:'ArrowLeft',right:'ArrowRight',jump:'Space',up:'ArrowUp',dash:'ShiftLeft'};
  const code=map[action];if(!code)throw new Error('Unsupported Lab input: '+action);
  if(pressed&&!keys[code])tap[code]=true;
  keys[code]=!!pressed;
  return this.getRuntimeState();
 },
 releaseLabInputs(){for(const code of ['ArrowLeft','ArrowRight','Space','ArrowUp','ShiftLeft'])keys[code]=false;return this.getRuntimeState()},
 // Execute a bounded frame-by-frame input trace through the actual production update()/physics() path.
 // Each frame accepts {left,right,jump,up,dash}; jump/dash are edge-triggered, directions may be held.
 runProductionReplay(frames,options={}){
  if(!Array.isArray(frames)||frames.length<1||frames.length>3600)throw new Error('Replay must contain 1–3600 frames');
  const sampleEvery=Math.max(1,Math.min(120,Math.floor(Number(options.sampleEvery)||6)));
  const previousMuted=muted,previousMode=mode;
  const samples=[];let respawns=0,framesRun=0;
  const codes={left:'ArrowLeft',right:'ArrowRight',jump:'Space',up:'ArrowUp',dash:'ShiftLeft'};
  try{
   muted=true;restart();tick=0;particles.length=0;for(const m of moving){m.x=m.oldX=m.baseX;m.y=m.oldY=m.baseY;m.vx=m.vy=0}for(const h of hazards){if(h.type==='drone'){h.x=h.oldX=h.baseX;h.y=h.oldY=h.baseY}}for(const r of flowRings)r.cooldown=0;mode='play';ui.veil.style.display='none';clearInputs();
   for(let i=0;i<frames.length;i++){
    const frame=frames[i]||{};
    for(const [action,code] of Object.entries(codes)){
     const pressed=frame[action]===true;
     if(pressed&&!keys[code])tap[code]=true;
     keys[code]=pressed;
    }
    const beforeX=player.x,beforeY=player.y;
    update();framesRun++;
    for(const code of Object.values(codes))tap[code]=false;
    if(Math.abs(player.x-beforeX)>Math.max(500,Math.abs(player.vx)*20)||Math.abs(player.y-beforeY)>900)respawns++;
    if(i%sampleEvery===0||i===frames.length-1){
     const s=this.getRuntimeState();
     samples.push({frame:i+1,player:s.player,progress:s.progress,mode:s.mode});
    }
    if(mode==='win')break;
   }
   const final=this.getRuntimeState();
   return {verified:mode==='win'||(options.goal&&Math.abs(player.x-Number(options.goal.x))<=Number(options.goal.tolerance||48)&&Math.abs(player.y-Number(options.goal.y))<=Number(options.goal.tolerance||48)),engine:'production-update/physics',framesRun,respawns,samples,final,goal:options.goal||null};
  }finally{
   clearInputs();muted=previousMuted;
   if(previousMode==='title'){mode='title';ui.veil.style.display='grid'}
   else if(previousMode==='pause'){mode='pause';showPanel('pause')}
   else if(previousMode==='win'){mode='win';showPanel('win')}
   else{mode='play';ui.veil.style.display='none'}
  }
 }

};
if(placementReport.ok)lastValidLayoutSnapshot=window.TIDEBREAK_EDITOR.getLayout();

Object.assign(window.TIDEBREAK_EDITOR,{
 getWorldObjects(){
  const groups={platforms,moving,hazards,springs,currents,waterPockets,flowRings,shards,relics,tideSeeds,checkpoints,decor,flora,ruins,bubbles,particles};
  return Object.entries(groups).flatMap(([type,items])=>items.map((o,index)=>{
   const props={};for(const [k,v] of Object.entries(o))if(v===null||['string','number','boolean'].includes(typeof v))props[k]=v;
   const x=Number.isFinite(o.baseX)?o.baseX:o.x,y=Number.isFinite(o.baseY)?o.baseY:o.y;
   return {id:type+':'+index,type,index,x,y,w:o.w??(o.r?o.r*2:o.width??o.size??0),h:o.h??(o.r?o.r*2:o.height??o.size??0),rotation:o.rotation??o.angle??0,properties:props};
  }));
 },
 getBoundaryAnalysis(){
  const objects=this.getWorldObjects(),geometryObjects=objects.filter(o=>!['decor','flora','ruins','bubbles','particles'].includes(o.type)),movingBounds=moving.map(m=>({left:m.baseX-m.ampX,right:m.baseX+m.ampX+m.w,top:m.baseY-m.ampY,bottom:m.baseY+m.ampY+m.h}));
  const spawnX=Number.isFinite(player.spawnX)?player.spawnX:player.x,spawnY=Number.isFinite(player.spawnY)?player.spawnY:player.y;
  const all=[...geometryObjects.map(o=>({left:o.x,top:o.y,right:o.x+o.w,bottom:o.y+o.h})),...movingBounds];
  const extents={left:Math.min(...all.map(o=>o.left),spawnX),top:Math.min(...all.map(o=>o.top),spawnY),right:Math.max(...all.map(o=>o.right),spawnX+player.w),bottom:Math.max(...all.map(o=>o.bottom),spawnY+player.h)};
  const main=platforms.filter(p=>['rock','glass','float'].includes(p.kind)&&p.w>=400).sort((a,b)=>a.x-b.x);
  const candidateLinks=[];for(let i=1;i<main.length;i++){const a=main[i-1],b=main[i],gap=b.x-(a.x+a.w),rise=Math.abs(b.y-a.y);candidateLinks.push({from:{x:a.x,y:a.y},to:{x:b.x,y:b.y},horizontalGap:Math.round(gap),verticalDelta:Math.round(rise),status:gap<=460&&rise<=420?'candidate-link':'uncertain-link',verified:false})}
  return {version:'0.0.3.9',method:'conservative-authored-world-envelope',boundary:{left:0,top:0,right:WORLD,bottom:WORLD_HEIGHT,triggerMargin:25,unit:'WU'},geometryExtents:extents,objectsOutsideBoundary:geometryObjects.filter(o=>o.x<0||o.y<0||o.x+o.w>WORLD||o.y+o.h>WORLD_HEIGHT).map(o=>o.id),movingPlatformSweepsOutside:movingBounds.filter(b=>b.left<0||b.top<0||b.right>WORLD||b.bottom>WORLD_HEIGHT).length,candidateRouteLinks:candidateLinks,reachability:{status:'PARTIAL_CANDIDATE_ANALYSIS',verifiedLinks:0,uncertainLinks:candidateLinks.filter(x=>x.status==='uncertain-link').length,explanation:'Geometric link candidates are not proofs. Full recoverability depends on velocity, jump/dash resources, moving-platform phase, currents, hazards and input timing; no exhaustive state-space proof is claimed.'},boundaryIsExhaustiveForReachability:false};
 },
  captureFrame(options=false){
  const includeHud=options===true||!!options?.includeHud;
  if(!includeHud)return C.toDataURL('image/png');
  const out=document.createElement('canvas');out.width=C.width;out.height=C.height;
  const g=out.getContext('2d');g.drawImage(C,0,0);
  const k=C.width/VW;g.scale(k,k);
  const zone=zones.reduce((a,b)=>player.x>=b.x?b:a,zones[0]).name;
  g.fillStyle='rgba(8,38,44,.72)';g.beginPath();g.roundRect(16,14,430,86,14);g.fill();
  g.strokeStyle='rgba(255,217,143,.8)';g.lineWidth=2;g.stroke();
  g.fillStyle='#ffe9bd';g.font='700 21px Georgia,serif';g.fillText('TIDEBREAK 0.0.3.9',32,44);
  g.font='16px Georgia,serif';g.fillStyle='#cdeed6';
  g.fillText('◆ '+runShards+' shards   ✦ '+relics.filter(r=>r.got).length+'/'+relics.length+' relics   ❀ '+runSeeds+'/'+SEEDS_REQUIRED+' seeds',32,70);
  g.fillText('REGION 01 // '+zone,32,92);
  g.fillStyle='rgba(255,255,255,.18)';g.beginPath();g.roundRect(16,VH-26,VW-32,8,4);g.fill();
  g.fillStyle='#ffd98f';g.beginPath();g.roundRect(16,VH-26,(VW-32)*clamp(player.x/WORLD,0,1),8,4);g.fill();
  return out.toDataURL('image/png');
 },
 getEvents(){return eventLog.slice()},
 getPerformance(){const a=performanceWindow.slice(),r=renderCostWindow.slice(),avg=a.length?a.reduce((s,v)=>s+v,0)/a.length:0,renderAvg=r.length?r.reduce((s,v)=>s+v,0)/r.length:0;return {fps:avg?1000/avg:0,averageFrameMs:avg,worstFrameMs:a.length?Math.max(...a):0,averageRenderMs:renderAvg,worstRenderMs:r.length?Math.max(...r):0,samples:a.length,renderSamples:r.length,simulationTick:tick,renderIntervalTargetMs:16.5}},
 pauseGame(){if(mode==='play')pause();return this.getRuntimeState()},
 startGame(){if(mode!=='play'){if(mode==='pause')pause();else begin()}return this.getRuntimeState()},
 resetGame(){restart();if(mode!=='play'){mode='play';ui.veil.style.display='none'}return this.getRuntimeState()},
 // --- 0.0.3.9 QA/AI tools: bounded, no arbitrary code/filesystem access. ---
 teleport(args={}){
  let x,y;
  if(Number.isInteger(args.checkpointIndex)){const cp=checkpoints[clamp(args.checkpointIndex,0,checkpoints.length-1)];if(!cp)throw new Error('No such checkpoint');x=cp.x-player.w/2;y=cp.y-player.h}
  else{x=clamp(Number(args.x)||0,0,WORLD-player.w);y=clamp(Number(args.y)||0,0,WORLD_HEIGHT-player.h)}
  player.x=x;player.y=y;player.prevX=x;player.prevY=y;player.vx=player.vy=0;player.trail=[];player.invuln=Math.max(player.invuln,30);
  cam=clamp(player.x-VW*.39,0,Math.max(0,WORLD-VW));camY=clamp(player.y-VH*.55,0,WORLD_HEIGHT-VH);
  recordEvent('qa-teleport',{x:Math.round(x),y:Math.round(y)});
  return this.getRuntimeState();
 },
 setCheckpointQA(index){
  const cp=checkpoints[clamp(Math.floor(Number(index)||0),0,checkpoints.length-1)];
  if(!cp)throw new Error('No such checkpoint');
  checkpoints.forEach(c=>c.active=false);cp.active=true;player.spawnX=cp.x;player.spawnY=cp.y-player.h;
  cp.snapshot={shards:shards.map(o=>o.got),seeds:tideSeeds.map(o=>o.got),relics:relics.map(o=>o.got),runShards,runSeeds,gateUnlocked};
  persistSave();recordEvent('qa-set-checkpoint',{index:checkpoints.indexOf(cp)});
  return this.getProgress();
 },
 getProgress(){
  return {version:'0.0.3.9',mode,shards:{collected:runShards,total:shards.length,remaining:shards.filter(o=>!o.got).length},
   seeds:{collected:runSeeds,total:tideSeeds.length,required:SEEDS_REQUIRED},relics:{collected:relics.filter(o=>o.got).length,total:relics.length},
   flowGates:{total:flowRings.length,coolingDown:flowRings.filter(o=>o.cooldown>0).length},gateUnlocked,best,
   checkpoint:{index:checkpoints.findIndex(c=>c.active),total:checkpoints.length,positions:checkpoints.map((c,i)=>({index:i,x:c.x,y:c.y,active:!!c.active}))},
   zone:zones.reduce((a,b)=>player.x>=b.x?b:a,zones[0]).name,playerX:Math.round(player.x),levelProgress:Math.round(clamp(player.x/WORLD,0,1)*1000)/10};
 },
 levelSummary(){
  const counts={platforms:platforms.length,moving:moving.length,hazards:hazards.length,springs:springs.length,currents:currents.length,waterPockets:waterPockets.length,flowGates:flowRings.length,shards:shards.length,relics:relics.length,tideSeeds:tideSeeds.length,checkpoints:checkpoints.length,decor:decor.length,flora:flora.length,ruins:ruins.length};
  return {version:'0.0.3.9',name:'Region 01 · The Drift · Level 01',world:{width:WORLD,height:WORLD_HEIGHT,unit:'WU'},zones:zones.map(z=>({x:z.x,name:z.name})),counts,totalObjects:Object.values(counts).reduce((a,b)=>a+b,0),placement:validateWorldLayout(true),assets:window.TIDEBREAK_ASSET_STATUS()};
 },
 stepFrames(frames=1,inputs={}){if(frames&&typeof frames==='object'){inputs=frames.inputs||{};frames=frames.frames}
  const n=clamp(Math.floor(Number(frames)||1),1,600);
  const codes={left:'ArrowLeft',right:'ArrowRight',jump:'Space',up:'ArrowUp',dash:'ShiftLeft'};
  const prevMode=mode;if(mode!=='play'){mode='play';ui.veil.style.display='none'}
  for(let i=0;i<n;i++){for(const [a,code] of Object.entries(codes)){const pressed=inputs[a]===true;if(pressed&&!keys[code])tap[code]=true;keys[code]=pressed}update();for(const code of Object.values(codes))tap[code]=false}
  this.releaseLabInputs();
  return {framesStepped:n,state:this.getRuntimeState(),previousMode:prevMode};
 },
 runInputSequence(steps=[]){
  if(steps&&!Array.isArray(steps))steps=steps.steps;
  if(!Array.isArray(steps)||steps.length<1||steps.length>64)throw new Error('Sequence must contain 1-60 steps');
  const frames=[];
  for(const step of steps){
   const action=String(step.action||'none');
   if(!['left','right','jump','up','dash','none','wait'].includes(action))throw new Error('Unsupported action: '+action);
   const count=clamp(Math.round((Number(step.durationMs)||250)/16.667),1,240);
   for(let i=0;i<count&&frames.length<3600;i++){const f={};if(action!=='none'&&action!=='wait')f[action]=true;if(step.also&&['left','right','jump','up','dash'].includes(step.also))f[step.also]=true;frames.push(f)}
  }
  return this.runProductionReplay(frames,{});
 },
 screenshotAt(args={}){
  const prevCam=cam,prevCamY=camY;
  cam=clamp((Number(args.x)||0)-VW/2,0,Math.max(0,WORLD-VW));
  camY=clamp((Number(args.y)||0)-VH/2,0,WORLD_HEIGHT-VH);
  render();
  const shot=this.captureFrame(!!args.includeHud);
  cam=prevCam;camY=prevCamY;render();
  return shot;
 },
 snapshotState(){
  const id='snap-'+(++qaSnapshotSeq);
  qaSnapshots.set(id,{player:{x:player.x,y:player.y,vx:player.vx,vy:player.vy,face:player.face,spawnX:player.spawnX,spawnY:player.spawnY},
   shards:shards.map(o=>o.got),seeds:tideSeeds.map(o=>o.got),relics:relics.map(o=>o.got),runShards,runSeeds,gateUnlocked,
   checkpointIndex:checkpoints.findIndex(c=>c.active),tick,mode,cam,camY});
  if(qaSnapshots.size>20)qaSnapshots.delete(qaSnapshots.keys().next().value);
  recordEvent('qa-snapshot',{id});
  return {snapshotId:id,progress:this.getProgress()};
 },
 restoreState(snapshotId){
  if(snapshotId&&typeof snapshotId==='object')snapshotId=snapshotId.snapshotId;
  const snap=qaSnapshots.get(String(snapshotId||''));
  if(!snap)throw new Error('Unknown snapshot: '+snapshotId);
  Object.assign(player,snap.player);player.prevX=player.x;player.prevY=player.y;player.trail=[];player.invuln=Math.max(player.invuln,40);
  shards.forEach((o,i)=>o.got=!!snap.shards[i]);tideSeeds.forEach((o,i)=>o.got=!!snap.seeds[i]);relics.forEach((o,i)=>o.got=!!snap.relics[i]);
  runShards=snap.runShards;runSeeds=snap.runSeeds;gateUnlocked=snap.gateUnlocked;
  checkpoints.forEach((c,i)=>c.active=i===snap.checkpointIndex);
  if(sealGate){const has=platforms.includes(sealGate);if(gateUnlocked&&has)platforms.splice(platforms.indexOf(sealGate),1);if(!gateUnlocked&&!has)platforms.push(sealGate);buildCollisionIndex();buildPlatformCache()}
  tick=snap.tick;cam=snap.cam;camY=snap.camY;syncHud();recordEvent('qa-restore',{id:String(snapshotId)});
  return this.getRuntimeState();
 },
 getSaveState(){
  return {storageKey:STORAGE_KEY,best,checkpointIndex:Number.isInteger(saveData.checkpointIndex)?saveData.checkpointIndex:null,
   hasCheckpointSnapshot:!!saveData.checkpointState,completedLevels:Array.isArray(saveData.completedLevels)?saveData.completedLevels:[],
   settings:{muted,reducedEffects:LOW_EFFECTS}};
 },
 teleportPlayer(args){return this.teleport(args)},
 getLevelSummary(){return this.levelSummary()},
 setCheckpointIndex(args){return this.setCheckpointQA(args?.index)}
});
window.addEventListener('error',e=>recordEvent('runtime-error',{message:String(e.message||'unknown error'),source:e.filename||'',line:e.lineno||0}));
window.addEventListener('unhandledrejection',e=>recordEvent('unhandled-rejection',{message:String(e.reason?.message||e.reason||'unknown rejection')}));
const originalConsoleWarn=console.warn.bind(console),originalConsoleError=console.error.bind(console);
console.warn=(...args)=>{recordEvent('runtime-warning',{message:args.map(v=>String(v)).join(' ').slice(0,500)});originalConsoleWarn(...args)};
console.error=(...args)=>{recordEvent('runtime-console-error',{message:args.map(v=>String(v)).join(' ').slice(0,500)});originalConsoleError(...args)};

const platformCache=[];
const qaSnapshots=new Map();let qaSnapshotSeq=0;
function buildPlatformCache(){
 // Cache only the local vertical span containing platforms in each horizontal chunk.
 // Full 4,800-WU canvases per chunk created hundreds of MB of avoidable mobile memory pressure.
 platformCache.length=0;const chunkWidth=512,pad=40;
 for(let start=0;start<WORLD;start+=chunkWidth){
  const relevant=platforms.filter(p=>p.x+p.w>=start-pad&&p.x<=start+chunkWidth+pad);
  if(!relevant.length)continue;
  const minY=Math.max(0,Math.floor(Math.min(...relevant.map(p=>p.y))-48));
  const maxY=Math.min(WORLD_HEIGHT,Math.ceil(Math.max(...relevant.map(p=>p.y+p.h))+56));
  const surface=document.createElement('canvas');surface.width=chunkWidth+pad*2;surface.height=Math.max(64,maxY-minY);
  const g=surface.getContext('2d');g.translate(pad-start,-minY);
  for(const p of relevant){
   const top=p.y,base=p.y+p.h;g.save();g.shadowColor='#091a18';g.shadowBlur=LOW_EFFECTS?2:7;g.shadowOffsetY=5;
   const gr=g.createLinearGradient(0,top,0,base);
   if(p.kind==='glass'){gr.addColorStop(0,'#b7d5aa');gr.addColorStop(.18,'#698c75');gr.addColorStop(1,'#314d45')}
   else if(p.kind==='float'){gr.addColorStop(0,'#dfc48e');gr.addColorStop(.18,'#788e70');gr.addColorStop(1,'#3d5a4d')}
   else if(p.kind==='seal'){gr.addColorStop(0,'#e1c28b');gr.addColorStop(.18,'#826b4b');gr.addColorStop(1,'#3d4134')}
   else{gr.addColorStop(0,'#8fa987');gr.addColorStop(.16,'#526f5d');gr.addColorStop(.55,'#314e44');gr.addColorStop(1,'#1b342f')}
   g.fillStyle=gr;g.beginPath();g.roundRect(p.x,p.y,p.w,p.h,6);g.fill();g.restore();
   if(tileSheet.complete&&tileSheet.naturalWidth>=512){const variant=p.kind==='glass'?2:p.kind==='float'?1:p.kind==='seal'?3:0;g.save();g.beginPath();g.roundRect(p.x,p.y-3,p.w,p.h+6,6);g.clip();g.globalAlpha=.88;g.drawImage(tileSheet,variant*128,0,128,32,p.x,p.y-3,p.w,p.h+6);g.restore()}
   g.fillStyle=p.kind==='seal'?'#e6c88d':'#c0b58a';g.globalAlpha=.78;g.fillRect(p.x+5,top,p.w-10,3);g.globalAlpha=1;
   g.fillStyle='#203a31';g.fillRect(p.x+7,top+5,p.w-14,2);g.strokeStyle='#d5c28f';g.globalAlpha=.28;g.lineWidth=1;
   for(let x=p.x+22;x<p.x+p.w-10;x+=42){g.beginPath();g.moveTo(x,top+8);g.lineTo(x+5,Math.min(base-2,top+15));g.stroke()}
   for(let k=0;k<Math.floor(p.w/34);k++){const x=p.x+13+k*34+((Math.floor(p.x/17)+k*7)%9);g.fillStyle=k%3===0?'#e1c58a':'#9bb18a';g.globalAlpha=.12;g.fillRect(x,top+8+(k*11%Math.max(5,p.h-10)),2+(k%3),1)}
   g.globalAlpha=1;
   // Living top edge: moss tufts and coral buds along the landing face.
   for(let x=p.x+10;x<p.x+p.w-8;x+=26){const hsh=Math.abs(Math.sin(x*12.9898))*1;g.fillStyle=hsh>.72?'#ff9e7d':hsh>.45?'#7fc98a':'#a8d89a';g.globalAlpha=.85;g.beginPath();g.ellipse(x,top-1,5+hsh*4,3.4,0,Math.PI,0);g.fill();if(hsh>.8){g.fillStyle='#ffc4a3';g.beginPath();g.arc(x,top-4,2.2,0,7);g.fill()}}
   g.globalAlpha=.5;g.strokeStyle='#5f9e7a';g.lineWidth=2;for(let x=p.x+18;x<p.x+p.w-12;x+=54){g.beginPath();g.moveTo(x,base-2);g.quadraticCurveTo(x+4,base+9,x-2,base+15+((x*7)%9));g.stroke()}
   g.globalAlpha=1;
  }
  platformCache.push({x:start-pad,y:minY,canvas:surface});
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
function sfx(kind){if(muted)return;const presets={jump:[[390,.09,'triangle',.045],[590,.07,'sine',.022]],dash:[[125,.14,'sawtooth',.04],[260,.09,'triangle',.022]],pickup:[[760,.055,'sine',.03],[1120,.075,'sine',.018]],seed:[[520,.16,'triangle',.045],[780,.2,'sine',.032],[1040,.24,'sine',.02]],hurt:[[170,.2,'sawtooth',.05],[95,.24,'triangle',.04]],checkpoint:[[540,.22,'sine',.05],[810,.28,'sine',.035],[1080,.32,'triangle',.025]],gate:[[320,.32,'sine',.05],[640,.4,'sine',.035]]};for(const [f,d,w,v] of (presets[kind]||[]))tone(f,d,w,v)}
function burst(x,y,color,n=12,power=4){if(LOW_EFFECTS)n=Math.min(n,7);for(let i=0;i<n;i++){if(particles.length>=180)particles.shift();let a=Math.random()*Math.PI*2,s=(.5+Math.random())*power;particles.push({x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s,life:28+Math.random()*20,max:48,r:1.5+Math.random()*3,color})}}
function setCheckpoint(cp){if(cp.active)return;recordEvent('checkpoint',{x:cp.x,y:cp.y});checkpoints.forEach(c=>c.active=false);cp.active=true;player.spawnX=cp.x;player.spawnY=cp.y-player.h;cp.snapshot={shards:shards.map(o=>o.got),seeds:tideSeeds.map(o=>o.got),relics:relics.map(o=>o.got),runShards,runSeeds,gateUnlocked};persistSave();notify('ANCHOR STABILIZED // CHECKPOINT SAVED');sfx('checkpoint');burst(cp.x,cp.y-20,'#d6b477',28,5)}
if(!Number.isFinite(player.spawnX)){player.spawnX=100;player.spawnY=1498}camY=clamp(player.spawnY-VH*.55,0,WORLD_HEIGHT-VH);
function respawn(){recordEvent('death',{reason:'hazard-or-fall'});const cp=checkpoints.find(c=>c.active),snap=cp?.snapshot;if(snap){shards.forEach((o,i)=>o.got=!!snap.shards[i]);tideSeeds.forEach((o,i)=>o.got=!!snap.seeds[i]);relics.forEach((o,i)=>o.got=!!snap.relics[i]);runShards=snap.runShards;runSeeds=snap.runSeeds;gateUnlocked=!!snap.gateUnlocked;if(sealGate){const has=platforms.includes(sealGate);if(gateUnlocked&&has)platforms.splice(platforms.indexOf(sealGate),1);if(!gateUnlocked&&!has)platforms.push(sealGate);buildCollisionIndex();buildPlatformCache()}syncHud()}flowRings.forEach(r=>r.cooldown=0);player.x=player.spawnX;player.y=player.spawnY;player.vx=player.vy=0;lastVelocity={x:0,y:0};lastAcceleration={x:0,y:0};player.ground=false;player.platform=null;player.groundSurface=null;player.dropSurface=null;player.jumps=0;player.coyote=0;player.jumpBuffer=0;player.drop=0;player.dashFrames=0;player.dashCooldown=0;player.dashBuffer=0;player.dashReady=true;player.wasGround=false;player.landFrames=0;player.squash=0;player.prevX=player.x;player.prevY=player.y;player.invuln=70;player.trail=[];shake=9;burst(player.x+14,player.y+20,'#d98b77',20,5);notify('CURRENT LOST // RETURNING TO ANCHOR')}
function restart(){boundaryPhase='';boundaryFade=0;boundaryReason='';recordEvent('restart',{});clearInputs();delete saveData.checkpointIndex;delete saveData.checkpointState;runShards=0;runSeeds=0;gateUnlocked=false;if(sealGate&&!platforms.includes(sealGate)){platforms.push(sealGate);buildCollisionIndex();buildPlatformCache()}shards.forEach(s=>s.got=false);relics.forEach(r=>r.got=false);tideSeeds.forEach(s=>s.got=false);flowRings.forEach(r=>r.got=false);checkpoints.forEach((c,i)=>c.active=i===0);player.spawnX=100;player.spawnY=1498;player.x=100;player.y=1498;player.vx=player.vy=0;lastVelocity={x:0,y:0};lastAcceleration={x:0,y:0};player.jumps=0;player.ground=false;player.platform=null;player.groundSurface=null;player.dropSurface=null;player.coyote=0;player.jumpBuffer=0;player.drop=0;player.dashFrames=0;player.dashCooldown=0;player.dashBuffer=0;player.dashReady=true;player.face=1;player.wasGround=false;player.landFrames=0;player.squash=0;player.prevX=player.x;player.prevY=player.y;player.trail=[];player.invuln=0;shake=0;cam=0;camY=clamp(player.spawnY-VH*.55,0,WORLD_HEIGHT-VH);lastFrame=0;accumulator=0;persistSave();syncHud();notify('THE DRIFT // A FRESH DESCENT')}
function begin(){if(mode==='win')restart();mode='play';ui.veil.style.display='none';ui.pause.textContent='Ⅱ PAUSE';startAudio();tone(320,.35,'sine',.06);notify('LET THE CURRENT CARRY YOU')}
function showPanel(kind){ui.veil.style.display='grid';if(kind==='pause'){ui.title.textContent='THE WATER IS WAITING';ui.veil.querySelector('h1').innerHTML='PAU<em>SE</em>';ui.text.textContent='Take a breath. The world will hold its place until you are ready to move again.';ui.start.textContent='RETURN TO THE CURRENT';}else if(kind==='win'){ui.title.textContent='YOU FOUND THE FAR SHORE';ui.veil.querySelector('h1').innerHTML='DRIFT<em>ER</em>';ui.text.textContent='You crossed the open current. There are still quiet corners, hidden relics and better lines to find. The sea is not finished with you.';ui.start.textContent='BEGIN AGAIN';}else{ui.title.textContent='THE DRIFT // THE FIRST CURRENT';ui.veil.querySelector('h1').innerHTML='TIDE<em>BREAK</em>';ui.text.textContent='Something has gone quiet beneath the drowned world. Follow the current through broken places, find what the water has kept, and uncover the first fragments of a much older story.';ui.start.textContent='DIVE IN ↗'}}
function resetFrameClock(){lastFrame=0;accumulator=0}
function pause(){if(mode==='play'){mode='pause';showPanel('pause');ui.pause.textContent='▶ RESUME';clearInputs();resetFrameClock()}else if(mode==='pause'){mode='play';ui.veil.style.display='none';ui.pause.textContent='Ⅱ PAUSE';clearInputs();resetFrameClock()}}
function input(){
 const p=player,left=keys.ArrowLeft||keys.KeyA||joystickX<-.22,right=keys.ArrowRight||keys.KeyD||joystickX>.22,up=keys.ArrowUp||keys.KeyW||joystickY<-.38;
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
  p.squash=-.22;sfx('jump');burst(p.x+p.w/2,p.y+p.h,'#d6c08e',6,2)
 }
 if(tap.ShiftLeft||tap.ShiftRight)p.dashBuffer=8;else if(p.dashBuffer>0)p.dashBuffer--;
 if(p.dashBuffer>0&&p.dashReady&&p.dashCooldown<=0){
  p.dashFrames=8;p.dashCooldown=36;p.dashBuffer=0;
  if(up){p.vy=-14.5;p.vx*=.12}else{p.vx=(direction||p.face)*14.8;p.vy*=.12}
  p.dashReady=false;sfx('dash');burst(p.x+p.w/2,p.y+p.h/2,'#d6b477',13,5)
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
  if(p.invuln<=0&&sweptHazard(h)){recordEvent('hazard-hit',{hazardType:h.type,x:h.x,y:h.y});respawn();break}
 }
 if(!boundaryPhase&&(p.x < -25 || p.x+p.w > WORLD+25 || p.y < -25 || p.y+p.h > WORLD_HEIGHT+25)){
  boundaryReason=p.x < -25?'west':p.x+p.w>WORLD+25?'east':p.y < -25?'north':'south';
  boundaryPhase='in';boundaryFade=0;recordEvent('boundary-crossed',{edge:boundaryReason,marginWU:25});
 }
 if(p.invuln>0)p.invuln--;
 // Collectibles are close-range checked; cheap axis rejection precedes squared distance.
 const pcx=p.x+p.w*.5,pcy=p.y+p.h*.5;
 for(const item of shards)if(!item.got&&Math.abs(item.x-pcx)<27&&Math.abs(item.y-pcy)<27&&(item.x-pcx)**2+(item.y-pcy)**2<729){item.got=true;recordEvent('pickup',{kind:'shard',x:item.x,y:item.y});runShards++;sfx('pickup');burst(item.x,item.y,'#b8d6a0',7,2);syncHud()}
 for(const item of tideSeeds)if(!item.got&&Math.abs(item.x-pcx)<32&&Math.abs(item.y-pcy)<32&&(item.x-pcx)**2+(item.y-pcy)**2<1024){item.got=true;recordEvent('pickup',{kind:'tide-seed',x:item.x,y:item.y});runSeeds++;sfx('seed');burst(item.x,item.y,'#e6c88d',18,3);notify('TIDEGLASS SEED // '+runSeeds+'/'+SEEDS_REQUIRED);if(runSeeds>=SEEDS_REQUIRED&&!gateUnlocked){gateUnlocked=true;const i=platforms.indexOf(sealGate);if(i>=0)platforms.splice(i,1);buildCollisionIndex();buildPlatformCache();notify('THE ANCIENT SEAL HAS OPENED');tone(420,.35,'sine',.07);tone(630,.45,'triangle',.05)}syncHud()}
 for(const item of relics)if(!item.got&&Math.abs(item.x-pcx)<35&&Math.abs(item.y-pcy)<35&&(item.x-pcx)**2+(item.y-pcy)**2<1225){item.got=true;recordEvent('pickup',{kind:'relic',x:item.x,y:item.y});tone(920,.23,'sine',.07);tone(1380,.38,'triangle',.035);burst(item.x,item.y,'#f4d18d',34,6);notify('ANCIENT RELIC // FOUND');syncHud()}
 for(const ring of flowRings){const prevCx=(p.prevX??oldX)+p.w*.5,sideBefore=prevCx-ring.x,sideAfter=pcx-ring.x,crossed=sideBefore*sideAfter<=0&&Math.abs(pcx-prevCx)>2&&Math.abs(pcy-ring.y)<ring.r*1.25+24;if(ring.cooldown<=tick&&crossed){ring.cooldown=tick+360;p.dashCooldown=0;p.dashReady=true;p.vx=clamp(p.vx+p.face*3.2,-19,19);p.vy=Math.min(p.vy,-4.8);tone(520,.12,'sine',.06);tone(880,.2,'triangle',.04);burst(ring.x,ring.y,'#d6b477',24,5);notify('FLOW GATE // CURRENT RESTORED')}}
 for(const cp of checkpoints)if(!cp.active&&p.ground&&Math.abs(p.x+p.w*.5-cp.x)<58&&Math.abs(p.y+p.h-cp.y)<7)setCheckpoint(cp);
 if(gateUnlocked&&p.x>WORLD-210&&mode==='play'){mode='win';saveData.completedLevels=Array.from(new Set([...(Array.isArray(saveData.completedLevels)?saveData.completedLevels:[]),'01-01']));persistSave();refreshLevelStatus();showPanel('win');ui.pause.textContent='Ⅱ PAUSE';tone(520,.3);tone(780,.5);notify('THE FAR SHORE')}
}
function update(){
 tick++;if(mode!=='play')return;
 if(boundaryPhase){
  if(boundaryPhase==='in'){boundaryFade=Math.min(1,boundaryFade+.14);if(boundaryFade>=1){recordEvent('boundary-respawn',{edge:boundaryReason});clearInputs();respawn();boundaryPhase='out'}}
  else{boundaryFade=Math.max(0,boundaryFade-.12);if(boundaryFade<=0){boundaryFade=0;boundaryPhase='';boundaryReason=''}}
  return;
 }
 player.prevX=player.x;player.prevY=player.y;input();physics();
 lastAcceleration={x:player.vx-lastVelocity.x,y:player.vy-lastVelocity.y};lastVelocity={x:player.vx,y:player.vy};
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
function drawCell(sheet,index,cell,cols,cx,cy,w,h,flip=false){
 if(!sheet.complete||!sheet.naturalWidth)return false;
 const sx=(index%cols)*cell,sy=Math.floor(index/cols)*cell;
 ctx.save();ctx.translate(cx,cy);if(flip)ctx.scale(-1,1);
 ctx.drawImage(sheet,sx,sy,cell,cell,-w/2,-h/2,w,h);ctx.restore();return true;
}
function drawSky(){
 const g=ctx.createLinearGradient(0,0,0,VH);
 g.addColorStop(0,'#14505e');g.addColorStop(.3,'#1d6a6e');g.addColorStop(.62,'#2b7d6b');g.addColorStop(1,'#174a4a');
 ctx.fillStyle=g;ctx.fillRect(0,0,VW,VH);
 const sx=VW*.76-cam*.035,sy=115-camY*.08;
 const halo=ctx.createRadialGradient(sx,sy,8,sx,sy,310);
 halo.addColorStop(0,'#ffe4a866');halo.addColorStop(.24,'#e9b97732');halo.addColorStop(1,'#e9b97700');
 ctx.fillStyle=halo;ctx.fillRect(sx-320,sy-320,640,640);
 ctx.save();ctx.globalAlpha=.9;ctx.fillStyle='#f0c98d';ctx.shadowColor='#e7b879';ctx.shadowBlur=24;ctx.beginPath();ctx.arc(sx,sy,36,0,Math.PI*2);ctx.fill();ctx.restore();
 if(backgroundSheet.complete&&backgroundSheet.naturalWidth>0){const bw=backgroundSheet.naturalWidth,bh=backgroundSheet.naturalHeight,scale=VH*.42/bh,tw=bw*scale,off=-(cam*.06%tw);ctx.save();ctx.globalAlpha=.26;for(let x=off-tw;x<VW+tw;x+=tw)ctx.drawImage(backgroundSheet,x,VH*.08-camY*.04,tw,bh*scale);ctx.restore()}
 // Drifting plankton sparkles catch the light.
 ctx.save();for(let i=0;i<(LOW_EFFECTS?36:80);i++){const x=((i*331+tick*(.12+(i%5)*.05))%(VW+80))-40,y=(i*197%(VH-60))+30+Math.sin(tick*.02+i)*9;ctx.globalAlpha=.1+.16*Math.abs(Math.sin(tick*.03+i*1.7));ctx.fillStyle=i%4?'#cdeed6':'#ffe3a8';ctx.beginPath();ctx.arc(x,y,i%3?1.4:2.3,0,7);ctx.fill()}ctx.restore();
 // Broad, soft sunbeams and drifting caustic patches.
 ctx.save();ctx.globalCompositeOperation='screen';
 for(let i=0;i<7;i++){const x=120+i*220-cam*.045+Math.sin(tick*.003+i)*18;ctx.globalAlpha=.035+(i%3)*.009;ctx.fillStyle=i%2?'#f0d5a1':'#9ed2b2';ctx.beginPath();ctx.moveTo(x,-20);ctx.lineTo(x+36,-20);ctx.lineTo(x+245,VH);ctx.lineTo(x+40,VH);ctx.closePath();ctx.fill()}
 for(let i=0;i<9;i++){const x=(i*197+tick*.22)%1640-100;const y=130+(i%4)*132+Math.sin(tick*.008+i)*12;ctx.globalAlpha=.025;ctx.fillStyle='#f7e5bd';ctx.beginPath();ctx.ellipse(x,y,65+(i%3)*24,12,Math.sin(i)*.2,0,Math.PI*2);ctx.fill()}
 ctx.restore();
 // Layered distant reef silhouettes; each layer moves at a different parallax rate.
 const layers=[
  {base:330,amp:52,rate:.055,color:'#315c56',size:1},
  {base:470,amp:66,rate:.095,color:'#244943',size:1.2},
  {base:590,amp:48,rate:.15,color:'#1b3c38',size:1.45},
  {base:690,amp:34,rate:.21,color:'#142f2e',size:1.7}
 ];
 // Discrete distant reef outcrops leave open water visible between and beneath them.
 for(let li=0;li<layers.length;li++){
  const L=layers[li],shift=cam*L.rate;
  for(let i=0;i<34;i++){
   const wx=i*760+li*245+((i*37)%130),sx=wx-shift;
   if(sx<-180||sx>VW+180)continue;
   const y=L.base+Math.sin(i*1.73+li)*L.amp-camY*(.075+li*.025);
   const w=(90+(i%5)*28)*L.size,h=(38+(i%4)*16)*L.size;
   ctx.save();ctx.globalAlpha=.30-(li*.04);ctx.fillStyle=L.color;ctx.beginPath();
   ctx.moveTo(sx-w*.55,y+h*.25);ctx.quadraticCurveTo(sx-w*.4,y-h*.45,sx-w*.1,y-h*.5);
   ctx.quadraticCurveTo(sx+w*.15,y-h*.55,sx+w*.36,y-h*.32);ctx.quadraticCurveTo(sx+w*.58,y-h*.05,sx+w*.5,y+h*.3);
   ctx.quadraticCurveTo(sx+w*.2,y+h*.55,sx-w*.15,y+h*.5);ctx.quadraticCurveTo(sx-w*.5,y+h*.5,sx-w*.55,y+h*.25);ctx.closePath();ctx.fill();
   
   ctx.globalAlpha*=.45;ctx.strokeStyle='#a9c39a';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(sx-w*.2,y);ctx.lineTo(sx+w*.18,y+h*.15);ctx.stroke();
   ctx.restore();
  }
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
  ctx.save();ctx.globalAlpha=.78;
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
  if(floraSheet.complete&&floraSheet.naturalWidth>0){
   const sway=Math.sin(tick*.018+f.phase)*3,size=40+f.height*.42;
   drawCell(floraSheet,(f.kind+Math.floor(f.x/840))%8,96,4,f.x+sway,f.y-size/2+6,size,size,f.x%2<1);
   continue;
  }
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
  if(w.x+w.w<cam-60||w.x>cam+VW+60)continue;
  ctx.save();
  // Feathered organic volume: radial falloff clipped to a wobbling blob, no hard rectangle edges.
  const cx=w.x+w.w/2,cy=w.y+w.h/2;
  ctx.save();ctx.translate(cx,cy);ctx.scale(1,w.h/w.w);
  const wg=ctx.createRadialGradient(0,0,10,0,0,w.w*.58);
  wg.addColorStop(0,'rgba(150,232,210,.36)');wg.addColorStop(.5,'rgba(95,195,195,.20)');wg.addColorStop(.82,'rgba(70,160,175,.07)');wg.addColorStop(1,'rgba(70,160,175,0)');
  ctx.fillStyle=wg;ctx.beginPath();ctx.arc(0,0,w.w*.58,0,7);ctx.fill();ctx.restore();
  for(let row=0;row<7;row++){ctx.beginPath();for(let x=w.x-20;x<=w.x+w.w+20;x+=18){const y=w.y+18+row*(w.h-30)/6+Math.sin(x*.016+tick*.03+row*1.4)*6;x===w.x-20?ctx.moveTo(x,y):ctx.lineTo(x,y)}const bg=ctx.createLinearGradient(w.x,0,w.x+w.w,0);bg.addColorStop(0,'rgba(220,250,230,0)');bg.addColorStop(.3,row%2?'rgba(220,250,230,.22)':'rgba(255,236,190,.17)');bg.addColorStop(.7,row%2?'rgba(220,250,230,.22)':'rgba(255,236,190,.17)');bg.addColorStop(1,'rgba(220,250,230,0)');ctx.strokeStyle=bg;ctx.lineWidth=2.2;ctx.stroke()}
  for(let i=0;i<10;i++){const bx=w.x+((i*97+tick*(.4+(i%3)*.2))%(w.w)),by=w.y+w.h-((i*61+tick*(.5+(i%4)*.18))%(w.h));ctx.globalAlpha=.35;ctx.strokeStyle='#eafff2';ctx.lineWidth=1;ctx.beginPath();ctx.arc(bx,by,1.6+(i%3),0,7);ctx.stroke()}
  ctx.globalAlpha=1;
  // Shimmering surface line near the top of the pocket.
  ctx.strokeStyle='rgba(255,244,205,.55)';ctx.lineWidth=2.4;ctx.beginPath();for(let x=w.x+14;x<=w.x+w.w-14;x+=14){const y=w.y+10+Math.sin(x*.03+tick*.05)*3.4;x===w.x+14?ctx.moveTo(x,y):ctx.lineTo(x,y)}ctx.stroke();
  ctx.restore();
 }
 for(const f of currents){
  if(f.x+f.w<cam-60||f.x>cam+VW+60)continue;
  ctx.save();
  const dir=f.dx>=0?1:-1;
  // Feathered flowing ribbon bands with drifting chevrons showing push direction.
  for(let row=0;row<5;row++){
   const baseY=f.y+34+row*(f.h-60)/4;
   const grad=ctx.createLinearGradient(f.x,0,f.x+f.w,0);
   grad.addColorStop(0,'rgba(190,240,205,0)');grad.addColorStop(.25,'rgba(190,240,205,.13)');grad.addColorStop(.75,'rgba(255,232,180,.11)');grad.addColorStop(1,'rgba(190,240,205,0)');
   ctx.strokeStyle=grad;ctx.lineWidth=11-row;ctx.lineCap='round';ctx.beginPath();
   for(let x=f.x;x<=f.x+f.w;x+=22){const y=baseY+Math.sin(x*.011+tick*.028+f.phase+row)*15;x===f.x?ctx.moveTo(x,y):ctx.lineTo(x,y)}ctx.stroke();
   ctx.strokeStyle='rgba(240,255,235,.28)';ctx.lineWidth=1.8;ctx.beginPath();
   for(let x=f.x+10;x<=f.x+f.w-10;x+=22){const y=baseY+Math.sin(x*.011+tick*.028+f.phase+row)*15;x===f.x+10?ctx.moveTo(x,y):ctx.lineTo(x,y)}ctx.stroke();
   for(let k=0;k<3;k++){const t=((tick*.004*(dir>0?1:-1)+k/4+row*.13)%1+1)%1,px=f.x+30+t*(f.w-60),py=baseY+Math.sin(px*.011+tick*.028+f.phase+row)*15;
    ctx.strokeStyle='rgba(255,240,200,.30)';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(px-dir*7,py-6);ctx.lineTo(px+dir*5,py);ctx.lineTo(px-dir*7,py+6);ctx.stroke()}
  }
  ctx.restore();
 }
 // Cached stone/reef geometry.
 for(const chunk of platformCache)if(chunk.x+chunk.canvas.width>cam&&chunk.x<cam+VW&&chunk.y+chunk.canvas.height>camY&&chunk.y<camY+VH)ctx.drawImage(chunk.canvas,chunk.x,chunk.y);
 // Moving platforms read as little carved rafts.
 for(const m of moving){if(m.x+m.w<cam-80||m.x>cam+VW+80)continue;const mx=lerp(m.oldX,m.x,renderAlpha),my=lerp(m.oldY,m.y,renderAlpha);ctx.save();ctx.shadowColor='#d5b477';ctx.shadowBlur=LOW_EFFECTS?3:9;ctx.fillStyle='#6d8062';pathRound(mx,my,m.w,m.h,7);ctx.fill();ctx.shadowBlur=0;ctx.fillStyle='#d5c08c';ctx.fillRect(mx+8,my,m.w-16,3);ctx.fillStyle='#314d40';ctx.fillRect(mx+12,my+7,m.w-24,4);ctx.strokeStyle='#a6a17a';ctx.globalAlpha=.55;ctx.strokeRect(mx+3,my+3,m.w-6,m.h-6);ctx.restore()}
 // Springs: brass-and-shell launch pads.
 for(const p of springs){if(drawCell(collectibleSheet,p.pulse?8:7,96,3,p.x+p.w/2,p.y+p.h/2,58,58))continue;ctx.save();ctx.translate(p.x,p.y+(p.pulse?8:0));ctx.fillStyle='#5c7960';pathRound(0,5,p.w,p.h-5,7);ctx.fill();ctx.fillStyle='#d4ad70';pathRound(3,0,p.w-6,9,4);ctx.fill();ctx.strokeStyle='#f1d49a';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(8,5);ctx.quadraticCurveTo(p.w/2,-5,p.w-8,5);ctx.stroke();ctx.restore()}
 // Spikes and drone enemies use distinct, readable silhouettes.
 for(const h of hazards){
  if(h.x+h.w<cam-80||h.x>cam+VW+80)continue;
  if(hazardSheet.complete&&hazardSheet.naturalWidth>=256){
   const bob=h.type==='drone'?Math.sin(tick*.045+h.phase)*4:0,frame=h.type==='spike'?0:(h.variant||1);
   ctx.save();ctx.globalAlpha=.98;
   if(h.type==='spike')ctx.drawImage(hazardSheet,frame*64,0,64,96,h.x-5,h.y-7,h.w+10,h.h+10);
   else ctx.drawImage(hazardSheet,frame*64,0,64,96,h.x-5,h.y-17+bob,h.w+10,h.h+22);
   ctx.restore();
  }else if(h.type==='spike'){
   ctx.save();ctx.fillStyle='#bd7770';ctx.strokeStyle='#f0c6a0';ctx.lineWidth=1.2;
   for(let x=h.x;x<h.x+h.w;x+=17){ctx.beginPath();ctx.moveTo(x,h.y+h.h);ctx.lineTo(x+8.5,h.y);ctx.lineTo(x+17,h.y+h.h);ctx.closePath();ctx.fill();ctx.stroke()}ctx.restore();
  }else{
   ctx.save();const bob=Math.sin(tick*.045+h.phase)*4;ctx.translate(h.x,h.y+bob);ctx.fillStyle='#d4a17d';ctx.beginPath();ctx.ellipse(27,16,25,15,0,0,Math.PI*2);ctx.fill();ctx.fillStyle='#fff0c7';ctx.beginPath();ctx.arc(19,14,3,0,Math.PI*2);ctx.arc(35,14,3,0,Math.PI*2);ctx.fill();ctx.restore();
  }
 }
 // Checkpoint beacons resemble small tide lanterns.
 for(const cp of checkpoints){
  const beaconX=cp.visualX??cp.x;
  if(beaconX<cam-90||beaconX>cam+VW+90)continue;
  ctx.save();
  if(cp.active){const halo=ctx.createRadialGradient(beaconX,cp.y-74,4,beaconX,cp.y-74,86);halo.addColorStop(0,'rgba(255,214,140,.5)');halo.addColorStop(1,'rgba(255,214,140,0)');ctx.fillStyle=halo;ctx.fillRect(beaconX-90,cp.y-164,180,180)}
  // Carved post with curling bracket and caged tide lantern.
  ctx.strokeStyle=cp.active?'#8a6b45':'#55705f';ctx.lineWidth=5;ctx.lineCap='round';
  ctx.beginPath();ctx.moveTo(beaconX,cp.y);ctx.quadraticCurveTo(beaconX-3,cp.y-38,beaconX,cp.y-62);ctx.stroke();
  ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(beaconX,cp.y-62);ctx.quadraticCurveTo(beaconX+13,cp.y-70,beaconX+9,cp.y-82);ctx.stroke();
  ctx.fillStyle='#6d5638';ctx.beginPath();ctx.ellipse(beaconX,cp.y-2,15,4.5,0,0,7);ctx.fill();
  const flick=cp.active?1+Math.sin(tick*.11+beaconX)*.08:1;
  ctx.save();ctx.translate(beaconX,cp.y-74);ctx.scale(flick,flick);
  ctx.fillStyle=cp.active?'#ffd98f':'#7d9a84';ctx.shadowColor=cp.active?'#ffbe6e':'transparent';ctx.shadowBlur=cp.active?22:0;
  ctx.beginPath();ctx.moveTo(0,-13);ctx.quadraticCurveTo(10,-6,9,4);ctx.quadraticCurveTo(6,13,0,14);ctx.quadraticCurveTo(-6,13,-9,4);ctx.quadraticCurveTo(-10,-6,0,-13);ctx.fill();ctx.shadowBlur=0;
  ctx.strokeStyle=cp.active?'#a87f4a':'#4d6857';ctx.lineWidth=2;
  ctx.beginPath();ctx.moveTo(-9,-4);ctx.quadraticCurveTo(0,1,9,-4);ctx.moveTo(-8,6);ctx.quadraticCurveTo(0,10,8,6);ctx.moveTo(0,-13);ctx.lineTo(0,14);ctx.stroke();
  ctx.fillStyle=cp.active?'#fff6da':'#a9c2ab';ctx.beginPath();ctx.arc(-2.5,-4,2.6,0,7);ctx.fill();
  ctx.restore();
  // Orbiting motes around a lit anchor.
  if(cp.active)for(let i=0;i<5;i++){const a=tick*.03+i*1.26;ctx.fillStyle='rgba(255,226,160,.85)';ctx.beginPath();ctx.arc(beaconX+Math.cos(a)*24,cp.y-74+Math.sin(a)*13,2,0,7);ctx.fill()}
  ctx.restore();
 }
 // Tideglass Seeds: warm, petal-cut crystals with a clear collection silhouette.
 for(const s of tideSeeds)if(!s.got&&s.x>cam-30&&s.x<cam+VW+30){
  const y=s.y+Math.sin(tick*.045+s.phase)*7;
  if(!drawCell(collectibleSheet,1,96,3,s.x,y,52,52)){ctx.save();ctx.translate(s.x,y);ctx.fillStyle='#edc985';ctx.shadowColor='#f0c77f';ctx.shadowBlur=15;ctx.beginPath();ctx.moveTo(0,-15);ctx.lineTo(9,0);ctx.lineTo(0,14);ctx.lineTo(-9,0);ctx.closePath();ctx.fill();ctx.restore()}
 }
 for(const s of shards)if(!s.got&&s.x>cam-30&&s.x<cam+VW+30){const y=s.y+Math.sin(tick*.055+s.phase)*5;if(!drawCell(collectibleSheet,0,96,3,s.x,y,34,34)){ctx.save();ctx.translate(s.x,y);ctx.rotate(tick*.018);ctx.fillStyle='#8fe3d0';ctx.shadowColor='#8fe3d0';ctx.shadowBlur=9;ctx.beginPath();ctx.moveTo(0,-7);ctx.lineTo(5,0);ctx.lineTo(0,7);ctx.lineTo(-5,0);ctx.closePath();ctx.fill();ctx.restore()}}
 for(const ring of flowRings)if(!ring.got&&ring.x>cam-60&&ring.x<cam+VW+60){
  const pulse=1+Math.sin(tick*.06+ring.phase)*.08,charged=ring.cooldown<=0;
  ctx.save();ctx.globalAlpha=charged?1:.55;
  if(!drawCell(collectibleSheet,charged?5:6,96,3,ring.x,ring.y,86*pulse,86*pulse)){
   ctx.translate(ring.x,ring.y);ctx.scale(pulse,pulse);ctx.strokeStyle=charged?'#ffd98f':'#7d9a84';ctx.lineWidth=6;ctx.beginPath();ctx.ellipse(0,0,ring.r,ring.r*1.25,0,0,7);ctx.stroke();
  }
  ctx.restore();
  if(charged)for(let i=0;i<4;i++){const a=tick*.04+ring.phase+i*1.57;ctx.fillStyle='rgba(255,226,160,.9)';ctx.beginPath();ctx.arc(ring.x+Math.cos(a)*34,ring.y+Math.sin(a)*42,2.2,0,7);ctx.fill()}
 }
 for(const r of relics)if(!r.got&&r.x>cam-40&&r.x<cam+VW+40){
  const y=r.y+Math.sin(tick*.035+r.phase)*8;
  if(!drawCell(collectibleSheet,2,96,3,r.x,y,58,58)){ctx.save();ctx.translate(r.x,y);ctx.rotate(tick*.012);ctx.fillStyle='#ffd98f';ctx.shadowColor='#ffd98f';ctx.shadowBlur=16;ctx.beginPath();ctx.moveTo(0,-18);ctx.lineTo(7,-7);ctx.lineTo(17,0);ctx.lineTo(7,7);ctx.lineTo(0,18);ctx.lineTo(-7,7);ctx.lineTo(-17,0);ctx.lineTo(-7,-7);ctx.closePath();ctx.fill();ctx.restore()}
 }
 // The seal is a monumental carved arch; its collision barrier remains invisible to neither eye nor player.
 if(!gateUnlocked){const x=WORLD-220,gateTop=650,gateBottom=1230,gateHeight=gateBottom-gateTop;ctx.save();ctx.fillStyle='#31473c';ctx.fillRect(x,gateTop,18,gateHeight);ctx.fillRect(x+104,gateTop,18,gateHeight);ctx.fillRect(x,gateTop,122,18);ctx.strokeStyle='#d4b57b';ctx.lineWidth=3;ctx.strokeRect(x+8,gateTop+12,106,gateHeight-12);for(let k=0;k<3;k++){ctx.fillStyle='#b79c6e';ctx.fillRect(x+27+k*23,gateTop+30,5,gateHeight-30)}ctx.fillStyle='#e8cb8e';ctx.beginPath();ctx.arc(x+61,gateTop+90,19,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#f5e2b8';ctx.beginPath();ctx.arc(x+61,gateTop+90,29,0,Math.PI*2);ctx.stroke();ctx.restore()}
 // Far-shore landmark beyond the sealed passage.
 // Ambient life: fish schools and jellyfish drift through open water (deterministic, camera-culled).
 ctx.save();
 for(let i=0;i<26;i++){
  const speed=.22+(i%5)*.07,span=WORLD+600;
  const fx=((i*1733+tick*speed*(i%2?1:-1))%span+span)%span-300;
  if(fx<cam-90||fx>cam+VW+90)continue;
  const fy=240+((i*389)%(WORLD_HEIGHT-480))+Math.sin(tick*.03+i*2.1)*22,dir=i%2?1:-1,sc=.7+(i%4)*.22;
  if(ambientSheet.complete&&ambientSheet.naturalWidth>0){ctx.save();ctx.globalAlpha=.85;drawCell(ambientSheet,i%3,96,4,fx,fy,64*sc,64*sc,dir<0);ctx.restore();continue}
  ctx.save();ctx.translate(fx,fy);ctx.scale(dir*sc,sc);ctx.globalAlpha=.75;
  const cols=['#ffb37d','#8fe3d0','#ffd98a','#f49ac1','#9fd8ff'][i%5];
  ctx.fillStyle=cols;ctx.beginPath();ctx.ellipse(0,0,17,7.5,0,0,7);ctx.fill();
  ctx.beginPath();ctx.moveTo(-15,0);ctx.lineTo(-27,-8+Math.sin(tick*.25+i)*3);ctx.lineTo(-27,8-Math.sin(tick*.25+i)*3);ctx.closePath();ctx.fill();
  ctx.fillStyle='rgba(255,255,255,.55)';ctx.beginPath();ctx.ellipse(3,-2,9,3.4,-.2,0,7);ctx.fill();
  ctx.fillStyle='#173a3a';ctx.beginPath();ctx.arc(10,-1.6,1.9,0,7);ctx.fill();
  ctx.restore();
 }
 for(let i=0;i<9;i++){
  const jx=((i*2909+tick*.09)%(WORLD+400))-200;
  if(jx<cam-90||jx>cam+VW+90)continue;
  const jy=420+((i*557)%(WORLD_HEIGHT-900))+Math.sin(tick*.016+i*1.9)*34,pulse=1+Math.sin(tick*.05+i)*.09;
  if(ambientSheet.complete&&ambientSheet.naturalWidth>0){ctx.save();ctx.globalAlpha=.8;drawCell(ambientSheet,3+(i%2),96,4,jx,jy,72*pulse,72*(2-pulse));ctx.restore();continue}
  ctx.save();ctx.translate(jx,jy);ctx.scale(pulse,2-pulse);ctx.globalAlpha=.55;
  const jg=ctx.createRadialGradient(0,-6,2,0,0,30);jg.addColorStop(0,'rgba(255,214,235,.95)');jg.addColorStop(1,'rgba(190,150,255,.25)');
  ctx.fillStyle=jg;ctx.beginPath();ctx.arc(0,0,24,Math.PI,0);ctx.quadraticCurveTo(12,10,0,7);ctx.quadraticCurveTo(-12,10,-24,0);ctx.fill();
  ctx.strokeStyle='rgba(255,200,230,.65)';ctx.lineWidth=2.4;ctx.lineCap='round';
  for(let tI=-2;tI<=2;tI++){ctx.beginPath();ctx.moveTo(tI*8,7);ctx.quadraticCurveTo(tI*8+Math.sin(tick*.06+i+tI)*6,26,tI*8-Math.sin(tick*.05+tI)*5,44);ctx.stroke()}
  ctx.restore();
 }
 ctx.restore();
 // Foreground fronds frame the view (parallax silhouettes, kept at the edges).
 ctx.save();ctx.translate(cam,camY);
 for(const side of [0,1])for(let i=0;i<4;i++){
  const bx=side?VW-14-i*38:14+i*38,sway=Math.sin(tick*.014+i*1.6+side*3)*16;
  ctx.strokeStyle=i%2?'rgba(18,66,60,.34)':'rgba(26,84,72,.30)';ctx.lineWidth=9-i*1.4;ctx.lineCap='round';
  ctx.beginPath();ctx.moveTo(bx,VH+30);ctx.quadraticCurveTo(bx+(side?-1:1)*(30+i*9)+sway,VH*.62,bx+(side?-1:1)*(8+i*16)+sway*1.5,VH*(.34+i*.07));ctx.stroke();
  ctx.fillStyle='rgba(36,104,86,.30)';
  for(let leaf=0;leaf<4;leaf++){const t=.25+leaf*.19,lx=bx+(side?-1:1)*(26*t+i*7)+sway*t,ly=VH+30-(VH*.66)*t;ctx.save();ctx.translate(lx,ly);ctx.rotate((side?-1:1)*(.7-leaf*.12));ctx.beginPath();ctx.ellipse(17,0,19,6.5,0,0,7);ctx.fill();ctx.restore()}
 }
 ctx.restore();
 ctx.save();ctx.globalAlpha=.85;ctx.fillStyle='#d8c08c';ctx.beginPath();ctx.arc(WORLD-110,930+Math.sin(tick*.04)*6,15,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#e7d4a5';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(WORLD-110,945);ctx.lineTo(WORLD-110,1230);ctx.stroke();ctx.restore();
 ctx.restore();
}
function drawPlayer(){
 const p=player;ctx.save();ctx.translate(-cam,-camY);
 for(let i=p.trail.length-1;i>=0;i--){const tr=p.trail[i],a=Math.max(0,tr.life/13);ctx.globalAlpha=a*.22;ctx.fillStyle='#f2d49a';ctx.beginPath();ctx.ellipse(tr.x,tr.y,5+a*4,8+a*5,0,0,Math.PI*2);ctx.fill()}ctx.globalAlpha=1;
 if(p.invuln>0){ctx.save();ctx.globalAlpha=.22;ctx.strokeStyle='#f4d18d';ctx.lineWidth=2;ctx.beginPath();ctx.ellipse(p.x+p.w/2,p.y+p.h/2,24,31,0,0,Math.PI*2);ctx.stroke();ctx.restore()}
 const speed=Math.min(1,Math.abs(p.vx)/8),submerged=waterPockets.some(w=>p.x+p.w>w.x&&p.x<w.x+w.w&&p.y+p.h>w.y&&p.y<w.y+w.h);
 const state=p.dashFrames>0?'dash':submerged?'swim':p.wall&&!p.ground?'wall':!p.ground?(p.vy< -2?'rise':p.vy>2?'fall':'apex'):speed>.08?'run':'idle';
 const stride=Math.sin(tick*.24)*speed+(state==='idle'?Math.sin(tick*.055)*.12:0);
 if(spriteSheet.complete&&spriteSheet.naturalWidth>=768){
  let frame=0;
  if(state==='run')frame=2+(Math.floor(tick/7)%4);else if(state==='swim')frame=11;else if(state==='rise')frame=6;else if(state==='fall'||state==='wall')frame=7;else if(state==='dash')frame=8;else if(p.landFrames>0)frame=9;else if(state==='idle'&&tick%210>202)frame=1;
  ctx.save();ctx.translate(lerp(p.prevX??p.x,p.x,renderAlpha)+p.w/2,lerp(p.prevY??p.y,p.y,renderAlpha)+p.h/2);
  const bob=state==='idle'?Math.sin(tick*.045)*1.2:state==='run'?Math.abs(Math.sin(tick*.24))*1.2:0;
  ctx.translate(0,bob);ctx.scale(p.face,1);ctx.globalAlpha=p.invuln>0?.78:1;
  ctx.drawImage(spriteSheet,frame*64,0,64,64,-32,-32,64,64);ctx.restore();ctx.restore();return;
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
function drawParticles(){ctx.save();ctx.translate(-cam,-camY);for(const q of particles){ctx.globalAlpha=q.life/q.max;
 if(particleSheet.complete&&particleSheet.naturalWidth>0){const size=q.r*9;ctx.drawImage(particleSheet,(Math.abs(Math.floor(q.x+q.y))%3===0?1:4)*64,0,64,64,q.x-size/2,q.y-size/2,size,size)}
 else{ctx.fillStyle=q.color;ctx.beginPath();ctx.arc(q.x,q.y,q.r,0,7);ctx.fill()}}
 ctx.globalAlpha=1;ctx.restore()}
function render(){ctx.save();ctx.fillStyle='#14505e';ctx.fillRect(0,0,VW,VH);if(shake)ctx.translate(Math.sin(tick*.71)*shake,Math.cos(tick*.83)*shake);drawSky();drawWorld();drawParticles();drawPlayer();ctx.restore();if(boundaryFade>0){ctx.save();ctx.globalAlpha=boundaryFade;ctx.fillStyle='#000';ctx.fillRect(0,0,VW,VH);ctx.restore()}}
let lastRender=0,renderAlpha=0,lastRafAt=0;function frame(now){const rafDelta=lastRafAt?Math.max(0,now-lastRafAt):0;lastRafAt=now;if(rafDelta){performanceWindow.push(rafDelta);if(performanceWindow.length>180)performanceWindow.shift();if(rafDelta>80)recordEvent('frame-stall',{deltaMs:Math.round(rafDelta*10)/10})}if(!lastFrame)lastFrame=now;accumulator=Math.min(50,accumulator+Math.min(50,now-lastFrame));lastFrame=now;while(accumulator>=FIXED_STEP){update();for(const k in tap)tap[k]=false;accumulator-=FIXED_STEP}renderAlpha=accumulator/FIXED_STEP;if(now-lastRender>=16.5){const renderStart=performance.now();render();const renderCost=performance.now()-renderStart;renderCostWindow.push(renderCost);if(renderCostWindow.length>180)renderCostWindow.shift();lastRender=now}requestAnimationFrame(frame)}requestAnimationFrame(frame);
window.addEventListener('keydown',e=>{if(['ArrowLeft','ArrowRight','ArrowUp','Space','ShiftLeft','ShiftRight'].includes(e.code))e.preventDefault();if(e.repeat&&['Escape','KeyR','KeyM'].includes(e.code))return;if(!keys[e.code])tap[e.code]=true;keys[e.code]=true;if(e.code==='Escape')pause();if(e.code==='KeyR'&&mode==='play')restart();if(e.code==='KeyM')toggleAudio()});
window.addEventListener('keyup',e=>{keys[e.code]=false});
(()=>{const stick=$('joystick'),knob=$('joystickKnob');if(!stick||!knob)return;let pointer=null;const reset=()=>{pointer=null;joystickX=joystickY=0;knob.style.transform='translate(-50%,-50%)'};const move=e=>{if(pointer!==e.pointerId)return;const r=stick.querySelector('.joystick-ring').getBoundingClientRect(),cx=r.left+r.width/2,cy=r.top+r.height/2,dx=e.clientX-cx,dy=e.clientY-cy,max=r.width*.31,len=Math.hypot(dx,dy)||1,k=Math.min(1,max/len);joystickX=dx*k/max;joystickY=dy*k/max;knob.style.transform='translate(calc(-50% + '+(joystickX*max)+'px),calc(-50% + '+(joystickY*max)+'px))'};stick.addEventListener('pointerdown',e=>{if(mode!=='play')return;e.preventDefault();pointer=e.pointerId;stick.setPointerCapture(pointer);move(e)},{passive:false});stick.addEventListener('pointermove',move,{passive:false});['pointerup','pointercancel','lostpointercapture'].forEach(ev=>stick.addEventListener(ev,reset))})();
function clearInputs(){for(const k in keys)keys[k]=false;joystickX=joystickY=0;const knob=$('joystickKnob');if(knob)knob.style.transform='translate(-50%,-50%)';for(const b of document.querySelectorAll('[data-key]'))b.classList.remove('pressed')}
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

window.addEventListener('blur',()=>{clearInputs();if(mode==='play')pause();else resetFrameClock()});
document.addEventListener('visibilitychange',()=>{clearInputs();if(document.hidden&&mode==='play')pause();else resetFrameClock()});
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
const fullscreenButton=$('fullscreenBtn');fullscreenButton?.addEventListener('click',async()=>{try{if(!document.fullscreenElement)await document.documentElement.requestFullscreen?.();else await document.exitFullscreen?.()}catch(e){notify('FULLSCREEN IS NOT AVAILABLE IN THIS BROWSER')}});
const settingsPanel=document.getElementById('settingsPanel'),levelSelect=document.getElementById('levelSelect');
function refreshLevelStatus(){const status=document.getElementById('level01Status');if(status)status.textContent=(Array.isArray(saveData.completedLevels)&&saveData.completedLevels.includes('01-01')?'COMPLETED':'AVAILABLE')+' · 25,000 WU';}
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

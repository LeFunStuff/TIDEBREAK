import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const source=readFileSync(new URL('../js/game.js',import.meta.url),'utf8');
assert.match(source,/CAMPAIGN_LEVEL_LENGTH=25000,LEVEL_LENGTH=25000/);
assert.match(source,/WORLD=LEVEL_LENGTH,WORLD_HEIGHT=4800/);
assert.match(source,/function buildWorld\(\)/);
assert.match(source,/function validateWorldLayout\(quiet=false\)/);
assert.match(source,/TIDEBREAK_EDITOR=/,'Runtime must expose the Level Workshop editing API');
assert.match(source,/joystickX/,'Runtime must support analogue joystick movement');
assert.match(source,/hazard-atlas\.svg/,'Runtime must load the hazard atlas');
assert.match(source,/tide-spirit-sheet-v2/,'Runtime must load the updated character atlas');
assert.match(source,/local vertical span containing platforms/,'Platform caches must avoid full-height canvas allocation');
assert.match(source,/version:'0\.0\.3\.8'/,'Runtime build identity must match 0.0.3.8');
assert.match(source,/Discrete distant reef outcrops leave open water visible between and beneath them/,'Backdrop must not visually read as a continuous floor');
assert.match(source,/ring.cooldown=tick\+360/);
assert.match(source,/cp.snapshot=\{shards:/);
assert.match(source,/function respawn\(\)\{recordEvent\('death'/);

const names=['platforms','moving','springs','hazards','currents','waterPockets','shards','relics','flowRings','tideSeeds','checkpoints','particles','bubbles','decor','flora','ruins','zones'];
const world=Object.fromEntries(names.map(n=>[n,[]]));
let sealGate=null;
const platform=(x,y,w,h=22,kind='rock')=>world.platforms.push({x,y,w,h,kind});
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function extract(start,end){const a=source.indexOf(start),b=source.indexOf(end,a);assert.notEqual(a,-1);assert.notEqual(b,-1);return source.slice(a,b).trim()}
const build=new Function(...names,'WORLD','WORLD_HEIGHT','platform','clamp','sealGate','console',`return {buildWorld: function(){${extract('function buildWorld(){',String.fromCharCode(10)+'const EDIT_LAYOUT_KEY').replace(/^function buildWorld\(\)\{/,'').replace(/\}$/,'')}},validateWorldLayout:function(quiet=false){${extract('function validateWorldLayout(quiet=false){',String.fromCharCode(10)+'const placementReport').replace(/^function validateWorldLayout\(quiet=false\)\{/,'').replace(/\}$/,'')}}}`)(...names.map(n=>world[n]),25000,4800,platform,clamp,sealGate,console);
build.buildWorld();
const report=build.validateWorldLayout();
assert.equal(report.ok,true,report.issues.join(String.fromCharCode(10)));
assert.equal(world.platforms.some(p=>p.kind==='floor'),false,'Level must remain floorless');
const main=world.platforms.filter(p=>['rock','glass','float'].includes(p.kind)&&p.w>=400).sort((a,b)=>a.x-b.x);
assert.equal(main.length,30,'Critical route must contain 30 authored reef shelves');
assert.equal(main[0].x,0);
assert.equal(main.at(-1).x+main.at(-1).w,25000);
for(let i=1;i<main.length;i++)assert.ok(main[i].x-(main[i-1].x+main[i-1].w)<=460,'Critical route gap exceeds 460 WU');
for(let i=1;i<main.length;i++)assert.ok(Math.abs(main[i].y-main[i-1].y)<=420,'Critical route elevation change exceeds 420 WU');
assert.equal(world.checkpoints.length,7,'Checkpoint cadence must cover the full course');
for(const cp of world.checkpoints)assert.ok(main.some(p=>cp.x>=p.x&&cp.x<=p.x+p.w&&cp.y===p.y),'Checkpoint must sit on a route shelf');
assert.ok(world.moving.length>=10);
assert.ok(world.hazards.length>=20);
assert.ok(world.shards.length>=40);
assert.ok(world.relics.length>=5);
assert.ok(world.tideSeeds.length>=8);
assert.ok(world.flowRings.length>=8);
for(const item of [...world.shards,...world.relics,...world.tideSeeds])assert.ok(item.x>=0&&item.x<=25000&&item.y>=0&&item.y<=4800);
const pickups=[...world.shards,...world.relics,...world.tideSeeds];
for(const item of pickups){
 const box={x:item.x-7,y:item.y-9,w:14,h:18};
 for(const solid of world.platforms){
  const overlaps=box.x<solid.x+solid.w&&box.x+box.w>solid.x&&box.y<solid.y+solid.h&&box.y+box.h>solid.y;
  assert.equal(overlaps,false,'Collectible must not be embedded in solid geometry');
 }
 for(const hazard of world.hazards){
  const near=item.x+25>hazard.x&&item.x-25<hazard.x+hazard.w&&item.y+25>hazard.y&&item.y-25<hazard.y+hazard.h;
  assert.equal(near,false,'Collectible must have readable clearance from hazards');
 }
 for(const mover of world.moving){
  const left=mover.baseX-mover.ampX,right=mover.baseX+mover.ampX+mover.w;
  const top=mover.baseY-mover.ampY,bottom=mover.baseY+mover.ampY+mover.h;
  const overlaps=box.x<right&&box.x+box.w>left&&box.y<bottom&&box.y+box.h>top;
  assert.equal(overlaps,false,'Collectible must not occupy a moving-platform travel envelope');
 }
}
assert.ok(new Set(main.map(p=>p.y)).size>=20,'Critical route must use meaningful vertical elevation changes');
assert.ok(source.includes('checkpoints[0].snapshot='),'Opening checkpoint must snapshot the initial collectible state');
const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const css=readFileSync(new URL('../css/main.css',import.meta.url),'utf8');
assert.match(html,/orientationNotice/);
assert.match(html,/id="joystick"/);
assert.match(html,/id="fullscreenBtn"/);
assert.match(html,/jump-action/);
assert.match(html,/dash-action/);
assert.ok(css.includes('width:100vw;height:100vh;height:100dvh'));
assert.ok(css.includes('#world{position:absolute;inset:0;width:100%;height:100%;'));
assert.ok(source.includes('VW=VH*aspect'));
assert.ok(source.includes('sweptHazard(h)'),'Hazards must use swept collision, including dash movement');
console.log('TIDEBREAK 25,000 × 4,800 WU placement audit passed.',report);

const lab=readFileSync(new URL('../tools/dev-lab.html',import.meta.url),'utf8');
const labScript=lab.split('<script>').pop().split('</script>')[0];
new Function(labScript); // Parse the complete inline Lab controller before browser launch.
assert.match(lab,/TIDEBREAK_EDITOR/,'Development Lab must connect to the real runtime editor API');
assert.match(lab,/getLayout\(\)/,'Development Lab must read the runtime world arrays');
assert.match(lab,/applyLayout\(layout,false\)/,'Development Lab must apply edits to the runtime');
assert.match(lab,/function step\(s,action,world\)/,'Development Lab must include a deterministic physics sandbox');
assert.match(lab,/function dedupe\(arr,max\)/,'Development Lab must deduplicate route-search states');
assert.match(lab,/flowRings/,'Route search must model Flow Gate dash restoration');
assert.match(lab,/NOT A VERIFIED LANDING/,'Route search must distinguish candidate paths from verified routes');
assert.match(html,/tools\/dev-lab\.html/,'Game title screen must link to the Development Lab');

assert.ok(source.includes('player.dashReady=true;player.face=1;player.wasGround=false;player.landFrames=0;player.squash=0'),'Manual restart must clear stale movement and presentation state');
assert.ok(source.includes('player.dashCooldown=0;player.dashBuffer=0;player.dashReady=true;player.wasGround=false;player.landFrames=0'),'Respawn must restore dash and transient movement state');
assert.ok(source.includes("window.addEventListener('blur',()=>{clearInputs();if(mode==='play')pause()"),'Window focus loss must pause active play');
assert.ok(source.includes('function resetFrameClock(){lastFrame=0;accumulator=0}'),'Pause transitions must reset the fixed-step frame clock');
assert.ok(source.includes("joystickX=joystickY=0;const knob=$('joystickKnob')"),'Clearing inputs must also release the analogue joystick');
assert.ok(source.includes("e.repeat&&['Escape','KeyR','KeyM'].includes(e.code)"),'Toggle shortcuts must ignore key-repeat');
assert.ok(source.includes("matchMedia('(prefers-reduced-motion: reduce)').matches"),'Reduced-effects default must respect system reduced-motion preference');

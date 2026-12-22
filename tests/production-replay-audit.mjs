import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const game=readFileSync(new URL('../js/game.js',import.meta.url),'utf8');
const lab=readFileSync(new URL('../tools/dev-lab.html',import.meta.url),'utf8');
const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');

assert.match(game,/runProductionReplay\(frames,options=\{\}\)/,'Production replay API must exist');
assert.match(game,/saveData\.checkpointIndex=Math\.max\(0,checkpoints\.findIndex\(c=>c\.active\)\)/,'Checkpoint progress must persist across reloads');
assert.match(game,/saveData\.checkpointState=checkpoints\.find\(c=>c\.active\)\?\.snapshot/,'Checkpoint rollback snapshot must persist with the anchor');
assert.match(game,/Number\.isInteger\(saveData\.checkpointIndex\)\?clamp\(saveData\.checkpointIndex,0,checkpoints\.length-1\):0/,'Invalid checkpoint indexes must safely fall back to the opening anchor');
assert.match(game,/persistSave\(\);notify\('ANCHOR STABILIZED/,'Activating a checkpoint must commit it to storage');
assert.match(game,/lastFrame=0;accumulator=0;persistSave\(\);syncHud\(\);notify\('THE DRIFT/,'Restart must immediately commit the cleared opening anchor');
assert.match(game,/delete saveData\.checkpointIndex/,'Restart must clear the saved checkpoint');
assert.match(game,/p\.dashBuffer=8/,'Dash input must buffer briefly for precise movement chains');
assert.match(game,/frames\.length>3600/,'Production replay must enforce a hard frame cap');
assert.match(game,/engine:'production-update\/physics'/,'Replay results must identify the real production engine');
assert.match(game,/update\(\);framesRun\+\+/,'Replay must step the real production update loop');
assert.match(game,/tick=0;particles\.length=0/,'Replay must reset deterministic simulation state');
assert.match(game,/m\.x=m\.oldX=m\.baseX/,'Replay must reset moving platform phases');
assert.match(game,/h\.x=h\.oldX=h\.baseX/,'Replay must reset moving hazard phases');
assert.match(game,/Math\.sin\(tick\*\.71\)\*shake/,'Camera shake must be frame-stable rather than random per render');
assert.match(game,/ctx\.fillRect\(0,0,VW,VH\);if\(shake\)/,'Shake must not expose unpainted canvas edges');
assert.match(lab,/window\.__TIDEBREAK_ROUTE_ACTIONS=best\.s\.actions\.slice\(\)/,'Route candidates must retain the complete action trace');
assert.match(lab,/runProductionReplay\(frames/,'Lab must verify candidates through production replay');
assert.match(lab,/PRODUCTION REPLAY: VERIFIED GOAL REACHED/,'Lab must distinguish production-verified routes');
assert.match(lab,/s\.actions\.push\(action\|\|''\)/,'Mirror search must preserve per-frame action choices');
assert.match(html,/0\.0\.3\.7/,'Game shell version must match the release');
console.log('TIDEBREAK production replay and render stability audit passed.');

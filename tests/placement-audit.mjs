import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const source = readFileSync(new URL('../js/game.js', import.meta.url), 'utf8');
assert.match(source, /CAMPAIGN_LEVEL_LENGTH=25000,LEVEL_LENGTH=5000/);

const names = [
  'platforms','moving','springs','hazards','currents','waterPockets','shards',
  'relics','flowRings','tideSeeds','checkpoints','particles','bubbles','decor','flora','ruins','zones'
];
const world = Object.fromEntries(names.map(name => [name, []]));
const platform = (x, y, w, h = 22, kind = 'rock') => world.platforms.push({ x, y, w, h, kind });

function extract(startMarker, endMarker) {
  const start = source.indexOf(startMarker);
  const end = source.indexOf(endMarker, start);
  assert.notEqual(start, -1, `Missing source marker: ${startMarker}`);
  assert.notEqual(end, -1, `Missing source marker: ${endMarker}`);
  return source.slice(start, end).trim();
}

const buildSource = extract('function buildWorld(){', '\nbuildWorld();');
const validateSource = extract('function validateWorldLayout(){', '\nconst placementReport');
const buildWorld = new Function(...names, 'WORLD', 'platform', 'sealGate', `return (${buildSource});`)(
  ...names.map(name => world[name]), 5000, platform, null
);
buildWorld();

const validateWorldLayout = new Function(
  ...names, 'WORLD', 'console', `return (${validateSource});`
)(...names.map(name => world[name]), 5000, console);
const report = validateWorldLayout();

assert.equal(report.ok, true, report.issues.join('\n'));
assert.equal(report.counts.platforms, 22);
assert.equal(report.counts.movingPlatforms, 6);
assert.equal(report.counts.hazards, 15);
assert.equal(report.counts.shards, 54);
assert.equal(report.counts.relics, 4);
assert.equal(report.counts.tideSeeds, 12);
assert.equal(report.counts.flowGates, 4);
assert.equal(report.counts.checkpoints, 5);
assert.equal(world.flora.length, 28, 'Foreground kelp dressing must leave clear sightlines');
for(const item of [...world.shards,...world.relics,...world.tideSeeds]){
  const box={x:item.x-7,y:item.y-9,w:14,h:18};
  for(const solid of world.platforms){
    const overlaps=box.x<solid.x+solid.w&&box.x+box.w>solid.x&&box.y<solid.y+solid.h&&box.y+box.h>solid.y;
    assert.equal(overlaps,false,'Collectible must not be embedded in a solid platform');
  }
}
for(const item of [...world.shards,...world.relics,...world.tideSeeds]){
 const box={x:item.x-7,y:item.y-9,w:14,h:18};
 for(const solid of world.platforms){
  const overlaps=box.x<solid.x+solid.w&&box.x+box.w>solid.x&&box.y<solid.y+solid.h&&box.y+box.h>solid.y;
  assert.equal(overlaps,false,'Collectible must not be embedded in a solid platform');
 }
}

for(const item of [...world.shards,...world.relics,...world.tideSeeds]){
  for(const hazard of world.hazards){
    const near=item.x+25>hazard.x&&item.x-25<hazard.x+hazard.w&&item.y+25>hazard.y&&item.y-25<hazard.y+hazard.h;
    assert.equal(near,false,'Collectible must have readable clearance from hazards');
  }
  for(const mover of world.moving){
    const left=mover.baseX-mover.ampX,right=mover.baseX+mover.ampX+mover.w;
    const top=mover.baseY-mover.ampY,bottom=mover.baseY+mover.ampY+mover.h;
    const overlaps=item.x+7>left&&item.x-7<right&&item.y+9>top&&item.y-9<bottom;
    assert.equal(overlaps,false,'Collectible must not sit inside a moving-platform travel envelope');
  }
}
const floors = world.platforms.filter(p => p.kind === 'floor').sort((a, b) => a.x - b.x);
const gaps = floors.slice(1).map((floor, i) => floor.x - (floors[i].x + floors[i].w));
assert.ok(Math.max(...gaps) <= 110, 'Main route contains an oversized floor gap');
assert.equal(floors.at(-1).x + floors.at(-1).w, 5000, 'Floor route must reach the level boundary');

assert.ok(source.includes('VW=VH*aspect'), 'Camera must adapt horizontally while retaining fixed vertical span');
assert.ok(source.includes('VH=Math.round(Math.max(540,Math.min(810,screenHeight*1.36)))'), 'Short landscape devices must zoom into a smaller vertical world view');
assert.ok(source.includes('surface.height=WORLD_HEIGHT'), 'Platform cache must retain full world-height geometry when zoomed');
assert.ok(source.includes('GRAV=.48,MAX_FALL=12.5'), 'Movement tuning must use the revised gravity and fall cap');
assert.ok(source.includes('p.dashFrames=8;p.dashCooldown=36'), 'Dash duration and cooldown must use the revised tuning');
assert.ok(source.includes('spriteSheet.src=\'assets/tide-spirit-sheet.svg\''), 'Original player sprite sheet must be loaded');
assert.ok(source.includes('tileSheet.src=\'assets/reef-tiles.svg\''), 'Original platform tile atlas must be loaded');
assert.ok(source.includes('propSheet.src=\'assets/reef-props.svg\''), 'Original environmental prop atlas must be loaded');
assert.ok(source.includes('visualX:i===0?a.x+84:a.x'), 'Opening checkpoint beacon must not overlap the player spawn');
assert.ok(source.includes('p.dashReady&&p.dashCooldown<=0'), 'Dash must respect its charge state');
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const css = readFileSync(new URL('../css/main.css', import.meta.url), 'utf8');
assert.match(html, /orientationNotice/);
assert.ok(css.includes('width:100vw;height:100vh;height:100dvh'), 'Landscape frame must fill the viewport without letterbox bars');
assert.ok(css.includes('#world{position:absolute;inset:0;width:100%;height:100%;'), 'Canvas must occupy the full responsive playfield');
assert.ok(css.includes('grid-template-columns:minmax(150px,1fr) auto minmax(0,1.5fr)'), 'HUD must reserve independent brand, chapter and stats columns');
assert.ok(css.includes('orientation:landscape) and (max-height:430px)'), 'Short landscape phones must use the compact layout');
assert.ok(html.includes('viewport-fit=cover'), 'Viewport must use edge-to-edge safe areas');
const sprite = readFileSync(new URL('../assets/tide-spirit-sheet.svg', import.meta.url), 'utf8');
const tiles = readFileSync(new URL('../assets/reef-tiles.svg', import.meta.url), 'utf8');
const props = readFileSync(new URL('../assets/reef-props.svg', import.meta.url), 'utf8');
const environment = readFileSync(new URL('../assets/drift-environment-atlas.svg', import.meta.url), 'utf8');
assert.match(sprite, /width=\"704\" height=\"64\"/);
assert.equal(sprite.split('<g transform="translate(32 32) translate(').length - 1, 10, 'All animated poses must be positioned within their 64px frame');
assert.ok(!sprite.includes('<g translate('), 'SVG transform attributes must be valid');
assert.match(tiles, /width=\"512\" height=\"64\"/);
assert.match(props, /width=\"512\" height=\"160\"/);
assert.match(environment, /width=\"1024\" height=\"192\"/);
console.log('TIDEBREAK Level 01 placement and viewport audit passed.', report);

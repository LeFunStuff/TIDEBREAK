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
assert.equal(report.counts.platforms, 49);
assert.equal(report.counts.movingPlatforms, 6);
assert.equal(report.counts.hazards, 15);
assert.equal(report.counts.shards, 108);
assert.equal(report.counts.relics, 4);
assert.equal(report.counts.tideSeeds, 12);
assert.equal(world.platforms.filter(p => p.kind === 'reef').length, 20);
assert.equal(world.platforms.filter(p => p.kind === 'seal').length, 1);
const seedDistances = world.tideSeeds.map(seed => Math.min(...world.platforms.filter(p => p.kind !== 'seal').map(p => {
  const dx = Math.max(p.x - seed.x, 0, seed.x - (p.x + p.w));
  const dy = Math.max(p.y - seed.y, 0, seed.y - (p.y + p.h));
  return Math.hypot(dx, dy);
})));
assert.ok(Math.max(...seedDistances) <= 200, 'A Tideglass Seed is too far from authored traversal geometry');
const platformOverlaps = [];
for (let i = 0; i < world.platforms.length; i++) for (let j = i + 1; j < world.platforms.length; j++) {
  const a = world.platforms[i], b = world.platforms[j];
  if (a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y) platformOverlaps.push([a, b]);
}
assert.ok(platformOverlaps.every(([a, b]) => a.kind === 'seal' || b.kind === 'seal'), 'Unexpected platform overlap detected');
assert.equal(report.counts.flowGates, 4);
assert.equal(report.counts.checkpoints, 5);

const floors = world.platforms.filter(p => p.kind === 'floor').sort((a, b) => a.x - b.x);
const gaps = floors.slice(1).map((floor, i) => floor.x - (floors[i].x + floors[i].w));
assert.ok(Math.max(...gaps) <= 110, 'Main route contains an oversized floor gap');
assert.equal(floors.at(-1).x + floors.at(-1).w, 5000, 'Floor route must reach the level boundary');

console.log('TIDEBREAK Level 01 placement audit passed.', report);

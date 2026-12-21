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
assert.equal(report.counts.platforms, 29);
assert.equal(report.counts.movingPlatforms, 6);
assert.equal(report.counts.hazards, 15);
assert.equal(report.counts.shards, 108);
assert.equal(report.counts.relics, 4);
assert.equal(report.counts.tideSeeds, 12);
assert.equal(report.counts.flowGates, 4);
assert.equal(report.counts.checkpoints, 5);

const floors = world.platforms.filter(p => p.kind === 'floor').sort((a, b) => a.x - b.x);
const gaps = floors.slice(1).map((floor, i) => floor.x - (floors[i].x + floors[i].w));
assert.ok(Math.max(...gaps) <= 110, 'Main route contains an oversized floor gap');
assert.equal(floors.at(-1).x + floors.at(-1).w, 5000, 'Floor route must reach the level boundary');

assert.match(source, /VW=1440;VH=810/);
assert.ok(source.includes('p.dashReady&&p.dashCooldown<=0'), 'Dash must respect its charge state');
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const css = readFileSync(new URL('../css/main.css', import.meta.url), 'utf8');
assert.match(html, /orientationNotice/);
assert.ok(css.includes('aspect-ratio:16/9'), 'Game frame must preserve its reference aspect ratio');
console.log('TIDEBREAK Level 01 placement and viewport audit passed.', report);

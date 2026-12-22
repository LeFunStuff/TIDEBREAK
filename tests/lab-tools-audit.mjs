// Static audit for the 0.0.3.9 AI/Lab slice: the server tool allowlist and
// the Lab execute() allowlist must agree, versions must agree, bounds and
// auto-connect behaviour must be present, and no arbitrary-code escape
// hatches may appear in the bridge or Lab panel.
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = rel => fs.readFileSync(new URL(rel, import.meta.url), 'utf8');
const server = read('../tools/ai-bridge-server.mjs');
const lab = read('../tools/dev-lab-v38.js');
const labPage = read('../tools/dev-lab.html');
const docs = read('../docs/AI_BRIDGE.md');

for (const [label, text] of [['server', server], ['lab panel', lab], ['lab page', labPage], ['docs', docs]]) {
  assert.match(text, /0\.0\.3\.9/, label + ' must carry version 0.0.3.9');
  assert.doesNotMatch(text, /0\.0\.3\.8/, label + ' must not still claim 0.0.3.8');
}

// Server catalogue == Lab execute() cases (single source of truth, checked).
const serverTools = [...server.matchAll(/\{name: '([a-z_]+)', description:/g)].map(m => m[1]);
const labCases = [...lab.matchAll(/case '([a-z_]+)':/g)].map(m => m[1]);
assert.ok(serverTools.length >= 21, 'expected at least 21 bridge tools, got ' + serverTools.length);
assert.deepEqual([...labCases].sort(), [...serverTools].sort(),
  'Lab execute() allowlist must exactly match the server tool catalogue');
for (const name of ['teleport', 'get_progress', 'level_summary', 'step_frames', 'run_input_sequence',
  'screenshot_at', 'snapshot_state', 'restore_state', 'set_checkpoint', 'get_save_state']) {
  assert.ok(serverTools.includes(name), 'missing 0.0.3.9 tool ' + name);
  assert.match(docs, new RegExp('`' + name + '`'), 'docs must document ' + name);
}

// Bounds that must exist on both sides of the relay.
for (const [label, text] of [['server', server], ['lab panel', lab]]) {
  assert.match(text, /25000/, label + ' must bound x to the world width');
  assert.match(text, /4800/, label + ' must bound y to the world height');
  assert.match(text, /maxCheckpointIndex: 6/, label + ' must bound checkpoint indices to 0..6');
  assert.match(text, /600/, label + ' must bound step_frames to 600');
  assert.match(text, /10000/, label + ' must bound input sequences to 10s total');
}
assert.match(server, /MAX_SEQUENCE_STEPS = 64/);
assert.match(server, /additionalProperties: false/);
assert.match(server, /isLoopbackPeer/);
assert.match(server, /isLoopbackHost/);
assert.match(server, /127\.0\.0\.1/);

// Auto-connect contract: loopback probe on load, manual disconnect
// suppresses it, token never rendered.
assert.match(lab, /isLoopbackOrigin/);
assert.match(lab, /\/bridge\/config/);
assert.match(lab, /autoConnectSuppressed/);
assert.match(lab, /connectBridge\(false\)/, 'Lab must attempt auto-connect on load');
assert.match(lab, /RECONNECT LOCAL BRIDGE/);
assert.doesNotMatch(lab, /textContent\s*=.*bridgeToken/, 'bridge token must never be rendered into the UI');
assert.doesNotMatch(lab, /innerHTML[^;]*bridgeToken/, 'bridge token must never be rendered into the UI');

// Lab UI panels required by the slice.
for (const marker of ['data-teleport-cp', 'v38-step', 'v38-snapshot', 'v38-restore', 'v38-progress',
  'v38-summary', 'v38-event-type', 'v38-event-text', 'v38-perf-graph', 'drawSparkline']) {
  assert.ok(lab.includes(marker), 'Lab UI missing ' + marker);
}

// No arbitrary-code / shell escape hatches anywhere in the slice.
for (const [label, text] of [['server', server], ['lab panel', lab]]) {
  assert.doesNotMatch(text, /\beval\s*\(/, label + ' must not eval');
  assert.doesNotMatch(text, /new Function\s*\(/, label + ' must not build functions from strings');
  assert.doesNotMatch(text, /child_process|execSync|spawn\s*\(/, label + ' must not shell out');
}

console.log('TIDEBREAK 0.0.3.9 Lab tools audit passed: ' + serverTools.length + ' tools, allowlists in sync, bounds + auto-connect present.');

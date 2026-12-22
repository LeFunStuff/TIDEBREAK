import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import http from 'node:http';
import {setTimeout as delay} from 'node:timers/promises';

const port = 8766, origin = 'http://127.0.0.1:' + port;
const child = spawn(process.execPath, [new URL('../tools/ai-bridge-server.mjs', import.meta.url).pathname], {
  env: {...process.env, TIDEBREAK_PORT: String(port)},
  stdio: ['ignore', 'pipe', 'pipe'],
});
let stderr = '';
child.stderr.setEncoding('utf8');
child.stderr.on('data', chunk => stderr += chunk);

try {
  let config = null, lastError = null;
  for (let i = 0; i < 40; i++) {
    try {
      const response = await fetch(origin + '/bridge/config');
      if (response.ok) { config = await response.json(); break; }
    } catch (e) { lastError = e; }
    await delay(150);
  }
  assert.ok(config?.token, 'Local helper must start and publish an auth token: ' + (lastError?.message || stderr));
  assert.equal(config.version, '0.0.3.9');
  const headers = {'Content-Type': 'application/json', Authorization: 'Bearer ' + config.token};
  let rpcId = 0;
  const rpc = async (method, params) => {
    const response = await fetch(origin + '/mcp', {
      method: 'POST', headers,
      body: JSON.stringify({jsonrpc: '2.0', id: ++rpcId, method, params}),
    });
    assert.equal(response.status, 200, method + ' must answer HTTP 200');
    return response.json();
  };
  const callTool = (name, args) => rpc('tools/call', {name, arguments: args});

  const init = await rpc('initialize', {protocolVersion: '2024-11-05', capabilities: {}, clientInfo: {name: 'tidebreak-qa', version: '1.0'}});
  assert.equal(init.result.protocolVersion, '2024-11-05');
  assert.equal(init.result.serverInfo.version, '0.0.3.9');

  const list = await rpc('tools/list');
  const tools = list.result.tools, names = tools.map(t => t.name);
  for (const name of [
    'get_game_status', 'capture_screenshot', 'inspect_world_objects', 'get_boundary_analysis',
    'run_lab_analysis', 'read_event_log', 'get_performance_metrics', 'control_game', 'set_input',
    'release_inputs', 'production_replay',
    // 0.0.3.9 expansion
    'teleport', 'get_progress', 'level_summary', 'step_frames', 'run_input_sequence',
    'screenshot_at', 'snapshot_state', 'restore_state', 'set_checkpoint', 'get_save_state',
  ]) assert.ok(names.includes(name), 'MCP tool missing: ' + name);
  const schema = name => tools.find(t => t.name === name).inputSchema;
  assert.equal(schema('step_frames').properties.frames.maximum, 600);
  assert.equal(schema('teleport').properties.checkpointIndex.maximum, 6);
  assert.equal(schema('set_checkpoint').properties.index.maximum, 6);
  assert.equal(schema('run_input_sequence').properties.steps.maxItems, 64);
  assert.equal(schema('capture_screenshot').properties.includeHud.type, 'boolean');
  assert.deepEqual(schema('screenshot_at').required, ['x', 'y']);
  for (const tool of tools) assert.equal(tool.inputSchema.additionalProperties, false, tool.name + ' must forbid unknown arguments');

  // Unauthenticated MCP and DNS-rebinding Host headers are refused.
  const unauth = await fetch(origin + '/mcp', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: '{}'});
  assert.equal(unauth.status, 401, 'MCP without bearer token must be 401');
  const reboundStatus = await new Promise((resolve, reject) => {
    const req = http.request({host: '127.0.0.1', port, path: '/bridge/config', headers: {Host: 'evil.example'}}, res => { res.resume(); resolve(res.statusCode); });
    req.on('error', reject);
    req.end();
  });
  assert.equal(reboundStatus, 403, 'Non-loopback Host must be rejected on bridge routes');

  // Invalid arguments are rejected server-side (-32602) and never relayed.
  const invalid = [
    ['teleport', {}],
    ['teleport', {x: 10}],                                    // y missing
    ['teleport', {x: 10, y: 10, checkpointIndex: 2}],         // both forms
    ['teleport', {checkpointIndex: 7}],                       // out of 0..6
    ['teleport', {x: 25001, y: 0}],                           // outside world envelope
    ['teleport', {x: 0, y: -1}],
    ['step_frames', {frames: 0}],
    ['step_frames', {frames: 601}],
    ['step_frames', {frames: 10, inputs: {fly: true}}],       // unapproved input
    ['run_input_sequence', {steps: []}],
    ['run_input_sequence', {steps: Array.from({length: 65}, () => ({action: 'wait', durationMs: 50}))}],
    ['run_input_sequence', {steps: [{action: 'right', durationMs: 49}]}],
    ['run_input_sequence', {steps: Array.from({length: 6}, () => ({action: 'right', durationMs: 2000}))}], // 12s total
    ['run_input_sequence', {steps: [{action: 'eval', durationMs: 100}]}],
    ['screenshot_at', {x: 100}],                              // y missing
    ['restore_state', {snapshotId: '../etc/passwd'}],
    ['restore_state', {}],
    ['set_checkpoint', {index: -1}],
    ['get_progress', {verbose: true}],                        // unknown argument
    ['capture_screenshot', {includeHud: 'yes'}],
    ['production_replay', {frames: Array.from({length: 3601}, () => ({}))}],
    ['not_a_tool', {}],
  ];
  for (const [name, args] of invalid) {
    const response = await callTool(name, args);
    assert.equal(response.error?.code, -32602, name + ' ' + JSON.stringify(args).slice(0, 80) + ' must be rejected with -32602, got ' + JSON.stringify(response).slice(0, 200));
  }

  // Fake Lab tab: poll /bridge/next, answer /bridge/result. This exercises
  // the exact relay + normalized argument shapes the game handlers receive.
  const pollNext = async () => {
    const response = await fetch(origin + '/bridge/next?token=' + encodeURIComponent(config.token));
    assert.equal(response.status, 200);
    return (await response.json()).command;
  };
  assert.equal(await pollNext(), null, 'No command may be queued by rejected calls');
  const answerNext = async (expectedName, result) => {
    for (let i = 0; i < 40; i++) {
      const command = await pollNext();
      if (command) {
        assert.equal(command.name, expectedName);
        const posted = await fetch(origin + '/bridge/result', {
          method: 'POST',
          headers: {'Content-Type': 'application/json', 'X-TIDEBREAK-Token': config.token},
          body: JSON.stringify({id: command.id, result}),
        });
        assert.equal(posted.status, 200);
        return command;
      }
      await delay(50);
    }
    assert.fail('Bridge never relayed ' + expectedName);
  };

  let pendingCall = callTool('teleport', {checkpointIndex: 3});
  let command = await answerNext('teleport', {ok: true, data: {teleported: true, checkpointIndex: 3}});
  assert.deepEqual(command.args, {checkpointIndex: 3});
  assert.equal((await pendingCall).result.structuredContent.data.teleported, true);

  pendingCall = callTool('step_frames', {frames: 120, inputs: {right: true}});
  command = await answerNext('step_frames', {ok: true, data: {framesRun: 120}});
  assert.deepEqual(command.args, {frames: 120, inputs: {left: false, right: true, jump: false, up: false, dash: false}},
    'step_frames inputs must be normalized to all five flags');

  pendingCall = callTool('run_input_sequence', {steps: [{action: 'right', durationMs: 500}, {action: 'wait', durationMs: 100}]});
  command = await answerNext('run_input_sequence', {ok: true, data: {stepsRun: 2}});
  assert.deepEqual(command.args, {steps: [{action: 'right', durationMs: 500}, {action: 'wait', durationMs: 100}]});

  pendingCall = callTool('screenshot_at', {x: 1250, y: 1180});
  command = await answerNext('screenshot_at', {ok: true, data: 'data:image/png;base64,iVBORw0KGgo='});
  assert.deepEqual(command.args, {x: 1250, y: 1180, includeHud: false}, 'includeHud must default to false');
  let shot = await pendingCall;
  assert.equal(shot.result.content[0].type, 'image', 'screenshot_at must return MCP image content');
  assert.equal(shot.result.content[0].data, 'iVBORw0KGgo=');

  pendingCall = callTool('capture_screenshot', {includeHud: true});
  command = await answerNext('capture_screenshot', {ok: true, data: 'data:image/png;base64,iVBORw0KGgo='});
  assert.deepEqual(command.args, {includeHud: true});
  shot = await pendingCall;
  assert.equal(shot.result.content[0].type, 'image');

  pendingCall = callTool('snapshot_state', {});
  command = await answerNext('snapshot_state', {ok: true, data: {snapshotId: 'snap-1'}});
  assert.deepEqual(command.args, {});
  assert.equal((await pendingCall).result.structuredContent.data.snapshotId, 'snap-1');

  pendingCall = callTool('restore_state', {snapshotId: 'snap-1'});
  command = await answerNext('restore_state', {ok: true, data: {restored: true}});
  assert.deepEqual(command.args, {snapshotId: 'snap-1'});
  await pendingCall;

  for (const [name, args] of [['get_progress', {}], ['level_summary', {}], ['get_save_state', {}], ['set_checkpoint', {index: 6}]]) {
    pendingCall = callTool(name, args);
    command = await answerNext(name, {ok: true, data: {ok: true}});
    assert.deepEqual(command.args, args);
    await pendingCall;
  }

  const page = await fetch(origin + '/tools/dev-lab.html');
  assert.equal(page.status, 200, 'Local helper must serve the Development Lab');
  const pageText = await page.text();
  assert.match(pageText, /dev-lab-v38\.js/);
  assert.match(pageText, /0\.0\.3\.9/);
  const labScript = await (await fetch(origin + '/tools/dev-lab-v38.js')).text();
  assert.match(labScript, /auto-connect/i, 'Lab must auto-connect when served by the helper');
  assert.match(labScript, /0\.0\.3\.9/);
  console.log('TIDEBREAK 0.0.3.9 local MCP HTTP transport, tool catalogue, argument bounds, relay shapes and Lab server passed.');
} finally {
  child.kill('SIGINT');
  await Promise.race([new Promise(resolve => child.once('exit', resolve)), delay(1500)]);
}

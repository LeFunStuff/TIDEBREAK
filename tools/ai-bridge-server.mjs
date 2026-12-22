#!/usr/bin/env node
// TIDEBREAK 0.0.3.9 — local AI Lab bridge.
//
// Security model (unchanged in spirit, tightened in 0.0.3.9):
//   * binds to 127.0.0.1 only; non-loopback peers and non-loopback Host
//     headers (DNS-rebinding) are rejected on every bridge/MCP route;
//   * MCP HTTP requires the per-process bearer token printed at startup;
//     the token is only ever handed to the loopback Lab page via
//     GET /bridge/config, exactly as before;
//   * tools are an explicit allowlist — no arbitrary JavaScript,
//     filesystem, shell, device or browser-wide control;
//   * every tool call's arguments are validated and bounded here, on the
//     server, before anything is relayed to the Lab tab, and the Lab tab
//     re-validates before touching the game runtime.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {randomBytes} from 'node:crypto';
import readline from 'node:readline';

const VERSION = '0.0.3.9';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const port = Number(process.env.TIDEBREAK_PORT || 8765);
const host = '127.0.0.1';
const token = randomBytes(24).toString('hex');

// World envelope (Level 01): 25,000 x 4,800 WU, checkpoints 0..6.
const WORLD = {width: 25000, height: 4800, maxCheckpointIndex: 6};
const ACTIONS = ['left', 'right', 'jump', 'up', 'dash'];
const SEQUENCE_ACTIONS = [...ACTIONS, 'wait'];
const MAX_SEQUENCE_STEPS = 64;
const MAX_SEQUENCE_TOTAL_MS = 10000;
const MAX_PENDING = 32;

const coordX = {type: 'number', minimum: 0, maximum: WORLD.width};
const coordY = {type: 'number', minimum: 0, maximum: WORLD.height};
const checkpointIndex = {type: 'integer', minimum: 0, maximum: WORLD.maxCheckpointIndex};
const noArgs = {type: 'object', properties: {}, additionalProperties: false};
const inputFlags = {
  type: 'object',
  properties: Object.fromEntries(ACTIONS.map(a => [a, {type: 'boolean'}])),
  additionalProperties: false,
};

const tools = [
  {name: 'get_game_status', description: 'Read live player state, movement resources, checkpoint, physics and boundary state.', inputSchema: noArgs},
  {name: 'inspect_world_objects', description: 'Inspect every authored gameplay object with type, coordinates, size, rotation and scalar properties.', inputSchema: noArgs},
  {name: 'get_boundary_analysis', description: 'Read the conservative world boundary, moving-platform sweep extents and explicitly provisional route-link analysis.', inputSchema: noArgs},
  {name: 'run_lab_analysis', description: 'Run the Development Lab route solver or boundary analysis. Route results are candidates until production replay confirms them.', inputSchema: {type: 'object', properties: {kind: {type: 'string', enum: ['route', 'boundary']}, startX: coordX, startY: coordY, goalX: coordX, goalY: coordY, frames: {type: 'integer', minimum: 30, maximum: 900}}, required: ['kind'], additionalProperties: false}},
  {name: 'read_event_log', description: 'Read recent collision, death, pickup, checkpoint, restart, frame-stall and runtime-error events.', inputSchema: noArgs},
  {name: 'get_performance_metrics', description: 'Read measured FPS and average/worst animation-frame intervals from the game tab.', inputSchema: noArgs},
  {name: 'capture_screenshot', description: 'Capture the current gameplay canvas as a PNG image for visual diagnostics. includeHud composites the HUD overlay when the runtime supports it.', inputSchema: {type: 'object', properties: {includeHud: {type: 'boolean'}}, additionalProperties: false}},
  {name: 'control_game', description: 'Start, pause or reset the game.', inputSchema: {type: 'object', properties: {action: {type: 'string', enum: ['start', 'pause', 'reset']}}, required: ['action'], additionalProperties: false}},
  {name: 'set_input', description: 'Press or release one approved movement input. Presses are automatically released after at most 2 seconds.', inputSchema: {type: 'object', properties: {action: {type: 'string', enum: ACTIONS}, pressed: {type: 'boolean'}, durationMs: {type: 'integer', minimum: 50, maximum: 2000}}, required: ['action', 'pressed'], additionalProperties: false}},
  {name: 'release_inputs', description: 'Release every AI-controlled movement input immediately.', inputSchema: noArgs},
  {name: 'production_replay', description: 'Run a bounded frame trace through the actual production update/physics loop. Maximum 3,600 frames.', inputSchema: {type: 'object', properties: {frames: {type: 'array', minItems: 1, maxItems: 3600, items: inputFlags}, sampleEvery: {type: 'integer', minimum: 1, maximum: 120}, goal: {type: 'object', properties: {x: coordX, y: coordY, tolerance: {type: 'number', minimum: 0, maximum: 1000}}, required: ['x', 'y'], additionalProperties: false}}, required: ['frames'], additionalProperties: false}},
  // --- 0.0.3.9 AI/Lab expansion ---
  {name: 'teleport', description: 'Teleport the player to world coordinates {x, y} (WU, inside the 25,000 x 4,800 envelope) or to an authored checkpoint {checkpointIndex: 0..6}. Exactly one form must be given.', inputSchema: {type: 'object', properties: {x: coordX, y: coordY, checkpointIndex}, additionalProperties: false}},
  {name: 'get_progress', description: 'Read run progress: shards/seeds/relics collected vs totals, gate state, active checkpoint, zone and completion fraction.', inputSchema: noArgs},
  {name: 'level_summary', description: 'Read a compact level summary: world size, object counts by type, checkpoint positions, collectible totals and boundary status.', inputSchema: noArgs},
  {name: 'step_frames', description: 'Advance the live simulation by a bounded number of production frames (1..600), optionally holding movement inputs for the whole step.', inputSchema: {type: 'object', properties: {frames: {type: 'integer', minimum: 1, maximum: 600}, inputs: inputFlags}, required: ['frames'], additionalProperties: false}},
  {name: 'run_input_sequence', description: 'Run a bounded timed input sequence against the live game: up to 64 steps of {action, durationMs 50..2000}, total at most 10,000 ms. action may be left/right/jump/up/dash/wait.', inputSchema: {type: 'object', properties: {steps: {type: 'array', minItems: 1, maxItems: MAX_SEQUENCE_STEPS, items: {type: 'object', properties: {action: {type: 'string', enum: SEQUENCE_ACTIONS}, durationMs: {type: 'integer', minimum: 50, maximum: 2000}}, required: ['action', 'durationMs'], additionalProperties: false}}}, required: ['steps'], additionalProperties: false}},
  {name: 'screenshot_at', description: 'Capture a PNG screenshot with the camera centred on world coordinates {x, y} (WU), without permanently moving the player. includeHud composites the HUD overlay when supported.', inputSchema: {type: 'object', properties: {x: coordX, y: coordY, includeHud: {type: 'boolean'}}, required: ['x', 'y'], additionalProperties: false}},
  {name: 'snapshot_state', description: 'Snapshot the full live game state in the Lab tab and return an opaque snapshotId for restore_state. Snapshots are in-memory only and bounded.', inputSchema: noArgs},
  {name: 'restore_state', description: 'Restore a state previously captured with snapshot_state, by snapshotId.', inputSchema: {type: 'object', properties: {snapshotId: {type: 'string', minLength: 1, maxLength: 64, pattern: '^[A-Za-z0-9_-]+$'}}, required: ['snapshotId'], additionalProperties: false}},
  {name: 'set_checkpoint', description: 'Make checkpoint index (0..6) the active respawn checkpoint, as if the player had stabilised that anchor.', inputSchema: {type: 'object', properties: {index: checkpointIndex}, required: ['index'], additionalProperties: false}},
  {name: 'get_save_state', description: 'Read the persisted save state (best, checkpoint index/state, settings) without modifying it.', inputSchema: noArgs},
];
const toolNames = new Set(tools.map(t => t.name));
// Tools that legitimately take longer than the default relay timeout.
const toolTimeoutMs = {run_input_sequence: 20000, step_frames: 20000, screenshot_at: 20000, production_replay: 20000, run_lab_analysis: 20000};

class InvalidArgs extends Error {}
function fail(message) { throw new InvalidArgs(message); }
function isPlainObject(v) { return v !== null && typeof v === 'object' && !Array.isArray(v); }
function checkKeys(args, allowed) {
  for (const key of Object.keys(args)) if (!allowed.includes(key)) fail('Unexpected argument: ' + key);
}
function checkCoord(value, label, max) {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > max) {
    fail(label + ' must be a finite number between 0 and ' + max);
  }
  return value;
}
function checkInt(value, label, min, max) {
  if (!Number.isInteger(value) || value < min || value > max) fail(label + ' must be an integer between ' + min + ' and ' + max);
  return value;
}
function checkBool(value, label) {
  if (typeof value !== 'boolean') fail(label + ' must be a boolean');
  return value;
}
function normalizeInputs(inputs) {
  const out = Object.fromEntries(ACTIONS.map(a => [a, false]));
  if (inputs === undefined) return out;
  if (!isPlainObject(inputs)) fail('inputs must be an object of boolean movement flags');
  checkKeys(inputs, ACTIONS);
  for (const action of ACTIONS) if (inputs[action] !== undefined) out[action] = checkBool(inputs[action], 'inputs.' + action);
  return out;
}

// Validate + normalize arguments. Returns the exact argument object relayed
// to the Lab tab (defaults filled), or throws InvalidArgs. This is the
// protocol contract the game-side handlers implement; see docs/AI_BRIDGE.md.
function validateArgs(name, rawArgs) {
  const args = rawArgs === undefined ? {} : rawArgs;
  if (!isPlainObject(args)) fail('arguments must be an object');
  switch (name) {
    case 'get_game_status':
    case 'inspect_world_objects':
    case 'get_boundary_analysis':
    case 'read_event_log':
    case 'get_performance_metrics':
    case 'release_inputs':
    case 'get_progress':
    case 'level_summary':
    case 'snapshot_state':
    case 'get_save_state':
      checkKeys(args, []);
      return {};
    case 'capture_screenshot':
      checkKeys(args, ['includeHud']);
      return {includeHud: args.includeHud === undefined ? false : checkBool(args.includeHud, 'includeHud')};
    case 'control_game':
      checkKeys(args, ['action']);
      if (!['start', 'pause', 'reset'].includes(args.action)) fail('action must be start, pause or reset');
      return {action: args.action};
    case 'set_input': {
      checkKeys(args, ['action', 'pressed', 'durationMs']);
      if (!ACTIONS.includes(args.action)) fail('action must be one of ' + ACTIONS.join(', '));
      checkBool(args.pressed, 'pressed');
      const out = {action: args.action, pressed: args.pressed};
      if (args.durationMs !== undefined) out.durationMs = checkInt(args.durationMs, 'durationMs', 50, 2000);
      return out;
    }
    case 'run_lab_analysis': {
      checkKeys(args, ['kind', 'startX', 'startY', 'goalX', 'goalY', 'frames']);
      if (!['route', 'boundary'].includes(args.kind)) fail('kind must be route or boundary');
      const out = {kind: args.kind};
      if (args.startX !== undefined) out.startX = checkCoord(args.startX, 'startX', WORLD.width);
      if (args.startY !== undefined) out.startY = checkCoord(args.startY, 'startY', WORLD.height);
      if (args.goalX !== undefined) out.goalX = checkCoord(args.goalX, 'goalX', WORLD.width);
      if (args.goalY !== undefined) out.goalY = checkCoord(args.goalY, 'goalY', WORLD.height);
      if (args.frames !== undefined) out.frames = checkInt(args.frames, 'frames', 30, 900);
      return out;
    }
    case 'production_replay': {
      checkKeys(args, ['frames', 'sampleEvery', 'goal']);
      if (!Array.isArray(args.frames) || args.frames.length < 1 || args.frames.length > 3600) {
        fail('frames must be an array of 1..3600 frame objects');
      }
      const out = {frames: args.frames.map((frame, i) => {
        if (!isPlainObject(frame)) fail('frames[' + i + '] must be an object of boolean movement flags');
        try { return normalizeInputs(frame); } catch (e) { fail('frames[' + i + ']: ' + e.message); }
      })};
      if (args.sampleEvery !== undefined) out.sampleEvery = checkInt(args.sampleEvery, 'sampleEvery', 1, 120);
      if (args.goal !== undefined) {
        if (!isPlainObject(args.goal)) fail('goal must be an object {x, y, tolerance?}');
        checkKeys(args.goal, ['x', 'y', 'tolerance']);
        out.goal = {x: checkCoord(args.goal.x, 'goal.x', WORLD.width), y: checkCoord(args.goal.y, 'goal.y', WORLD.height)};
        if (args.goal.tolerance !== undefined) {
          if (typeof args.goal.tolerance !== 'number' || !Number.isFinite(args.goal.tolerance) || args.goal.tolerance < 0 || args.goal.tolerance > 1000) {
            fail('goal.tolerance must be a finite number between 0 and 1000');
          }
          out.goal.tolerance = args.goal.tolerance;
        }
      }
      return out;
    }
    case 'teleport': {
      checkKeys(args, ['x', 'y', 'checkpointIndex']);
      const hasCheckpoint = args.checkpointIndex !== undefined;
      const hasX = args.x !== undefined, hasY = args.y !== undefined;
      if (hasCheckpoint && (hasX || hasY)) fail('teleport takes either {x, y} or {checkpointIndex}, not both');
      if (hasCheckpoint) return {checkpointIndex: checkInt(args.checkpointIndex, 'checkpointIndex', 0, WORLD.maxCheckpointIndex)};
      if (!hasX || !hasY) fail('teleport requires either {x, y} or {checkpointIndex}');
      return {x: checkCoord(args.x, 'x', WORLD.width), y: checkCoord(args.y, 'y', WORLD.height)};
    }
    case 'step_frames':
      checkKeys(args, ['frames', 'inputs']);
      return {frames: checkInt(args.frames, 'frames', 1, 600), inputs: normalizeInputs(args.inputs)};
    case 'run_input_sequence': {
      checkKeys(args, ['steps']);
      if (!Array.isArray(args.steps) || args.steps.length < 1 || args.steps.length > MAX_SEQUENCE_STEPS) {
        fail('steps must be an array of 1..' + MAX_SEQUENCE_STEPS + ' steps');
      }
      let total = 0;
      const steps = args.steps.map((step, i) => {
        if (!isPlainObject(step)) fail('steps[' + i + '] must be an object {action, durationMs}');
        checkKeys(step, ['action', 'durationMs']);
        if (!SEQUENCE_ACTIONS.includes(step.action)) fail('steps[' + i + '].action must be one of ' + SEQUENCE_ACTIONS.join(', '));
        const durationMs = checkInt(step.durationMs, 'steps[' + i + '].durationMs', 50, 2000);
        total += durationMs;
        return {action: step.action, durationMs};
      });
      if (total > MAX_SEQUENCE_TOTAL_MS) fail('steps total durationMs must be at most ' + MAX_SEQUENCE_TOTAL_MS + ' (got ' + total + ')');
      return {steps};
    }
    case 'screenshot_at':
      checkKeys(args, ['x', 'y', 'includeHud']);
      return {
        x: checkCoord(args.x, 'x', WORLD.width),
        y: checkCoord(args.y, 'y', WORLD.height),
        includeHud: args.includeHud === undefined ? false : checkBool(args.includeHud, 'includeHud'),
      };
    case 'restore_state':
      checkKeys(args, ['snapshotId']);
      if (typeof args.snapshotId !== 'string' || !/^[A-Za-z0-9_-]{1,64}$/.test(args.snapshotId)) {
        fail('snapshotId must be a 1..64 character string of letters, digits, _ or -');
      }
      return {snapshotId: args.snapshotId};
    case 'set_checkpoint':
      checkKeys(args, ['index']);
      return {index: checkInt(args.index, 'index', 0, WORLD.maxCheckpointIndex)};
    default:
      fail('Tool not allowed');
  }
}

const queue = [], pending = new Map();
let nextId = 1, browserSeen = 0;

function json(res, status, obj) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'Access-Control-Allow-Origin': 'http://127.0.0.1:' + port,
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-TIDEBREAK-Token',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  });
  res.end(JSON.stringify(obj));
}
function isLoopbackPeer(req) {
  const addr = req.socket?.remoteAddress || '';
  return addr === '127.0.0.1' || addr === '::1' || addr === '::ffff:127.0.0.1';
}
function isLoopbackHost(req) {
  const header = String(req.headers.host || '').toLowerCase();
  return header === '127.0.0.1:' + port || header === 'localhost:' + port || header === '[::1]:' + port
    || header === '127.0.0.1' || header === 'localhost' || header === '[::1]';
}
async function readBody(req, maxBytes) {
  let body = '', size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > maxBytes) throw new Error('request body too large');
    body += chunk;
  }
  return body;
}
function enqueue(name, args) {
  if (!browserSeen || Date.now() - browserSeen > 15000) {
    throw new Error('No TIDEBREAK Lab tab is connected. Open http://127.0.0.1:' + port + '/tools/dev-lab.html?bridge=1');
  }
  if (pending.size >= MAX_PENDING) throw new Error('Too many bridge commands are already pending');
  const id = String(nextId++);
  const timeoutMs = toolTimeoutMs[name] || 12000;
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      pending.delete(id);
      reject(new Error('Browser did not answer the command within ' + Math.round(timeoutMs / 1000) + ' seconds'));
    }, timeoutMs);
    pending.set(id, {resolve: value => { clearTimeout(timer); resolve(value); }, reject});
    queue.push({id, name, args});
  });
}

async function rpc(message) {
  const id = message.id;
  if (message.method === 'initialize') {
    return {jsonrpc: '2.0', id, result: {protocolVersion: '2024-11-05', capabilities: {tools: {}}, serverInfo: {name: 'tidebreak-local-lab', version: VERSION}}};
  }
  if (message.method === 'ping') return {jsonrpc: '2.0', id, result: {}};
  if (message.method === 'tools/list') return {jsonrpc: '2.0', id, result: {tools}};
  if (message.method === 'tools/call') {
    const name = message.params?.name;
    if (!toolNames.has(name)) return {jsonrpc: '2.0', id, error: {code: -32602, message: 'Tool not allowed'}};
    let args;
    try {
      args = validateArgs(name, message.params?.arguments);
    } catch (e) {
      return {jsonrpc: '2.0', id, error: {code: -32602, message: 'Invalid arguments for ' + name + ': ' + e.message}};
    }
    try {
      const result = await enqueue(name, args);
      const failed = result?.ok === false;
      if ((name === 'capture_screenshot' || name === 'screenshot_at') && !failed && typeof result?.data === 'string') {
        const data = result.data.replace(/^data:image\/png;base64,/, '');
        return {jsonrpc: '2.0', id, result: {content: [{type: 'image', data, mimeType: 'image/png'}], structuredContent: {captured: true, mimeType: 'image/png', tool: name, args}, isError: false}};
      }
      return {jsonrpc: '2.0', id, result: {content: [{type: 'text', text: JSON.stringify(result)}], structuredContent: result, isError: failed}};
    } catch (e) {
      return {jsonrpc: '2.0', id, result: {content: [{type: 'text', text: e.message}], isError: true}};
    }
  }
  if (message.method?.startsWith('notifications/')) return null;
  return {jsonrpc: '2.0', id, error: {code: -32601, message: 'Method not found'}};
}

const server = http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': 'http://127.0.0.1:' + port,
      'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-TIDEBREAK-Token',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    });
    return res.end();
  }
  const url = new URL(req.url, 'http://' + host + ':' + port);
  const bridgeRoute = url.pathname.startsWith('/bridge/') || url.pathname === '/mcp';
  if (bridgeRoute && (!isLoopbackPeer(req) || !isLoopbackHost(req))) return json(res, 403, {error: 'forbidden: loopback only'});
  if (url.pathname === '/bridge/config' && req.method === 'GET') {
    // Existing behaviour, loopback-only: the Lab page needs the
    // token to poll for commands. It is never rendered into the page UI.
    return json(res, 200, {token, endpoint: 'http://' + host + ':' + port + '/mcp', transport: 'streamable-http', version: VERSION});
  }
  if (url.pathname === '/bridge/next' && req.method === 'GET') {
    if (url.searchParams.get('token') !== token) return json(res, 403, {error: 'forbidden'});
    browserSeen = Date.now();
    return json(res, 200, {command: queue.shift() || null});
  }
  if (url.pathname === '/bridge/result' && req.method === 'POST') {
    if (req.headers['x-tidebreak-token'] !== token) return json(res, 403, {error: 'forbidden'});
    try {
      const packet = JSON.parse(await readBody(req, 16 * 1024 * 1024));
      const p = pending.get(String(packet.id));
      if (p) { pending.delete(String(packet.id)); p.resolve(packet.result); }
      return json(res, 200, {ok: true});
    } catch { return json(res, 400, {error: 'invalid result'}); }
  }
  if (url.pathname === '/mcp' && req.method === 'POST') {
    const bearer = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
    if (bearer !== token) return json(res, 401, {error: 'unauthorized'});
    try {
      const msg = JSON.parse(await readBody(req, 4 * 1024 * 1024));
      const response = await rpc(msg);
      if (response) return json(res, 200, response);
      res.writeHead(202);
      return res.end();
    } catch (e) { return json(res, 400, {error: e.message}); }
  }
  let pathname;
  try { pathname = decodeURIComponent(url.pathname); } catch { return json(res, 400, {error: 'bad path'}); }
  const target = path.resolve(root, '.' + pathname);
  if (target !== root && !target.startsWith(root + path.sep)) return json(res, 403, {error: 'forbidden'});
  fs.stat(target, (err, stat) => {
    if (err || !stat.isFile()) return json(res, 404, {error: 'not found'});
    const ext = path.extname(target);
    const types = {'.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.json': 'application/json'};
    res.writeHead(200, {'Content-Type': types[ext] || 'application/octet-stream', 'Cache-Control': 'no-store'});
    fs.createReadStream(target).pipe(res);
  });
});
server.listen(port, host, () => {
  console.error('TIDEBREAK ' + VERSION + ' local Lab: http://' + host + ':' + port + '/tools/dev-lab.html?bridge=1');
  console.error('Authenticated MCP HTTP endpoint: http://' + host + ':' + port + '/mcp');
  console.error('Bearer token: ' + token);
  console.error('This helper binds to loopback only. Browser control requires the local Lab tab to remain open; the Lab auto-connects when served by this helper.');
});
const rl = readline.createInterface({input: process.stdin, crlfDelay: Infinity});
rl.on('line', async line => {
  try {
    const message = JSON.parse(line), response = await rpc(message);
    if (response) process.stdout.write(JSON.stringify(response) + '\n');
  } catch (e) {
    process.stdout.write(JSON.stringify({jsonrpc: '2.0', id: null, error: {code: -32700, message: e.message}}) + '\n');
  }
});
process.on('SIGINT', () => { server.close(() => process.exit(0)); });

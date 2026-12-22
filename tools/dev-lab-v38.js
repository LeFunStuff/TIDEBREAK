(() => { 'use strict';
// TIDEBREAK Development Lab panel — 0.0.3.9 AI/Lab expansion.
// (Filename kept as dev-lab-v38.js so existing links/bookmarks keep working.)
//
// Bridge behaviour: when this page is served by the local helper
// (node tools/ai-bridge-server.mjs) on a loopback origin, the panel
// auto-connects on load by probing GET /bridge/config. The token from
// that response is held in memory only and never rendered into the UI.
// Manual DISCONNECT suppresses auto-reconnect until RECONNECT is pressed.
// Served any other way (file://, static host) it stays disconnected and
// says so. No arbitrary JavaScript is ever executed from bridge commands:
// execute() below is a fixed allowlist mirroring the server tool list.
const VERSION = '0.0.3.9';
const WORLD = {width: 25000, height: 4800, maxCheckpointIndex: 6};
const ACTIONS = ['left', 'right', 'jump', 'up', 'dash'];
const $ = id => document.getElementById(id);
const api = () => { try { return $('runtime')?.contentWindow?.TIDEBREAK_EDITOR || null; } catch (_) { return null; } };
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const pretty = value => JSON.stringify(value, null, 2);

const style = document.createElement('style');
style.textContent = `
#v38-panel{position:fixed;z-index:20;left:14px;right:auto;bottom:48px;width:min(380px,calc(100vw - 28px));max-height:66vh;display:flex;flex-direction:column;background:#091d1f;border:1px solid #78948a;border-radius:8px;box-shadow:0 12px 36px #0009;color:#f1e6cf;font:11px system-ui}
#v38-panel header{display:flex;align-items:center;gap:6px;justify-content:space-between;padding:9px 11px;background:#173638;border-bottom:1px solid #46635e}
#v38-panel header strong{font:600 12px Georgia;color:#e8c88e}
#v38-tabs{display:flex;gap:4px;padding:7px;border-bottom:1px solid #34544e;flex-wrap:wrap}
#v38-tabs button{padding:6px 8px;font-size:9px}
#v38-body{padding:10px;overflow:auto;min-height:120px}
#v38-body pre{white-space:pre-wrap;overflow-wrap:anywhere;background:#061517;border:1px solid #294843;padding:8px;border-radius:4px;color:#bcd0c1;font:10px/1.5 ui-monospace,monospace;max-height:32vh;overflow:auto}
#v38-body select,#v38-body input[type=number],#v38-body input[type=text],#v38-body textarea{margin:4px 0 8px;padding:7px;background:#061517;color:#f1e6cf;border:1px solid #55736c;border-radius:3px;font:11px monospace}
#v38-body select{width:100%}
#v38-body textarea{width:100%;min-height:56px}
#v38-body .v38-row{display:flex;gap:6px;flex-wrap:wrap;margin:7px 0;align-items:center}
#v38-body .v38-note{color:#a9b9ac;line-height:1.45}
#v38-body .v38-field{display:flex;flex-direction:column;gap:2px;color:#a9b9ac;font:9px monospace}
#v38-body .v38-field input{width:96px;margin:0}
#v38-body h3{font:600 11px Georgia;color:#e8c88e;margin:12px 0 4px}
#v38-body canvas.v38-graph{width:100%;height:auto;background:#061517;border:1px solid #34544e;border-radius:4px}
#v38-body img.v38-shot{width:100%;height:auto;border:1px solid #34544e;border-radius:4px}
#v38-panel .v38-close{padding:4px 8px}
#v38-panel .v38-status{color:#8bc9c0;font:9px monospace}
#v38-bridge-badge{font:9px monospace;color:#a9b9ac}
#v38-bridge-badge.on{color:#8fc99a}
@media(max-width:700px){#v38-panel{left:6px;right:auto;bottom:42px;width:calc(100vw - 12px);max-height:56vh}}
#v38-panel.collapsed{width:150px;max-height:42px;overflow:hidden}#v38-panel.collapsed header{padding:5px 7px}#v38-panel.collapsed header strong,#v38-panel.collapsed .v38-status,#v38-panel.collapsed #v38-tabs,#v38-panel.collapsed #v38-body{display:none}
`;
document.head.append(style);
const panel = document.createElement('section');
panel.id = 'v38-panel';
panel.innerHTML = '<header><strong>TIDEBREAK LAB · ' + VERSION + '</strong><span class="v38-status" id="v38-status">RUNTIME WAITING</span><span id="v38-bridge-badge" title="AI bridge state">BRIDGE ○</span><button class="v38-close" id="v38-toggle">LAB +</button><button class="v38-close" id="v38-close">×</button></header>'
  + '<nav id="v38-tabs"><button data-view="live" class="active">LIVE</button><button data-view="tools">TOOLS</button><button data-view="objects">OBJECTS</button><button data-view="bounds">BOUNDARIES</button><button data-view="events">EVENTS</button><button data-view="ai">AI BRIDGE</button></nav><div id="v38-body"></div>';
document.body.append(panel);
panel.classList.add('collapsed');

let view = 'live';
let bridgeToken = '', bridgeActive = false, pollTimer = 0, pollFailures = 0;
let bridgeState = 'idle'; // idle | connecting | connected | interrupted | disconnected | unavailable
let bridgeMessage = 'Not connected yet.';
let autoConnectSuppressed = false; // set by manual disconnect; cleared by manual reconnect
const perfHistory = []; // {fps, frameMs} sampled while LIVE is open, for the sparkline
const snapshotIds = []; // ids returned by snapshot_state this session
let eventTypeFilter = 'all', eventTextFilter = '';
const body = $('v38-body'), status = $('v38-status');

function show(viewName) {
  view = viewName;
  document.querySelectorAll('#v38-tabs button').forEach(b => b.classList.toggle('active', b.dataset.view === view));
  refresh();
}
document.querySelectorAll('#v38-tabs button').forEach(b => b.addEventListener('click', () => show(b.dataset.view)));
$('v38-toggle').onclick = () => { panel.classList.toggle('collapsed'); $('v38-toggle').textContent = panel.classList.contains('collapsed') ? 'LAB +' : 'MINIMIZE'; };
$('v38-close').onclick = () => { disconnectBridge('Panel closed · bridge disconnected, inputs released.'); panel.remove(); };

function isLoopbackOrigin() {
  return location.protocol === 'http:' && ['127.0.0.1', 'localhost', '[::1]', '::1'].includes(location.hostname);
}
function updateBridgeUi() {
  const badge = $('v38-bridge-badge');
  if (badge) {
    badge.textContent = bridgeState === 'connected' ? 'BRIDGE ●' : bridgeState === 'connecting' ? 'BRIDGE …' : 'BRIDGE ○';
    badge.classList.toggle('on', bridgeState === 'connected');
    badge.title = 'AI bridge: ' + bridgeState + ' — ' + bridgeMessage;
  }
  const el = $('v38-bridge-status');
  if (el) el.textContent = bridgeMessage;
}
function setBridge(state, message) { bridgeState = state; bridgeMessage = message; updateBridgeUi(); }

async function connectBridge(manual) {
  if (manual) autoConnectSuppressed = false;
  if (!isLoopbackOrigin()) {
    setBridge('unavailable', 'Bridge unavailable: this Lab is not served from a loopback origin. Launch: node tools/ai-bridge-server.mjs, then open http://127.0.0.1:8765/tools/dev-lab.html');
    return false;
  }
  setBridge('connecting', 'Connecting to local bridge helper…');
  try {
    const r = await fetch('/bridge/config', {cache: 'no-store'});
    if (!r.ok) throw new Error('helper answered HTTP ' + r.status);
    const c = await r.json();
    if (!c.token) throw new Error('helper config carried no token');
    bridgeToken = c.token;
    bridgeActive = true;
    pollFailures = 0;
    setBridge('connected', 'Connected to ' + c.endpoint + ' · auto-connected on load · waiting for MCP commands. DISCONNECT stops polling until you reconnect.');
    pollBridge();
    return true;
  } catch (e) {
    bridgeActive = false;
    bridgeToken = '';
    setBridge('unavailable', 'BRIDGE UNAVAILABLE · ' + e.message + '\nLaunch: node tools/ai-bridge-server.mjs, then reload this page (it auto-connects) or press RECONNECT.');
    return false;
  }
}
function disconnectBridge(message) {
  bridgeActive = false;
  autoConnectSuppressed = true;
  clearTimeout(pollTimer);
  bridgeToken = '';
  try { api()?.releaseLabInputs(); } catch (_) {}
  setBridge('disconnected', message || 'Disconnected manually · all movement inputs released. Auto-connect is suppressed until you press RECONNECT.');
}
async function pollBridge() {
  if (!bridgeActive) return;
  let delay = 100;
  try {
    const r = await fetch('/bridge/next?token=' + encodeURIComponent(bridgeToken), {cache: 'no-store'});
    if (!r.ok) throw new Error('Bridge poll rejected (HTTP ' + r.status + ')');
    const packet = await r.json();
    pollFailures = 0;
    if (bridgeState !== 'connected') setBridge('connected', 'Connected to local bridge · waiting for MCP commands.');
    if (packet.command) {
      let result;
      try { result = {ok: true, data: await execute(packet.command)}; }
      catch (e) { result = {ok: false, error: e.message}; }
      await fetch('/bridge/result', {
        method: 'POST',
        headers: {'Content-Type': 'application/json', 'X-TIDEBREAK-Token': bridgeToken},
        body: JSON.stringify({id: packet.command.id, result}),
      });
    }
  } catch (e) {
    pollFailures++;
    delay = Math.min(100 * 2 ** pollFailures, 2000);
    if (bridgeActive) setBridge('interrupted', 'Bridge interrupted · ' + e.message + ' · retrying (manual DISCONNECT stops this).');
  }
  if (bridgeActive) pollTimer = setTimeout(pollBridge, delay);
}

function download(name, data) {
  const u = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], {type: 'application/json'}));
  const a = document.createElement('a');
  a.href = u; a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(u), 1000);
}

// --- 0.0.3.9 tool execution -------------------------------------------------
// Argument shapes are validated/bounded by the server and re-checked here.
// Game-side handlers (parent implements on TIDEBREAK_EDITOR):
//   teleportPlayer({x,y}|{checkpointIndex}), getProgress(), getLevelSummary(),
//   stepFrames({frames,inputs}), runInputSequence({steps}),
//   screenshotAt({x,y,includeHud}), captureFrame({includeHud}),
//   snapshotState(), restoreState({snapshotId}), setCheckpointIndex({index}),
//   getSaveState().
// get_progress / level_summary / get_save_state fall back to Lab-derived
// data (marked source:'lab-derived-fallback') until the game handlers land;
// the rest throw a clear "requires game-side handler" error instead of
// silently doing nothing.
function requireHandler(a, method, tool) {
  if (typeof a[method] !== 'function') throw new Error(tool + ' requires the 0.0.3.9 game-side handler TIDEBREAK_EDITOR.' + method + '(), which this runtime does not expose yet');
  return a[method].bind(a);
}
function checkCoord(value, label, max) {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > max) throw new Error(label + ' must be a finite number between 0 and ' + max);
  return value;
}
function checkCheckpoint(value, label) {
  if (!Number.isInteger(value) || value < 0 || value > WORLD.maxCheckpointIndex) throw new Error(label + ' must be an integer 0..' + WORLD.maxCheckpointIndex);
  return value;
}
function normalizeShot(result) {
  if (typeof result === 'string') return result;
  const data = result?.dataUrl || result?.data || result?.image;
  if (typeof data === 'string') return data;
  throw new Error('Screenshot handler returned no PNG data URL');
}
function derivedProgress(a) {
  const s = a.getRuntimeState();
  const objects = a.getWorldObjects?.() || [];
  const count = type => objects.filter(o => o.type === type);
  const got = type => count(type).filter(o => o.properties?.got).length;
  const shardsTotal = count('shards').length, seedsTotal = count('tideSeeds').length, relicsTotal = count('relics').length;
  return {
    source: 'lab-derived-fallback',
    mode: s.mode, tick: s.tick, zone: s.zone,
    checkpoint: s.checkpoint,
    shards: {collected: s.progress?.shards ?? got('shards'), total: shardsTotal},
    seeds: {collected: s.progress?.seeds ?? got('tideSeeds'), total: seedsTotal},
    relics: {collected: got('relics'), total: relicsTotal},
    gateUnlocked: !!s.progress?.gateUnlocked,
    playerX: s.player?.x, worldWidth: WORLD.width,
    completionFraction: WORLD.width ? Math.max(0, Math.min(1, (s.player?.x || 0) / WORLD.width)) : 0,
  };
}
function derivedLevelSummary(a) {
  const layout = a.getLayout();
  const objects = a.getWorldObjects?.() || [];
  const counts = {};
  for (const o of objects) counts[o.type] = (counts[o.type] || 0) + 1;
  return {
    source: 'lab-derived-fallback',
    version: layout.version, world: layout.world,
    objectCounts: counts,
    checkpoints: (layout.checkpoints || []).map((c, index) => ({index, x: c.x, y: c.y})),
    collectibles: {shards: counts.shards || 0, tideSeeds: counts.tideSeeds || 0, relics: counts.relics || 0, flowRings: counts.flowRings || 0},
    boundary: a.getBoundaryAnalysis?.()?.boundary || null,
  };
}

async function execute(c) {
  const a = api();
  if (!a) throw new Error('Runtime unavailable');
  const x = c.args || {};
  switch (c.name) {
    case 'get_game_status': return {state: a.getRuntimeState(), performance: a.getPerformance()};
    case 'inspect_world_objects': return a.getWorldObjects();
    case 'get_boundary_analysis': return a.getBoundaryAnalysis();
    case 'run_lab_analysis': {
      if (x.kind === 'boundary') return a.getBoundaryAnalysis();
      if (x.kind !== 'route') throw new Error('Analysis kind must be route or boundary');
      const values = {rx: x.startX ?? 100, ry: x.startY ?? 1498, gx: x.goalX ?? 1250, gy: x.goalY ?? 1180, rframes: Math.max(30, Math.min(900, Number(x.frames) || 240))};
      for (const [id, value] of Object.entries(values)) { const el = $(id); if (!el) throw new Error('Route solver panel is not ready'); el.value = String(value); }
      window.__TIDEBREAK_ROUTE_ACTIONS = null;
      $('solve').click();
      return {result: $('routeResult').textContent, actions: window.__TIDEBREAK_ROUTE_ACTIONS || [], candidateOnly: true, authority: 'Verify any candidate with production_replay'};
    }
    case 'read_event_log': return a.getEvents();
    case 'get_performance_metrics': return a.getPerformance();
    case 'capture_screenshot': return normalizeShot(await a.captureFrame({includeHud: !!x.includeHud}));
    case 'control_game':
      if (x.action === 'start') return a.startGame();
      if (x.action === 'pause') return a.pauseGame();
      if (x.action === 'reset') return a.resetGame();
      throw new Error('Unsupported game action');
    case 'set_input': {
      const action = x.action;
      if (!ACTIONS.includes(action)) throw new Error('Unsupported input');
      a.setLabInput(action, !!x.pressed);
      const ms = Math.max(50, Math.min(2000, Number(x.durationMs) || 350));
      if (x.pressed) setTimeout(() => { try { a.setLabInput(action, false); } catch (_) {} }, ms);
      return {accepted: true, action, pressed: !!x.pressed, durationMs: x.pressed ? ms : 0, state: a.getRuntimeState()};
    }
    case 'release_inputs': a.releaseLabInputs(); return {released: true, state: a.getRuntimeState()};
    case 'production_replay': return a.runProductionReplay(x.frames, {sampleEvery: x.sampleEvery || 12, goal: x.goal || undefined});
    // --- 0.0.3.9 ---
    case 'teleport': {
      const args = x.checkpointIndex !== undefined
        ? {checkpointIndex: checkCheckpoint(x.checkpointIndex, 'checkpointIndex')}
        : {x: checkCoord(x.x, 'x', WORLD.width), y: checkCoord(x.y, 'y', WORLD.height)};
      return requireHandler(a, 'teleportPlayer', 'teleport')(args);
    }
    case 'get_progress': return typeof a.getProgress === 'function' ? a.getProgress() : derivedProgress(a);
    case 'level_summary': return typeof a.getLevelSummary === 'function' ? a.getLevelSummary() : derivedLevelSummary(a);
    case 'step_frames': {
      if (!Number.isInteger(x.frames) || x.frames < 1 || x.frames > 600) throw new Error('frames must be an integer 1..600');
      const inputs = Object.fromEntries(ACTIONS.map(k => [k, !!x.inputs?.[k]]));
      return requireHandler(a, 'stepFrames', 'step_frames')({frames: x.frames, inputs});
    }
    case 'run_input_sequence': {
      if (!Array.isArray(x.steps) || x.steps.length < 1 || x.steps.length > 64) throw new Error('steps must be an array of 1..64 steps');
      let total = 0;
      const steps = x.steps.map((step, i) => {
        if (![...ACTIONS, 'wait'].includes(step?.action)) throw new Error('steps[' + i + '].action is not an approved input');
        if (!Number.isInteger(step.durationMs) || step.durationMs < 50 || step.durationMs > 2000) throw new Error('steps[' + i + '].durationMs must be an integer 50..2000');
        total += step.durationMs;
        return {action: step.action, durationMs: step.durationMs};
      });
      if (total > 10000) throw new Error('steps total durationMs must be at most 10000');
      return requireHandler(a, 'runInputSequence', 'run_input_sequence')({steps});
    }
    case 'screenshot_at': {
      const args = {x: checkCoord(x.x, 'x', WORLD.width), y: checkCoord(x.y, 'y', WORLD.height), includeHud: !!x.includeHud};
      return normalizeShot(await requireHandler(a, 'screenshotAt', 'screenshot_at')(args));
    }
    case 'snapshot_state': {
      const result = await requireHandler(a, 'snapshotState', 'snapshot_state')({});
      const id = typeof result === 'string' ? result : result?.snapshotId;
      if (typeof id !== 'string' || !id) throw new Error('snapshotState() must return {snapshotId}');
      if (!snapshotIds.includes(id)) snapshotIds.push(id);
      return typeof result === 'string' ? {snapshotId: id} : result;
    }
    case 'restore_state': {
      if (typeof x.snapshotId !== 'string' || !/^[A-Za-z0-9_-]{1,64}$/.test(x.snapshotId)) throw new Error('snapshotId is malformed');
      return requireHandler(a, 'restoreState', 'restore_state')({snapshotId: x.snapshotId});
    }
    case 'set_checkpoint': return requireHandler(a, 'setCheckpointIndex', 'set_checkpoint')({index: checkCheckpoint(x.index, 'index')});
    case 'get_save_state': {
      if (typeof a.getSaveState === 'function') return a.getSaveState();
      const s = a.getRuntimeState();
      return {source: 'lab-derived-fallback', note: 'Persisted save is only readable once the game exposes getSaveState(); showing live checkpoint/progress instead.', checkpoint: s.checkpoint, progress: s.progress, mode: s.mode};
    }
    default: throw new Error('Tool not allowed');
  }
}

// --- Views -------------------------------------------------------------------
function drawSparkline() {
  const cv = $('v38-perf-graph');
  if (!cv) return;
  const g = cv.getContext('2d'), W = cv.width, H = cv.height;
  g.fillStyle = '#061517'; g.fillRect(0, 0, W, H);
  g.strokeStyle = '#294843'; g.beginPath(); g.moveTo(0, H - (16.7 / 40) * H); g.lineTo(W, H - (16.7 / 40) * H); g.stroke();
  const line = (pick, max, colour) => {
    if (perfHistory.length < 2) return;
    g.strokeStyle = colour; g.lineWidth = 1.5; g.beginPath();
    perfHistory.forEach((p, i) => {
      const px = (i / (perfHistory.length - 1)) * (W - 4) + 2;
      const py = H - 3 - Math.max(0, Math.min(1, pick(p) / max)) * (H - 8);
      i ? g.lineTo(px, py) : g.moveTo(px, py);
    });
    g.stroke();
  };
  line(p => p.fps || 0, 75, '#8bc9c0');
  line(p => p.frameMs || 0, 40, '#e2ae70');
  g.fillStyle = '#a9b9ac'; g.font = '9px monospace';
  g.fillText('FPS (teal, /75) · frame ms (amber, /40) · line = 16.7ms', 6, 11);
}

function refresh() {
  const a = api();
  if (!a) { status.textContent = 'RUNTIME WAITING'; body.textContent = 'Waiting for the embedded production runtime.'; updateBridgeUi(); return; }
  status.textContent = 'CONNECTED · ' + (a.getRuntimeState?.().mode || 'unknown').toUpperCase();
  if (view === 'live') {
    const s = a.getRuntimeState(), p = s.player, perf = a.getPerformance?.() || {};
    if (Number.isFinite(perf.fps)) { perfHistory.push({fps: perf.fps, frameMs: perf.averageFrameMs}); if (perfHistory.length > 90) perfHistory.shift(); }
    body.innerHTML = '<div class="v38-row"><button id="v38-start">START</button><button id="v38-pause">PAUSE</button><button id="v38-reset">RESET</button><button id="v38-release">RELEASE INPUTS</button></div>'
      + '<canvas id="v38-perf-graph" class="v38-graph" width="340" height="72"></canvas>'
      + '<pre>' + esc(pretty({fps: perf.fps?.toFixed?.(1), averageFrameMs: perf.averageFrameMs?.toFixed?.(2), worstFrameMs: perf.worstFrameMs?.toFixed?.(2), averageRenderMs: perf.averageRenderMs?.toFixed?.(2), worstRenderMs: perf.worstRenderMs?.toFixed?.(2), tick: s.tick, mode: s.mode, player: p, physics: s.physics, boundary: s.boundary})) + '</pre>'
      + '<p class="v38-note">Frame timing is measured in this browser tab. A desktop Chromium pass cannot substitute for physical Android profiling.</p>';
    $('v38-start').onclick = () => a.startGame();
    $('v38-pause').onclick = () => a.pauseGame();
    $('v38-reset').onclick = () => a.resetGame();
    $('v38-release').onclick = () => a.releaseLabInputs();
    drawSparkline();
  } else if (view === 'tools') {
    const checkpointButtons = Array.from({length: WORLD.maxCheckpointIndex + 1}, (_, i) => '<button data-teleport-cp="' + i + '">CP ' + i + '</button>').join('');
    body.innerHTML = '<p class="v38-note">Same bounded tools the MCP bridge exposes, run locally. Teleport/step/snapshot need the 0.0.3.9 game-side handlers; progress/summary fall back to Lab-derived data until then.</p>'
      + '<h3>Teleport to checkpoint</h3><div class="v38-row">' + checkpointButtons + '</div>'
      + '<h3>Teleport / screenshot at coordinates (WU)</h3><div class="v38-row"><label class="v38-field">X<input id="v38-tx" type="number" min="0" max="' + WORLD.width + '" value="100"></label><label class="v38-field">Y<input id="v38-ty" type="number" min="0" max="' + WORLD.height + '" value="1498"></label><label class="v38-field">HUD<input id="v38-hud" type="checkbox"></label></div>'
      + '<div class="v38-row"><button id="v38-teleport-xy">TELEPORT XY</button><button id="v38-shot-at">SCREENSHOT AT</button><button id="v38-shot">SCREENSHOT</button></div><img id="v38-shot-img" class="v38-shot" alt="Lab screenshot preview" hidden>'
      + '<h3>Set active checkpoint</h3><div class="v38-row"><label class="v38-field">INDEX<input id="v38-cp-index" type="number" min="0" max="' + WORLD.maxCheckpointIndex + '" value="0"></label><button id="v38-set-cp">SET CHECKPOINT</button></div>'
      + '<h3>Step frames</h3><div class="v38-row"><label class="v38-field">FRAMES 1..600<input id="v38-step-frames" type="number" min="1" max="600" value="60"></label>'
      + ACTIONS.map(k => '<label class="v38-field">' + k.toUpperCase() + '<input type="checkbox" data-step-input="' + k + '"></label>').join('') + '<button id="v38-step">STEP</button></div>'
      + '<h3>Input sequence (JSON steps, ≤64, ≤10s total)</h3><textarea id="v38-sequence">[{"action":"right","durationMs":600},{"action":"jump","durationMs":200},{"action":"right","durationMs":600}]</textarea><div class="v38-row"><button id="v38-run-sequence">RUN SEQUENCE</button></div>'
      + '<h3>Snapshot / restore</h3><div class="v38-row"><button id="v38-snapshot">SNAPSHOT STATE</button><select id="v38-snapshot-id" style="width:auto;flex:1"></select><button id="v38-restore">RESTORE</button></div>'
      + '<h3>Inspect</h3><div class="v38-row"><button id="v38-progress">PROGRESS</button><button id="v38-summary">LEVEL SUMMARY</button><button id="v38-save">SAVE STATE</button></div>'
      + '<pre id="v38-tool-output">Tool results appear here.</pre>';
    const out = $('v38-tool-output');
    const runTool = async (name, args) => {
      out.textContent = 'Running ' + name + '…';
      try {
        const result = await execute({name, args});
        if ((name === 'capture_screenshot' || name === 'screenshot_at') && typeof result === 'string') {
          const img = $('v38-shot-img'); img.src = result; img.hidden = false;
          out.textContent = name + ' captured (' + Math.round(result.length / 1024) + ' KiB data URL).';
        } else {
          out.textContent = name + ' →\n' + pretty(result);
        }
        if (name === 'snapshot_state') fillSnapshots();
      } catch (e) { out.textContent = name + ' failed: ' + e.message; }
    };
    const fillSnapshots = () => {
      const sel = $('v38-snapshot-id');
      sel.innerHTML = snapshotIds.length ? snapshotIds.map(id => '<option>' + esc(id) + '</option>').join('') : '<option value="">(no snapshots yet)</option>';
      if (snapshotIds.length) sel.value = snapshotIds[snapshotIds.length - 1];
    };
    fillSnapshots();
    body.querySelectorAll('[data-teleport-cp]').forEach(b => b.onclick = () => runTool('teleport', {checkpointIndex: Number(b.dataset.teleportCp)}));
    $('v38-teleport-xy').onclick = () => runTool('teleport', {x: Number($('v38-tx').value), y: Number($('v38-ty').value)});
    $('v38-shot-at').onclick = () => runTool('screenshot_at', {x: Number($('v38-tx').value), y: Number($('v38-ty').value), includeHud: $('v38-hud').checked});
    $('v38-shot').onclick = () => runTool('capture_screenshot', {includeHud: $('v38-hud').checked});
    $('v38-set-cp').onclick = () => runTool('set_checkpoint', {index: Number($('v38-cp-index').value)});
    $('v38-step').onclick = () => {
      const inputs = {};
      body.querySelectorAll('[data-step-input]').forEach(el => inputs[el.dataset.stepInput] = el.checked);
      runTool('step_frames', {frames: Number($('v38-step-frames').value), inputs});
    };
    $('v38-run-sequence').onclick = () => {
      try { runTool('run_input_sequence', {steps: JSON.parse($('v38-sequence').value)}); }
      catch (e) { out.textContent = 'Sequence JSON invalid: ' + e.message; }
    };
    $('v38-snapshot').onclick = () => runTool('snapshot_state', {});
    $('v38-restore').onclick = () => runTool('restore_state', {snapshotId: $('v38-snapshot-id').value});
    $('v38-progress').onclick = () => runTool('get_progress', {});
    $('v38-summary').onclick = () => runTool('level_summary', {});
    $('v38-save').onclick = () => runTool('get_save_state', {});
  } else if (view === 'objects') {
    const objects = a.getWorldObjects?.() || [];
    body.innerHTML = '<label>OBJECT INSPECTOR</label><select id="v38-object"></select><pre id="v38-object-data"></pre><p class="v38-note">Includes type, index, position, dimensions, rotation and scalar runtime properties. Select objects on the World Workshop map to correlate their indices.</p>';
    const sel = $('v38-object');
    objects.forEach(o => { const opt = document.createElement('option'); opt.value = o.id; opt.textContent = o.id + ' · ' + Math.round(o.x) + ', ' + Math.round(o.y); sel.append(opt); });
    const draw = () => { $('v38-object-data').textContent = pretty(objects.find(o => o.id === sel.value) || {}); };
    sel.onchange = draw; draw();
  } else if (view === 'bounds') {
    const b = a.getBoundaryAnalysis?.() || {}, layout = a.getLayout(), objects = a.getWorldObjects();
    body.innerHTML = '<canvas id="v38-boundary-map" width="340" height="90" style="width:100%;height:auto;background:#061517;border:1px solid #34544e"></canvas><pre>' + esc(pretty(b)) + '</pre><p class="v38-note">Gold: authored world boundary · teal: moving-platform travel envelope · red: hazards · green: candidate links · amber: uncertain links. Candidate geometry is not proof of reachability or recoverability; state-space coverage is incomplete.</p>';
    const cv = $('v38-boundary-map'), g = cv.getContext('2d'), s = Math.min(cv.width / layout.world.width, cv.height / layout.world.height), ox = (cv.width - layout.world.width * s) / 2, oy = (cv.height - layout.world.height * s) / 2, px = x => ox + x * s, py = y => oy + y * s;
    g.fillStyle = '#061517'; g.fillRect(0, 0, cv.width, cv.height);
    g.strokeStyle = '#d8b77b'; g.lineWidth = 1.5; g.strokeRect(px(0), py(0), layout.world.width * s, layout.world.height * s);
    for (const o of objects) {
      if (o.type === 'platforms') { g.fillStyle = '#b99a65'; g.fillRect(px(o.x), py(o.y), Math.max(1, o.w * s), Math.max(1, o.h * s)); }
      else if (o.type === 'hazards') { g.fillStyle = '#dc8070'; g.fillRect(px(o.x), py(o.y), Math.max(1, o.w * s), Math.max(1, o.h * s)); }
      else if (o.type === 'moving') { const q = o.properties; g.strokeStyle = '#82c7cf88'; g.setLineDash([3, 2]); g.strokeRect(px(o.x - (q.ampX || 0)), py(o.y - (q.ampY || 0)), Math.max(2, (o.w + 2 * (q.ampX || 0)) * s), Math.max(2, (o.h + 2 * (q.ampY || 0)) * s)); g.setLineDash([]); }
    }
    for (const link of b.candidateRouteLinks || []) { g.strokeStyle = link.status === 'candidate-link' ? '#8fc99a' : '#e2ae70'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(px(link.from.x + 200), py(link.from.y)); g.lineTo(px(link.to.x + 200), py(link.to.y)); g.stroke(); }
    const p = a.getRuntimeState().player;
    g.fillStyle = '#fff'; g.beginPath(); g.arc(px(p.x + p.w / 2), py(p.y + p.h / 2), 3, 0, Math.PI * 2); g.fill();
  } else if (view === 'events') {
    const events = a.getEvents?.() || [];
    const types = [...new Set(events.map(e => e.type))].sort();
    body.innerHTML = '<div class="v38-row"><button id="v38-events-refresh">REFRESH LOG</button><button id="v38-events-export">EXPORT FILTERED JSON</button></div>'
      + '<label>EVENT TYPE</label><select id="v38-event-type"><option value="all">all types</option>' + types.map(t => '<option' + (t === eventTypeFilter ? ' selected' : '') + '>' + esc(t) + '</option>').join('') + '</select>'
      + '<label>TEXT FILTER</label><input id="v38-event-text" type="text" placeholder="substring match on the event JSON" value="' + esc(eventTextFilter) + '" style="width:100%">'
      + '<p class="v38-note" id="v38-events-count"></p><pre id="v38-events-data"></pre>';
    const filtered = () => events.filter(e =>
      (eventTypeFilter === 'all' || e.type === eventTypeFilter)
      && (!eventTextFilter || JSON.stringify(e).toLowerCase().includes(eventTextFilter.toLowerCase())));
    const draw = () => {
      const list = filtered();
      $('v38-events-count').textContent = 'Showing last ' + Math.min(100, list.length) + ' of ' + list.length + ' matching events (' + events.length + ' total).';
      $('v38-events-data').textContent = pretty(list.slice(-100));
    };
    $('v38-event-type').onchange = e => { eventTypeFilter = e.target.value; draw(); };
    $('v38-event-text').oninput = e => { eventTextFilter = e.target.value; draw(); };
    $('v38-events-refresh').onclick = refresh;
    $('v38-events-export').onclick = () => download('tidebreak-events-' + VERSION + '.json', filtered());
    draw();
  } else if (view === 'ai') {
    body.innerHTML = '<p class="v38-note">The local helper exposes a restricted MCP tool set. It can observe the live game, inspect objects, read diagnostics, run bounded production replays, teleport/step/snapshot within fixed bounds and hold approved movement inputs. It cannot execute arbitrary JavaScript or access the wider device.</p>'
      + '<p class="v38-note">Served by the helper on loopback, this Lab <strong>auto-connects on load</strong>. DISCONNECT stops polling and releases inputs; auto-connect stays suppressed until RECONNECT. The bridge token is never shown here.</p>'
      + '<div class="v38-row"><button id="v38-connect">RECONNECT LOCAL BRIDGE</button><button id="v38-disconnect">DISCONNECT</button></div>'
      + '<pre id="v38-bridge-status"></pre>'
      + '<p class="v38-note">Compatible MCP clients can use the local helper stdio transport or its authenticated HTTP endpoint. Remote ChatGPT access requires a secure reachable MCP host/tunnel; a browser-only API is not a remote connection.</p>';
    $('v38-connect').onclick = () => connectBridge(true);
    $('v38-disconnect').onclick = () => disconnectBridge();
    updateBridgeUi();
  }
}

show('live');
setInterval(() => { if (panel.isConnected && view === 'live') refresh(); }, 500);
// Auto-connect on load when served by the bridge helper (loopback only).
// Only probe on the helper's default port or with ?bridge=1 (the URL the
// helper prints), so a plain static server never sees a /bridge/config 404.
// A failed probe just leaves a clear status; it does not retry in a loop.
const bridgeProbeWanted = location.port === '8765' || new URLSearchParams(location.search).has('bridge');
if (isLoopbackOrigin() && bridgeProbeWanted && !autoConnectSuppressed) connectBridge(false);
else setBridge('unavailable', 'Not served by the local bridge helper, so auto-connect is off. Launch: node tools/ai-bridge-server.mjs, then open http://127.0.0.1:8765/tools/dev-lab.html');
window.TIDEBREAK_LAB_V38 = {
  version: VERSION,
  refresh,
  execute,
  connectBridge: () => connectBridge(true),
  disconnect: () => disconnectBridge(),
  bridgeState: () => ({state: bridgeState, message: bridgeMessage, autoConnectSuppressed}),
};
})();

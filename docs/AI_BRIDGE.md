# TIDEBREAK 0.0.3.9 — Local AI Lab Bridge

The Development Lab exposes an optional local helper with a restricted MCP tool set.

## Start

Choose one launch method:

- **Local HTTP mode:** from the repository root, run `node tools/ai-bridge-server.mjs`, then open the local Lab URL printed by the helper (normally `http://127.0.0.1:8765/tools/dev-lab.html?bridge=1`). **The Lab auto-connects on load** when served by the helper on a loopback origin (helper port or `?bridge=1`): it probes `GET /bridge/config`, shows `BRIDGE ●` in the Lab panel header, and starts polling for MCP commands. Press **DISCONNECT** in the AI BRIDGE tab to stop polling and release inputs — auto-connect stays suppressed until you press **RECONNECT**. If the helper is not running, the panel says so and does not retry in a loop. Served any other way (`file://`, a static host, a non-loopback origin) auto-connect is off.
- **stdio mode:** let the MCP client launch `node /absolute/path/to/TIDEBREAK/tools/ai-bridge-server.mjs` using its MCP server configuration. The helper also starts its local HTTP service; do not start a second copy manually.

Keep the Lab tab open while an agent is connected: the tab is the live-game execution surface and the Node helper relays only approved commands.

## MCP transports

- **stdio:** use the client-managed launch above for a compatible local MCP client.
- **HTTP:** `http://127.0.0.1:8765/mcp`, authenticated with the bearer token printed at startup. The server also serves the game and Lab on loopback.

The server is intentionally loopback-only: it binds `127.0.0.1`, rejects non-loopback peers and non-loopback `Host` headers (DNS-rebinding) on bridge/MCP routes, and caps request bodies and pending commands. The token is handed only to the loopback Lab page via the existing `GET /bridge/config` endpoint, held in memory, and never rendered into the Lab UI. Do not expose the port directly to the public internet. A remote ChatGPT connection needs a separately secured, authenticated tunnel or hosted MCP deployment; this local server does not make a public connection by itself.

## Available tools

Every call's arguments are validated and bounded **on the server** before relay, unknown arguments are rejected, and the Lab tab re-validates before touching the runtime. Coordinates are world units (WU) inside the Level 01 envelope (25,000 × 4,800); checkpoint indices are 0..6.

Observation:

- `get_game_status` — `{}`
- `inspect_world_objects` — `{}`
- `get_boundary_analysis` — `{}`
- `run_lab_analysis` — `{kind: "route"|"boundary", startX?, startY?, goalX?, goalY?, frames?: 30..900}`; route candidates still require production replay verification
- `read_event_log` — `{}`
- `get_performance_metrics` — `{}`
- `get_progress` — `{}` — shards/seeds/relics collected vs totals, gate state, active checkpoint, zone, completion fraction
- `level_summary` — `{}` — world size, object counts by type, checkpoint positions, collectible totals, boundary
- `get_save_state` — `{}` — persisted save (best, checkpoint index/state, settings), read-only
- `capture_screenshot` — `{includeHud?: boolean}` (default `false`) — returns the current gameplay canvas as a PNG image; `includeHud` composites the HUD overlay when the runtime supports it
- `screenshot_at` — `{x, y, includeHud?: boolean}` — PNG with the camera centred on `(x, y)` WU, without permanently moving the player

Control (all bounded; no arbitrary JavaScript, filesystem, shell, device, or browser-wide control):

- `control_game` — `{action: "start"|"pause"|"reset"}`
- `set_input` — `{action: "left"|"right"|"jump"|"up"|"dash", pressed: boolean, durationMs?: 50..2000}`; automatic release after at most 2 seconds
- `release_inputs` — `{}`
- `production_replay` — `{frames: [{left?, right?, jump?, up?, dash?}] (1..3600), sampleEvery?: 1..120, goal?: {x, y, tolerance?: 0..1000}}`, executed by the production update/physics path
- `teleport` — exactly one of `{x, y}` or `{checkpointIndex: 0..6}`
- `step_frames` — `{frames: 1..600, inputs?: {left?, right?, jump?, up?, dash?}}` — advance the live simulation that many production frames, holding `inputs` throughout
- `run_input_sequence` — `{steps: [{action: "left"|"right"|"jump"|"up"|"dash"|"wait", durationMs: 50..2000}]}` — 1..64 steps, total ≤ 10,000 ms
- `snapshot_state` — `{}` — returns `{snapshotId}`; snapshots live in the Lab tab's memory only and are bounded
- `restore_state` — `{snapshotId}` — a snapshotId previously returned by `snapshot_state`
- `set_checkpoint` — `{index: 0..6}` — make that checkpoint the active respawn anchor

Defaults are filled server-side, so the Lab/game always receives the full normalized shape (e.g. `step_frames` always carries all five input flags, screenshots always carry `includeHud`). Invalid arguments return a JSON-RPC `-32602` error and are never relayed.

Close the Lab tab, press DISCONNECT, or stop the helper to disconnect the live bridge.

## Game-side handler contract (0.0.3.9)

The Lab relays the new tools to these `TIDEBREAK_EDITOR` methods, which the game implements (argument shapes exactly as normalized above):

- `teleportPlayer({x, y} | {checkpointIndex})`
- `getProgress()`, `getLevelSummary()`, `getSaveState()`
- `stepFrames({frames, inputs: {left, right, jump, up, dash}})`
- `runInputSequence({steps: [{action, durationMs}]})`
- `screenshotAt({x, y, includeHud})` and `captureFrame({includeHud})` — return a PNG data URL string (or `{dataUrl}`)
- `snapshotState({})` — returns `{snapshotId}`; `restoreState({snapshotId})`
- `setCheckpointIndex({index})`

Until a handler exists, `get_progress`, `level_summary` and `get_save_state` answer with Lab-derived data marked `source: "lab-derived-fallback"`, and the control tools fail with a clear "requires the 0.0.3.9 game-side handler …" error rather than silently doing nothing. The Lab's TOOLS tab runs the same bounded tools locally (checkpoint teleport 0..6, step frames, snapshot/restore, progress, summary), the EVENTS tab filters by type/text, and the LIVE tab graphs FPS/frame-time history.

## Reachability caveat

The boundary report uses the authored 25,000 × 4,800 WU envelope and includes moving-platform sweep checks. Platform-link classifications are candidate geometry, not proof. Recoverability is state-dependent (velocity, jump/dash resources, hazard timing, currents and moving-platform phase); the report explicitly marks exhaustive state-space verification as incomplete. Do not treat an unverified route as guaranteed safe.

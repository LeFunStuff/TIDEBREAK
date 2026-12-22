# TIDEBREAK 0.0.3.8 — Local AI Lab Bridge

The Development Lab now exposes an optional local helper with a restricted MCP tool set.

## Start

Choose one launch method:

- **Local HTTP mode:** from the repository root, run `node tools/ai-bridge-server.mjs`, then open the local Lab URL printed by the helper (normally `http://127.0.0.1:8765/tools/dev-lab.html`).
- **stdio mode:** let the MCP client launch `node /absolute/path/to/TIDEBREAK/tools/ai-bridge-server.mjs` using its MCP server configuration. The helper also starts its local HTTP service; do not start a second copy manually.

Keep the Lab tab open while an agent is connected: the tab is the live-game execution surface and the Node helper relays only approved commands.

## MCP transports

- **stdio:** use the client-managed launch above for a compatible local MCP client.
- **HTTP:** `http://127.0.0.1:8765/mcp`, authenticated with the bearer token printed at startup. The server also serves the game and Lab on loopback.

The server is intentionally loopback-only. Do not expose the port directly to the public internet. A remote ChatGPT connection needs a separately secured, authenticated tunnel or hosted MCP deployment; this local server does not make a public connection by itself.

## Available tools

- `get_game_status`
- `inspect_world_objects`
- `get_boundary_analysis`
- `run_lab_analysis` — bounded route candidate search (30–900 frames) or boundary report; route candidates still require production replay verification
- `read_event_log`
- `get_performance_metrics`
- `capture_screenshot` — returns the current gameplay canvas as a PNG image
- `control_game` — start, pause, reset
- `set_input` — left, right, jump, up, dash; automatic release after at most 2 seconds
- `release_inputs`
- `production_replay` — maximum 3,600 frames, executed by the production update/physics path

No arbitrary JavaScript, filesystem, shell, device, or browser-wide control tool is exposed. Close the Lab tab or stop the helper to disconnect the live bridge.

## Reachability caveat

The boundary report uses the authored 25,000 × 4,800 WU envelope and includes moving-platform sweep checks. Platform-link classifications are candidate geometry, not proof. Recoverability is state-dependent (velocity, jump/dash resources, hazard timing, currents and moving-platform phase); the report explicitly marks exhaustive state-space verification as incomplete. Do not treat an unverified route as guaranteed safe.

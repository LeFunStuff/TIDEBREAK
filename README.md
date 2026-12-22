# TIDEBREAK — The Lost Current

**Development build:** 0.0.3.9 — Storybook Reef & Expanded AI Lab  
**Genre:** story-driven physics platform adventure  
**Current playable focus:** Region 01 · The Drift · Level 01  
**Current Level 01 dimensions:** 25,000 × 4,800 World Units (WU)  
**Campaign target:** 5 regions × 10 levels; approximately 25,000 WU per level

TIDEBREAK is an original underwater adventure built around expressive movement, a deep and playful physics system, deliberate platforming, exploration, environmental storytelling and a cohesive visual identity.

Its design takes high-level inspiration from *Celeste* (precision and fair challenge), *Cats are Liquid* (fluid movement and atmosphere), and *Hollow Knight* (world identity, exploration and environmental storytelling). TIDEBREAK has its own setting, characters, mechanics, art direction and story.

## Current development status

- Level 01 is being rebuilt as a 25,000 WU × 4,800 WU floorless course, with 30 narrower major reef shelves, alternate-height routes, moving-platform transfers and five distinct sub-areas.
- Placement validation checks the 25,000 WU boundary, 460 WU maximum critical-route gaps, spike anchoring, checkpoint support, floorlessness and authored route cadence.
- Existing movement foundations remain: acceleration, air control, buffered/coyote-time jumps, double jump, wall movement, dash, springs, moving platforms, water forces, currents, Flow Gates and checkpoints.
- The static platform visuals are cached in render chunks; fixed-step rendering uses interpolation and particle growth is capped.
- The visual overhaul introduces an illustrated storybook reef environment, layered parallax cliffs, warm sunbeams, carved ruins, broad kelp fronds, textured stone platforms, readable warm-colour collectibles and an original animated tide-spirit traveller.
- The HUD and menus have a coordinated field-journal identity with chapter framing, clear objective readout, brass/stone details and responsive hierarchy. A responsive composition pass gives brand, chapter and stats separate layout columns and adds a compact short-landscape phone arrangement.
- The world is 25,000 × 4,800 WU. The camera retains an 810 WU vertical view at the reference scale and adapts its horizontal span to the viewport; it follows the player vertically through the taller level. Device resizing never changes world geometry. Touch devices in portrait receive a rotate-to-landscape prompt, and the running simulation pauses without resetting progress.
- Movement tuning now uses gentler acceleration, controlled braking, more forgiving variable-height jumps, a shorter dash impulse, reduced water drag and swept-axis collision resolution to avoid repeated corner ejection.
- The traveller is now rendered from an original 11-frame SVG sprite sheet, with all pose transforms corrected and centred (idle, blink, four run frames, jump, fall, dash, landing and swim). Platforms use a four-material illustrated SVG tile atlas; both assets are stored locally in `assets/`.
- The interface has a title flow, a one-level campaign selector, settings for audio/reduced effects and local settings/best-score/completion storage.
- Only Level 01 is playable. The other 49 campaign levels are planned, not implemented.
- Browser playthrough, physical Android testing and measured performance profiling remain outstanding.

## Visual identity

The 0.0.2.2 art pass builds on TIDEBREAK's own storybook reef look: deep blue-green water, warm sunlit stone, mossy greens, antique-brass details, carved ruins, broad kelp, and an expressive tide-spirit traveller. The environment combines original Canvas atmosphere with authored local SVG sprites and tile textures. It does not copy the art, characters, maps or UI of its inspirations.

## World Units

World Units (WU) are abstract game-space coordinates, not metres and not device pixels. Level 01 spans 25,000 × 4,800 WU. The camera adapts horizontally and follows vertically; a 16:9 reference display sees 1,440 × 810 WU. Portrait touch play asks the player to rotate to landscape. The current player is 28 × 42 WU. See [World Units](docs/WORLD_UNITS.md).

- Current Level 01: 25,000 WU ≈ 17.36 logical viewport widths at the 1,440 WU reference camera.
- Future standard level target: 25,000 WU ≈ 17.36 logical viewport widths.

## Run locally

Open `index.html` in a modern browser or serve the repository with any static file server. No build tools, paid services or runtime package installation are required.

## Controls

| Action | Keyboard | Touch |
| --- | --- | --- |
| Move | A/D or ←/→ | Left/right |
| Jump / second air impulse | Space, W or ↑ | Jump |
| Dash | Shift | Dash |
| Vertical dash | Hold ↑ + Shift | Hold jump + dash |
| Pause | Esc or Pause | Pause |
| Restart | R or Restart | Restart |
| Audio | M or Audio | Audio |

## Repository layout

- `index.html` — static application shell.
- `css/main.css` — interface and responsive presentation.
- `js/game.js` — current game runtime, simulation, authored Level 01 and rendering.
- `assets/` — original Tide-Spirit animation sheet, reef platform tile atlas and environmental prop atlas.
- `docs/` — world-unit standard, level layout, art direction, story framework, architecture and QA notes.
- `tests/placement-audit.mjs` — dependency-free structural audit for the authored Level 01 geometry.

The runtime has been separated from the HTML and CSS as the first step toward a more maintainable system. It is not yet fully split into independent physics, rendering, level, audio and UI modules.

## QA

The current 0.0.2.2 source checks cover the responsive camera contract and local sprite/tile assets. They do not replace real-device movement and visual playtesting.

Run `node tests/placement-audit.mjs` from the repository root for a reproducible placement audit. The game also exposes `window.TIDEBREAK_DIAGNOSTICS` in the browser console. Its placement report checks authored gameplay objects and reports whether the current Level 01 layout passes its structural checks.

These checks do not replace hands-on gameplay testing. Verify keyboard, touch, movement feel, collisions, checkpoint recovery, menu flows, audio, portrait/landscape layouts and performance on actual target devices before calling the build release-ready.


## Automated visual QA

A GitHub Actions browser check now runs the placement audit, loads all three local SVG atlases in Chromium, checks landscape sizing and the touch portrait orientation prompt, samples the rendered canvas for scene colour variation, and uploads desktop/portrait screenshots as workflow artifacts. The 0.0.2.3 browser workflow passed on the previous branch, and its landscape/portrait screenshots have been reviewed. This is browser smoke coverage, not a substitute for target-device playtesting.


## 0.0.3.0 — The Illustrated Drift Rebuild (superseded by 0.0.3.2)

This pass replaces the accumulated responsive stylesheet with one coherent layout system and expands the original environmental art.

### Visual and mobile composition
- Replaced the conflicting sequence of layout overrides with a single responsive stylesheet.
- The game frame and canvas now fill the actual viewport while the logical camera adapts its horizontal WU span to the viewport aspect ratio.
- Rebuilt the HUD with independent brand, chapter and statistics regions; the short-height landscape phone layout gives the HUD, progress strip, utility actions and touch controls separate rows/areas.
- Added safe-area insets and visualViewport resize handling for edge-to-edge phones and browser chrome changes.
- Landscape touch controls now sit at opposite lower corners, away from the HUD and utility controls. Portrait continues to show the rotate prompt.
- Added an original eight-piece illustrated Drift environment atlas (broken arch, carved monolith, coral fan, tide lantern, shell garden, kelp cluster, reef bridge and spiral coral tower). Fourteen landmarks and 28 kelp clusters now dress the route behind gameplay geometry.

### Level and movement pass
- Reduced the upper route to 14 deliberate shelves and ordinary shards to 54, before the 25,000 WU expansion.
- Repositioned shard arcs around moving-platform and static-platform surfaces. The placement audit now fails if a collectible is embedded in a solid platform.
- Increased ground acceleration and braking response, improved air steering and tightened camera follow to make movement feel more immediate. These values still need hands-on playtesting before final sign-off.

### Verification
- JavaScript syntax parsing passed.
- An isolated build-world check confirms 22 platforms, 6 moving platforms, 15 hazards, 54 shards, 4 relics, 12 Tideglass Seeds, 4 Flow Gates, 5 checkpoints, 14 environment landmarks and 49 kelp clusters.
- The latest browser QA run includes a dedicated 915 × 412 touch-landscape viewport, checks for independent HUD/control placement, all four art atlases, desktop landscape and portrait orientation handling. Await its result and inspect the phone-landscape screenshot before declaring the layout verified.
- Physical Android rotation, actual device performance and hands-on movement feel remain outstanding.

The work remains on the feature branch and the draft PR; main has not been changed.

## 0.0.3.2 — Level Workshop and authored-layout editing

- Added `tools/level-editor.html`, a browser-based whole-world map and object inspector for Level 01.
- The editor reads the same live runtime layout, shows all 25,000 × 4,800 WU, displays every supported gameplay object category, supports drag repositioning and numeric edits, validates changes, saves a device-local layout, and imports/exports JSON for review and source control.
- The runtime now exposes a read-only layout snapshot and an editor API. Saved local layout overrides are applied before collision indexing and rendering caches are built.
- The editor deliberately distinguishes a structural placement pass from proof of playability; edited layouts still need a traversal test.


## 0.0.3.2 — Character, hazard, sound and touch overhaul

- Replaced the previous traveller sprite with a new authored 12-pose hooded reef-runner atlas, including idle, blink, run, rise, fall, dash, landing and swim poses.
- Added a dedicated hazard atlas for coral spikes and three distinct abyssal creatures.
- Rebuilt mobile controls around a left analogue joystick (horizontal movement plus up-direction intent), with a large jump button and separate dash button on the right. Fullscreen is a dedicated upper utility control, away from the dash button.
- Added layered event-specific sound cues for jumps, dashes, shard pickups, seeds and checkpoints, retaining the low-cost synthesized ambience.
- Reduced particle caps on low-effects devices and trimmed decorative simulation counts.
- Reworked platform cache canvases to store only the vertical span containing platforms in each horizontal chunk. The previous full-height chunk canvases could allocate hundreds of megabytes on mobile browsers.
- Added a dedicated fullscreen control with graceful fallback when the browser does not permit fullscreen.
- Real Android touch testing, audio checks and measured frame-time profiling remain outstanding.


## 0.0.3.3 — Development Lab

- Added `tools/dev-lab.html`, a separate browser-based development workbench linked from the title screen.
- The Lab embeds the actual game runtime and connects to `window.TIDEBREAK_EDITOR`; the world map, object counts, placement validation, edits, local save and JSON export all operate on the runtime's actual Level 01 data.
- Added a physics sandbox using the current published movement constants and level geometry, with jump, double-jump, dash and fixed-frame simulation controls.
- Added a beam-search route exploration prototype that searches action sequences against platforms, hazards and Flow Gate dash restoration, then draws the candidate trajectory on the world map.
- The route solver and physics sandbox are explicitly marked as a calibrated development mirror, not yet a byte-for-byte reuse of the production physics loop. Candidate paths must be replay-verified before being treated as playable routes.
- The Lab is intentionally separate from gameplay and keeps edits local until explicitly saved/exported.


## 0.0.3.6 — Persistent Anchors & Gameplay Polish

- Checkpoints now survive reloads: the last stabilized anchor, collected shard/seed/relic state, gate state and run totals are restored together.
- Only checkpoint-committed progress is saved; pickups collected after the last anchor are intentionally rolled back on reload, matching death/respawn behavior.
- Restart clears the saved anchor and returns the run to the opening checkpoint.
- Development Lab telemetry now reports active checkpoint index, spawn coordinates and whether an anchor was restored from storage.
- Updated runtime, shell, Lab and QA release identity to 0.0.3.6.

## 0.0.3.5 — Production Replay & Development Lab Completion

- Added a short dash-input buffer so a dash pressed just before a Flow Gate or other dash restoration can be accepted cleanly, improving chained movement timing without changing dash range or speed.\n- Added a bounded deterministic frame-trace runner that calls the production `update()` and `physics()` functions directly. Replay resets the opening checkpoint, simulation tick, moving-platform phases, hazard positions, Flow Gate cooldowns and transient particles before running.
- Route-search candidates retain their per-frame action trace. The Development Lab can replay a candidate through the production engine and only reports a verified goal when the real runtime reaches the requested landing tolerance. Mirror candidates remain explicitly provisional until that replay passes.
- Replay results include sampled player telemetry, frames executed, respawn count, final progression and final player state. Replays are capped at 3,600 frames and accept only bounded movement actions.
- The Lab's version and exported layout filename now identify 0.0.3.5. Production replay is available from the Routes panel.
- Automated browser and integration tests must cover replay API bounds, action trace handling, deterministic reset and a known safe short route before merge. Physical Android testing remains required for final device sign-off.



## 0.0.3.7 — Control Recovery & Runtime Polish

- Death/respawn now restores a clean movement state: dash readiness and buffers, cooldown, landing/squash animation, trail, prior-frame interpolation coordinates and transient collision state are reset together. This prevents a death during a dash or landing transition from leaking stale movement state into the next attempt.
- Manual restart now resets the same transient player presentation and movement fields, including facing, invulnerability and camera shake, while preserving the intended checkpoint/progression reset and immediate save.
- Losing browser/window focus now pauses active gameplay rather than letting the player drift into hazards off-screen. Returning to the tab does not auto-resume; the player explicitly resumes.
- Pause/resume and visibility changes reset the fixed-step frame clock to avoid a stale accumulator causing a catch-up burst after suspension.
- Escape/restart/audio shortcuts ignore key-repeat events, preventing held keys from repeatedly toggling pause or restarting.
- The reduced-effects default now also respects the operating system's reduced-motion preference, while an explicit in-game setting remains authoritative.
- Updated game, title shell, Development Lab trace exports, README and QA release identity to 0.0.3.8.

### Verification

- The placement and integration audit continues to validate the 25,000 × 4,800 WU authored level, route gaps/elevation, checkpoint support, collectible clearance, touch controls and Development Lab script syntax.
- Added source-level regression assertions for recovery-state resets, focus-loss pause, frame-clock reset and keyboard-repeat protection.
- Automated browser workflows will be checked on the final PR head before merge. Physical Android testing and fresh Pages deployment confirmation remain separate outstanding checks.


## 0.0.3.8 — Boundaries, Diagnostics & Local AI Bridge

- Added a four-edge playable-world boundary with a 25 WU crossing margin. Crossing initiates a fade to black; the player respawns only after the fade completes.
- Removed the invulnerability blink and replaced it with a steady protective outline/opacity treatment. The canvas no longer requests desynchronized presentation.
- Expanded the Development Lab with live FPS/frame-interval metrics, movement and physics telemetry, event logging, object inspection and a boundary report.
- Added a loopback-only local MCP helper with stdio and authenticated HTTP transports. It exposes a restricted set of game observation, approved movement, pause/reset and production-replay tools.
- Reachability remains explicitly provisional: geometric platform links are candidates, not proof of recoverability. The full state-space analysis is not exhaustive.
- Physical Android playtesting and a public GitHub Pages deployment check remain outstanding.

## 0.0.3.9 — Storybook Reef & Expanded AI Lab

- Complete asset overhaul: every SVG atlas redrawn in one brighter storybook-reef style (tide-spirit traveller, reef tiles, props, hazards, drift environment), plus six new atlases — ambient creatures, collectibles, flora/coral, background silhouettes, UI ornaments and particles — generated reproducibly by `tools/generate-assets.py`.
- Water pockets and currents no longer render as hard-edged rectangles: feathered radial volumes, flowing gradient bands, surface shimmer, rising bubbles and direction chevrons.
- Living world: ambient fish schools and jellyfish, plankton sparkles, denser flora/decor, moss-and-coral platform edges, foreground frond framing, caged checkpoint lanterns with orbiting motes, brighter HUD/title presentation.
- AI bridge expanded from 11 to 21 restricted tools: teleport, progress, level summary, frame stepping, input sequences, screenshot-at-position, HUD-composited screenshots, QA snapshots/restore, checkpoint setting and save-state inspection. The Lab now auto-connects when served by the bridge helper and gains tool panels, event-log filtering and a performance graph. Still loopback-only; no arbitrary JavaScript, filesystem or shell access.
- Fixed checkpoint spawn restoration after reload (spawn point was reset to the level start even though the player restored at the anchor).
- Death/respawn, checkpoint persistence, bridge auto-connect and every new MCP tool were live-verified in headless Chromium; placement/diagnostics/replay/bridge/Lab audits pass. Physical Android playtesting and a public GitHub Pages deployment check remain outstanding.

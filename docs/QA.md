# TIDEBREAK QA and Verification

## 0.0.2.3 physics, sprite and viewport changes

- The camera keeps an 810 WU vertical span and adapts its horizontal view to the landscape aspect ratio; 16:9 displays see 1,440 WU horizontally.
- The canvas fills the landscape viewport; wider devices reveal more world rather than showing empty side panels.
- The level remains 5,000 WU and all authored world coordinates, collision geometry and movement values remain in WU regardless of screen dimensions.
- Canvas backing dimensions scale with device pixel ratio.
- Small touch devices in portrait show a rotate-to-landscape notice. If the player was in-game, simulation pauses and resumes in the same state after rotation.
- Movement tuning now has gentler acceleration/braking, softer air control, variable jump height, reduced water drag, lower fall speed, controlled dash impulse and no repeated shallow-overlap ejection pass.
- Local `assets/tide-spirit-sheet.svg` contains 11 original character poses; `assets/reef-tiles.svg` contains four material tiles drawn onto cached platform surfaces; `assets/reef-props.svg` contains four illustrated environmental props.
- JavaScript syntax parse passes. SVG dimensions and source hooks are checked by the updated placement audit.
- The previous orientation pause/resume behaviour is preserved.

## 0.0.2.0 automated/source checks

- JavaScript source parses successfully using the JavaScript Function parser.
- Reproducible Node test added: run `node tests/placement-audit.mjs` from the repository root.
- The authored Level 01 layout was executed in an isolated geometry harness.
- Structural report: 29 static platforms (including the exit seal), 6 moving platforms, 15 hazards, 108 shards, 4 relics, 12 Tideglass Seeds, 4 Flow Gates and 5 checkpoints.
- All spikes matched their referenced ledge top and edge margins.
- The 12 Tideglass Seeds and the physical exit seal remain inside the 5,000 WU level bounds.
- All checkpoints had a stable floor support.
- Moving-platform travel remained inside the 5,000 WU boundary.
- The largest gap between consecutive main-route floor spans was 85 WU.
- The in-game validator is exposed at `window.TIDEBREAK_DIAGNOSTICS.placement`.

## Not yet verified

- The new movement values have not yet been tuned through a hands-on play session; the target feel still needs user playtesting and adjustment.
- The SVG sprite and tile atlas have not yet had a browser screenshot review on the target Android device.

- Full browser gameplay from start to finish.
- Whether every intended jump, optional route, moving-platform transfer and collectible is reachable and enjoyable.
- Android physical-device touch usability.
- Real-device landscape scaling and portrait pause/resume behaviour on a range of phones and tablets.
- Measured frame rate, memory use and thermal behaviour.
- Audio playback and muting on all target browsers.
- Save behaviour under private browsing, quota limits and corrupted data.

## Manual playtest checklist

- [ ] Start, pause, resume, restart and finish flows.
- [ ] Keyboard controls and simultaneous touch inputs.
- [ ] Jump buffering, coyote time, double jump and wall jump.
- [ ] Dash activation, wall/ceiling termination and dash refresh.
- [ ] Spring launch and moving-platform carry.
- [ ] Water drag, buoyancy and directional currents.
- [ ] Spike/drone collision and checkpoint recovery.
- [ ] All shards, relics and Flow Gates.
- [ ] Settings persistence and safe storage failure.
- [ ] Desktop, landscape phone, portrait phone and tablet layouts.
- [ ] Performance profile on a lower-end Android device.

Automated geometry checks are necessary but are not a substitute for playing the level.


## Browser visual smoke coverage

`tests/browser-smoke.mjs` opens the game in Chromium at desktop landscape and touch portrait sizes. It verifies that the 11-frame character atlas, four-tile platform atlas and four-prop atlas load at their expected dimensions, checks the 16:9 reference frame, starts gameplay, samples the rendered canvas for colour variation, verifies the portrait orientation notice and records uncaught page errors. Screenshots are uploaded as the `tidebreak-visual-qa` workflow artifact. The 0.0.2.3 workflow passed on the current branch. The Chromium landscape screenshot was reviewed: the Tide-Spirit sheet, reef tile atlas and prop atlas render in the scene; the opening checkpoint beacon was moved clear of the spawn character after that review. Passing this check confirms asset loading and basic rendering only; it does not replace Android device testing.


## 1.0.3.0 — Expanded Drift verification (21 December 2026)

- Level 01 dimensions: 25,000 × 2,400 WU.
- Floorless critical route: 25 major reef shelves; maximum authored gap 320 WU (validator limit 360 WU).
- Current generated layout: 56 static colliders including the exit seal, 12 moving platforms, 24 hazards, 50 shards, 6 relics, 12 Tideglass Seeds, 8 Flow Gates and 6 checkpoints.
- Builder and runtime placement validator executed in an isolated geometry harness: no structural placement issues.
- Separate collectible clearance audit: zero overlaps with static platforms, hazard hitboxes or moving-platform travel envelopes.
- Checkpoints store pickup and seal-state snapshots; the initial checkpoint stores the empty starting state.
- Flow Gates activate on crossing the gate plane and recharge after 360 simulation ticks (six seconds at 60 Hz).
- GitHub Actions [run #89 — passed](https://github.com/LeFunStuff/TIDEBREAK/actions/runs/50910780971): placement audit, local server startup, desktop Chromium and touch browser checks all completed successfully. Screenshots are uploaded as the `tidebreak-visual-qa` artifact.
- Screenshot review of the preceding browser pass confirmed the opening camera, platform visibility, player scale and phone-landscape HUD. The final CSS pass corrected the distance label to 25,000 WU.

### Still outstanding

- Play the complete critical route manually and verify that every gap, vertical transfer and Flow Gate is genuinely reachable with the intended movement abilities.
- Physical Android landscape/portrait rotation, touch-control playability and real-device viewport behaviour.
- FPS, memory, thermal and audio testing on target Android hardware.
- Review all five sub-area transitions and the full level's visual pacing, not just the opening camera.

Passing browser QA does not prove the full level is fun, fair or complete. Keep PR #3 in draft and do not merge until hands-on route and Android checks are complete.


## 0.0.3.1 — Level Workshop and expanded vertical route

- Active Level 01 dimensions: 25,000 × 4,800 WU.
- Critical route: 30 narrower shelves, 440 WU horizontal gaps, up to 400 WU elevation changes, seven supported checkpoints.
- Gameplay objects: 15 moving platforms, 18 anchored spike groups, 15 roaming drifters, 7 springs, 10 Flow Gates, 10 currents, 5 water pockets, 60 shards, 8 relics and 15 Tideglass Seeds.
- The background uses discrete distant reef outcrops, leaving open water visible below and between them; no continuous floor collider is authored.
- `tools/level-editor.html` displays the same live runtime arrays and supports drag edits, numeric positioning, local persistence and JSON import/export.
- Browser QA checks the 25,000 × 4,800 WU world, floorless diagnostics, editor-to-runtime edit round-trip, desktop landscape, 915 × 412 touch landscape and portrait orientation notice.
- Passing structural/browser checks does not prove the complete route is reachable or fun. Hands-on playtesting on the target Android device remains outstanding.

## 0.0.3.9 verification

- Node audits: placement, diagnostics, production replay, AI bridge smoke and Lab tools audit all pass.
- Live headless-Chromium verification: bridge auto-connect on Lab load, all 21 MCP tools exercised, death/respawn at checkpoint, checkpoint persistence across reload (spawn-restore bug found and fixed), screenshots at start/mid/late level inspected visually.
- Still outstanding: physical Android touch/performance, GitHub Pages deployment, full Level 01 traversal proof.

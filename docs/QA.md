# TIDEBREAK QA and Verification

## 0.0.2.1 visual and viewport checks

- The game uses a fixed 1,440 × 810 WU logical camera at zoom 1.
- Canvas backing dimensions scale with device pixel ratio; camera dimensions and world coordinates remain unchanged.
- The 16:9 game frame uniformly scales and letterboxes in other viewport ratios; it is never independently stretched.
- Small touch devices in portrait show a rotate-to-landscape notice. If the player was in-game, simulation pauses and resumes in the same state after rotation.
- JavaScript source parses after the rendering and viewport changes.
- Visual rendering now includes layered reef parallax, sunbeams, caustic haze, carved ruins, broad kelp, textured platforms, a procedural tide-spirit player and a coordinated storybook HUD.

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

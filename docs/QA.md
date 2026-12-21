# TIDEBREAK QA and Verification

## 0.0.2.0 automated/source checks

- JavaScript source parses successfully using the JavaScript Function parser.
- Reproducible Node test added: run `node tests/placement-audit.mjs` from the repository root.
- The authored Level 01 layout was executed in an isolated geometry harness.
- Structural report: 28 static platforms, 6 moving platforms, 11 hazards, 108 shards, 4 relics, 4 Flow Gates and 5 checkpoints.
- All spikes matched their referenced ledge top and edge margins.
- All checkpoints had a stable floor support.
- Moving-platform travel remained inside the 5,000 WU boundary.
- The largest gap between consecutive main-route floor spans was 85 WU.
- The in-game validator is exposed at `window.TIDEBREAK_DIAGNOSTICS.placement`.

## Not yet verified

- Full browser gameplay from start to finish.
- Whether every intended jump, optional route, moving-platform transfer and collectible is reachable and enjoyable.
- Android physical-device touch usability.
- Portrait and landscape behaviour on a range of phone/tablet aspect ratios.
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

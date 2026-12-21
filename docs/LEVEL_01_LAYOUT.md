# Region 01 — The Drift — Level 01 Layout

**Build target:** 0.0.2.1  
**Length:** 5,000 WU  
**Status:** Re-authored; structural placement checks pass; hands-on playtest still required.

## Route structure

| WU range | Beat | Purpose |
| --- | --- | --- |
| 0–835 | The Sunken Approach | Teach the baseline jump, landing and first optional ledge route. |
| 835–2,205 | The Kelp Gallery | Introduce water movement, currents and the first moving-platform transitions. |
| 2,205–3,625 | The Broken Causeway | Combine vertical routes, springs, Flow Gates and more demanding hazard reads. |
| 3,625–5,000 | The Far Shore | Remix the established movement language and lead toward the level's exit landmark. |

These are sub-areas within Region 01, not separate regions.

## Authored gameplay geometry

- 7 floor spans form the critical route, with the largest authored gap kept below the validator's 110 WU threshold.
- 14 upper ledges create deliberate alternate-height routes, with longer sightlines and fewer redundant intermediate landings.
- 6 moving platforms bridge selected transitions.
- 4 springs provide deliberate launch opportunities.
- 4 Flow Gates reward controlled high-speed traversal and refresh dash.
- 11 spikes are attached to ledge/floor surfaces with landing margins; four are on the critical route to require deliberate jump timing.
- 4 drones patrol open-air transition spaces.
- 4 current fields and 2 water volumes introduce environmental movement variation.
- 5 checkpoints sit on stable floor spans.
- 54 shards trace wider, less cluttered authored movement arcs.
- 12 Tideglass Seeds form the primary objective; collecting any 8 opens the Ancient Seal at the far shore.
- 4 hidden Ancient Relics reward exploration away from the critical route.

## Visual presentation

The 0.0.2.1 pass presents this course as a warm, illustrated reef: layered cliff silhouettes, a sunken architectural skyline, broad swaying kelp, textured stone and mineral ledges, warm Tideglass crystals and a distinct tide-spirit traveller. The 16:9 logical camera is fixed at 1,440 × 810 WU, so all authored coordinates and the 5,000 WU course remain invariant across device resizing.

## Placement rules

- Gameplay objects are authored from explicit coordinates and support references.
- Decorative randomness is limited to background dressing; it does not decide platform, hazard, checkpoint or collectible positions.
- Spikes must remain attached to the named support surface top and preserve margins from its edges.
- Checkpoints must overlap a stable floor span and respawn at its surface.
- Moving platforms must remain inside the 5,000 WU level boundary throughout their full motion.
- Main-route floor gaps must remain within the authored traversal limit.
- Collectible trails should suggest movement arcs and optional exploration, not form arbitrary evenly spaced rows. Keep generous visual clearance around the player, hazards and landing zones; do not fill every empty stretch.

## Structural validator

The runtime creates `window.TIDEBREAK_DIAGNOSTICS`. The placement report checks:
- Static platform and gameplay-object bounds.
- Full moving-platform travel bounds.
- Spike-to-platform support and edge margins.
- Checkpoint-to-floor support.
- Maximum gap between consecutive main-route floor spans.

The current authored layout passes these checks. They do not prove that every jump is fun, fair or reachable; that requires gameplay testing.

## Playtest checklist

- [ ] Confirm the starting floor and first ledge are immediately readable.
- [ ] Test every gap with normal movement, jump and dash.
- [ ] Verify every moving platform can be reached and safely exited.
- [ ] Verify springs do not launch the player into unavoidable hazards.
- [ ] Verify currents and water volumes feel distinct without removing control.
- [ ] Confirm checkpoint respawns are safe and face the intended route.
- [ ] Confirm every shard/relic can be collected and no critical path requires an optional collectible.
- [ ] Complete the full level on keyboard.
- [ ] Complete the full level on Android touch controls.


## 0.0.3.0 placement and route-spacing update

The upper route now uses fourteen authored shelves rather than twenty-one, and ordinary shard trails have been reduced to fifty-four pickups. The new placement audit checks that every shard, relic and Tideglass Seed remains outside solid platform rectangles. Shard arcs near the moving platforms at x≈2,860 and x≈4,310 were raised, and the upper trail near x≈1,450 was adjusted to clear the shelf at y=350. Decorative landmarks are drawn behind collision geometry and do not participate in physics.

The route still spans exactly 5,000 WU. This pass improves visual breathing room and collectible clearance; it does not yet prove the full route is balanced or fun. That requires hands-on playtesting.

The latest visual density pass reduces foreground kelp clusters from seven to four per floor span (28 total), while retaining fourteen landmark props. This deliberately leaves larger quiet areas around the player, platforms and hazards.

# Region 01 — The Drift — Level 01 Layout

**Build target:** 0.0.2.0  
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
- 21 original upper ledges plus 20 additional reef shelves create stacked vertical climbs and alternate landing routes.
- The active route now includes 12 Tideglass Seeds. Collect any 8 to open the exit seal; all 12 are not required.
- Four Ancient Relics are optional secret collectibles, separate from the progression requirement.
- The exit seal is a full-height collision barrier at the final approach and is removed only after the seed threshold is reached.
- Dash refreshes on a new jump or a Flow Gate; holding Up with Shift performs a vertical dash. Drop-through has been removed.
- 6 moving platforms bridge selected transitions.
- 4 springs provide deliberate launch opportunities.
- 4 Flow Gates reward controlled high-speed traversal and refresh dash.
- 11 spikes are attached to ledge/floor surfaces with landing margins; four are on the critical route to require deliberate jump timing.
- 4 drones patrol open-air transition spaces.
- 4 current fields and 2 water volumes introduce environmental movement variation.
- 5 checkpoints sit on stable floor spans.
- 108 shards trace authored movement arcs.
- 4 hidden relics reward exploration away from the critical route.

## Placement rules

- Gameplay objects are authored from explicit coordinates and support references.
- Decorative randomness is limited to background dressing; it does not decide platform, hazard, checkpoint or collectible positions.
- Spikes must remain attached to the named support surface top and preserve margins from its edges.
- Checkpoints must overlap a stable floor span and respawn at its surface.
- Moving platforms must remain inside the 5,000 WU level boundary throughout their full motion.
- Main-route floor gaps must remain within the authored traversal limit.
- Collectible trails should suggest movement arcs and optional exploration, not form arbitrary evenly spaced rows.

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
- [ ] Confirm all 12 Tideglass Seeds are reachable and the 8-seed threshold opens the exit seal.
- [ ] Confirm the exit cannot be bypassed above, below or through the seal.
- [ ] Confirm the four optional relics are reachable without being required for completion.
- [ ] Confirm the player cannot chain ground dashes without jumping.
- [ ] Complete the full level on keyboard.
- [ ] Complete the full level on Android touch controls.

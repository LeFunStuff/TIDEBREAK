# Region 01 — The Drift — Level 01 Layout

**Build target:** 1.0.3.0  
**Dimensions:** 25,000 WU wide × 2,400 WU high  
**Status:** Expanded hand-authored route in implementation; structural audit and browser playthrough required before release.

## World structure

Level 01 is a continuous journey through five connected sub-areas. It is not a flat corridor and has no continuous floor. The player travels between isolated reef shelves with open water and abyss beneath and between them.

| WU range | Sub-area | Traversal identity |
| --- | --- | --- |
| 0–5,000 | The Sunken Approach | Establish movement language, broad landings, first currents and safe optional shelves. |
| 5,000–10,000 | The Kelp Cathedral | More vertical transfers, moving platforms and denser environmental storytelling. |
| 10,000–15,000 | The Broken Causeway | Larger elevation changes, hazard reads and deliberate Flow Gate lines. |
| 15,000–20,000 | The Abyssal Gardens | Deep drops, rising routes, optional relic shelves and stronger current control. |
| 20,000–25,000 | The Far Shore | Remixed traversal, final seed route and the sealed exit landmark. |

## Critical route

- 25 major reef shelves form the critical route across the full 25,000 WU.
- Each shelf is individually placed with deliberate elevation changes; the course rises and falls through the full vertical range.
- Main-route horizontal gaps are capped at 360 WU in the structural audit. This is a geometry guardrail, not proof of playability: jump/dash/air-control reachability still requires hands-on playtesting.
- Alternate ledges create optional high and low paths without blocking critical landing faces.
- Moving platforms provide selected transfers and alternate routes; they are not used to conceal an otherwise impossible critical gap.
- No continuous floor spans are allowed. Falling into the abyss returns the player to the latest activated checkpoint.

## Placement rules

- Spikes must be anchored to a real platform top with landing clearance.
- Drifters patrol open-water transfer spaces, not the centre of critical landing shelves.
- Collectibles must remain inside world bounds and outside solid platform geometry.
- Checkpoints activate only while grounded on their supported shelf.
- Pickups remain provisional until a checkpoint is activated. Respawning restores shards, seeds, relics and gate state to that checkpoint snapshot.
- Flow Gates restore dash only when the player crosses the gate plane. Each gate recharges after 360 simulation ticks (six seconds at 60 Hz).
- Hazard collision uses swept player movement so high-speed dashes cannot tunnel through hazards.

## Validation status

The placement audit checks dimensions, floorlessness, route shelf count, maximum authored gap, checkpoint support and object bounds. It cannot replace a full route playthrough on keyboard and Android touch controls. Reachability, hazard fairness, visual sightlines and device performance remain explicit QA gates.

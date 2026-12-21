# TIDEBREAK World Unit Standard

**Status:** Canonical coordinate convention for the project  
**Introduced:** 0.0.2.0 — The Reawakening  
**Fixed presentation:** 0.0.2.1 — The Illustrated Current

## Definition

A **World Unit (WU)** is one abstract unit in TIDEBREAK's game-world coordinate system.

A WU is:
- Not a metre, centimetre or other real-world distance.
- Not a physical screen pixel, CSS pixel or Android display pixel.
- A stable unit used for level dimensions, object dimensions, positions, velocities, collision geometry and camera movement.

The coordinate origin is at the top-left of the world. Positive X points right; positive Y points down.

## Camera relationship

The landscape reference viewport is 1,440 × 810 units. At camera zoom 1:

- In the 16:9 landscape reference layout, the camera displays 1,440 WU horizontally × 810 WU vertically.
- The logical viewport is fixed at 1,440 × 810 WU. The presentation frame preserves 16:9 and scales uniformly to fit available space. If the available screen has a different aspect ratio, unused space becomes letterboxing rather than stretching or cropping the game world. On small touch devices in portrait orientation, gameplay pauses behind a rotate-to-landscape prompt.
- At zoom 1, one WU maps to one logical canvas coordinate. The browser scales the logical canvas uniformly to the fixed-aspect game frame. It must never stretch the canvas independently on either axis.

The conceptual mapping is:

`screenX = (worldX - cameraX) × zoom + viewportOffsetX`

`screenY = (worldY - cameraY) × zoom + viewportOffsetY`

Changing a device's resolution, CSS size or pixel density must not change a level's WU dimensions. Camera zoom changes how much of the world is visible; it does not resize the world.

## Current scale references

| Reference | Size |
| --- | ---: |
| Landscape reference camera width | 1,440 WU |
| Logical camera height | 810 WU |
| Player collision body | 28 × 42 WU |
| Active Level 01 | 5,000 WU long |
| Standard future level target | 25,000 WU long |
| Campaign target | 50 levels across 5 regions |

At zoom 1 in the 16:9 landscape reference viewport:
- 5,000 WU is approximately 3.47 camera widths.
- 25,000 WU is approximately 17.36 camera widths.

Portrait touch play is paused and asks for landscape orientation. Returning to landscape resumes the same camera, player position, physics state and level progress.

This is a screen-space comparison, not a statement about real-world distance.

## Simulation relationship

The current simulation advances at a fixed 60 steps per second. Existing movement values are expressed per simulation step:

- Horizontal speed is in WU per fixed step.
- Vertical speed is in WU per fixed step.
- Gravity is in WU per fixed-step squared.
- Collision sizes and tolerances are in WU.

For example, the current maximum ordinary ground speed is approximately 8.2 WU per step, and the current gravity constant is 0.58 WU per step squared. These are tuning values, not real-world physical measurements.

When introducing new systems, use WU consistently. Prefer clearly named values such as `speedWUPerSecond` or `accelerationWUPerSecondSquared` for new APIs; do not silently mix those with the legacy per-step values. Any conversion between per-second and per-step values must be explicit.

## Level authoring rules

1. Every level declares an explicit length in WU.
2. Gameplay objects must remain inside the level's declared bounds unless a documented transition requires otherwise.
3. Platform, hazard, collectible, checkpoint, enemy and moving-platform dimensions are authored in WU.
4. Camera zoom and device resolution must never be used to compensate for bad level dimensions or placement.
5. Do not scale an old level by simply multiplying or dividing all X coordinates. Re-author geometry and encounter spacing so jumps, safe landing areas and route rhythm remain intentional.
6. Keep the level's critical route readable. Optional routes can extend vertically or branch horizontally, but must have deliberate entrances, exits and recovery logic.
7. Use the runtime placement validator and hands-on playtests together.

## Campaign convention

The campaign design target remains approximately 25,000 WU per level. Level 01 is a deliberate shorter exception at 5,000 WU while the core game is rebuilt and tested.

The source keeps these concepts separate:
- `CAMPAIGN_LEVEL_LENGTH = 25000`
- `LEVEL_LENGTH = 5000` for the active Level 01
- `WORLD = LEVEL_LENGTH` for the active collision/render boundary

Future levels should declare their own length rather than inherit Level 01's temporary length.

## Real-world conversion

No conversion from WU to metres is defined or required. TIDEBREAK is a stylized platform adventure, not a physically scaled simulator. If a future mechanic needs real-world measurements, define a separate conversion for that mechanic rather than redefining WU.

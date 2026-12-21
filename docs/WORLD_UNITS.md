# TIDEBREAK World Unit Standard

**Status:** Canonical coordinate convention  
**Current Level 01:** 25,000 WU × 2,400 WU

## Definition

A World Unit (WU) is one abstract unit in TIDEBREAK's game-world coordinate system. It is not a metre or a physical screen pixel. Positions, dimensions, velocities and collision geometry use WU consistently.

The origin is at the top-left of the world. Positive X points right; positive Y points down.

## Camera relationship

At zoom 1, the 16:9 landscape reference camera displays 1,440 × 810 WU. The camera follows the player in both axes. The world remains 25,000 × 2,400 WU regardless of device resolution, CSS dimensions or pixel density.

- Landscape canvases fill the available viewport without stretching world objects.
- The camera adapts its horizontal span to the viewport aspect ratio.
- The camera can travel vertically through the 2,400 WU level height.
- Portrait play remains paused behind the rotate-to-landscape prompt on small touch devices.

## Level scale

- Level 01: 25,000 WU wide × 2,400 WU high.
- At the reference camera width, the level spans approximately 17.36 viewport widths.
- Campaign planning target: 5 regions × 10 levels, with 25,000 WU as the standard full-length level target.

## Placement conventions

- Every gameplay object must be inside world bounds.
- Critical route platforms are isolated shelves; continuous floor spans are prohibited.
- Critical-route gaps are structurally limited to 360 WU, then must be validated against actual movement physics.
- Checkpoints must sit on stable, reachable route platforms.
- Decorative scenery must not obscure player, platform, hazard or collectible silhouettes.

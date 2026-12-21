# TIDEBREAK — The Lost Current

**Development build:** 0.0.2.1 — The Illustrated Current  
**Genre:** story-driven physics platform adventure  
**Current playable focus:** Region 01 · The Drift · Level 01  
**Current level length:** 5,000 World Units (WU)  
**Campaign target:** 5 regions × 10 levels; approximately 25,000 WU per level

TIDEBREAK is an original underwater adventure built around expressive movement, a deep and playful physics system, deliberate platforming, exploration, environmental storytelling and a cohesive visual identity.

Its design takes high-level inspiration from *Celeste* (precision and fair challenge), *Cats are Liquid* (fluid movement and atmosphere), and *Hollow Knight* (world identity, exploration and environmental storytelling). TIDEBREAK has its own setting, characters, mechanics, art direction and story.

## Current development status

- Level 01 has been re-authored as a 5,000 WU course.
- Gameplay placements are authored against real surfaces and route beats; a runtime placement validator checks level bounds, spike anchoring, checkpoint support and main-route gaps.
- Existing movement foundations remain: acceleration, air control, buffered/coyote-time jumps, double jump, wall movement, dash, springs, moving platforms, water forces, currents, Flow Gates and checkpoints.
- The static platform visuals are cached in render chunks; fixed-step rendering uses interpolation and particle growth is capped.
- The visual overhaul introduces an illustrated storybook reef environment, layered parallax cliffs, warm sunbeams, carved ruins, broad kelp fronds, textured stone platforms, readable warm-colour collectibles and an original animated tide-spirit traveller.
- The HUD and menus have a coordinated field-journal identity with chapter framing, clear objective readout, brass/stone details and responsive hierarchy.
- The game uses a fixed 1,440 × 810 logical camera and 16:9 presentation. Resizing uniformly scales/letterboxes the game; it never changes world geometry or stretches the scene. Touch devices in portrait receive a rotate-to-landscape prompt, and the running simulation pauses without resetting progress.
- The interface has a title flow, a one-level campaign selector, settings for audio/reduced effects and local settings/best-score/completion storage.
- Only Level 01 is playable. The other 49 campaign levels are planned, not implemented.
- Browser playthrough, physical Android testing and measured performance profiling remain outstanding.

## Visual identity

The 0.0.2.1 rendering pass establishes TIDEBREAK's own storybook reef look: deep blue-green water, warm sunlit stone, mossy greens, antique-brass details, carved ruins, broad kelp, and an expressive tide-spirit traveller. The world is drawn with original procedural Canvas artwork; it does not copy the art, characters, maps or UI of its inspirations.

## World Units

World Units (WU) are abstract game-space coordinates, not metres and not device pixels. At camera zoom 1, the 16:9 landscape reference view is 1,440 WU wide × 810 WU high; the game presentation remains 16:9 and is uniformly letterboxed where necessary; portrait touch play asks the player to rotate to landscape. The current player is 28 × 42 WU. See [World Units](docs/WORLD_UNITS.md) for the coordinate convention, camera mapping and campaign scale.

- Current Level 01: 5,000 WU ≈ 3.47 logical viewport widths.
- Future standard level: 25,000 WU ≈ 17.36 logical viewport widths.

## Run locally

Open `index.html` in a modern browser or serve the repository with any static file server. No build tools, paid services or runtime package installation are required.

## Controls

| Action | Keyboard | Touch |
| --- | --- | --- |
| Move | A/D or ←/→ | Left/right |
| Jump / second air impulse | Space, W or ↑ | Jump |
| Dash | Shift | Dash |
| Vertical dash | Hold ↑ + Shift | Hold jump + dash |
| Vertical dash | Hold ↑ + Shift | Hold jump + dash |
| Pause | Esc or Pause | Pause |
| Restart | R or Restart | Restart |
| Audio | M or Audio | Audio |

## Repository layout

- `index.html` — static application shell.
- `css/main.css` — interface and responsive presentation.
- `js/game.js` — current game runtime, simulation, authored Level 01 and rendering.
- `docs/` — world-unit standard, level layout, art direction, story framework, architecture and QA notes.
- `tests/placement-audit.mjs` — dependency-free structural audit for the authored Level 01 geometry.

The runtime has been separated from the HTML and CSS as the first step toward a more maintainable system. It is not yet fully split into independent physics, rendering, level, audio and UI modules.

## QA

Run `node tests/placement-audit.mjs` from the repository root for a reproducible placement audit. The game also exposes `window.TIDEBREAK_DIAGNOSTICS` in the browser console. Its placement report checks authored gameplay objects and reports whether the current Level 01 layout passes its structural checks.

These checks do not replace hands-on gameplay testing. Verify keyboard, touch, movement feel, collisions, checkpoint recovery, menu flows, audio, portrait/landscape layouts and performance on actual target devices before calling the build release-ready.

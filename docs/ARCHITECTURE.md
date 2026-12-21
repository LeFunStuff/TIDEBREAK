# TIDEBREAK Architecture

## Current delivery model

TIDEBREAK remains a free static-browser project with no required build system, package installation or paid runtime service.

- `index.html` contains the document shell and game canvas.
- `css/main.css` contains layout, HUD, menus and responsive styling.
- `js/game.js` currently contains the game runtime, physics, level construction, rendering, audio, input and save logic.

Separating the HTML shell, CSS and JavaScript is the first structural step. The runtime is still a single file and must not be described as fully modular.

## Intended module boundaries

As the game expands, split the runtime into clear systems:

- `js/core/` — game loop, state, timing and diagnostics.
- `js/physics/` — movement, collision, forces and contact resolution.
- `js/world/` — entities, platforms, hazards and world interactions.
- `js/levels/` — level manifests, authored geometry and encounter data.
- `js/rendering/` — camera, environment, materials, effects and player rendering.
- `js/ui/` — title flow, HUD, menus, settings and accessibility.
- `js/audio/` — ambience, sound effects and audio preferences.
- `js/save/` — versioned local persistence and migration.
- `tests/` — deterministic physics, placement and progression tests.

Keep module boundaries browser-native and dependency-free unless a future decision explicitly justifies a build tool.

## Runtime principles

- Fixed-step simulation with bounded catch-up.
- Rendering must be separate from simulation timing.
- Camera and device scaling must not change world geometry.
- Static world visuals should be cached where possible.
- Dynamic entities and effects should be culled or budgeted.
- Level data should be authored and testable independently from rendering.
- Save data must be versioned, validated and safe to recover from corruption or unavailable storage.

## Future save schema

The save system should evolve toward a versioned record containing settings, unlocked/completed levels, collectible/relic progress and best results. Mid-level checkpoint persistence should be a deliberate design decision, not an accidental side effect.

## Compatibility

Keep the project deployable as a static GitHub Pages site. Do not introduce paid APIs or a server dependency for core gameplay.

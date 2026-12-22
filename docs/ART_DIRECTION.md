# TIDEBREAK Art Direction

## Creative direction

TIDEBREAK is an original, story-driven underwater fantasy platform adventure. Its visual identity should feel atmospheric, tactile, expressive and unmistakable—not like a generic neon sci-fi game.

The drowned world should feel ancient and inhabited by the traces of things that existed before the traveller arrived. The player and gameplay surfaces must remain readable even when the environment is visually rich.

## Inspiration principles

Use high-level design lessons, never copied expression:

- **Celeste:** clear silhouettes, readable hazards, precision-first presentation, and feedback that makes movement feel intentional.
- **Cats are Liquid:** expressive fluid motion, strong atmosphere, and environments that respond to the player's movement.
- **Hollow Knight:** memorable locations, cohesive shape language, environmental storytelling, and a world that rewards curiosity.

Do not reproduce their characters, art, maps, music, animations, names, UI compositions or distinctive assets.

## TIDEBREAK's own visual language

- **Material identity:** worn stone, eroded metal, translucent mineral, soft organic growth, suspended silt and luminous water.
- **Shape language:** flowing arcs and ribbons contrasted with broken architectural silhouettes and strong readable platform edges.
- **Lighting:** directional shafts, restrained caustics, local light sources and depth haze. Glow is an accent, not a substitute for form.
- **Colour:** deep blue-green foundations with controlled warm accents for relics, springs and important story objects.
- **Player readability:** the traveller should remain the brightest clear focal point, with animation and silhouette changes communicating state.
- **Environmental storytelling:** ruins, symbols, abandoned structures and sound motifs should imply history without relying on walls of text.
- **UI identity:** a coherent typographic system, deliberate spacing, strong hierarchy, legible contrast, responsive layout and accessible touch targets.

## Implemented 0.0.2.2 art pass

The current browser build combines procedural Canvas illustration with authored local SVG game assets:

- A layered storybook seascape with distant reef silhouettes, a warm sun disc, broad soft light shafts, haze, caustic patches and parallax depth.
- Monumental ruined architecture with carved stone faces, inset windows, worn edges and broken silhouettes.
- Broad multi-frond kelp with leaf shapes and slow current-driven sway.
- Water volumes and current fields represented by translucent flowing bands and surface lines.
- Platforms with layered material gradients, bevels, mineral flecks, stone joints and moss-like edges; glass and seal surfaces have distinct treatments.
- Warm Tideglass Seeds, antique relics, brass-like Flow Gates, shell/brass springs and readable rose-stone hazards.
- An original small tide-spirit traveller with a pear-shaped body, mantle, crest, expressive eyes, fins and state-based motion.
- A coordinated field-journal HUD, chapter marker, objective readout, framed panels and landscape-only orientation guidance.

The art is deliberately original. The references inform readability, atmosphere and movement feedback, not copied assets or compositions. The environment remains a hybrid of authored sprite/tile assets and procedural atmosphere. Later production can expand the atlas with additional foreground props, enemy animation and region-specific tile families while preserving the same palette and shape language.

## Player animation states

The 0.0.2.3 sprite sheet provides idle, blink, four-frame run, jump, fall, dash, landing and dedicated swimming poses. All 10 transformed poses are centred within their 64px frame cells. State selection follows the simulation; running cycles at a controlled cadence, idle includes a blink, and landing has its own compressed pose. Wall movement currently reuses the fall pose, while swimming uses its dedicated sprite pose with water particles. Double-jump, damage, checkpoint and respawn-specific animation remain future asset work.

## Region identity

Each region must have its own palette, lighting rules, material vocabulary, architecture, ambient sound and movement identity. Level 01 remains entirely within Region 01 — The Drift. The four named route beats are local sub-areas, not blended regions.

## Production rule

Prefer a smaller number of well-designed, reusable visual assets and strong composition over large amounts of random decoration. Every visual effect must preserve gameplay readability and have a performance budget.


## Asset integrity pass — 0.0.2.3

The first sprite atlas contained invalid SVG transform syntax, which could prevent the character poses from rendering in their intended frame positions. All ten affected transforms have been corrected and each pose is centred within its 64 × 64 cell. Platform atlas sampling now uses a less compressed vertical crop. Environmental prop rendering preserves the source atlas's 4:5 aspect ratio instead of stretching each ruin to fit arbitrary rectangles.


## 1.0.3.0 — Expanded vertical composition

Level 01 now spans 25,000 × 2,400 WU and is composed as a floorless vertical reef journey. The five sub-areas each need a distinct silhouette and atmosphere while remaining part of Region 01 — The Drift.

- Compose each camera view around a clear landing target, readable hazard silhouette and one primary route cue. Keep collectible trails legible without turning them into visual noise.
- Use elevation changes to reveal distant architecture, deep water columns, kelp canopies and shafts of light. Avoid repeating one platform-and-ruin silhouette across the entire level.
- Major reef shelves are stable, high-contrast gameplay surfaces. Optional shelves may be thinner, more translucent or more organic, but their landing faces must remain obvious.
- Drifters belong in open-water transfer spaces. Thorn growth belongs on platform edges or optional ledges, never hidden behind foreground decoration.
- Moving platforms, springs and Flow Gates require distinct silhouettes and state feedback. A charged gate must read as traversable; a recharging gate must not falsely imply that it will restore dash.
- Negative space is intentional: leave clear water around the player, jump arcs, dash paths and landing zones. Do not fill every empty region with kelp, particles or ruins.
- Keep decoration behind the gameplay plane and cull it by camera. Every region of the level should have a recognisable environmental beat rather than random prop distribution.

The new route's geometry has passed structural and collectible-clearance checks. The visual composition still needs browser screenshot review at desktop and short landscape phone sizes, followed by a real Android playthrough.


## 0.0.3.5 — Render stability and production verification

- Screen shake is now deterministic per simulation tick rather than random per rendered frame, preventing high-frequency visual jitter when the display refreshes between physics steps.
- The renderer paints an opaque base frame before applying camera shake, so translated scene edges cannot reveal uninitialised black canvas pixels during impact effects.
- Production route verification is a gameplay-readability tool as well as a physics check: a candidate is only labelled verified after the actual game loop reaches its requested landing region. The visual map remains a planning aid, not proof of reachability.
- Preserve clear separation between gameplay geometry and environmental decoration. Keep hazard edges, landing faces, moving-platform envelopes, Flow Gate centres and collectible silhouettes readable at both desktop and short landscape phone scales.

## 0.0.3.9 — Storybook reef overhaul

- Palette brightened: luminous teal/aqua water, warm sandstone, coral pink/orange, brass and pearl accents; dramatic sunbeams and sparkle over gloom, softer colours, pronounced shapes without over-detail.
- All atlases redrawn cohesively and six new ones added (ambient creatures, collectibles, flora/coral, background silhouettes, UI ornaments, particles) via `tools/generate-assets.py`; same filenames/cell layouts for existing atlases.
- Water/current volumes are feathered organic gradients with flowing bands — never hard rectangles. Ambient fish/jellyfish, plankton, foreground fronds and living platform edges fill negative space without hiding landing faces, hazards or collectibles.

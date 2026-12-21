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

## Implemented 0.0.2.1 visual pass

The current browser build uses original procedural Canvas illustration rather than external sprite sheets:

- A layered storybook seascape with distant reef silhouettes, a warm sun disc, broad soft light shafts, haze, caustic patches and parallax depth.
- Monumental ruined architecture with carved stone faces, inset windows, worn edges and broken silhouettes.
- Broad multi-frond kelp with leaf shapes and slow current-driven sway.
- Water volumes and current fields represented by translucent flowing bands and surface lines.
- Platforms with layered material gradients, bevels, mineral flecks, stone joints and moss-like edges; glass and seal surfaces have distinct treatments.
- Warm Tideglass Seeds, antique relics, brass-like Flow Gates, shell/brass springs and readable rose-stone hazards.
- An original small tide-spirit traveller with a pear-shaped body, mantle, crest, expressive eyes, fins and state-based motion.
- A coordinated field-journal HUD, chapter marker, objective readout, framed panels and landscape-only orientation guidance.

The art is deliberately original. The references inform readability, atmosphere and movement feedback, not copied assets or compositions. This is a procedural art foundation; later production can replace selected elements with authored hand-painted sprites while preserving the same palette and shape language.

## Player animation states

The 0.0.2.1 runtime now has an original tide-spirit silhouette and initial procedural states for idle, running, ascent, apex, falling, wall movement, swimming and dash. Further authored states are still needed for acceleration, jump takeoff, landing, double jump, damage, checkpoint activation and respawn. Each state needs a readable silhouette and proportionate feedback.

## Region identity

Each region must have its own palette, lighting rules, material vocabulary, architecture, ambient sound and movement identity. Level 01 remains entirely within Region 01 — The Drift. The four named route beats are local sub-areas, not blended regions.

## Production rule

Prefer a smaller number of well-designed, reusable visual assets and strong composition over large amounts of random decoration. Every visual effect must preserve gameplay readability and have a performance budget.

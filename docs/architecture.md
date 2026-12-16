# Architecture — `cozy-lure`

## Layer Dependency Graph

```text
src/data/              (Pure static catalogs: species, maps, lures, upgrades, recipes, hotspots, assets)
   │
   ▼
src/game/simulation/   (Pure TS physics, lure cadence, fish AI FSM, reel tension, economy — NO DOM/React)
   │
   ├──▶ src/game/renderer/ (HTML5 Canvas 2D 180×320, perspective projection, 1px sprite highlight, scenes)
   ├──▶ src/game/audio/    (Web Audio API buses: ambient, sfx, master)
   └──▶ src/store/         (Zustand game state + action dispatchers)
           │
           ├──▶ src/services/ (Supabase anonymous auth + debounced cloud/local sync)
           └──▶ src/ui/       (Icon-first React overlays, safe-area HUD, modals)
```

## Key Invariants
- **Logical Resolution**: `540×960` (9:16 Hi-Bit) rendered onto a full-viewport canvas with `imageSmoothingEnabled = true` (`high`).
- **Input Handling**: `touch-action: none` on game canvases prevents mobile scroll/pull-to-refresh during swipe-up cast and swipe-down lure retrieve.
- **Separated Diegetic Props**: `camp_bg_base` contains no interactive props; `prop_campfire`, `prop_backpack`, `prop_tank`, and `prop_map_sign` are rendered independently so they can pulse, squash/stretch, and draw 1px pixel highlights on interaction.

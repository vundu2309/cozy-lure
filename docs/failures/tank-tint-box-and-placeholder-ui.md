# Tank Depth Tint Box & Low-Res Crushed Sprites / UI Placeholders

## Summary
During visual playtesting on `http://localhost:5173/`, three visual defects were caught:
1. Back-layer fish inside the Glass Tank showed a visible dark translucent square bounding box around the fish sprite.
2. Backpack / Catch / Cooking / Map UI modals and the in-lake lure rendered flat CSS colored rectangles instead of real pixel-art sprites.
3. Gemini high-res pixel art (`1530×2720`, `1024×1024`) was crushed down to `180×320` / `48×48` using `nearest` sampling, causing jagged/shattered edges.

## Root Cause
- `tankScene.ts` drew `ctx.fillRect(-drawW / 2, -drawH / 2, drawW, drawH)` after drawing the transparent fish sprite, tinting transparent pixels too.
- `lure_*` and `dish_*` sprites had not been generated yet, so UI components fell back to CSS colored divs.
- `postprocess-pixel.mjs` used `sharp.kernel.nearest` from non-integer Gemini grids into a low `180×320` canvas.

## Detection
- `scripts/check-drift.mjs` enforces:
  1. `LOGICAL_WIDTH >= 540` in `src/game/renderer/perspective.ts`.
  2. `tankScene.ts` must NOT call `ctx.fillRect` after drawing fish sprites (must use `getTintedSpriteCanvas` `source-atop` compositing).
  3. `src/ui/` must NOT contain `linear-gradient` placeholder swatches.
  4. All 23 assets in `src/data/assetManifest.ts` must exist under `public/assets/`.

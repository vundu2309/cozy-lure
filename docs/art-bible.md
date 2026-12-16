# Art Bible — `cozy-lure`

## Visual Direction
- **Style**: Cozy 16-bit SNES/GBA pixel art, warm sunlit forest greens, tranquil turquoise-emerald lake water, golden campfire light, crisp pixel edges (no anti-aliasing, no blur).
- **Canvas**: `540×960` logical pixels (9:16 Hi-Bit portrait), processed from Gemini outputs with `lanczos3` + 2-pass chroma defringe so pixel-art clusters stay crisp and unbroken.
- **Depth Hierarchy**:
  - **Far plane**: Misty forest silhouettes, distant hills, smaller scale (`0.35x–0.5x`), cooler desaturated greens/blues.
  - **Midground**: Tent, wooden map sign, mid-lake water ripples & fish shadows (`0.55x–0.9x`).
  - **Foreground**: Campfire, backpack, glass tank, shore reeds, first-person fishing rod (`1.0x–1.35x`), crisp warm outlines.

## Separation & Chroma Key Rules
1. **Backgrounds (`180×320`)**: `camp_bg_base.png` MUST be an empty camp clearing + tent + forest depth WITHOUT campfire, backpack, glass tank, or map sign drawn in.
2. **Separated Interactive Props (`48×48`) & Fish (`48×24` / `64×32`) & Icons (`16×16` / `32×32`)**: Generated on flat `#FF00FF` magenta chroma key background so `scripts/art-pipeline/postprocess-pixel.mjs` extracts clean transparency and `spriteHighlight.ts` renders an exact 1px pixel highlight silhouette.

## Gemini Style Primer
> 16-bit cozy pixel art, clean crisp pixel clusters, limited warm forest and emerald lake palette, subtle atmospheric depth (distant objects smaller and slightly misty, foreground objects larger and sharper), no anti-aliasing, no text, no watermark.

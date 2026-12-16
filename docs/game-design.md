# Game Design & Formulas — `cozy-lure`

## 1. First-Person Lake Perspective (`180×320`)
- Horizon sits at `y = 104`, shoreline at `y = 266`.
- `depthNorm ∈ [0, 1]`: `0` = near shoreline, `1` = far horizon.
- Non-linear foreshortening:
  - `t = 1 - depthNorm` (near = 1, far = 0)
  - `screenY = horizonY + (shoreY - horizonY) * (t ** 1.45)`
  - `perspectiveScale = 0.36 + 0.99 * (t ** 1.15)` (far `0.36x` → near `1.35x`)
  - Horizontal width narrows toward horizon: `halfSpanX = 28 + 60 * t`

## 2. Swipe-Up Cast Physics
- Valid cast gesture: pointer swipe UP (`dy <= -28` CSS px).
- Lateral angle `theta = clamp(atan2(dx, -dy), -35°, +35°)` → maps to `targetX ∈ [-0.88, +0.88]`.
- Distance energy combines swipe length and swipe velocity, scaled by rod `castPower`:
  - `depth = clamp(basePower * rod.castPower, 0.14, 0.96)`

## 3. Swipe-Down Lure Retrieve
- Valid retrieve gesture during `RETRIEVING`: pointer swipe DOWN (`dy >= 10` CSS px).
- Normalized pull length `lenNorm = clamp(dy / viewportHeight, 0.03, 0.45)`.
- Speed in `px/s` classifies retrieve cadence:
  - `SLOW`: `< 260 px/s` (gentle steady crawl; lure sinks toward bottom)
  - `STEADY`: `260..580 px/s` (balanced swim in mid column)
  - `TWITCH`: `>= 580 px/s` AND `dy < 95 px` (short sharp jerk; high flash attraction)
  - `FAST`: `>= 580 px/s` AND `dy >= 95 px` (rapid high-speed wake near surface)

## 4. Fish AI FSM (`game-ai`)
States: `PATROL → CURIOUS → CHASE → STRIKE → SPOOKED`
- Hysteresis dwell (`0.35s`) prevents single-frame state flicker.
- Attraction score combines cadence match (`0.45`), lure match (`0.35`), water column alignment (`0.20`), plus campfire recipe luck/rare buffs.

## 5. Economy & Progression
- **Rod Upgrades (Lv.1–5)**: `0`, `80`, `200`, `420`, `800` coins.
- **Glass Tank Capacity (Lv.1–4)**: `6` (0), `12` (100), `20` (260), `32` (550) coins.
- **Lures**: `mini_spoon` (0), `soft_frog` (60), `minnow` (130), `crankbait` (220), `topwater_popper` (320).

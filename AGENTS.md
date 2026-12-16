# AGENTS.md — `cozy-lure`

## Project Overview
`cozy-lure` is a **mobile-portrait (9:16) 16-bit cozy pixel-art lure fishing web game**.
Players start at a forest **Camp** (tap directly on Campfire, Backpack, Glass Tank, or Map Sign sprites), inspect kept catches in the **Glass Tank**, and fish in **first-person perspective** at Map 1 (*Hồ Rừng Xanh* — Southeast Asian forest lake) by swiping UP to cast and swiping DOWN to retrieve lures at specific speeds.

## Tech Stack
- **Build & UI**: Vite 6, React 19, TypeScript (strict), Tailwind CSS v4, Zustand 5
- **Game Engine**: Custom HTML5 Canvas 2D pixel-perfect engine (`180×320` logical resolution, `imageSmoothingEnabled = false`)
- **Audio**: Web Audio API procedural synthesizer (`ambient`, `sfx`, `master` buses)
- **Backend**: Supabase (Anonymous Guest Auth + Postgres + RLS), with localStorage fallback
- **Hosting**: Vercel + GitHub (`vundu2309/cozy-lure`)

## Verification Commands
Run before finishing any task or opening a PR:
- `pnpm run verify` — runs `typecheck`, `lint`, `test:unit`, `check:drift`, and `build`
- `pnpm run test:e2e` — runs Playwright mobile portrait (`390×844`, touch enabled) E2E suite
- `pnpm run check:drift` — enforces architecture, biology, UI, and asset invariants

## Architectural Boundaries
1. **Pure Simulation Isolation**: Files in `src/game/simulation/` MUST NOT import `react`, `react-dom`, `zustand`, or reference `window` / `document`. They run deterministically in Node (Vitest) and browser.
2. **Diegetic & Icon-First UI**:
   - Minimize text and floating buttons across all scenes. Use pixel icons + compact numbers for units and actions (`[Coin]`, `[Tank]`, `[Scale]`, `[Ruler]`, `[Sell]`, `[Keep]`, `[Fire]`, `[Upgrade]`, `[Camp]`).
   - All Camp Hub entry points (`campfire`, `backpack`, `tank`, `map_sign`) MUST be separately rendered sprites placed over the base background with a 1px pixel highlight outline and mobile-friendly hitboxes (`>= 24×24` logical px / `>= 48×48` CSS px). Never cover the Camp scene with floating text navigation bars.
3. **Perspective Depth Rule**:
   - Every scene must preserve spatial depth (far objects smaller and slightly hazed, near objects larger and sharper) using `src/game/renderer/perspective.ts`.
4. **Real Fish Biology Rule**:
   - Never invent fictional fish species. Every entry in `src/data/fishSpecies.ts` MUST have a valid two-word Latin `scientificName`, realistic weight/length ranges, biological `depthRange`, non-empty `preferredSpeeds`, and valid `mapIds`.
5. **TypeScript Strictness**:
   - Never use `any`. Handle indexed lookups safely (`noUncheckedIndexedAccess: true`).

## Documentation & Failure Memory
- Specs & architecture live in `docs/` (`architecture.md`, `game-design.md`, `fish-catalog.md`, `art-bible.md`).
- When a user-visible or recurring bug occurs, add a failure note under `docs/failures/<slug>.md` with `## Summary`, `## Root Cause`, and `## Detection` (checked by `check-drift.mjs`).

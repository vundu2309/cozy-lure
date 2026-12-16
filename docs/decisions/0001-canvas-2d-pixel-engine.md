# ADR 0001: HTML5 Canvas 2D Pixel-Perfect Engine + React 19 + Vite

## Status
Accepted

## Context
`cozy-lure` targets mobile portrait web browsers (`390×844` and similar 9:16 screens) with crisp `180×320` 16-bit pixel art, perspective lake water projection, direct-touch diegetic props with 1px pixel outline highlights, and gesture-driven casting/lure retrieval.

## Decision
Use a custom **HTML5 Canvas 2D (`imageSmoothingEnabled = false`)** renderer paired with **React 19 + Tailwind CSS v4** for compact icon-first modals, and **pure TypeScript simulation modules** under `src/game/simulation/`.

## Consequences
- Zero engine bundle bloat (<60 KB gzipped app shell) for fast mobile loading on Vercel.
- Deterministic pure-TS physics/AI can be unit tested in milliseconds via Vitest without a browser DOM.
- Full control over 1px sprite silhouette highlighting and non-linear lake perspective projection.

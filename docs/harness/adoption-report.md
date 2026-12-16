# Harness Engineering Adoption Report

- **Target Repo**: `cozy-lure`
- **Enforced Checks (`pnpm run verify`)**:
  1. `tsc --noEmit` (strict TypeScript + `noUncheckedIndexedAccess`)
  2. `eslint .` (`no-explicit-any`, React hooks rules)
  3. `vitest run` (simulation physics, lure cadence, fish AI FSM, economy)
  4. `node scripts/check-drift.mjs` (biological data integrity, pure simulation boundary, separated camp sprite hitboxes, failure memory format, asset manifest integrity)
  5. `vite build` (production bundle check)
- **Playable E2E (`pnpm run test:e2e`)**: Playwright mobile portrait (`390×844`) touch verification.
- **CI**: `.github/workflows/ci.yml` executes `pnpm run verify` on push/PR.

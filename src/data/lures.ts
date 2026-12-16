import type { LureDefinition, LureId } from '@/game/simulation/types';

export const LURES: LureDefinition[] = [
  {
    id: 'mini_spoon',
    name: 'Mini Spoon',
    price: 0,
    buoyancy: 'sinking',
    preferredDepthMin: 0.25,
    preferredDepthMax: 0.95,
    sinkRatePerSec: 0.16,
    actionBonus: 1.0,
    colorPrimary: '#e3e8eb',
    colorAccent: '#d95763',
  },
  {
    id: 'soft_frog',
    name: 'Soft Frog',
    price: 60,
    buoyancy: 'topwater',
    preferredDepthMin: 0.0,
    preferredDepthMax: 0.18,
    sinkRatePerSec: -0.25,
    actionBonus: 1.15,
    colorPrimary: '#63ab3f',
    colorAccent: '#e8d258',
  },
  {
    id: 'minnow',
    name: 'Minnow',
    price: 130,
    buoyancy: 'mid',
    preferredDepthMin: 0.25,
    preferredDepthMax: 0.6,
    sinkRatePerSec: 0.05,
    actionBonus: 1.2,
    colorPrimary: '#98c1d9',
    colorAccent: '#f4a261',
  },
  {
    id: 'crankbait',
    name: 'Crankbait',
    price: 220,
    buoyancy: 'sinking',
    preferredDepthMin: 0.45,
    preferredDepthMax: 0.85,
    sinkRatePerSec: 0.12,
    actionBonus: 1.28,
    colorPrimary: '#e76f51',
    colorAccent: '#f4d35e',
  },
  {
    id: 'topwater_popper',
    name: 'Popper',
    price: 320,
    buoyancy: 'topwater',
    preferredDepthMin: 0.0,
    preferredDepthMax: 0.12,
    sinkRatePerSec: -0.35,
    actionBonus: 1.35,
    colorPrimary: '#f25c54',
    colorAccent: '#ffffff',
  },
];

export function getLureById(id: LureId): LureDefinition {
  const found = LURES.find((l) => l.id === id);
  return found ?? LURES[0]!;
}

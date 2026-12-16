import type { RodUpgradeLevel, TankUpgradeLevel } from '@/game/simulation/types';

export const ROD_UPGRADES: RodUpgradeLevel[] = [
  { level: 1, castPower: 0.72, control: 1.0, lureAction: 1.0, price: 0 },
  { level: 2, castPower: 0.82, control: 1.15, lureAction: 1.08, price: 80 },
  { level: 3, castPower: 0.92, control: 1.3, lureAction: 1.16, price: 200 },
  { level: 4, castPower: 1.02, control: 1.48, lureAction: 1.25, price: 420 },
  { level: 5, castPower: 1.12, control: 1.68, lureAction: 1.35, price: 800 },
];

export const TANK_UPGRADES: TankUpgradeLevel[] = [
  { level: 1, capacity: 6, price: 0 },
  { level: 2, capacity: 12, price: 100 },
  { level: 3, capacity: 20, price: 260 },
  { level: 4, capacity: 32, price: 550 },
];

export function getRodStats(level: number): RodUpgradeLevel {
  return ROD_UPGRADES.find((r) => r.level === level) ?? ROD_UPGRADES[0]!;
}

export function getTankStats(level: number): TankUpgradeLevel {
  return TANK_UPGRADES.find((t) => t.level === level) ?? TANK_UPGRADES[0]!;
}

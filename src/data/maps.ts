import type { MapDefinition } from '@/game/simulation/types';

export const MAPS: MapDefinition[] = [
  {
    id: 'map1_forest_lake',
    name: 'Hồ Rừng Xanh',
    biome: 'Southeast Asian Forest Lake',
    unlockedByDefault: true,
    maxActiveFish: 7,
    waterTint: '#1f5e5b',
    skyTop: '#7cc6c4',
    skyBottom: '#d8eed2',
  },
];

export function getMapById(id: string): MapDefinition {
  const found = MAPS.find((m) => m.id === id);
  if (!found) {
    return MAPS[0]!;
  }
  return found;
}

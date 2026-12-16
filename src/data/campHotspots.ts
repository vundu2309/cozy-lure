import type { CampHotspot } from '@/game/simulation/types';

export const CAMP_HOTSPOTS: CampHotspot[] = [
  {
    id: 'map_sign',
    spriteKey: 'prop_map_sign',
    action: 'open_map',
    x: 138,
    y: 158,
    width: 34,
    height: 44,
    depthScale: 0.78, // Mid-far: smaller
  },
  {
    id: 'tank',
    spriteKey: 'prop_tank',
    action: 'enter_tank',
    x: 42,
    y: 214,
    width: 44,
    height: 40,
    depthScale: 0.96, // Midground: medium-large
  },
  {
    id: 'campfire',
    spriteKey: 'prop_campfire',
    action: 'open_cooking',
    x: 102,
    y: 238,
    width: 44,
    height: 42,
    depthScale: 1.08, // Foreground: larger
  },
  {
    id: 'backpack',
    spriteKey: 'prop_backpack',
    action: 'open_backpack',
    x: 146,
    y: 266,
    width: 42,
    height: 44,
    depthScale: 1.18, // Near foreground: largest
  },
];

import type { CampHotspot } from '@/game/simulation/types';

export const CAMP_HOTSPOTS: CampHotspot[] = [
  {
    id: 'map_sign',
    spriteKey: 'prop_map_sign',
    action: 'open_map',
    x: 414,
    y: 474,
    width: 108,
    height: 132,
    depthScale: 0.62, // Mid-far: smaller
  },
  {
    id: 'tank',
    spriteKey: 'prop_tank',
    action: 'enter_tank',
    x: 126,
    y: 636,
    width: 136,
    height: 128,
    depthScale: 0.72, // Midground: medium
  },
  {
    id: 'campfire',
    spriteKey: 'prop_campfire',
    action: 'open_cooking',
    x: 300,
    y: 716,
    width: 138,
    height: 132,
    depthScale: 0.80, // Foreground: larger
  },
  {
    id: 'backpack',
    spriteKey: 'prop_backpack',
    action: 'open_backpack',
    x: 432,
    y: 800,
    width: 134,
    height: 140,
    depthScale: 0.88, // Near foreground: largest
  },
];

export interface AssetManifestEntry {
  key: string;
  path: string;
  width: number;
  height: number;
  category: 'background' | 'prop' | 'fish' | 'lure' | 'rod';
  generated: boolean;
  fallback: 'procedural';
}

export const ASSET_MANIFEST: AssetManifestEntry[] = [
  { key: 'camp_bg_base', path: '/assets/camp_bg_base.png', width: 180, height: 320, category: 'background', generated: false, fallback: 'procedural' },
  { key: 'map1_forest_lake_bg', path: '/assets/map1_forest_lake_bg.png', width: 180, height: 320, category: 'background', generated: false, fallback: 'procedural' },
  { key: 'tank_bg', path: '/assets/tank_bg.png', width: 180, height: 320, category: 'background', generated: false, fallback: 'procedural' },

  { key: 'prop_campfire', path: '/assets/prop_campfire.png', width: 48, height: 48, category: 'prop', generated: false, fallback: 'procedural' },
  { key: 'prop_backpack', path: '/assets/prop_backpack.png', width: 48, height: 48, category: 'prop', generated: false, fallback: 'procedural' },
  { key: 'prop_tank', path: '/assets/prop_tank.png', width: 48, height: 48, category: 'prop', generated: false, fallback: 'procedural' },
  { key: 'prop_map_sign', path: '/assets/prop_map_sign.png', width: 48, height: 48, category: 'prop', generated: false, fallback: 'procedural' },
  { key: 'rod_fpv', path: '/assets/rod_fpv.png', width: 64, height: 96, category: 'rod', generated: false, fallback: 'procedural' },

  { key: 'fish_climbing_perch', path: '/assets/fish_climbing_perch.png', width: 48, height: 24, category: 'fish', generated: false, fallback: 'procedural' },
  { key: 'fish_striped_snakehead', path: '/assets/fish_striped_snakehead.png', width: 64, height: 32, category: 'fish', generated: false, fallback: 'procedural' },
  { key: 'fish_hampala_barb', path: '/assets/fish_hampala_barb.png', width: 48, height: 24, category: 'fish', generated: false, fallback: 'procedural' },
  { key: 'fish_largemouth_bass', path: '/assets/fish_largemouth_bass.png', width: 64, height: 32, category: 'fish', generated: false, fallback: 'procedural' },
  { key: 'fish_barramundi', path: '/assets/fish_barramundi.png', width: 64, height: 32, category: 'fish', generated: false, fallback: 'procedural' },
  { key: 'fish_giant_snakehead', path: '/assets/fish_giant_snakehead.png', width: 64, height: 32, category: 'fish', generated: false, fallback: 'procedural' },
  { key: 'fish_peacock_bass', path: '/assets/fish_peacock_bass.png', width: 64, height: 32, category: 'fish', generated: false, fallback: 'procedural' },
];

export interface AssetManifestEntry {
  key: string;
  path: string;
  width: number;
  height: number;
  category: 'background' | 'prop' | 'fish' | 'lure' | 'rod' | 'dish';
  generated: boolean;
  fallback: 'procedural';
}

export const ASSET_MANIFEST: AssetManifestEntry[] = [
  { key: 'camp_bg_base', path: '/assets/camp_bg_base.png', width: 540, height: 960, category: 'background', generated: true, fallback: 'procedural' },
  { key: 'map1_forest_lake_bg', path: '/assets/map1_forest_lake_bg.png', width: 540, height: 960, category: 'background', generated: true, fallback: 'procedural' },
  { key: 'tank_bg', path: '/assets/tank_bg.png', width: 540, height: 960, category: 'background', generated: true, fallback: 'procedural' },

  { key: 'prop_campfire', path: '/assets/prop_campfire.png', width: 192, height: 192, category: 'prop', generated: true, fallback: 'procedural' },
  { key: 'prop_backpack', path: '/assets/prop_backpack.png', width: 192, height: 192, category: 'prop', generated: true, fallback: 'procedural' },
  { key: 'prop_tank', path: '/assets/prop_tank.png', width: 192, height: 192, category: 'prop', generated: true, fallback: 'procedural' },
  { key: 'prop_map_sign', path: '/assets/prop_map_sign.png', width: 192, height: 192, category: 'prop', generated: true, fallback: 'procedural' },
  { key: 'rod_fpv', path: '/assets/rod_fpv.png', width: 540, height: 460, category: 'rod', generated: true, fallback: 'procedural' },

  { key: 'fish_climbing_perch', path: '/assets/fish_climbing_perch.png', width: 256, height: 128, category: 'fish', generated: true, fallback: 'procedural' },
  { key: 'fish_striped_snakehead', path: '/assets/fish_striped_snakehead.png', width: 256, height: 128, category: 'fish', generated: true, fallback: 'procedural' },
  { key: 'fish_hampala_barb', path: '/assets/fish_hampala_barb.png', width: 256, height: 128, category: 'fish', generated: true, fallback: 'procedural' },
  { key: 'fish_largemouth_bass', path: '/assets/fish_largemouth_bass.png', width: 256, height: 128, category: 'fish', generated: true, fallback: 'procedural' },
  { key: 'fish_barramundi', path: '/assets/fish_barramundi.png', width: 256, height: 128, category: 'fish', generated: true, fallback: 'procedural' },
  { key: 'fish_giant_snakehead', path: '/assets/fish_giant_snakehead.png', width: 256, height: 128, category: 'fish', generated: true, fallback: 'procedural' },
  { key: 'fish_peacock_bass', path: '/assets/fish_peacock_bass.png', width: 256, height: 128, category: 'fish', generated: true, fallback: 'procedural' },

  { key: 'lure_mini_spoon', path: '/assets/lure_mini_spoon.png', width: 128, height: 128, category: 'lure', generated: true, fallback: 'procedural' },
  { key: 'lure_soft_frog', path: '/assets/lure_soft_frog.png', width: 128, height: 128, category: 'lure', generated: true, fallback: 'procedural' },
  { key: 'lure_minnow', path: '/assets/lure_minnow.png', width: 128, height: 128, category: 'lure', generated: true, fallback: 'procedural' },
  { key: 'lure_crankbait', path: '/assets/lure_crankbait.png', width: 128, height: 128, category: 'lure', generated: true, fallback: 'procedural' },
  { key: 'lure_topwater_popper', path: '/assets/lure_topwater_popper.png', width: 128, height: 128, category: 'lure', generated: true, fallback: 'procedural' },

  { key: 'dish_grilled', path: '/assets/dish_grilled.png', width: 128, height: 128, category: 'dish', generated: true, fallback: 'procedural' },
  { key: 'dish_soup', path: '/assets/dish_soup.png', width: 128, height: 128, category: 'dish', generated: true, fallback: 'procedural' },
  { key: 'dish_feast', path: '/assets/dish_feast.png', width: 128, height: 128, category: 'dish', generated: true, fallback: 'procedural' },

  { key: 'prop_campfire_sheet', path: '/assets/prop_campfire_sheet.png', width: 768, height: 192, category: 'prop', generated: true, fallback: 'procedural' },
  { key: 'vfx_splash_sheet', path: '/assets/vfx_splash_sheet.png', width: 768, height: 192, category: 'prop', generated: true, fallback: 'procedural' },
  { key: 'vfx_aquatic_plant', path: '/assets/vfx_aquatic_plant.png', width: 160, height: 220, category: 'prop', generated: true, fallback: 'procedural' },
  { key: 'vfx_dragonfly', path: '/assets/vfx_dragonfly.png', width: 64, height: 64, category: 'prop', generated: true, fallback: 'procedural' },
  { key: 'vfx_camp_foliage', path: '/assets/vfx_camp_foliage.png', width: 200, height: 180, category: 'prop', generated: true, fallback: 'procedural' },
];

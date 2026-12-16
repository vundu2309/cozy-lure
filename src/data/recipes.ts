import type { RecipeDefinition } from '@/game/simulation/types';

export const RECIPES: RecipeDefinition[] = [
  {
    id: 'grilled_fish',
    name: 'Cá nướng lửa trại',
    fishRequired: 1,
    buffType: 'bite_rate',
    buffMagnitude: 0.25,
    durationSec: 300,
    directSellCoins: 42,
    iconKey: 'dish_grilled',
  },
  {
    id: 'forest_soup',
    name: 'Canh cá rừng',
    fishRequired: 2,
    buffType: 'rare_chance',
    buffMagnitude: 0.3,
    durationSec: 300,
    directSellCoins: 95,
    iconKey: 'dish_soup',
  },
  {
    id: 'herb_feast',
    name: 'Cá om lá rừng',
    fishRequired: 2,
    buffType: 'sell_bonus',
    buffMagnitude: 0.3,
    durationSec: 360,
    directSellCoins: 110,
    iconKey: 'dish_feast',
  },
];

export function getRecipeById(id: string): RecipeDefinition | undefined {
  return RECIPES.find((r) => r.id === id);
}

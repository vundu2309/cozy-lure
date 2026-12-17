export type RetrieveCadence = 'SLOW' | 'STEADY' | 'TWITCH' | 'FAST';

export type LureId =
  | 'mini_spoon'
  | 'soft_frog'
  | 'minnow'
  | 'crankbait'
  | 'topwater_popper';

export type LureBuoyancy = 'topwater' | 'mid' | 'sinking';

export interface LureDefinition {
  id: LureId;
  name: string;
  price: number;
  buoyancy: LureBuoyancy;
  preferredDepthMin: number;
  preferredDepthMax: number;
  sinkRatePerSec: number;
  actionBonus: number;
  colorPrimary: string;
  colorAccent: string;
}

export type FishRarity = 'common' | 'uncommon' | 'rare' | 'epic';

export interface FishSpecies {
  id: string;
  nameVi: string;
  nameEn: string;
  scientificName: string;
  mapIds: string[];
  depthMin: number;
  depthMax: number;
  waterColumn: 'top' | 'mid' | 'bottom';
  preferredSpeeds: RetrieveCadence[];
  preferredLures: LureId[];
  rarity: FishRarity;
  weightMinKg: number;
  weightMaxKg: number;
  lengthMinCm: number;
  lengthMaxCm: number;
  basePrice: number;
  bodyColor: string;
  stripeColor: string;
  bellyColor: string;
}

export interface MapDefinition {
  id: string;
  name: string;
  biome: string;
  unlockedByDefault: boolean;
  maxActiveFish: number;
  waterTint: string;
  skyTop: string;
  skyBottom: string;
}

export interface RodUpgradeLevel {
  level: number;
  castPower: number;
  control: number;
  lureAction: number;
  price: number;
}

export interface TankUpgradeLevel {
  level: number;
  capacity: number;
  price: number;
}

export type BuffType = 'bite_rate' | 'rare_chance' | 'sell_bonus';

export interface RecipeDefinition {
  id: string;
  name: string;
  fishRequired: number;
  preferredSpeciesIds?: string[];
  buffType: BuffType;
  buffMagnitude: number;
  durationSec: number;
  directSellCoins: number;
  iconKey: string;
}

export interface ActiveBuff {
  recipeId: string;
  buffType: BuffType;
  magnitude: number;
  expiresAtMs: number;
}

export interface CaughtFish {
  uid: string;
  speciesId: string;
  mapId: string;
  weightKg: number;
  lengthCm: number;
  rarity: FishRarity;
  caughtAt: string;
}

export interface FishdexEntry {
  speciesId: string;
  catchCount: number;
  bestWeightKg: number;
  bestLengthCm: number;
  firstCaughtAt: string;
}

export type FishAIState = 'PATROL' | 'CURIOUS' | 'CHASE' | 'STRIKE' | 'SPOOKED';

export interface ActiveFishEntity {
  uid: string;
  speciesId: string;
  x: number; // -1..1 across lake width
  depth: number; // 0 (shore) .. 1 (horizon)
  waterDepth: number; // 0 (surface) .. 1 (bottom)
  vx: number;
  vDepth: number;
  facing: 1 | -1;
  state: FishAIState;
  stateTimerSec: number;
  interest: number; // 0..1
  sizeScale: number;
}

export interface CastGestureInput {
  dxPx: number;
  dyPx: number;
  durationMs: number;
}

export interface CastTarget {
  x: number; // -0.88 .. 0.88
  depth: number; // 0.14 .. 0.96
  flightDurationSec: number;
}

export interface RetrieveGestureInput {
  dyPx: number;
  durationMs: number;
  viewportHeightPx: number;
}

export interface LureState {
  x: number;
  depth: number; // 0 (shore) .. 1 (horizon)
  waterColumn: number; // 0 (surface) .. 1 (bottom)
  lastCadence: RetrieveCadence | null;
  cadenceTimerSec: number;
  flashPulse: number;
  velocityDepth: number;
  pendingPullDepth: number;
  pullSpeedPerSec: number;
}

export interface RetrieveImpulse {
  cadence: RetrieveCadence;
  pullDistance: number;
  speedPxPerSec: number;
}

export type FishingPhase =
  | 'READY'
  | 'CASTING'
  | 'RETRIEVING'
  | 'BITE'
  | 'REELING'
  | 'LANDING'
  | 'CAUGHT';

export interface ReelState {
  speciesId: string;
  fishDistance: number; // 0..1
  tension: number; // 0..1
  stamina: number; // 0..1
  biteWindowSec: number;
  lastStrikeWeightMultiplier: number;
}

export type HubScreen = 'camp' | 'tank' | 'map_select' | 'fishing';
export type CampModalType = 'cooking' | 'backpack' | 'map_select' | 'account' | null;

export type CampHotspotId = 'campfire' | 'backpack' | 'tank' | 'map_sign';

export interface CampHotspot {
  id: CampHotspotId;
  spriteKey: 'prop_campfire' | 'prop_backpack' | 'prop_tank' | 'prop_map_sign';
  action: 'open_cooking' | 'open_backpack' | 'enter_tank' | 'open_map';
  x: number; // logical center x (0..180)
  y: number; // logical anchor y (0..320)
  width: number; // logical hitbox width
  height: number; // logical hitbox height
  depthScale: number; // far smaller, near larger
}

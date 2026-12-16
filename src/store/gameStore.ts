import { create } from 'zustand';
import { getLureById } from '@/data/lures';
import { soundEngine } from '@/game/audio/soundEngine';
import {
  calculateFishSellPrice,
  canAffordRodUpgrade,
  canAffordTankUpgrade,
  canBuyLure,
  canStoreFishInTank,
  cookFromTank,
  getNextRodUpgradePrice,
  getNextTankUpgradePrice,
} from '@/game/simulation/economy';
import type {
  CampModalType,
  CaughtFish,
  FishdexEntry,
  HubScreen,
  LureId,
} from '@/game/simulation/types';
import {
  hydrateSaveFromCloud,
  pushSaveToCloud,
  type PersistedSaveData,
} from '@/services/saveSync';

export interface CoinFlyEvent {
  id: number;
  amount: number;
}

interface GameStoreState extends PersistedSaveData {
  currentHub: HubScreen;
  activeCampModal: CampModalType;
  selectedMapId: string;
  soundMuted: boolean;
  userId: string | null;
  isAnonymous: boolean;
  initialized: boolean;
  coinFlyEvent: CoinFlyEvent | null;

  initStore: () => Promise<void>;
  setHub: (hub: HubScreen) => void;
  setCampModal: (modal: CampModalType) => void;
  toggleSound: () => void;
  markFirstCastCompleted: () => void;
  clearCoinFlyEvent: () => void;

  sellFishDirectly: (fish: CaughtFish) => number;
  keepFishInTank: (fish: CaughtFish) => boolean;
  sellFishFromTank: (uid: string) => number;
  recordFishdex: (fish: CaughtFish) => void;

  upgradeRod: () => boolean;
  upgradeTank: () => boolean;
  buyOrEquipLure: (lureId: LureId) => boolean;
  cookRecipe: (recipeId: string, selectedFishUids: string[], mode: 'buff' | 'sell') => boolean;
  clearExpiredBuff: () => void;
}

let syncTimer: number | null = null;
let coinEventSeq = 1;

function scheduleSync(get: () => GameStoreState): void {
  const s = get();
  const payload: PersistedSaveData = {
    coins: s.coins,
    rodLevel: s.rodLevel,
    tankLevel: s.tankLevel,
    equippedLureId: s.equippedLureId,
    unlockedLures: s.unlockedLures,
    tankFish: s.tankFish,
    fishdex: s.fishdex,
    activeBuff: s.activeBuff,
    hasCompletedFirstCast: s.hasCompletedFirstCast,
  };
  if (typeof window === 'undefined') return;
  if (syncTimer !== null) window.clearTimeout(syncTimer);
  syncTimer = window.setTimeout(() => {
    void pushSaveToCloud(payload, s.userId);
  }, 400);
}

export const useGameStore = create<GameStoreState>((set, get) => ({
  coins: 50,
  rodLevel: 1,
  tankLevel: 1,
  equippedLureId: 'mini_spoon',
  unlockedLures: ['mini_spoon'],
  tankFish: [],
  fishdex: {},
  activeBuff: null,
  hasCompletedFirstCast: false,

  currentHub: 'camp',
  activeCampModal: null,
  selectedMapId: 'map1_forest_lake',
  soundMuted: false,
  userId: null,
  isAnonymous: true,
  initialized: false,
  coinFlyEvent: null,

  initStore: async () => {
    if (get().initialized) return;
    const { save, userId, isAnonymous } = await hydrateSaveFromCloud();
    if (save) {
      set({
        ...save,
        userId,
        isAnonymous,
        initialized: true,
      });
    } else {
      set({ userId, isAnonymous, initialized: true });
    }
  },

  setHub: (hub) => set({ currentHub: hub, activeCampModal: null }),
  setCampModal: (modal) => set({ activeCampModal: modal }),
  clearCoinFlyEvent: () => set({ coinFlyEvent: null }),

  toggleSound: () => {
    const next = !get().soundMuted;
    soundEngine.setMuted(next);
    set({ soundMuted: next });
  },

  markFirstCastCompleted: () => {
    if (!get().hasCompletedFirstCast) {
      set({ hasCompletedFirstCast: true });
      scheduleSync(get);
    }
  },

  recordFishdex: (fish) => {
    const prev = get().fishdex[fish.speciesId];
    const nextEntry: FishdexEntry = prev
      ? {
          speciesId: fish.speciesId,
          catchCount: prev.catchCount + 1,
          bestWeightKg: Math.max(prev.bestWeightKg, fish.weightKg),
          bestLengthCm: Math.max(prev.bestLengthCm, fish.lengthCm),
          firstCaughtAt: prev.firstCaughtAt,
        }
      : {
          speciesId: fish.speciesId,
          catchCount: 1,
          bestWeightKg: fish.weightKg,
          bestLengthCm: fish.lengthCm,
          firstCaughtAt: fish.caughtAt,
        };
    set({
      fishdex: {
        ...get().fishdex,
        [fish.speciesId]: nextEntry,
      },
    });
  },

  sellFishDirectly: (fish) => {
    get().recordFishdex(fish);
    const earned = calculateFishSellPrice(fish, get().activeBuff);
    soundEngine.playCoin();
    coinEventSeq += 1;
    set({
      coins: get().coins + earned,
      coinFlyEvent: { id: coinEventSeq, amount: earned },
    });
    scheduleSync(get);
    return earned;
  },

  keepFishInTank: (fish) => {
    const s = get();
    if (!canStoreFishInTank(s.tankFish.length, s.tankLevel)) {
      return false;
    }
    s.recordFishdex(fish);
    soundEngine.playTap();
    set({ tankFish: [...s.tankFish, fish] });
    scheduleSync(get);
    return true;
  },

  sellFishFromTank: (uid) => {
    const s = get();
    const target = s.tankFish.find((f) => f.uid === uid);
    if (!target) return 0;
    const earned = calculateFishSellPrice(target, s.activeBuff);
    soundEngine.playCoin();
    coinEventSeq += 1;
    set({
      coins: s.coins + earned,
      tankFish: s.tankFish.filter((f) => f.uid !== uid),
      coinFlyEvent: { id: coinEventSeq, amount: earned },
    });
    scheduleSync(get);
    return earned;
  },

  upgradeRod: () => {
    const s = get();
    if (!canAffordRodUpgrade(s.coins, s.rodLevel)) return false;
    const price = getNextRodUpgradePrice(s.rodLevel)!;
    soundEngine.playCatch();
    set({
      coins: s.coins - price,
      rodLevel: s.rodLevel + 1,
    });
    scheduleSync(get);
    return true;
  },

  upgradeTank: () => {
    const s = get();
    if (!canAffordTankUpgrade(s.coins, s.tankLevel)) return false;
    const price = getNextTankUpgradePrice(s.tankLevel)!;
    soundEngine.playCatch();
    set({
      coins: s.coins - price,
      tankLevel: s.tankLevel + 1,
    });
    scheduleSync(get);
    return true;
  },

  buyOrEquipLure: (lureId) => {
    const s = get();
    if (s.unlockedLures.includes(lureId)) {
      soundEngine.playTap();
      set({ equippedLureId: lureId });
      scheduleSync(get);
      return true;
    }
    const check = canBuyLure(s.coins, lureId, s.unlockedLures);
    if (!check.ok) return false;
    const lure = getLureById(lureId);
    soundEngine.playCoin();
    set({
      coins: s.coins - lure.price,
      unlockedLures: [...s.unlockedLures, lureId],
      equippedLureId: lureId,
    });
    scheduleSync(get);
    return true;
  },

  cookRecipe: (recipeId, selectedFishUids, mode) => {
    const s = get();
    const res = cookFromTank(recipeId, selectedFishUids, s.tankFish, mode);
    if (!res.ok) return false;
    if (mode === 'sell') {
      soundEngine.playCoin();
      coinEventSeq += 1;
    } else {
      soundEngine.playCatch();
    }
    set({
      tankFish: res.remainingFish,
      coins: s.coins + res.earnedCoins,
      activeBuff: res.newBuff ?? s.activeBuff,
      coinFlyEvent: res.earnedCoins > 0 ? { id: coinEventSeq, amount: res.earnedCoins } : s.coinFlyEvent,
    });
    scheduleSync(get);
    return true;
  },

  clearExpiredBuff: () => {
    const buff = get().activeBuff;
    if (buff && buff.expiresAtMs <= Date.now()) {
      set({ activeBuff: null });
      scheduleSync(get);
    }
  },
}));

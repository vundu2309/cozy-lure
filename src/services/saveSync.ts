import type {
  ActiveBuff,
  CaughtFish,
  FishdexEntry,
  LureId,
} from '@/game/simulation/types';
import { ensureGuestSession, supabase } from '@/services/supabase';

export interface PersistedSaveData {
  coins: number;
  rodLevel: number;
  tankLevel: number;
  equippedLureId: LureId;
  unlockedLures: LureId[];
  tankFish: CaughtFish[];
  fishdex: Record<string, FishdexEntry>;
  activeBuff: ActiveBuff | null;
  hasCompletedFirstCast: boolean;
}

const LOCAL_STORAGE_KEY = 'cozy_lure_save_v1';

export function loadLocalSave(): PersistedSaveData | null {
  try {
    const raw = window.localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as PersistedSaveData;
  } catch {
    return null;
  }
}

export function writeLocalSave(save: PersistedSaveData): void {
  try {
    window.localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(save));
  } catch {
    // ignore quota errors
  }
}

export async function hydrateSaveFromCloud(): Promise<{
  save: PersistedSaveData | null;
  userId: string | null;
  isAnonymous: boolean;
}> {
  const local = loadLocalSave();
  const session = await ensureGuestSession();

  if (!supabase || !session.userId) {
    return { save: local, userId: null, isAnonymous: true };
  }

  try {
    const { data: profile } = await supabase
      .from('player_profiles')
      .select('*')
      .eq('user_id', session.userId)
      .maybeSingle();

    const { data: fishRows } = await supabase
      .from('tank_fish')
      .select('*')
      .eq('user_id', session.userId)
      .order('caught_at', { ascending: true });

    const { data: dexRows } = await supabase
      .from('fishdex_entries')
      .select('*')
      .eq('user_id', session.userId);

    if (!profile) {
      return { save: local, userId: session.userId, isAnonymous: session.isAnonymous };
    }

    const fishdex: Record<string, FishdexEntry> = {};
    for (const row of dexRows ?? []) {
      fishdex[row.species_id as string] = {
        speciesId: row.species_id as string,
        catchCount: Number(row.catch_count ?? 1),
        bestWeightKg: Number(row.best_weight_kg ?? 0),
        bestLengthCm: Number(row.best_length_cm ?? 0),
        firstCaughtAt: String(row.first_caught_at ?? new Date().toISOString()),
      };
    }

    const tankFish: CaughtFish[] = (fishRows ?? []).map((r) => ({
      uid: String(r.id),
      speciesId: String(r.species_id),
      mapId: String(r.map_id),
      weightKg: Number(r.weight_kg),
      lengthCm: Number(r.length_cm),
      rarity: r.rarity as CaughtFish['rarity'],
      caughtAt: String(r.caught_at),
    }));

    const cloudSave: PersistedSaveData = {
      coins: Number(profile.coins ?? 50),
      rodLevel: Number(profile.rod_level ?? 1),
      tankLevel: Number(profile.tank_level ?? 1),
      equippedLureId: (profile.equipped_lure_id as LureId) ?? 'mini_spoon',
      unlockedLures: (profile.unlocked_lures as LureId[]) ?? ['mini_spoon'],
      tankFish,
      fishdex,
      activeBuff: (profile.active_buff as ActiveBuff | null) ?? null,
      hasCompletedFirstCast: Boolean(local?.hasCompletedFirstCast ?? false),
    };

    writeLocalSave(cloudSave);
    return { save: cloudSave, userId: session.userId, isAnonymous: session.isAnonymous };
  } catch {
    return { save: local, userId: session.userId, isAnonymous: session.isAnonymous };
  }
}

export async function pushSaveToCloud(save: PersistedSaveData, userId: string | null): Promise<void> {
  writeLocalSave(save);
  if (!supabase || !userId) return;

  try {
    await supabase.from('player_profiles').upsert({
      user_id: userId,
      coins: save.coins,
      rod_level: save.rodLevel,
      tank_level: save.tankLevel,
      equipped_lure_id: save.equippedLureId,
      unlocked_lures: save.unlockedLures,
      active_buff: save.activeBuff,
      updated_at: new Date().toISOString(),
    });

    // Sync tank_fish snapshot for user
    await supabase.from('tank_fish').delete().eq('user_id', userId);
    if (save.tankFish.length > 0) {
      await supabase.from('tank_fish').insert(
        save.tankFish.map((f) => ({
          id: f.uid,
          user_id: userId,
          species_id: f.speciesId,
          map_id: f.mapId,
          weight_kg: f.weightKg,
          length_cm: f.lengthCm,
          rarity: f.rarity,
          caught_at: f.caughtAt,
        })),
      );
    }

    const dexValues = Object.values(save.fishdex);
    if (dexValues.length > 0) {
      await supabase.from('fishdex_entries').upsert(
        dexValues.map((d) => ({
          user_id: userId,
          species_id: d.speciesId,
          catch_count: d.catchCount,
          best_weight_kg: d.bestWeightKg,
          best_length_cm: d.bestLengthCm,
          first_caught_at: d.firstCaughtAt,
        })),
      );
    }
  } catch {
    // Keep local save safe even when offline
  }
}

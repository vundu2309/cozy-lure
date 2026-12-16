import { useState } from 'react';
import { getSpeciesById } from '@/data/fishSpecies';
import { RECIPES } from '@/data/recipes';
import { soundEngine } from '@/game/audio/soundEngine';
import { useGameStore } from '@/store/gameStore';
import { PixelIcon } from '@/ui/PixelIcon';

export function CookingModal() {
  const tankFish = useGameStore((s) => s.tankFish);
  const cookRecipe = useGameStore((s) => s.cookRecipe);
  const setCampModal = useGameStore((s) => s.setCampModal);

  const [selectedRecipeId, setSelectedRecipeId] = useState(RECIPES[0]!.id);
  const [selectedUids, setSelectedUids] = useState<string[]>([]);
  const [cookingStage, setCookingStage] = useState<'idle' | 'sizzling' | 'done'>('idle');

  const activeRecipe = RECIPES.find((r) => r.id === selectedRecipeId) ?? RECIPES[0]!;
  const readyToCook = selectedUids.length >= activeRecipe.fishRequired && cookingStage === 'idle';

  const toggleFish = (uid: string) => {
    if (cookingStage !== 'idle') return;
    setSelectedUids((prev) => {
      if (prev.includes(uid)) {
        return prev.filter((id) => id !== uid);
      }
      if (prev.length >= activeRecipe.fishRequired) {
        return [...prev.slice(1), uid];
      }
      return [...prev, uid];
    });
  };

  const runCooking = (mode: 'buff' | 'sell') => {
    if (!readyToCook) return;
    soundEngine.playTap();
    setCookingStage('sizzling');
    window.setTimeout(() => {
      setCookingStage('done');
      cookRecipe(activeRecipe.id, selectedUids, mode);
      window.setTimeout(() => {
        setCookingStage('idle');
        setCampModal(null);
      }, 650);
    }, 900);
  };

  return (
    <div
      data-testid="cooking-modal"
      className="absolute inset-0 z-30 flex items-center justify-center bg-black/60 p-4"
      onClick={() => cookingStage === 'idle' && setCampModal(null)}
    >
      <div
        className="animate-pop-in w-full max-w-[340px] rounded-md border-4 border-[#6b4528] bg-[#2c1e16] p-3 text-[#f8efd4] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <img src="/assets/prop_campfire.png" alt="Campfire" className="h-7 w-7 object-contain" />
            <PixelIcon name="fish" size={18} />
          </div>
          <button
            type="button"
            data-testid="modal-close"
            disabled={cookingStage !== 'idle'}
            onClick={() => setCampModal(null)}
            className="flex h-9 w-9 items-center justify-center rounded border-2 border-[#5c3d24] bg-[#3d281b] disabled:opacity-40"
          >
            <PixelIcon name="close" size={16} />
          </button>
        </div>

        {cookingStage !== 'idle' ? (
          <div className="flex flex-col items-center justify-center gap-3 py-8">
            <div className="relative flex h-28 w-28 items-center justify-center rounded-full border-4 border-[#ff9f1c] bg-[#1f150f]">
              <img
                src={`/assets/${activeRecipe.iconKey}.png`}
                alt={activeRecipe.name}
                className={`h-20 w-20 object-contain ${
                  cookingStage === 'sizzling' ? 'animate-cook-shake opacity-85' : 'animate-pop-in'
                }`}
              />
            </div>
            <div className="flex items-center gap-2 text-sm font-bold text-[#ffd166]">
              <PixelIcon name={cookingStage === 'sizzling' ? 'fire' : 'check'} size={18} />
              <span>{cookingStage === 'sizzling' ? '...' : activeRecipe.name}</span>
            </div>
          </div>
        ) : (
          <>
            {/* Recipe real dish sprite selector */}
            <div className="mb-3 grid grid-cols-3 gap-2">
              {RECIPES.map((r) => {
                const active = r.id === activeRecipe.id;
                return (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => {
                      setSelectedRecipeId(r.id);
                      setSelectedUids([]);
                    }}
                    className={`flex flex-col items-center gap-1 rounded border-2 p-2 text-[11px] font-bold ${
                      active
                        ? 'border-[#ffd166] bg-[#5c3d24]'
                        : 'border-[#4a311d] bg-[#1f150f]'
                    }`}
                  >
                    <img
                      src={`/assets/${r.iconKey}.png`}
                      alt={r.name}
                      className="h-10 w-10 object-contain"
                    />
                    <div className="flex items-center gap-1 text-[#4ade80]">
                      <span>×{r.fishRequired}</span>
                      <span>+{Math.round(r.buffMagnitude * 100)}%</span>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Tank fish grid */}
            <div className="mb-3 max-h-44 overflow-y-auto rounded border-2 border-[#4a311d] bg-[#1a120d] p-2">
              {tankFish.length === 0 ? (
                <div className="flex items-center justify-center gap-2 py-5 opacity-60">
                  <PixelIcon name="tank" size={20} />
                  <span>0</span>
                </div>
              ) : (
                <div className="grid grid-cols-3 gap-1.5">
                  {tankFish.map((f) => {
                    const sp = getSpeciesById(f.speciesId);
                    const selected = selectedUids.includes(f.uid);
                    return (
                      <button
                        key={f.uid}
                        type="button"
                        onClick={() => toggleFish(f.uid)}
                        className={`flex flex-col items-center gap-1 rounded border-2 p-1.5 text-[10px] ${
                          selected
                            ? 'border-[#ffd166] bg-[#4d3521]'
                            : 'border-[#38271c] bg-[#241811]'
                        }`}
                      >
                        <img
                          src={`/assets/fish_${f.speciesId}.png`}
                          alt={sp?.nameVi ?? f.speciesId}
                          className="h-7 w-14 object-contain"
                        />
                        <span className="font-mono">{f.weightKg}kg</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Cook actions: Buff or Direct Sell */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={!readyToCook}
                onClick={() => runCooking('buff')}
                className={`flex items-center justify-center gap-2 rounded border-2 py-2.5 text-xs font-bold ${
                  readyToCook
                    ? 'border-[#4ade80] bg-[#1b4d33] text-[#d1fae5]'
                    : 'border-[#38271c] bg-[#1f150f] opacity-45'
                }`}
              >
                <PixelIcon name="fire" size={16} />
                <PixelIcon name="buff" size={16} />
              </button>

              <button
                type="button"
                disabled={!readyToCook}
                onClick={() => runCooking('sell')}
                className={`flex items-center justify-center gap-2 rounded border-2 py-2.5 text-xs font-bold ${
                  readyToCook
                    ? 'border-[#ffd166] bg-[#5c3d24] text-[#ffe58f]'
                    : 'border-[#38271c] bg-[#1f150f] opacity-45'
                }`}
              >
                <PixelIcon name="sell" size={16} />
                <span>+{activeRecipe.directSellCoins}</span>
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

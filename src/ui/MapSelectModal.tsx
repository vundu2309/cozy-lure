import { getSpeciesForMap } from '@/data/fishSpecies';
import { MAPS } from '@/data/maps';
import { soundEngine } from '@/game/audio/soundEngine';
import { useGameStore } from '@/store/gameStore';
import { PixelIcon } from '@/ui/PixelIcon';

export function MapSelectModal() {
  const fishdex = useGameStore((s) => s.fishdex);
  const setHub = useGameStore((s) => s.setHub);
  const setCampModal = useGameStore((s) => s.setCampModal);

  return (
    <div
      data-testid="map-select-modal"
      className="absolute inset-0 z-30 flex items-center justify-center bg-black/60 p-4"
      onClick={() => setCampModal(null)}
    >
      <div
        className="animate-pop-in w-full max-w-[340px] rounded-md border-4 border-[#6b4528] bg-[#2c1e16] p-3 text-[#f8efd4] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex items-center justify-between">
          <PixelIcon name="map" size={22} />
          <button
            type="button"
            data-testid="modal-close"
            onClick={() => setCampModal(null)}
            className="flex h-9 w-9 items-center justify-center rounded border-2 border-[#5c3d24] bg-[#3d281b]"
          >
            <PixelIcon name="close" size={16} />
          </button>
        </div>

        <div className="space-y-2.5">
          {MAPS.map((map) => {
            const species = getSpeciesForMap(map.id);
            const discoveredCount = species.filter((sp) => Boolean(fishdex[sp.id])).length;

            return (
              <button
                key={map.id}
                type="button"
                data-testid={`enter-map-${map.id}`}
                onClick={() => {
                  soundEngine.unlock();
                  soundEngine.playTap();
                  setHub('fishing');
                }}
                className="w-full overflow-hidden rounded border-2 border-[#4ade80] bg-[#163a35] text-left active:scale-[0.98]"
              >
                <div className="relative h-24 w-full overflow-hidden">
                  <img
                    src="/assets/map1_forest_lake_bg.png"
                    alt={map.name}
                    className="h-full w-full object-cover object-center"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#0d2421] via-transparent to-black/30" />
                  <div className="absolute inset-x-2.5 bottom-2 flex items-center justify-between">
                    <span className="text-sm font-bold text-[#ffe58f] drop-shadow">{map.name}</span>
                    <div className="flex items-center gap-1 rounded bg-black/55 px-2 py-0.5 text-xs font-bold text-[#ffe58f]">
                      <PixelIcon name="fish" size={13} />
                      <span>
                        {discoveredCount}/{species.length}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Real species sprites (full color if discovered, silhouette if undiscovered) */}
                <div className="flex flex-wrap items-center justify-between gap-1 bg-[#122e2a] px-2.5 py-2">
                  {species.map((sp) => {
                    const seen = Boolean(fishdex[sp.id]);
                    return (
                      <div
                        key={sp.id}
                        title={seen ? sp.nameVi : '?'}
                        className="flex h-6 w-10 items-center justify-center rounded bg-[#0c1f1c] p-0.5"
                      >
                        <img
                          src={`/assets/fish_${sp.id}.png`}
                          alt={seen ? sp.nameVi : '?'}
                          className={`max-h-full max-w-full object-contain ${
                            seen ? '' : 'brightness-0 opacity-45'
                          }`}
                        />
                      </div>
                    );
                  })}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

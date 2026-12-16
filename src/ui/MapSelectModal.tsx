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
        className="w-full max-w-[340px] rounded-md border-4 border-[#6b4528] bg-[#2c1e16] p-3 text-[#f8efd4] shadow-2xl"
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
                className="w-full rounded border-2 border-[#4ade80] bg-[#163a35] p-3 text-left active:scale-[0.98]"
              >
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-sm font-bold text-[#d8f3dc]">{map.name}</span>
                  <div className="flex items-center gap-1 text-xs font-bold text-[#ffe58f]">
                    <PixelIcon name="fish" size={14} />
                    <span>
                      {discoveredCount}/{species.length}
                    </span>
                  </div>
                </div>

                {/* Mini visual lake preview + species dots */}
                <div className="flex items-center gap-1.5">
                  {species.map((sp) => {
                    const seen = Boolean(fishdex[sp.id]);
                    return (
                      <span
                        key={sp.id}
                        title={seen ? sp.nameVi : '?'}
                        className="inline-block h-3 w-5 rounded-sm border border-black/40"
                        style={{
                          backgroundColor: seen ? sp.bodyColor : '#0e221f',
                        }}
                      />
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

import { useEffect } from 'react';
import { preloadManifestAssets } from '@/game/renderer/assetLoader';
import { useGameStore } from '@/store/gameStore';
import { AccountModal } from '@/ui/AccountModal';
import { BackpackModal } from '@/ui/BackpackModal';
import { CampHub } from '@/ui/CampHub';
import { CookingModal } from '@/ui/CookingModal';
import { FishingHub } from '@/ui/FishingHub';
import { GlassTankHub } from '@/ui/GlassTankHub';
import { MapSelectModal } from '@/ui/MapSelectModal';

export function App() {
  const currentHub = useGameStore((s) => s.currentHub);
  const activeCampModal = useGameStore((s) => s.activeCampModal);
  const initStore = useGameStore((s) => s.initStore);

  useEffect(() => {
    preloadManifestAssets();
    void initStore();
  }, [initStore]);

  return (
    <main className="flex h-[100dvh] w-full items-center justify-center overflow-hidden bg-[#121c17]">
      {/* Portrait 9:16 mobile container (fills mobile screens edge-to-edge, centers neatly on desktop) */}
      <div className="relative h-full w-full max-w-[440px] max-h-[960px] overflow-hidden shadow-2xl sm:aspect-[9/16] sm:h-auto sm:max-h-[94dvh] sm:rounded-xl sm:border-4 sm:border-[#3b291d]">
        {currentHub === 'camp' && <CampHub />}
        {currentHub === 'tank' && <GlassTankHub />}
        {currentHub === 'fishing' && <FishingHub />}

        {currentHub === 'camp' && activeCampModal === 'backpack' && <BackpackModal />}
        {currentHub === 'camp' && activeCampModal === 'cooking' && <CookingModal />}
        {currentHub === 'camp' && activeCampModal === 'map_select' && <MapSelectModal />}
        {currentHub === 'camp' && activeCampModal === 'account' && <AccountModal />}
      </div>
    </main>
  );
}

export default App;

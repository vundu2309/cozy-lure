import { useEffect, useRef, useState } from 'react';
import { getSpeciesById } from '@/data/fishSpecies';
import { getTankStats } from '@/data/upgrades';
import { soundEngine } from '@/game/audio/soundEngine';
import { clientToLogical, preparePixelCanvas } from '@/game/renderer/pixelCanvas';
import {
  hitTestTankFish,
  renderTankScene,
  stepTankSwimmers,
  syncTankSwimmers,
  type TankFishSwim,
  type TankTapRipple,
} from '@/game/renderer/tankScene';
import {
  calculateFishSellPrice,
  canAffordTankUpgrade,
  getNextTankUpgradePrice,
} from '@/game/simulation/economy';
import { useGameStore } from '@/store/gameStore';
import { PixelIcon } from '@/ui/PixelIcon';

export function GlassTankHub() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const swimmersRef = useRef<TankFishSwim[]>([]);
  const tapRipplesRef = useRef<TankTapRipple[]>([]);

  const coins = useGameStore((s) => s.coins);
  const tankLevel = useGameStore((s) => s.tankLevel);
  const tankFish = useGameStore((s) => s.tankFish);
  const activeBuff = useGameStore((s) => s.activeBuff);
  const setHub = useGameStore((s) => s.setHub);
  const setCampModal = useGameStore((s) => s.setCampModal);
  const sellFishFromTank = useGameStore((s) => s.sellFishFromTank);
  const upgradeTank = useGameStore((s) => s.upgradeTank);

  const [selectedUid, setSelectedUid] = useState<string | null>(null);
  const [upgradeBurst, setUpgradeBurst] = useState(false);
  const selectedUidRef = useRef(selectedUid);
  selectedUidRef.current = selectedUid;

  useEffect(() => {
    swimmersRef.current = syncTankSwimmers(swimmersRef.current, tankFish);
    if (selectedUidRef.current && !tankFish.some((f) => f.uid === selectedUidRef.current)) {
      setSelectedUid(null);
    }
  }, [tankFish]);

  useEffect(() => {
    let rafId = 0;
    let prev = performance.now();
    const start = prev;

    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - prev) / 1000);
      prev = now;

      stepTankSwimmers(swimmersRef.current, dt);
      tapRipplesRef.current = tapRipplesRef.current
        .map((r) => ({ ...r, ageSec: r.ageSec + dt }))
        .filter((r) => r.ageSec < r.maxAgeSec);

      const canvas = canvasRef.current;
      const container = containerRef.current;
      if (canvas && container) {
        const ctx = preparePixelCanvas(canvas, container.clientWidth, container.clientHeight);
        if (ctx) {
          renderTankScene(
            ctx,
            swimmersRef.current,
            selectedUidRef.current,
            tapRipplesRef.current,
            (now - start) / 1000,
          );
        }
      }
      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const tankCap = getTankStats(tankLevel).capacity;
  const nextPrice = getNextTankUpgradePrice(tankLevel);
  const canUpgrade = canAffordTankUpgrade(coins, tankLevel);
  const selectedFish = tankFish.find((f) => f.uid === selectedUid) ?? null;
  const selectedSpecies = selectedFish ? getSpeciesById(selectedFish.speciesId) : null;

  return (
    <div
      ref={containerRef}
      data-testid="tank-hub"
      className="relative w-full h-full select-none overflow-hidden bg-[#173d47]"
    >
      <canvas
        ref={canvasRef}
        data-testid="tank-canvas"
        className="block w-full h-full touch-none"
        onPointerDown={(e) => {
          soundEngine.unlock();
          const canvas = canvasRef.current;
          if (!canvas) return;
          const pt = clientToLogical(canvas, e.clientX, e.clientY);
          tapRipplesRef.current.push({ x: pt.x, y: pt.y, ageSec: 0, maxAgeSec: 0.55 });

          const hit = hitTestTankFish(swimmersRef.current, pt.x, pt.y);
          if (hit) {
            soundEngine.playTap();
            hit.burstTimerSec = 1.1; // Startled swim burst
            setSelectedUid(hit.fish.uid);
          } else {
            setSelectedUid(null);
          }
        }}
      />

      {/* Upgrade celebration burst */}
      {upgradeBurst && (
        <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center">
          <div className="animate-upgrade-burst flex items-center gap-2 rounded-full border-4 border-[#ffd166] bg-[#1b4d33]/90 px-5 py-3 shadow-2xl">
            <PixelIcon name="upgrade" size={26} />
            <PixelIcon name="tank" size={26} />
            <PixelIcon name="star" size={22} />
          </div>
        </div>
      )}

      {/* Top safe-area minimal icon bar */}
      <div className="pointer-events-none absolute inset-x-0 top-0 flex items-center justify-between px-3 pt-[max(12px,env(safe-area-inset-top))]">
        <button
          type="button"
          data-testid="btn-back-camp"
          aria-label="Back to Camp"
          onClick={() => {
            soundEngine.playTap();
            setHub('camp');
          }}
          className="pointer-events-auto flex h-10 w-10 items-center justify-center rounded border-2 border-[#6b4528] bg-[#2a1d14]/90 active:scale-95"
        >
          <PixelIcon name="camp" size={20} />
        </button>

        <div className="pointer-events-auto flex items-center gap-2">
          <div className="flex items-center gap-1.5 rounded border-2 border-[#6b4528] bg-[#2a1d14]/90 px-2.5 py-1 text-xs font-bold text-[#bae6fd]">
            <PixelIcon name="tank" size={16} />
            <span>
              {tankFish.length}/{tankCap}
            </span>
          </div>

          {nextPrice !== null && (
            <button
              type="button"
              data-testid="btn-upgrade-tank"
              disabled={!canUpgrade}
              onClick={() => {
                if (upgradeTank()) {
                  setUpgradeBurst(true);
                  window.setTimeout(() => setUpgradeBurst(false), 750);
                }
              }}
              className={`flex items-center gap-1 rounded border-2 px-2.5 py-1 text-xs font-bold ${
                canUpgrade
                  ? 'border-[#4ade80] bg-[#1b4d33] text-[#d1fae5] active:scale-95'
                  : 'border-[#5c3d24] bg-[#2a1d14]/80 text-[#94a3b8] opacity-65'
              }`}
            >
              <PixelIcon name="upgrade" size={14} />
              <PixelIcon name="coin" size={13} />
              <span>{nextPrice}</span>
            </button>
          )}
        </div>
      </div>

      {/* Selected fish detail card */}
      {selectedFish && selectedSpecies && (
        <div
          data-testid="tank-fish-card"
          className="animate-pop-in absolute inset-x-3 bottom-[max(14px,env(safe-area-inset-bottom))] rounded-md border-4 border-[#6b4528] bg-[#2c1e16]/95 p-3 text-[#f8efd4] shadow-2xl"
        >
          <div className="mb-2.5 flex items-center justify-between gap-2">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-20 items-center justify-center rounded border-2 border-[#4a311d] bg-[#17333b] p-1">
                <img
                  src={`/assets/fish_${selectedSpecies.id}.png`}
                  alt={selectedSpecies.nameVi}
                  className="max-h-full max-w-full object-contain"
                />
              </div>
              <div>
                <div className="text-sm font-bold text-[#ffe58f]">{selectedSpecies.nameVi}</div>
                <div className="text-[11px] italic text-[#cbd5e1]">{selectedSpecies.scientificName}</div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setSelectedUid(null)}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded border border-[#5c3d24] bg-[#1f150f]"
            >
              <PixelIcon name="close" size={14} />
            </button>
          </div>

          <div className="mb-3 flex items-center gap-4 text-xs font-mono">
            <span className="flex items-center gap-1">
              <PixelIcon name="scale" size={14} />
              {selectedFish.weightKg}kg
            </span>
            <span className="flex items-center gap-1">
              <PixelIcon name="ruler" size={14} />
              {selectedFish.lengthCm}cm
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              data-testid="btn-sell-tank-fish"
              onClick={() => {
                sellFishFromTank(selectedFish.uid);
                setSelectedUid(null);
              }}
              className="flex items-center justify-center gap-2 rounded border-2 border-[#ffd166] bg-[#5c3d24] py-2 text-xs font-bold text-[#ffe58f] active:scale-95"
            >
              <PixelIcon name="sell" size={16} />
              <span>+{calculateFishSellPrice(selectedFish, activeBuff)}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setHub('camp');
                setCampModal('cooking');
              }}
              className="flex items-center justify-center gap-2 rounded border-2 border-[#fb923c] bg-[#4a2614] py-2 text-xs font-bold text-[#fed7aa] active:scale-95"
            >
              <PixelIcon name="fire" size={16} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

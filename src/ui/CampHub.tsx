import { useEffect, useRef, useState } from 'react';
import { CAMP_HOTSPOTS } from '@/data/campHotspots';
import { getTankStats } from '@/data/upgrades';
import { soundEngine } from '@/game/audio/soundEngine';
import { hitTestCampHotspot, renderCampScene } from '@/game/renderer/campScene';
import { clientToLogical, preparePixelCanvas } from '@/game/renderer/pixelCanvas';
import { canAffordRodUpgrade, canAffordTankUpgrade } from '@/game/simulation/economy';
import type { CampHotspotId } from '@/game/simulation/types';
import { useGameStore } from '@/store/gameStore';
import { PixelIcon } from '@/ui/PixelIcon';

export function CampHub() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const coins = useGameStore((s) => s.coins);
  const rodLevel = useGameStore((s) => s.rodLevel);
  const tankLevel = useGameStore((s) => s.tankLevel);
  const tankFish = useGameStore((s) => s.tankFish);
  const activeBuff = useGameStore((s) => s.activeBuff);
  const soundMuted = useGameStore((s) => s.soundMuted);
  const toggleSound = useGameStore((s) => s.toggleSound);
  const setHub = useGameStore((s) => s.setHub);
  const setCampModal = useGameStore((s) => s.setCampModal);
  const clearExpiredBuff = useGameStore((s) => s.clearExpiredBuff);

  const [hoveredId, setHoveredId] = useState<CampHotspotId | null>(null);
  const [pressedId, setPressedId] = useState<CampHotspotId | null>(null);
  const [buffRemainingSec, setBuffRemainingSec] = useState(0);

  const hoveredRef = useRef(hoveredId);
  const pressedRef = useRef(pressedId);
  hoveredRef.current = hoveredId;
  pressedRef.current = pressedId;

  useEffect(() => {
    const tick = window.setInterval(() => {
      if (activeBuff) {
        const rem = Math.max(0, Math.ceil((activeBuff.expiresAtMs - Date.now()) / 1000));
        setBuffRemainingSec(rem);
        if (rem <= 0) clearExpiredBuff();
      } else {
        setBuffRemainingSec(0);
      }
    }, 1000);
    return () => window.clearInterval(tick);
  }, [activeBuff, clearExpiredBuff]);

  useEffect(() => {
    let rafId = 0;
    const start = performance.now();

    const loop = (now: number) => {
      const canvas = canvasRef.current;
      const container = containerRef.current;
      if (canvas && container) {
        const ctx = preparePixelCanvas(canvas, container.clientWidth, container.clientHeight);
        if (ctx) {
          const s = useGameStore.getState();
          const hints = new Set<CampHotspotId>();
          if (canAffordRodUpgrade(s.coins, s.rodLevel)) hints.add('backpack');
          if (s.tankFish.length >= getTankStats(s.tankLevel).capacity || canAffordTankUpgrade(s.coins, s.tankLevel)) {
            hints.add('tank');
          }
          if (s.tankFish.length > 0 && !s.activeBuff) hints.add('campfire');
          hints.add('map_sign');

          renderCampScene(ctx, {
            timeSec: (now - start) / 1000,
            hoveredId: hoveredRef.current,
            pressedId: pressedRef.current,
            hintIds: hints,
            tankFish: s.tankFish,
          });
        }
      }
      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const triggerHotspot = (id: CampHotspotId) => {
    soundEngine.unlock();
    soundEngine.playTap();
    const spot = CAMP_HOTSPOTS.find((h) => h.id === id);
    if (!spot) return;

    switch (spot.action) {
      case 'open_cooking':
        setCampModal('cooking');
        break;
      case 'open_backpack':
        setCampModal('backpack');
        break;
      case 'enter_tank':
        setHub('tank');
        break;
      case 'open_map':
        setCampModal('map_select');
        break;
    }
  };

  return (
    <div ref={containerRef} className="relative w-full h-full select-none overflow-hidden bg-[#243d25]">
      <canvas
        ref={canvasRef}
        data-testid="camp-canvas"
        className="block w-full h-full touch-none"
        style={{ imageRendering: 'pixelated' }}
        onPointerMove={(e) => {
          const canvas = canvasRef.current;
          if (!canvas) return;
          const pt = clientToLogical(canvas, e.clientX, e.clientY);
          const hit = hitTestCampHotspot(pt.x, pt.y);
          setHoveredId(hit?.id ?? null);
        }}
        onPointerDown={(e) => {
          soundEngine.unlock();
          const canvas = canvasRef.current;
          if (!canvas) return;
          const pt = clientToLogical(canvas, e.clientX, e.clientY);
          const hit = hitTestCampHotspot(pt.x, pt.y);
          if (hit) {
            setPressedId(hit.id);
          }
        }}
        onPointerUp={(e) => {
          const canvas = canvasRef.current;
          const wasPressed = pressedRef.current;
          setPressedId(null);
          if (!canvas) return;
          const pt = clientToLogical(canvas, e.clientX, e.clientY);
          const hit = hitTestCampHotspot(pt.x, pt.y);
          if (hit && (!wasPressed || wasPressed === hit.id)) {
            triggerHotspot(hit.id);
          }
        }}
        onPointerLeave={() => {
          setHoveredId(null);
          setPressedId(null);
        }}
      />

      {/* Minimalist safe-area icon HUD — ZERO floating nav buttons or clutter */}
      <div className="pointer-events-none absolute inset-x-0 top-0 flex items-center justify-between px-3 pt-[max(12px,env(safe-area-inset-top))]">
        <div className="pointer-events-auto flex items-center gap-2">
          <div className="flex items-center gap-1.5 rounded border-2 border-[#5c3d24] bg-[#2a1d14]/85 px-2.5 py-1 text-xs font-bold text-[#ffe58f] shadow">
            <PixelIcon name="coin" size={16} />
            <span data-testid="hud-coins">{coins}</span>
          </div>

          {buffRemainingSec > 0 && (
            <div className="flex items-center gap-1 rounded border-2 border-[#2d6a4f] bg-[#143326]/85 px-2 py-1 text-xs font-bold text-[#a7f3d0]">
              <PixelIcon name="buff" size={14} />
              <span>
                {Math.floor(buffRemainingSec / 60)}:{String(buffRemainingSec % 60).padStart(2, '0')}
              </span>
            </div>
          )}
        </div>

        <div className="pointer-events-auto flex items-center gap-2">
          <button
            type="button"
            data-testid="btn-account"
            aria-label="Account"
            onClick={() => {
              soundEngine.unlock();
              soundEngine.playTap();
              setCampModal('account');
            }}
            className="flex h-9 w-9 items-center justify-center rounded border-2 border-[#5c3d24] bg-[#2a1d14]/85 text-[#f8fafc] active:scale-95"
          >
            <PixelIcon name="user" size={18} />
          </button>

          <button
            type="button"
            data-testid="btn-sound-toggle"
            aria-label="Toggle Sound"
            onClick={() => {
              soundEngine.unlock();
              toggleSound();
            }}
            className="flex h-9 w-9 items-center justify-center rounded border-2 border-[#5c3d24] bg-[#2a1d14]/85 active:scale-95"
          >
            <PixelIcon name={soundMuted ? 'sound_off' : 'sound_on'} size={18} />
          </button>
        </div>
      </div>

      {/* Tiny diegetic status badge near bottom-left for tank count icon only (non-blocking) */}
      <div className="pointer-events-none absolute bottom-[max(10px,env(safe-area-inset-bottom))] left-3 flex items-center gap-2">
        <div className="flex items-center gap-1 rounded border border-[#5c3d24] bg-[#2a1d14]/75 px-2 py-0.5 text-[11px] font-bold text-[#bae6fd]">
          <PixelIcon name="tank" size={14} />
          <span>
            {tankFish.length}/{getTankStats(tankLevel).capacity}
          </span>
        </div>
        <div className="flex items-center gap-1 rounded border border-[#5c3d24] bg-[#2a1d14]/75 px-2 py-0.5 text-[11px] font-bold text-[#fde68a]">
          <PixelIcon name="rod" size={14} />
          <span>★{rodLevel}</span>
        </div>
      </div>
    </div>
  );
}

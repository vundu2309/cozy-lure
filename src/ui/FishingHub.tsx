import { useEffect, useRef, useState } from 'react';
import { getSpeciesById } from '@/data/fishSpecies';
import { getLureById, LURES } from '@/data/lures';
import { getMapById } from '@/data/maps';
import { getRodStats, getTankStats } from '@/data/upgrades';
import { soundEngine } from '@/game/audio/soundEngine';
import { preparePixelCanvas } from '@/game/renderer/pixelCanvas';
import { renderFishingScene, type RippleParticle } from '@/game/renderer/fishingScene';
import { computeCastTarget } from '@/game/simulation/castPhysics';
import { calculateFishSellPrice, canStoreFishInTank } from '@/game/simulation/economy';
import { spawnMapFish, stepFishAI } from '@/game/simulation/fishAI';
import { applyRetrieveImpulse, computeRetrieveImpulse, stepLureState } from '@/game/simulation/lureRetrieve';
import { createReelState, rollCaughtFish, stepReel } from '@/game/simulation/reelTension';
import type {
  ActiveFishEntity,
  CastTarget,
  CaughtFish,
  FishingPhase,
  LureState,
  ReelState,
  RetrieveCadence,
} from '@/game/simulation/types';
import { useGameStore } from '@/store/gameStore';
import { cadenceToIcon, PixelIcon } from '@/ui/PixelIcon';

interface PointerDrag {
  id: number;
  startX: number;
  startY: number;
  lastY: number;
  startTimeMs: number;
  isDown: boolean;
}

export function FishingHub() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const selectedMapId = useGameStore((s) => s.selectedMapId);
  const equippedLureId = useGameStore((s) => s.equippedLureId);
  const unlockedLures = useGameStore((s) => s.unlockedLures);
  const rodLevel = useGameStore((s) => s.rodLevel);
  const tankLevel = useGameStore((s) => s.tankLevel);
  const tankFish = useGameStore((s) => s.tankFish);
  const activeBuff = useGameStore((s) => s.activeBuff);
  const soundMuted = useGameStore((s) => s.soundMuted);

  const setHub = useGameStore((s) => s.setHub);
  const toggleSound = useGameStore((s) => s.toggleSound);
  const buyOrEquipLure = useGameStore((s) => s.buyOrEquipLure);
  const sellFishDirectly = useGameStore((s) => s.sellFishDirectly);
  const keepFishInTank = useGameStore((s) => s.keepFishInTank);
  const markFirstCastCompleted = useGameStore((s) => s.markFirstCastCompleted);

  const [phase, setPhase] = useState<FishingPhase>('READY');
  const [cadenceBadge, setCadenceBadge] = useState<RetrieveCadence | null>(null);
  const [tensionPct, setTensionPct] = useState(0);
  const [caughtFish, setCaughtFish] = useState<CaughtFish | null>(null);
  const [tankFullWarning, setTankFullWarning] = useState(false);
  const [lurePickerOpen, setLurePickerOpen] = useState(false);

  // Mutable simulation refs for 60fps loop
  const phaseRef = useRef<FishingPhase>('READY');
  const castTargetRef = useRef<CastTarget | null>(null);
  const castProgressRef = useRef(0);
  const lureStateRef = useRef<LureState | null>(null);
  const fishesRef = useRef<ActiveFishEntity[]>([]);
  const ripplesRef = useRef<RippleParticle[]>([]);
  const reelRef = useRef<ReelState | null>(null);
  const dragRef = useRef<PointerDrag | null>(null);
  const shakeRef = useRef(0);
  const rodTiltRef = useRef(0);
  const holdingPullRef = useRef(false);

  const syncPhase = (next: FishingPhase) => {
    phaseRef.current = next;
    setPhase(next);
  };

  useEffect(() => {
    const map = getMapById(selectedMapId);
    fishesRef.current = spawnMapFish(map.id, map.maxActiveFish, activeBuff);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedMapId]);

  useEffect(() => {
    let rafId = 0;
    let prev = performance.now();
    const start = prev;

    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - prev) / 1000);
      prev = now;

      const s = useGameStore.getState();
      const lureDef = getLureById(s.equippedLureId);

      // Decay shake & rod tilt
      shakeRef.current = Math.max(0, shakeRef.current - dt * 1.4);
      rodTiltRef.current *= Math.max(0, 1 - dt * 5);

      // Advance ripples
      ripplesRef.current = ripplesRef.current
        .map((r) => ({ ...r, ageSec: r.ageSec + dt }))
        .filter((r) => r.ageSec < r.maxAgeSec);

      if (phaseRef.current === 'CASTING' && castTargetRef.current) {
        const target = castTargetRef.current;
        castProgressRef.current += dt / target.flightDurationSec;
        if (castProgressRef.current >= 1) {
          castProgressRef.current = 1;
          lureStateRef.current = {
            x: target.x,
            depth: target.depth,
            waterColumn: lureDef.buoyancy === 'topwater' ? 0.05 : 0.35,
            lastCadence: null,
            cadenceTimerSec: 0,
            flashPulse: 0.7,
            velocityDepth: 0,
          };
          ripplesRef.current.push({
            x: target.x,
            depth: target.depth,
            ageSec: 0,
            maxAgeSec: 1.1,
            strength: 1.2,
          });
          soundEngine.playSplash(target.depth);
          syncPhase('RETRIEVING');
        }
      } else if (phaseRef.current === 'RETRIEVING' && lureStateRef.current) {
        lureStateRef.current = stepLureState(lureStateRef.current, lureDef, dt);
        setCadenceBadge(lureStateRef.current.lastCadence);

        // Return to READY when lure reaches shoreline
        if (lureStateRef.current.depth <= 0.06) {
          lureStateRef.current = null;
          setCadenceBadge(null);
          syncPhase('READY');
        }
      } else if (phaseRef.current === 'BITE' && reelRef.current) {
        reelRef.current = {
          ...reelRef.current,
          biteWindowSec: reelRef.current.biteWindowSec - dt,
        };
        if (reelRef.current.biteWindowSec <= 0) {
          // Missed bite window
          reelRef.current = null;
          lureStateRef.current = null;
          setCadenceBadge(null);
          syncPhase('READY');
        }
      } else if (phaseRef.current === 'REELING' && reelRef.current) {
        const res = stepReel(reelRef.current, holdingPullRef.current, s.rodLevel, dt);
        reelRef.current = res.reel;
        setTensionPct(Math.round(res.reel.tension * 100));

        if (lureStateRef.current) {
          lureStateRef.current = {
            ...lureStateRef.current,
            depth: Math.max(0.06, res.reel.fishDistance),
          };
          if (Math.random() < dt * 3) {
            ripplesRef.current.push({
              x: lureStateRef.current.x,
              depth: lureStateRef.current.depth,
              ageSec: 0,
              maxAgeSec: 0.7,
              strength: 1.0,
            });
          }
        }

        if (res.outcome === 'landed') {
          const rolled = rollCaughtFish(res.reel.speciesId, s.selectedMapId);
          soundEngine.playCatch();
          shakeRef.current = 0.35;
          holdingPullRef.current = false;
          reelRef.current = null;
          lureStateRef.current = null;
          setCaughtFish(rolled);
          setTankFullWarning(false);
          syncPhase('CAUGHT');
          // Respawn map fish pool gently
          const map = getMapById(s.selectedMapId);
          fishesRef.current = spawnMapFish(map.id, map.maxActiveFish, s.activeBuff);
        } else if (res.outcome === 'escaped') {
          holdingPullRef.current = false;
          reelRef.current = null;
          lureStateRef.current = null;
          setTensionPct(0);
          syncPhase('READY');
        }
      }

      // Step fish AI
      if (phaseRef.current === 'READY' || phaseRef.current === 'RETRIEVING') {
        const aiRes = stepFishAI(
          fishesRef.current,
          phaseRef.current === 'RETRIEVING' ? lureStateRef.current : null,
          lureDef,
          s.activeBuff,
          dt,
        );
        fishesRef.current = aiRes.fishes;

        if (aiRes.triggeredStrikeFish && lureStateRef.current && phaseRef.current === 'RETRIEVING') {
          soundEngine.playBite();
          shakeRef.current = 0.55;
          ripplesRef.current.push({
            x: lureStateRef.current.x,
            depth: lureStateRef.current.depth,
            ageSec: 0,
            maxAgeSec: 1.2,
            strength: 1.6,
          });
          reelRef.current = createReelState(
            aiRes.triggeredStrikeFish.speciesId,
            lureStateRef.current.depth,
          );
          setTensionPct(30);
          syncPhase('BITE');
        }
      }

      // Render canvas
      const canvas = canvasRef.current;
      const container = containerRef.current;
      if (canvas && container) {
        const ctx = preparePixelCanvas(canvas, container.clientWidth, container.clientHeight);
        if (ctx) {
          const hint =
            phaseRef.current === 'READY' && !s.hasCompletedFirstCast
              ? 'up'
              : phaseRef.current === 'RETRIEVING' && !lureStateRef.current?.lastCadence
                ? 'down'
                : phaseRef.current === 'BITE'
                  ? 'down'
                  : null;

          renderFishingScene(ctx, {
            timeSec: (now - start) / 1000,
            phase: phaseRef.current,
            lureId: s.equippedLureId,
            lureState: lureStateRef.current,
            castTarget: castTargetRef.current,
            castProgress: castProgressRef.current,
            fishes: fishesRef.current,
            ripples: ripplesRef.current,
            reel: reelRef.current,
            rodTiltX: rodTiltRef.current,
            showSwipeHint: hint,
            shakeTrauma: shakeRef.current,
          });
        }
      }

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    soundEngine.unlock();
    if (lurePickerOpen) setLurePickerOpen(false);
    if (phaseRef.current === 'CAUGHT') return;

    dragRef.current = {
      id: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      lastY: e.clientY,
      startTimeMs: performance.now(),
      isDown: true,
    };

    if (phaseRef.current === 'BITE') {
      syncPhase('REELING');
      holdingPullRef.current = true;
    } else if (phaseRef.current === 'REELING') {
      holdingPullRef.current = true;
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const drag = dragRef.current;
    if (!drag || !drag.isDown || drag.id !== e.pointerId) return;

    const dx = e.clientX - drag.startX;
    rodTiltRef.current = Math.max(-1, Math.min(1, dx / 120));

    if (phaseRef.current === 'REELING') {
      holdingPullRef.current = e.clientY >= drag.lastY - 2;
      drag.lastY = e.clientY;
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    holdingPullRef.current = false;
    const drag = dragRef.current;
    dragRef.current = null;
    if (!drag || drag.id !== e.pointerId) return;

    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;
    const durationMs = Math.max(30, performance.now() - drag.startTimeMs);
    const viewportHeight = containerRef.current?.clientHeight || 844;

    if (phaseRef.current === 'READY') {
      const target = computeCastTarget({ dxPx: dx, dyPx: dy, durationMs }, rodLevel, viewportHeight);
      if (target) {
        markFirstCastCompleted();
        soundEngine.playCast();
        castTargetRef.current = target;
        castProgressRef.current = 0;
        syncPhase('CASTING');
      }
    } else if (phaseRef.current === 'RETRIEVING' && lureStateRef.current) {
      const rodStats = getRodStats(rodLevel);
      const impulse = computeRetrieveImpulse(
        { dyPx: dy, durationMs, viewportHeightPx: viewportHeight },
        rodStats.lureAction,
      );
      if (impulse) {
        const lureDef = getLureById(equippedLureId);
        lureStateRef.current = applyRetrieveImpulse(lureStateRef.current, impulse, lureDef);
        setCadenceBadge(impulse.cadence);
        soundEngine.playLurePull();
        ripplesRef.current.push({
          x: lureStateRef.current.x,
          depth: lureStateRef.current.depth,
          ageSec: 0,
          maxAgeSec: 0.75,
          strength: impulse.cadence === 'FAST' || impulse.cadence === 'TWITCH' ? 1.1 : 0.65,
        });
      }
    }
  };

  const activeLure = getLureById(equippedLureId);
  const caughtSpecies = caughtFish ? getSpeciesById(caughtFish.speciesId) : null;
  const sellValue = caughtFish ? calculateFishSellPrice(caughtFish, activeBuff) : 0;
  const tankCap = getTankStats(tankLevel).capacity;

  return (
    <div
      ref={containerRef}
      data-testid="fishing-hub"
      data-phase={phase}
      className="relative w-full h-full select-none overflow-hidden bg-[#1a3d38]"
    >
      <canvas
        ref={canvasRef}
        data-testid="fishing-canvas"
        className="block w-full h-full touch-none"
        style={{ imageRendering: 'pixelated' }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={() => {
          holdingPullRef.current = false;
          dragRef.current = null;
        }}
      />

      {/* Minimalist safe-area top bar (Camp icon + Lure switcher icon + Sound icon) */}
      <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between px-3 pt-[max(12px,env(safe-area-inset-top))]">
        <button
          type="button"
          data-testid="btn-back-camp"
          aria-label="Back to Camp"
          onClick={() => {
            soundEngine.playTap();
            setHub('camp');
          }}
          className="pointer-events-auto flex h-10 w-10 items-center justify-center rounded border-2 border-[#5c3d24] bg-[#2a1d14]/85 active:scale-95"
        >
          <PixelIcon name="camp" size={20} />
        </button>

        <div className="pointer-events-auto flex items-center gap-2">
          <div className="relative">
            <button
              type="button"
              data-testid="btn-lure-quick"
              onClick={() => setLurePickerOpen((v) => !v)}
              className="flex h-10 items-center gap-1.5 rounded border-2 border-[#5c3d24] bg-[#2a1d14]/85 px-2.5 active:scale-95"
            >
              <span
                className="inline-block h-3.5 w-5 rounded-sm border border-black/40"
                style={{
                  background: `linear-gradient(90deg, ${activeLure.colorPrimary} 65%, ${activeLure.colorAccent} 65%)`,
                }}
              />
            </button>

            {lurePickerOpen && (
              <div className="absolute right-0 top-12 z-20 flex flex-col gap-1.5 rounded border-2 border-[#6b4528] bg-[#2c1e16]/95 p-1.5 shadow-xl">
                {LURES.filter((l) => unlockedLures.includes(l.id)).map((l) => (
                  <button
                    key={l.id}
                    type="button"
                    onClick={() => {
                      buyOrEquipLure(l.id);
                      setLurePickerOpen(false);
                    }}
                    className={`flex items-center gap-2 rounded border px-2 py-1 text-xs font-bold ${
                      l.id === equippedLureId
                        ? 'border-[#ffd166] bg-[#5c3d24] text-[#ffe58f]'
                        : 'border-[#4a311d] bg-[#1f150f] text-[#f8efd4]'
                    }`}
                  >
                    <span
                      className="inline-block h-3 w-4 rounded-sm"
                      style={{
                        background: `linear-gradient(90deg, ${l.colorPrimary} 65%, ${l.colorAccent} 65%)`,
                      }}
                    />
                    <span>{l.name}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <button
            type="button"
            aria-label="Toggle Sound"
            onClick={() => toggleSound()}
            className="flex h-10 w-10 items-center justify-center rounded border-2 border-[#5c3d24] bg-[#2a1d14]/85 active:scale-95"
          >
            <PixelIcon name={soundMuted ? 'sound_off' : 'sound_on'} size={18} />
          </button>
        </div>
      </div>

      {/* Bottom cadence wave icon indicator while retrieving (no text) */}
      {phase === 'RETRIEVING' && cadenceBadge && (
        <div
          data-testid="cadence-indicator"
          className="pointer-events-none absolute bottom-[max(18px,env(safe-area-inset-bottom))] left-1/2 -translate-x-1/2 rounded border-2 border-[#5c3d24] bg-[#1d2e29]/85 px-3 py-1.5"
        >
          <PixelIcon name={cadenceToIcon(cadenceBadge)} size={22} />
        </div>
      )}

      {/* Reeling tension bar */}
      {(phase === 'BITE' || phase === 'REELING') && (
        <div className="pointer-events-none absolute bottom-[max(20px,env(safe-area-inset-bottom))] left-1/2 flex w-48 -translate-x-1/2 items-center gap-2 rounded border-2 border-[#5c3d24] bg-[#1f150f]/90 px-2.5 py-1.5">
          <PixelIcon name="rod" size={16} />
          <div className="h-3 flex-1 overflow-hidden rounded-sm bg-[#3b281c]">
            <div
              className={`h-full transition-all duration-75 ${
                tensionPct > 80 ? 'bg-[#ef4444]' : tensionPct > 55 ? 'bg-[#f59e0b]' : 'bg-[#4ade80]'
              }`}
              style={{ width: `${tensionPct}%` }}
            />
          </div>
        </div>
      )}

      {/* Catch Result Modal (Icon-first actions: Sell / Keep) */}
      {phase === 'CAUGHT' && caughtFish && caughtSpecies && (
        <div
          data-testid="catch-modal"
          className="absolute inset-0 z-30 flex items-center justify-center bg-black/55 p-4"
        >
          <div className="w-full max-w-[320px] rounded-md border-4 border-[#6b4528] bg-[#2c1e16] p-4 text-[#f8efd4] shadow-2xl">
            <div className="mb-3 flex items-center justify-between">
              <div>
                <div className="text-base font-bold text-[#ffe58f]">{caughtSpecies.nameVi}</div>
                <div className="text-[11px] italic text-[#cbd5e1]">{caughtSpecies.scientificName}</div>
              </div>
              <span
                className="inline-block h-6 w-12 rounded border border-black/40"
                style={{
                  background: `linear-gradient(180deg, ${caughtSpecies.bodyColor} 65%, ${caughtSpecies.bellyColor} 65%)`,
                }}
              />
            </div>

            <div className="mb-4 flex items-center justify-around rounded border-2 border-[#4a311d] bg-[#1f150f] py-2.5 text-sm font-mono">
              <span className="flex items-center gap-1.5">
                <PixelIcon name="scale" size={16} />
                {caughtFish.weightKg}kg
              </span>
              <span className="flex items-center gap-1.5">
                <PixelIcon name="ruler" size={16} />
                {caughtFish.lengthCm}cm
              </span>
            </div>

            {tankFullWarning && (
              <div className="mb-2 flex items-center justify-center gap-1.5 rounded border border-[#ef4444] bg-[#451a1a] py-1 text-xs font-bold text-[#fecaca]">
                <PixelIcon name="tank" size={14} />
                <span>
                  {tankFish.length}/{tankCap}
                </span>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                data-testid="btn-sell-catch"
                onClick={() => {
                  sellFishDirectly(caughtFish);
                  setCaughtFish(null);
                  syncPhase('READY');
                }}
                className="flex items-center justify-center gap-2 rounded border-2 border-[#ffd166] bg-[#5c3d24] py-3 text-sm font-bold text-[#ffe58f] active:scale-95"
              >
                <PixelIcon name="sell" size={18} />
                <span>+{sellValue}</span>
              </button>

              <button
                type="button"
                data-testid="btn-keep-catch"
                onClick={() => {
                  const ok = keepFishInTank(caughtFish);
                  if (!ok) {
                    setTankFullWarning(true);
                    return;
                  }
                  setCaughtFish(null);
                  syncPhase('READY');
                }}
                className={`flex items-center justify-center gap-2 rounded border-2 py-3 text-sm font-bold active:scale-95 ${
                  canStoreFishInTank(tankFish.length, tankLevel)
                    ? 'border-[#4ade80] bg-[#1b4d33] text-[#d1fae5]'
                    : 'border-[#64748b] bg-[#334155] text-[#cbd5e1]'
                }`}
              >
                <PixelIcon name="keep" size={18} />
                <span>
                  {tankFish.length}/{tankCap}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

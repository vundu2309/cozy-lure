import { useEffect, useRef, useState } from 'react';
import { getSpeciesById } from '@/data/fishSpecies';
import { getLureById, LURES } from '@/data/lures';
import { getMapById } from '@/data/maps';
import { getRodStats, getTankStats } from '@/data/upgrades';
import { soundEngine } from '@/game/audio/soundEngine';
import { projectLakePoint } from '@/game/renderer/perspective';
import { preparePixelCanvas } from '@/game/renderer/pixelCanvas';
import {
  renderFishingScene,
  type DropletParticle,
  type FishJumpAnim,
  type LandingPullAnim,
  type RippleParticle,
  type SplashAnim,
} from '@/game/renderer/fishingScene';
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
  lastMoveTimeMs: number;
  consumedDownPx: number;
  isDown: boolean;
}

function spawnDropletBurst(
  droplets: DropletParticle[],
  xNorm: number,
  depthNorm: number,
  count: number,
  color = '#e0fbfc',
  power = 1,
): void {
  const proj = projectLakePoint(xNorm, depthNorm);
  for (let i = 0; i < count; i += 1) {
    const angle = -Math.PI * (0.15 + Math.random() * 0.7);
    const speed = (65 + Math.random() * 110) * power * Math.max(0.55, proj.scale);
    droplets.push({
      x: proj.x + (Math.random() - 0.5) * 10,
      y: proj.y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      ageSec: 0,
      maxAgeSec: 0.35 + Math.random() * 0.3,
      size: Math.max(2, Math.round(4 * proj.scale)),
      color,
    });
  }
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

  const phaseRef = useRef<FishingPhase>('READY');
  const castTargetRef = useRef<CastTarget | null>(null);
  const castProgressRef = useRef(0);
  const lureStateRef = useRef<LureState | null>(null);
  const fishesRef = useRef<ActiveFishEntity[]>([]);
  const ripplesRef = useRef<RippleParticle[]>([]);
  const dropletsRef = useRef<DropletParticle[]>([]);
  const splashesRef = useRef<SplashAnim[]>([]);
  const jumpsRef = useRef<FishJumpAnim[]>([]);
  const landingPullRef = useRef<LandingPullAnim | null>(null);
  const pendingCatchRef = useRef<CaughtFish | null>(null);
  const reelRef = useRef<ReelState | null>(null);
  const dragRef = useRef<PointerDrag | null>(null);
  const shakeRef = useRef(0);
  const rodTiltRef = useRef(0);
  const rodTwitchRef = useRef(0);
  const reelCrankPhaseRef = useRef(0);
  const holdingPullRef = useRef(false);
  const hitStopUntilRef = useRef(0);
  const jumpCooldownRef = useRef(0);
  const castChargeRef = useRef(0);
  const castAimXRef = useRef(0);
  const hookedFishXRef = useRef(0);
  const hookedFishFacingRef = useRef<1 | -1>(1);
  const hookedFishFightVelRef = useRef(0.45);
  const lureRippleAccumRef = useRef(0);
  const lastPullSfxAtRef = useRef(0);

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
      const rawDt = Math.min(0.05, (now - prev) / 1000);
      prev = now;

      const isHitStopped = now < hitStopUntilRef.current;
      const dt = isHitStopped ? rawDt * 0.08 : rawDt;

      const s = useGameStore.getState();
      const lureDef = getLureById(s.equippedLureId);

      shakeRef.current = Math.max(0, shakeRef.current - rawDt * 1.6);
      rodTiltRef.current *= Math.max(0, 1 - rawDt * 5);
      rodTwitchRef.current = Math.max(0, rodTwitchRef.current - rawDt * 4.5);
      jumpCooldownRef.current = Math.max(0, jumpCooldownRef.current - rawDt);

      if (phaseRef.current === 'READY' && !dragRef.current?.isDown) {
        castChargeRef.current = Math.max(0, castChargeRef.current - rawDt * 6);
        castAimXRef.current *= Math.max(0, 1 - rawDt * 6);
      }

      // Advance cranking phase during retrieve & reeling
      if (phaseRef.current === 'REELING') {
        reelCrankPhaseRef.current += rawDt * (holdingPullRef.current ? 16 : 6);
      } else if (phaseRef.current === 'RETRIEVING' && lureStateRef.current) {
        const speed = lureStateRef.current.velocityDepth > 0.01 ? 13 : 2;
        reelCrankPhaseRef.current += rawDt * speed;
      }

      ripplesRef.current = ripplesRef.current
        .map((r) => ({ ...r, ageSec: r.ageSec + rawDt }))
        .filter((r) => r.ageSec < r.maxAgeSec);

      splashesRef.current = splashesRef.current
        .map((sp) => ({ ...sp, ageSec: sp.ageSec + rawDt }))
        .filter((sp) => sp.ageSec < sp.durationSec);

      jumpsRef.current = jumpsRef.current
        .map((j) => ({
          ...j,
          x: reelRef.current ? hookedFishXRef.current : j.x,
          depth: reelRef.current ? Math.max(0.06, reelRef.current.fishDistance) : j.depth,
          ageSec: j.ageSec + rawDt,
        }))
        .filter((j) => j.ageSec < j.durationSec);

      dropletsRef.current = dropletsRef.current
        .map((d) => ({
          ...d,
          x: d.x + d.vx * rawDt,
          y: d.y + d.vy * rawDt,
          vy: d.vy + 460 * rawDt,
          ageSec: d.ageSec + rawDt,
        }))
        .filter((d) => d.ageSec < d.maxAgeSec);

      if (phaseRef.current === 'CASTING' && castTargetRef.current) {
        const target = castTargetRef.current;
        castProgressRef.current += dt / (target.flightDurationSec + 0.24);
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
            pendingPullDepth: 0,
            pullSpeedPerSec: 0,
          };
          lureRippleAccumRef.current = 0;
          ripplesRef.current.push({
            x: target.x,
            depth: target.depth,
            ageSec: 0,
            maxAgeSec: 1.2,
            strength: 1.35,
          });
          splashesRef.current.push({
            x: target.x,
            depth: target.depth,
            ageSec: 0,
            durationSec: 0.45,
            scale: 0.95,
          });
          spawnDropletBurst(dropletsRef.current, target.x, target.depth, 10, '#e6fcf5', 1.0);
          soundEngine.playSplash(target.depth);
          syncPhase('RETRIEVING');
        }
      } else if (phaseRef.current === 'RETRIEVING' && lureStateRef.current) {
        lureStateRef.current = stepLureState(lureStateRef.current, lureDef, dt);
        setCadenceBadge(lureStateRef.current.lastCadence);

        if (lureStateRef.current.velocityDepth > 0.04) {
          lureRippleAccumRef.current += rawDt;
          if (lureRippleAccumRef.current >= 0.18) {
            lureRippleAccumRef.current -= 0.18;
            ripplesRef.current.push({
              x: lureStateRef.current.x,
              depth: lureStateRef.current.depth,
              ageSec: 0,
              maxAgeSec: 0.75,
              strength:
                lureStateRef.current.lastCadence === 'FAST' ||
                lureStateRef.current.lastCadence === 'TWITCH'
                  ? 1.05
                  : 0.7,
            });
            if (
              lureStateRef.current.lastCadence === 'FAST' ||
              lureStateRef.current.lastCadence === 'TWITCH' ||
              lureDef.id === 'topwater_popper'
            ) {
              spawnDropletBurst(
                dropletsRef.current,
                lureStateRef.current.x,
                lureStateRef.current.depth,
                3,
                '#e0fbfc',
                0.65,
              );
            }
          }
        } else {
          lureRippleAccumRef.current = 0;
        }

        if (lureStateRef.current.depth <= 0.06) {
          lureStateRef.current = null;
          setCadenceBadge(null);
          syncPhase('READY');
        }
      } else if (phaseRef.current === 'BITE' && reelRef.current) {
        hookedFishXRef.current = Math.max(
          -0.75,
          Math.min(0.75, hookedFishXRef.current + Math.sin(now * 0.024) * 0.35 * dt),
        );
        if (lureStateRef.current) {
          lureStateRef.current = {
            ...lureStateRef.current,
            x: hookedFishXRef.current,
          };
          if (Math.random() < rawDt * 4.5) {
            ripplesRef.current.push({
              x: hookedFishXRef.current,
              depth: lureStateRef.current.depth,
              ageSec: 0,
              maxAgeSec: 0.7,
              strength: 1.05,
            });
          }
        }
        reelRef.current = {
          ...reelRef.current,
          biteWindowSec: reelRef.current.biteWindowSec - dt,
        };
        if (reelRef.current.biteWindowSec <= 0) {
          reelRef.current = null;
          lureStateRef.current = null;
          setCadenceBadge(null);
          syncPhase('READY');
        }
      } else if (phaseRef.current === 'REELING' && reelRef.current) {
        const res = stepReel(reelRef.current, holdingPullRef.current, s.rodLevel, dt);
        reelRef.current = res.reel;
        setTensionPct(Math.round(res.reel.tension * 100));

        const maxLat = 0.62 * Math.max(0.25, res.reel.fishDistance);
        if (Math.random() < dt * 0.85) {
          hookedFishFightVelRef.current = -hookedFishFightVelRef.current;
        }
        let nextFishX =
          hookedFishXRef.current +
          hookedFishFightVelRef.current * dt * (0.6 + res.reel.stamina * 0.6);
        if (nextFishX > maxLat) {
          nextFishX = maxLat;
          hookedFishFightVelRef.current = -Math.abs(hookedFishFightVelRef.current);
        } else if (nextFishX < -maxLat) {
          nextFishX = -maxLat;
          hookedFishFightVelRef.current = Math.abs(hookedFishFightVelRef.current);
        }
        hookedFishXRef.current = nextFishX;
        hookedFishFacingRef.current = hookedFishFightVelRef.current >= 0 ? 1 : -1;

        if (lureStateRef.current) {
          lureStateRef.current = {
            ...lureStateRef.current,
            x: hookedFishXRef.current,
            depth: Math.max(0.06, res.reel.fishDistance),
          };
          if (Math.random() < rawDt * 4) {
            ripplesRef.current.push({
              x: hookedFishXRef.current,
              depth: lureStateRef.current.depth,
              ageSec: 0,
              maxAgeSec: 0.8,
              strength: 1.15,
            });
            spawnDropletBurst(
              dropletsRef.current,
              hookedFishXRef.current,
              lureStateRef.current.depth,
              3,
              '#ffffff',
              0.8,
            );
          }

          // P1: Periodic fish jump breach during fight
          if (jumpCooldownRef.current <= 0 && res.reel.fishDistance > 0.16) {
            jumpCooldownRef.current = 1.8 + Math.random() * 1.4;
            jumpsRef.current.push({
              speciesId: res.reel.speciesId,
              x: hookedFishXRef.current,
              depth: lureStateRef.current.depth,
              ageSec: 0,
              durationSec: 0.72,
              heightPx: 68,
              facing: hookedFishFacingRef.current,
            });
            splashesRef.current.push({
              x: hookedFishXRef.current,
              depth: lureStateRef.current.depth,
              ageSec: 0,
              durationSec: 0.45,
              scale: 1.15,
            });
          }
        }

        if (res.outcome === 'landed') {
          const rolled = rollCaughtFish(res.reel.speciesId, s.selectedMapId);
          soundEngine.playCatch();
          shakeRef.current = 0.45;
          const startX = hookedFishXRef.current;
          const startDepth = lureStateRef.current?.depth ?? 0.12;
          splashesRef.current.push({
            x: startX,
            depth: startDepth,
            ageSec: 0,
            durationSec: 0.5,
            scale: 1.35,
          });
          spawnDropletBurst(dropletsRef.current, startX, startDepth, 16, '#ffe58f', 1.35);

          holdingPullRef.current = false;
          reelRef.current = null;
          lureStateRef.current = null;
          jumpsRef.current = [];
          pendingCatchRef.current = rolled;
          landingPullRef.current = {
            speciesId: rolled.speciesId,
            startX,
            startDepth,
            progress: 0,
            facing: hookedFishFacingRef.current,
          };
          syncPhase('LANDING');
        } else if (res.outcome === 'escaped') {
          holdingPullRef.current = false;
          reelRef.current = null;
          lureStateRef.current = null;
          jumpsRef.current = [];
          setTensionPct(0);
          syncPhase('READY');
        }
      } else if (phaseRef.current === 'LANDING' && landingPullRef.current) {
        const nextProgress = Math.min(1, landingPullRef.current.progress + rawDt / 0.95);
        landingPullRef.current = {
          ...landingPullRef.current,
          progress: nextProgress,
        };
        if (nextProgress < 0.65 && Math.random() < rawDt * 18) {
          const e = 1 - Math.pow(1 - nextProgress, 2.2);
          const startProj = projectLakePoint(
            landingPullRef.current.startX,
            landingPullRef.current.startDepth,
          );
          const fx = startProj.x + (218 - startProj.x) * e;
          const fy =
            startProj.y + (545 - startProj.y) * e - Math.sin(nextProgress * Math.PI) * 85;
          dropletsRef.current.push({
            x: fx + (Math.random() - 0.5) * 28,
            y: fy + (Math.random() - 0.5) * 18,
            vx: (Math.random() - 0.5) * 60,
            vy: 30 + Math.random() * 65,
            ageSec: 0,
            maxAgeSec: 0.36 + Math.random() * 0.22,
            size: 3,
            color: '#e0fbfc',
          });
        }
        if (landingPullRef.current.progress >= 1 && pendingCatchRef.current) {
          const finalCatch = pendingCatchRef.current;
          pendingCatchRef.current = null;
          landingPullRef.current = null;
          setCaughtFish(finalCatch);
          setTankFullWarning(false);
          syncPhase('CAUGHT');
          const map = getMapById(s.selectedMapId);
          fishesRef.current = spawnMapFish(map.id, map.maxActiveFish, s.activeBuff);
        }
      }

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
          const struckFish = aiRes.triggeredStrikeFish;
          fishesRef.current = fishesRef.current.filter((f) => f.uid !== struckFish.uid);
          hookedFishXRef.current = lureStateRef.current.x;
          hookedFishFacingRef.current = struckFish.facing;
          hookedFishFightVelRef.current = (Math.random() > 0.5 ? 1 : -1) * 0.45;
          soundEngine.playBite();
          shakeRef.current = 0.65;
          hitStopUntilRef.current = now + 55;
          ripplesRef.current.push({
            x: lureStateRef.current.x,
            depth: lureStateRef.current.depth,
            ageSec: 0,
            maxAgeSec: 1.3,
            strength: 1.75,
          });
          splashesRef.current.push({
            x: lureStateRef.current.x,
            depth: lureStateRef.current.depth,
            ageSec: 0,
            durationSec: 0.48,
            scale: 1.35,
          });
          spawnDropletBurst(
            dropletsRef.current,
            lureStateRef.current.x,
            lureStateRef.current.depth,
            14,
            '#ffffff',
            1.3,
          );
          reelRef.current = createReelState(
            struckFish.speciesId,
            lureStateRef.current.depth,
          );
          jumpCooldownRef.current = 0.8;
          setTensionPct(30);
          syncPhase('BITE');
        }
      }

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
            castCharge: castChargeRef.current,
            castAimX: castAimXRef.current,
            hookedFishX: hookedFishXRef.current,
            hookedFishFacing: hookedFishFacingRef.current,
            isPullingReel: holdingPullRef.current,
            fishes: fishesRef.current,
            ripples: ripplesRef.current,
            droplets: dropletsRef.current,
            splashes: splashesRef.current,
            jumps: jumpsRef.current,
            landingPull: landingPullRef.current,
            reel: reelRef.current,
            rodTiltX: rodTiltRef.current,
            rodTwitch: rodTwitchRef.current,
            reelCrankPhase: reelCrankPhaseRef.current,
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
    if (phaseRef.current === 'CAUGHT' || phaseRef.current === 'LANDING') return;

    const now = performance.now();
    dragRef.current = {
      id: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      lastY: e.clientY,
      startTimeMs: now,
      lastMoveTimeMs: now,
      consumedDownPx: 0,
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

    const now = performance.now();
    const dx = e.clientX - drag.startX;
    const viewportHeight = containerRef.current?.clientHeight || 844;
    rodTiltRef.current = Math.max(-1, Math.min(1, dx / 120));

    if (phaseRef.current === 'READY') {
      if (e.clientY < drag.startY) {
        castChargeRef.current = Math.min(1, (drag.startY - e.clientY) / (viewportHeight * 0.34));
        castAimXRef.current = Math.max(-1, Math.min(1, dx / 130));
      } else {
        castChargeRef.current = 0;
        castAimXRef.current = 0;
      }
    } else if (phaseRef.current === 'RETRIEVING' && lureStateRef.current) {
      const dyStep = e.clientY - drag.lastY;
      const dtStepMs = Math.max(16, now - drag.lastMoveTimeMs);
      if (dyStep >= 10) {
        const rodStats = getRodStats(rodLevel);
        const impulse = computeRetrieveImpulse(
          { dyPx: dyStep, durationMs: dtStepMs, viewportHeightPx: viewportHeight },
          rodStats.lureAction,
        );
        if (impulse) {
          const lureDef = getLureById(equippedLureId);
          lureStateRef.current = applyRetrieveImpulse(lureStateRef.current, impulse, lureDef);
          setCadenceBadge(impulse.cadence);
          rodTwitchRef.current =
            impulse.cadence === 'TWITCH' || impulse.cadence === 'FAST' ? 0.9 : 0.45;
          reelCrankPhaseRef.current += impulse.cadence === 'FAST' ? 1.4 : 0.8;
          if (now - lastPullSfxAtRef.current >= 220) {
            soundEngine.playLurePull();
            lastPullSfxAtRef.current = now;
          }
          drag.consumedDownPx += dyStep;
          drag.lastY = e.clientY;
          drag.lastMoveTimeMs = now;
        }
      }
    } else if (phaseRef.current === 'REELING') {
      holdingPullRef.current = e.clientY >= drag.lastY - 2;
      drag.lastY = e.clientY;
      drag.lastMoveTimeMs = now;
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    holdingPullRef.current = false;
    const drag = dragRef.current;
    dragRef.current = null;
    castChargeRef.current = 0;
    castAimXRef.current = 0;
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
      const remainingDy = Math.max(0, dy - drag.consumedDownPx);
      if (remainingDy >= 10) {
        const rodStats = getRodStats(rodLevel);
        const impulse = computeRetrieveImpulse(
          { dyPx: remainingDy, durationMs, viewportHeightPx: viewportHeight },
          rodStats.lureAction,
        );
        if (impulse) {
          const lureDef = getLureById(equippedLureId);
          lureStateRef.current = applyRetrieveImpulse(lureStateRef.current, impulse, lureDef);
          setCadenceBadge(impulse.cadence);
          rodTwitchRef.current =
            impulse.cadence === 'TWITCH' || impulse.cadence === 'FAST' ? 1 : 0.55;
          reelCrankPhaseRef.current += impulse.cadence === 'FAST' ? 2.4 : 1.3;
          soundEngine.playLurePull();
          ripplesRef.current.push({
            x: lureStateRef.current.x,
            depth: lureStateRef.current.depth,
            ageSec: 0,
            maxAgeSec: 0.85,
            strength:
              impulse.cadence === 'FAST' || impulse.cadence === 'TWITCH' ? 1.2 : 0.75,
          });
          if (impulse.cadence === 'FAST' || impulse.cadence === 'TWITCH') {
            spawnDropletBurst(
              dropletsRef.current,
              lureStateRef.current.x,
              lureStateRef.current.depth,
              5,
              '#e0fbfc',
              0.75,
            );
            if (equippedLureId === 'topwater_popper') {
              splashesRef.current.push({
                x: lureStateRef.current.x,
                depth: lureStateRef.current.depth,
                ageSec: 0,
                durationSec: 0.35,
                scale: 0.6,
              });
            }
          }
        }
      }
    }
  };

  const activeLure = getLureById(equippedLureId);
  const caughtSpecies = caughtFish ? getSpeciesById(caughtFish.speciesId) : null;
  const sellValue = caughtFish ? calculateFishSellPrice(caughtFish, activeBuff) : 0;
  const tankCap = getTankStats(tankLevel).capacity;

  const rarityStars =
    caughtSpecies?.rarity === 'epic'
      ? 4
      : caughtSpecies?.rarity === 'rare'
        ? 3
        : caughtSpecies?.rarity === 'uncommon'
          ? 2
          : 1;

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
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={() => {
          holdingPullRef.current = false;
          dragRef.current = null;
          castChargeRef.current = 0;
          castAimXRef.current = 0;
        }}
      />

      {/* Minimalist safe-area top bar */}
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
              className="flex h-10 w-10 items-center justify-center rounded border-2 border-[#5c3d24] bg-[#2a1d14]/85 p-1 active:scale-95"
            >
              <img
                src={`/assets/lure_${activeLure.id}.png`}
                alt={activeLure.name}
                className="h-full w-full object-contain"
              />
            </button>

            {lurePickerOpen && (
              <div className="animate-pop-in absolute right-0 top-12 z-20 flex flex-col gap-1.5 rounded border-2 border-[#6b4528] bg-[#2c1e16]/95 p-1.5 shadow-xl">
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
                    <img
                      src={`/assets/lure_${l.id}.png`}
                      alt={l.name}
                      className="h-6 w-6 object-contain"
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

      {/* Bottom cadence wave icon indicator while retrieving */}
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

      {/* Catch Result Modal */}
      {phase === 'CAUGHT' && caughtFish && caughtSpecies && (
        <div
          data-testid="catch-modal"
          className="absolute inset-0 z-30 flex items-center justify-center bg-black/55 p-4"
        >
          <div className="animate-pop-in w-full max-w-[330px] rounded-md border-4 border-[#6b4528] bg-[#2c1e16] p-4 text-[#f8efd4] shadow-2xl">
            <div className="mb-2 flex items-start justify-between">
              <div>
                <div className="text-base font-bold text-[#ffe58f]">{caughtSpecies.nameVi}</div>
                <div className="text-[11px] italic text-[#cbd5e1]">{caughtSpecies.scientificName}</div>
              </div>
              <div className="flex items-center gap-0.5 pt-0.5">
                {Array.from({ length: rarityStars }).map((_, idx) => (
                  <PixelIcon key={idx} name="star" size={13} />
                ))}
              </div>
            </div>

            <div className="mb-3 flex h-28 w-full items-center justify-center rounded border-2 border-[#4a311d] bg-radial from-[#23545c] to-[#122a2e] p-2">
              <img
                src={`/assets/fish_${caughtSpecies.id}.png`}
                alt={caughtSpecies.nameVi}
                className="max-h-full max-w-full object-contain drop-shadow-[0_4px_6px_rgba(0,0,0,0.65)]"
              />
            </div>

            <div className="mb-4 flex items-center justify-around rounded border-2 border-[#4a311d] bg-[#1f150f] py-2 text-sm font-mono">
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

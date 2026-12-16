import { getLureById } from '@/data/lures';
import { getSpriteSource } from '@/game/renderer/assetLoader';
import {
  LAKE_HORIZON_Y,
  LOGICAL_HEIGHT,
  LOGICAL_WIDTH,
  projectLakePoint,
} from '@/game/renderer/perspective';
import type {
  ActiveFishEntity,
  CastTarget,
  FishingPhase,
  LureId,
  LureState,
  ReelState,
} from '@/game/simulation/types';

export interface RippleParticle {
  x: number;
  depth: number;
  ageSec: number;
  maxAgeSec: number;
  strength: number;
}

export interface FishingRenderState {
  timeSec: number;
  phase: FishingPhase;
  lureId: LureId;
  lureState: LureState | null;
  castTarget: CastTarget | null;
  castProgress: number; // 0..1
  fishes: ActiveFishEntity[];
  ripples: RippleParticle[];
  reel: ReelState | null;
  rodTiltX: number; // -1..1
  showSwipeHint: 'up' | 'down' | null;
  shakeTrauma: number;
}

export function renderFishingScene(
  ctx: CanvasRenderingContext2D,
  state: FishingRenderState,
): void {
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

  ctx.save();
  if (state.shakeTrauma > 0.01) {
    const s = state.shakeTrauma * state.shakeTrauma;
    const ox = Math.round(Math.sin(state.timeSec * 45) * 3 * s);
    const oy = Math.round(Math.cos(state.timeSec * 37) * 2 * s);
    ctx.translate(ox, oy);
  }

  // 1. First-person forest lake background
  const bg = getSpriteSource('map1_forest_lake_bg');
  ctx.drawImage(bg, 0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

  // Subtle animated shimmer lines converging toward horizon (reinforces depth)
  for (let i = 0; i < 8; i += 1) {
    const depth = 0.1 + i * 0.11;
    const proj = projectLakePoint(Math.sin(state.timeSec * 0.6 + i * 2.1) * 0.45, depth);
    const w = Math.max(3, Math.round(14 * proj.scale));
    ctx.fillStyle = `rgba(218, 246, 238, ${(0.22 - depth * 0.14).toFixed(2)})`;
    ctx.fillRect(Math.round(proj.x - w * 0.5), Math.round(proj.y), w, 1);
  }

  // 2. Depth-sorted fish shadows (far fish smaller & paler, near fish larger & darker)
  const sortedFish = [...state.fishes].sort((a, b) => b.depth - a.depth);
  for (const fish of sortedFish) {
    const proj = projectLakePoint(fish.x, fish.depth);
    const len = Math.max(4, Math.round(13 * proj.scale * fish.sizeScale));
    const thick = Math.max(2, Math.round(4 * proj.scale * fish.sizeScale));

    const alpha =
      fish.state === 'CHASE' || fish.state === 'STRIKE'
        ? 0.62
        : Math.max(0.18, 0.46 - proj.hazeAlpha);
    ctx.fillStyle = `rgba(12, 32, 28, ${alpha.toFixed(2)})`;
    ctx.fillRect(Math.round(proj.x - len * 0.5), Math.round(proj.y - thick * 0.5), len, thick);

    // Subtle tail wiggle
    const tailWag = Math.round(Math.sin(state.timeSec * (fish.state === 'CHASE' ? 16 : 6) + fish.x * 8));
    const tailX = fish.facing > 0 ? proj.x - len * 0.5 - 2 : proj.x + len * 0.5;
    ctx.fillRect(Math.round(tailX), Math.round(proj.y - 1 + tailWag * 0.5), 2, Math.max(2, thick - 1));

    // Curiosity / chase indicator dot above fish
    if (fish.state === 'CURIOUS' || fish.state === 'CHASE') {
      ctx.fillStyle = fish.state === 'CHASE' ? '#ffd166' : '#a8e6cf';
      ctx.fillRect(Math.round(proj.x), Math.round(proj.y - thick - 4), 2, 2);
    }
  }

  // 3. Expanding water ripples (perspective foreshortened ellipses: wider than tall)
  for (const r of state.ripples) {
    const t = r.ageSec / r.maxAgeSec;
    if (t >= 1) continue;
    const proj = projectLakePoint(r.x, r.depth);
    const rx = Math.max(2, (3 + t * 14 * r.strength) * proj.scale);
    const ry = Math.max(1, rx * 0.34);
    ctx.strokeStyle = `rgba(235, 252, 250, ${((1 - t) * 0.68).toFixed(2)})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(Math.round(proj.x), Math.round(proj.y), rx, ry, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // 4. Rod tip anchor (foreground bottom-right, aligned to rod_fpv sprite)
  const rodImg = getSpriteSource('rod_fpv');
  const usingRealRod = rodImg instanceof HTMLImageElement;
  const rodBend =
    state.phase === 'REELING' || state.phase === 'BITE'
      ? Math.sin(state.timeSec * 18) * 3 + 8
      : state.phase === 'CASTING'
        ? -6
        : 0;
  const rodBaseX = Math.round(118 + state.rodTiltX * 14);
  const rodBaseY = 236;
  const rodTipX = usingRealRod
    ? Math.round(rodBaseX - 10 + state.rodTiltX * 8)
    : Math.round(rodBaseX - 18 + state.rodTiltX * 10);
  const rodTipY = usingRealRod
    ? Math.round(244 + rodBend * 0.8)
    : Math.round(rodBaseY - 40 + rodBend);

  // 5. Flying lure during CASTING or water lure during RETRIEVING / BITE / REELING
  const lureDef = getLureById(state.lureId);

  if (state.phase === 'CASTING' && state.castTarget) {
    const targetProj = projectLakePoint(state.castTarget.x, state.castTarget.depth);
    const t = state.castProgress;
    const arcY = -Math.sin(t * Math.PI) * 56;
    const lx = rodTipX + (targetProj.x - rodTipX) * t;
    const ly = rodTipY + (targetProj.y - rodTipY) * t + arcY;
    const lureScale = 1.15 * (1 - t) + targetProj.scale * t;

    // Fishing line curve
    ctx.strokeStyle = 'rgba(240, 248, 255, 0.72)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(rodTipX, rodTipY);
    ctx.quadraticCurveTo((rodTipX + lx) * 0.5, Math.min(rodTipY, ly) - 18, lx, ly);
    ctx.stroke();

    const sz = Math.max(2, Math.round(4 * lureScale));
    ctx.fillStyle = lureDef.colorPrimary;
    ctx.fillRect(Math.round(lx - sz * 0.5), Math.round(ly - sz * 0.5), sz, sz);
  } else if (state.lureState && state.phase !== 'READY' && state.phase !== 'CAUGHT') {
    const proj = projectLakePoint(state.lureState.x, state.lureState.depth);
    const sinkOffset = Math.round(state.lureState.waterColumn * 5 * proj.scale);
    const lx = Math.round(proj.x);
    const ly = Math.round(proj.y + sinkOffset);

    // Fishing line from foreground rod tip to water lure
    ctx.strokeStyle = 'rgba(230, 245, 250, 0.65)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(rodTipX, rodTipY);
    const slack = state.phase === 'RETRIEVING' ? 14 : 4;
    ctx.quadraticCurveTo((rodTipX + lx) * 0.5, Math.max(LAKE_HORIZON_Y, (rodTipY + ly) * 0.5 + slack), lx, ly);
    ctx.stroke();

    // Lure sprite dot scaled by perspective depth
    const sz = Math.max(2, Math.round(5 * proj.scale));
    ctx.fillStyle = lureDef.colorPrimary;
    ctx.fillRect(lx - Math.floor(sz / 2), ly - Math.floor(sz / 2), sz, sz);
    ctx.fillStyle = lureDef.colorAccent;
    ctx.fillRect(lx, ly, Math.max(1, Math.floor(sz * 0.5)), Math.max(1, Math.floor(sz * 0.5)));

    // Bite exclamation burst
    if (state.phase === 'BITE' || state.phase === 'REELING') {
      ctx.fillStyle = '#ffe58f';
      ctx.fillRect(lx - 1, ly - 10, 2, 5);
      ctx.fillRect(lx - 1, ly - 4, 2, 2);
    }
  }

  // 6. Foreground first-person fishing rod (large foreground object)
  ctx.save();
  ctx.translate(rodBaseX + 16, 320);
  ctx.rotate((state.rodTiltX * 0.14) + (rodBend * 0.015));
  ctx.drawImage(rodImg, -32, -96, 64, 96);
  ctx.restore();

  // 7. Animated Pixel Gesture Hint (NO text!)
  if (state.showSwipeHint) {
    const cycle = (state.timeSec * 1.4) % 1;
    const arrowY =
      state.showSwipeHint === 'up'
        ? Math.round(220 - cycle * 44)
        : Math.round(176 + cycle * 44);
    const alpha = Math.sin(cycle * Math.PI);
    ctx.fillStyle = `rgba(255, 245, 200, ${(alpha * 0.9).toFixed(2)})`;
    // Trail dots
    ctx.fillRect(89, arrowY + (state.showSwipeHint === 'up' ? 8 : -8), 2, 6);
    // Arrow head
    if (state.showSwipeHint === 'up') {
      ctx.fillRect(89, arrowY, 2, 2);
      ctx.fillRect(87, arrowY + 2, 6, 2);
      ctx.fillRect(85, arrowY + 4, 10, 2);
    } else {
      ctx.fillRect(85, arrowY, 10, 2);
      ctx.fillRect(87, arrowY + 2, 6, 2);
      ctx.fillRect(89, arrowY + 4, 2, 2);
    }
  }

  ctx.restore();
}

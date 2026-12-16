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

export interface DropletParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  ageSec: number;
  maxAgeSec: number;
  size: number;
  color: string;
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
  droplets: DropletParticle[];
  reel: ReelState | null;
  rodTiltX: number; // -1..1
  rodTwitch: number; // 0..1
  showSwipeHint: 'up' | 'down' | null;
  shakeTrauma: number;
}

function drawFishShadow(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale: number,
  sizeScale: number,
  facing: 1 | -1,
  state: ActiveFishEntity['state'],
  timeSec: number,
  seed: number,
  hazeAlpha: number,
): void {
  const len = Math.max(14, 38 * scale * sizeScale);
  const thick = Math.max(5, 12 * scale * sizeScale);
  const wagFreq = state === 'CHASE' || state === 'STRIKE' ? 18 : 7;
  const tailWag = Math.sin(timeSec * wagFreq + seed) * (thick * 0.42);

  const alpha =
    state === 'CHASE' || state === 'STRIKE'
      ? 0.62
      : Math.max(0.22, 0.48 - hazeAlpha);

  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(facing, 1);

  ctx.fillStyle = `rgba(10, 32, 28, ${alpha.toFixed(2)})`;

  // Tapered curved fish silhouette
  ctx.beginPath();
  ctx.moveTo(len * 0.5, 0); // nose
  ctx.quadraticCurveTo(len * 0.15, -thick * 0.65, -len * 0.35, -thick * 0.25);
  ctx.lineTo(-len * 0.65, -thick * 0.55 + tailWag); // upper tail fin
  ctx.lineTo(-len * 0.52, tailWag * 0.5);
  ctx.lineTo(-len * 0.65, thick * 0.55 + tailWag); // lower tail fin
  ctx.lineTo(-len * 0.35, thick * 0.25);
  ctx.quadraticCurveTo(len * 0.15, thick * 0.65, len * 0.5, 0);
  ctx.closePath();
  ctx.fill();

  // Pectoral fins
  ctx.beginPath();
  ctx.moveTo(len * 0.12, thick * 0.35);
  ctx.lineTo(-len * 0.04, thick * 0.85);
  ctx.lineTo(-len * 0.08, thick * 0.3);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(len * 0.12, -thick * 0.35);
  ctx.lineTo(-len * 0.04, -thick * 0.85);
  ctx.lineTo(-len * 0.08, -thick * 0.3);
  ctx.closePath();
  ctx.fill();

  // Subtle alert indicator for curious / chasing fish
  if (state === 'CURIOUS' || state === 'CHASE') {
    ctx.scale(facing, 1); // unflip for symmetric indicator
    ctx.fillStyle = state === 'CHASE' ? '#ffd166' : '#a7f3d0';
    ctx.beginPath();
    ctx.arc(0, -thick * 1.15, Math.max(2.5, 4 * scale), 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

export function renderFishingScene(
  ctx: CanvasRenderingContext2D,
  state: FishingRenderState,
): void {
  ctx.clearRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

  ctx.save();
  if (state.shakeTrauma > 0.01) {
    const s = state.shakeTrauma * state.shakeTrauma;
    const ox = Math.sin(state.timeSec * 52) * 9 * s;
    const oy = Math.cos(state.timeSec * 41) * 7 * s;
    ctx.translate(ox, oy);
  }

  // 1. Hi-Bit First-Person Forest Lake Background
  const bg = getSpriteSource('map1_forest_lake_bg');
  ctx.drawImage(bg, 0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

  // Subtle perspective sunlight shimmer lines across water
  for (let i = 0; i < 10; i += 1) {
    const depth = 0.08 + i * 0.095;
    const proj = projectLakePoint(Math.sin(state.timeSec * 0.65 + i * 2.1) * 0.55, depth);
    const w = Math.max(8, 36 * proj.scale);
    ctx.fillStyle = `rgba(225, 252, 245, ${(0.24 - depth * 0.15).toFixed(2)})`;
    ctx.fillRect(Math.round(proj.x - w * 0.5), Math.round(proj.y), Math.round(w), 2);
  }

  // 2. Depth-sorted shaped fish shadows (far smaller/hazed -> near larger/crisp)
  const sortedFish = [...state.fishes].sort((a, b) => b.depth - a.depth);
  for (const fish of sortedFish) {
    const proj = projectLakePoint(fish.x, fish.depth);
    drawFishShadow(
      ctx,
      proj.x,
      proj.y,
      proj.scale,
      fish.sizeScale,
      fish.facing,
      fish.state,
      state.timeSec,
      fish.x * 11,
      proj.hazeAlpha,
    );
  }

  // 3. Expanding perspective water ripples
  for (const r of state.ripples) {
    const t = r.ageSec / r.maxAgeSec;
    if (t >= 1) continue;
    const proj = projectLakePoint(r.x, r.depth);
    const rx = Math.max(5, (8 + t * 40 * r.strength) * proj.scale);
    const ry = Math.max(2, rx * 0.34);
    ctx.strokeStyle = `rgba(235, 255, 252, ${((1 - t) * 0.72).toFixed(2)})`;
    ctx.lineWidth = Math.max(1.2, 2.2 * proj.scale);
    ctx.beginPath();
    ctx.ellipse(proj.x, proj.y, rx, ry, 0, 0, Math.PI * 2);
    ctx.stroke();

    if (t < 0.7) {
      const rx2 = rx * 0.6;
      const ry2 = ry * 0.6;
      ctx.strokeStyle = `rgba(235, 255, 252, ${((0.7 - t) * 0.55).toFixed(2)})`;
      ctx.beginPath();
      ctx.ellipse(proj.x, proj.y, rx2, ry2, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  // 4. True Two-Handed First-Person Rod transform & exact tip anchor (for 540x460 rod_fpv.png)
  const rodImg = getSpriteSource('rod_fpv');
  const rodFlex =
    state.phase === 'REELING' || state.phase === 'BITE'
      ? Math.sin(state.timeSec * 22) * 10 + 22
      : state.phase === 'CASTING'
        ? state.castProgress < 0.25
          ? 24
          : -22
        : -state.rodTwitch * 16;

  const rodAnchorX = 270 + state.rodTiltX * 26;
  const rodAnchorY = 968 + Math.max(0, rodFlex * 0.35);
  const rodAngle = state.rodTiltX * 0.08 + rodFlex * 0.002;

  // Tip eyelet offset inside 572x487 drawn at (-286, -460)
  const tipLocalX = -40;
  const tipLocalY = -455 + rodFlex * 0.25;
  const cosA = Math.cos(rodAngle);
  const sinA = Math.sin(rodAngle);
  const rodTipX = rodAnchorX + tipLocalX * cosA - tipLocalY * sinA;
  const rodTipY = rodAnchorY + tipLocalX * sinA + tipLocalY * cosA;

  // 5. Real Lure Sprite during CASTING / RETRIEVING / BITE / REELING
  const lureSprite = getSpriteSource(`lure_${state.lureId}`);

  if (state.phase === 'CASTING' && state.castTarget) {
    const targetProj = projectLakePoint(state.castTarget.x, state.castTarget.depth);
    const t = state.castProgress;
    const arcY = -Math.sin(t * Math.PI) * 168;
    const lx = rodTipX + (targetProj.x - rodTipX) * t;
    const ly = rodTipY + (targetProj.y - rodTipY) * t + arcY;
    const lureScale = 0.85 * (1 - t) + targetProj.scale * t;
    const sz = Math.max(14, 34 * lureScale);

    ctx.strokeStyle = 'rgba(240, 250, 255, 0.78)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(rodTipX, rodTipY);
    ctx.quadraticCurveTo((rodTipX + lx) * 0.5, Math.min(rodTipY, ly) - 48, lx, ly);
    ctx.stroke();

    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(t * 6.5);
    ctx.drawImage(lureSprite, -sz * 0.5, -sz * 0.5, sz, sz);
    ctx.restore();
  } else if (state.lureState && state.phase !== 'READY' && state.phase !== 'CAUGHT') {
    const proj = projectLakePoint(state.lureState.x, state.lureState.depth);
    const sinkOffset = state.lureState.waterColumn * 14 * proj.scale;
    const wobble =
      state.lureState.lastCadence === 'TWITCH' || state.lureState.lastCadence === 'FAST'
        ? Math.sin(state.timeSec * 22) * 5 * proj.scale
        : Math.sin(state.timeSec * 5) * 1.5 * proj.scale;
    const lx = proj.x + wobble;
    const ly = proj.y + sinkOffset;

    // Fishing line from rod tip to lure
    ctx.strokeStyle = 'rgba(235, 250, 255, 0.72)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(rodTipX, rodTipY);
    const slack = state.phase === 'RETRIEVING' ? 32 : 8;
    ctx.quadraticCurveTo(
      (rodTipX + lx) * 0.5,
      Math.max(LAKE_HORIZON_Y, (rodTipY + ly) * 0.5 + slack),
      lx,
      ly,
    );
    ctx.stroke();

    // V-wake foam behind moving lure
    if (state.lureState.velocityDepth > 0.015) {
      ctx.strokeStyle = 'rgba(235, 255, 252, 0.52)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(lx, ly);
      ctx.lineTo(lx - 14 * proj.scale, ly - 18 * proj.scale);
      ctx.moveTo(lx, ly);
      ctx.lineTo(lx + 14 * proj.scale, ly - 18 * proj.scale);
      ctx.stroke();
    }

    // Real lure sprite scaled by perspective depth
    const sz = Math.max(16, 36 * proj.scale);
    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(wobble * 0.06);
    ctx.globalAlpha = state.lureState.waterColumn > 0.55 ? 0.78 : 0.96;
    ctx.drawImage(lureSprite, -sz * 0.5, -sz * 0.5, sz, sz);
    ctx.restore();

    // Bite exclamation burst
    if (state.phase === 'BITE' || state.phase === 'REELING') {
      const bounce = Math.abs(Math.sin(state.timeSec * 14)) * 6;
      ctx.fillStyle = '#ffe58f';
      ctx.fillRect(Math.round(lx - 3), Math.round(ly - 34 - bounce), 6, 16);
      ctx.fillRect(Math.round(lx - 3), Math.round(ly - 14 - bounce), 6, 6);
    }
  }

  // 6. Water Splash Droplets & Golden Catch Sparkles
  for (const d of state.droplets) {
    const t = d.ageSec / d.maxAgeSec;
    if (t >= 1) continue;
    ctx.fillStyle = d.color;
    ctx.globalAlpha = Math.max(0, 1 - t);
    ctx.fillRect(Math.round(d.x), Math.round(d.y), d.size, d.size);
    ctx.globalAlpha = 1;
  }

  // 7. Foreground Two-Handed First-Person POV Fishing Rod
  ctx.save();
  ctx.translate(rodAnchorX, rodAnchorY);
  ctx.rotate(rodAngle);
  ctx.drawImage(rodImg, -286, -460, 572, 487);
  ctx.restore();

  // 8. Animated Gesture Swipe Hint (zero text)
  if (state.showSwipeHint) {
    const cycle = (state.timeSec * 1.45) % 1;
    const arrowY =
      state.showSwipeHint === 'up'
        ? 640 - cycle * 130
        : 510 + cycle * 130;
    const alpha = Math.sin(cycle * Math.PI);
    ctx.save();
    ctx.fillStyle = `rgba(255, 245, 200, ${(alpha * 0.92).toFixed(2)})`;
    const cx = LOGICAL_WIDTH * 0.5;
    // Trail bar
    ctx.fillRect(Math.round(cx - 3), Math.round(arrowY + (state.showSwipeHint === 'up' ? 20 : -28)), 6, 18);
    // Arrow head
    ctx.beginPath();
    if (state.showSwipeHint === 'up') {
      ctx.moveTo(cx, arrowY - 12);
      ctx.lineTo(cx - 18, arrowY + 12);
      ctx.lineTo(cx + 18, arrowY + 12);
    } else {
      ctx.moveTo(cx, arrowY + 12);
      ctx.lineTo(cx - 18, arrowY - 12);
      ctx.lineTo(cx + 18, arrowY - 12);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  ctx.restore();
}

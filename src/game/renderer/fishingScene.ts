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

export interface SplashAnim {
  x: number;
  depth: number;
  ageSec: number;
  durationSec: number;
  scale: number;
}

export interface FishJumpAnim {
  speciesId: string;
  x: number;
  depth: number;
  ageSec: number;
  durationSec: number;
  heightPx: number;
  facing: 1 | -1;
}

export interface LandingPullAnim {
  speciesId: string;
  startX: number;
  startDepth: number;
  progress: number; // 0..1
  facing: 1 | -1;
}

export interface FishingRenderState {
  timeSec: number;
  phase: FishingPhase;
  lureId: LureId;
  lureState: LureState | null;
  castTarget: CastTarget | null;
  castProgress: number; // 0..1
  castCharge: number; // 0..1 pullback while dragging UP in READY
  castAimX: number; // -1..1 lateral aim while charging
  hookedFishX: number; // -0.78..0.78 lateral fight offset
  hookedFishFacing: 1 | -1;
  isPullingReel: boolean;
  fishes: ActiveFishEntity[];
  ripples: RippleParticle[];
  droplets: DropletParticle[];
  splashes: SplashAnim[];
  jumps: FishJumpAnim[];
  landingPull: LandingPullAnim | null;
  reel: ReelState | null;
  rodTiltX: number; // -1..1
  rodTwitch: number; // 0..1
  reelCrankPhase: number; // radians for two-handed cranking animation
  showSwipeHint: 'up' | 'down' | null;
  shakeTrauma: number;
}

function clampUnit(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function getFishMouthWorldPos(
  cx: number,
  cy: number,
  drawW: number,
  drawH: number,
  facing: 1 | -1,
  worldAngleRad: number,
): { x: number; y: number } {
  // All 7 fish sprites face RIGHT (+x) with mouth at (+0.46 * w, +0.05 * h)
  const localX = 0.46 * drawW * facing;
  const localY = 0.05 * drawH;
  const cos = Math.cos(worldAngleRad);
  const sin = Math.sin(worldAngleRad);
  return {
    x: cx + localX * cos - localY * sin,
    y: cy + localX * sin + localY * cos,
  };
}

function drawHookedFishSprite(
  ctx: CanvasRenderingContext2D,
  sprite: HTMLImageElement | HTMLCanvasElement,
  cx: number,
  cy: number,
  drawW: number,
  drawH: number,
  facing: 1 | -1,
  worldAngleRad: number,
  timeSec: number,
  thrashAmp: number,
  thrashFreq: number,
  waterClipY?: number,
): void {
  const rawW = sprite instanceof HTMLImageElement ? sprite.naturalWidth : sprite.width;
  const rawH = sprite instanceof HTMLImageElement ? sprite.naturalHeight : sprite.height;
  if (rawW <= 0 || rawH <= 0) return;

  ctx.save();
  if (waterClipY !== undefined) {
    ctx.beginPath();
    ctx.rect(0, 0, LOGICAL_WIDTH, waterClipY);
    ctx.clip();
  }

  ctx.translate(cx, cy);
  ctx.rotate(worldAngleRad);
  ctx.scale(facing, 1);

  const slices = 10;
  const srcSliceW = rawW / slices;
  const dstSliceW = drawW / slices;
  for (let s = 0; s < slices; s += 1) {
    const tailFactor = Math.pow(1 - s / (slices - 1), 1.8);
    const waveY = Math.sin(timeSec * thrashFreq - s * 0.55) * thrashAmp * tailFactor;
    ctx.drawImage(
      sprite,
      s * srcSliceW,
      0,
      srcSliceW + 0.5,
      rawH,
      -drawW * 0.5 + s * dstSliceW,
      -drawH * 0.5 + waveY,
      dstSliceW + 0.8,
      drawH,
    );
  }

  ctx.restore();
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

  ctx.beginPath();
  ctx.moveTo(len * 0.5, 0);
  ctx.quadraticCurveTo(len * 0.15, -thick * 0.65, -len * 0.35, -thick * 0.25);
  ctx.lineTo(-len * 0.65, -thick * 0.55 + tailWag);
  ctx.lineTo(-len * 0.52, tailWag * 0.5);
  ctx.lineTo(-len * 0.65, thick * 0.55 + tailWag);
  ctx.lineTo(-len * 0.35, thick * 0.25);
  ctx.quadraticCurveTo(len * 0.15, thick * 0.65, len * 0.5, 0);
  ctx.closePath();
  ctx.fill();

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

  if (state === 'CURIOUS' || state === 'CHASE') {
    ctx.scale(facing, 1);
    ctx.fillStyle = state === 'CHASE' ? '#ffd166' : '#a7f3d0';
    ctx.beginPath();
    ctx.arc(0, -thick * 1.15, Math.max(2.5, 4 * scale), 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawLureActionVfx(
  ctx: CanvasRenderingContext2D,
  lureId: LureId,
  lx: number,
  ly: number,
  scale: number,
  lureState: LureState,
  timeSec: number,
): void {
  if (lureState.velocityDepth <= 0.01 && lureState.flashPulse <= 0.05) return;

  ctx.save();
  if (lureId === 'topwater_popper') {
    // Forward chug spray + bright splash foam
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(lx, ly + 4 * scale, 10 * scale, 0.2, Math.PI - 0.2);
    ctx.stroke();
  } else if (lureId === 'soft_frog') {
    // Twin trailing leg kick streaks across lily pads
    ctx.strokeStyle = 'rgba(220, 252, 231, 0.58)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(lx - 6 * scale, ly);
    ctx.lineTo(lx - 14 * scale, ly - 24 * scale);
    ctx.moveTo(lx + 6 * scale, ly);
    ctx.lineTo(lx + 14 * scale, ly - 24 * scale);
    ctx.stroke();
  } else if (lureId === 'mini_spoon') {
    // Metallic 4-point star glint flash
    const glint = Math.max(0, Math.sin(timeSec * 18)) * lureState.flashPulse;
    if (glint > 0.15) {
      const r = 9 * scale * glint;
      ctx.fillStyle = `rgba(255, 250, 190, ${glint.toFixed(2)})`;
      ctx.fillRect(Math.round(lx - r), Math.round(ly - 1), Math.round(r * 2), 2);
      ctx.fillRect(Math.round(lx - 1), Math.round(ly - r), 2, Math.round(r * 2));
    }
  } else if (lureId === 'minnow') {
    // Sharp lateral dart slash trail
    ctx.strokeStyle = 'rgba(210, 245, 255, 0.65)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(lx, ly);
    ctx.lineTo(lx - Math.sin(timeSec * 16) * 18 * scale, ly - 16 * scale);
    ctx.stroke();
  } else if (lureId === 'crankbait') {
    // Trailing underwater micro-bubbles
    for (let b = 0; b < 3; b += 1) {
      ctx.fillStyle = 'rgba(225, 250, 255, 0.55)';
      ctx.beginPath();
      ctx.arc(lx + (b - 1) * 5 * scale, ly - (6 + b * 6) * scale, 2 * scale, 0, Math.PI * 2);
      ctx.fill();
    }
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

  // P2 Ambient: Soft drifting high clouds
  for (let c = 0; c < 3; c += 1) {
    const cx = ((state.timeSec * (4 + c * 1.5) + c * 190) % 620) - 40;
    const cy = 44 + c * 22;
    ctx.fillStyle = 'rgba(255, 253, 242, 0.14)';
    ctx.beginPath();
    ctx.ellipse(cx, cy, 44 + c * 10, 10, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Perspective sunlight shimmer lines across lake
  for (let i = 0; i < 10; i += 1) {
    const depth = 0.08 + i * 0.095;
    const proj = projectLakePoint(Math.sin(state.timeSec * 0.65 + i * 2.1) * 0.55, depth);
    const w = Math.max(8, 36 * proj.scale);
    ctx.fillStyle = `rgba(225, 252, 245, ${(0.24 - depth * 0.15).toFixed(2)})`;
    ctx.fillRect(Math.round(proj.x - w * 0.5), Math.round(proj.y), Math.round(w), 2);
  }

  // 2. Depth-sorted shaped fish shadows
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

  // P0: 4-frame Water Splash Sprite Sheet animations
  const splashSheet = getSpriteSource('vfx_splash_sheet');
  const splashW = splashSheet instanceof HTMLImageElement ? splashSheet.naturalWidth : splashSheet.width;
  const splashH = splashSheet instanceof HTMLImageElement ? splashSheet.naturalHeight : splashSheet.height;
  const splashFrameW = Math.floor(splashW / 4);
  for (const sp of state.splashes) {
    const t = sp.ageSec / sp.durationSec;
    if (t >= 1 || splashFrameW <= 0) continue;
    const frameIdx = Math.min(3, Math.floor(t * 4));
    const proj = projectLakePoint(sp.x, sp.depth);
    const drawW = 104 * proj.scale * sp.scale;
    const drawH = 104 * proj.scale * sp.scale;
    ctx.drawImage(
      splashSheet,
      frameIdx * splashFrameW,
      0,
      splashFrameW,
      splashH,
      proj.x - drawW * 0.5,
      proj.y - drawH * 0.78,
      drawW,
      drawH,
    );
  }

  // P2 Ambient: Dragonfly darting & hovering over foreground lily pads
  const dragonfly = getSpriteSource('vfx_dragonfly');
  const dfX = 118 + Math.sin(state.timeSec * 0.85) * 65 + Math.cos(state.timeSec * 2.1) * 18;
  const dfY = 672 + Math.cos(state.timeSec * 1.15) * 28 + Math.sin(state.timeSec * 4.5) * 4;
  const dfHeading = Math.cos(state.timeSec * 0.85) * 0.45;
  ctx.save();
  ctx.translate(dfX, dfY);
  ctx.rotate(dfHeading);
  const wingPulse = 0.88 + Math.sin(state.timeSec * 38) * 0.12;
  ctx.scale(wingPulse, 1);
  ctx.drawImage(dragonfly, -18, -18, 36, 36);
  ctx.restore();

  // 4. P0 Two-Handed Rod Transform + 16-Slice Parabolic Rod Bending
  const rodImg = getSpriteSource('rod_fpv');
  const rodRawW = rodImg instanceof HTMLImageElement ? rodImg.naturalWidth : rodImg.width;
  const rodRawH = rodImg instanceof HTMLImageElement ? rodImg.naturalHeight : rodImg.height;

  // Dynamic bend parameters driven by cast anticipation/whip, retrieve twitch, reeling tension & landing hoist
  const tension = state.reel?.tension ?? 0;
  let bendX = state.rodTiltX * 26;
  let bendY = 0;

  // Subtle two-handed reeling crank bobbing
  const crankBobX =
    Math.cos(state.reelCrankPhase) *
    (state.phase === 'REELING' || state.phase === 'RETRIEVING' ? 4.5 : 0);
  const crankBobY =
    Math.sin(state.reelCrankPhase) *
    (state.phase === 'REELING' || state.phase === 'RETRIEVING' ? 4.5 : 0);

  let rodAnchorX = 270 + state.rodTiltX * 24 + crankBobX * 0.35;
  let rodAnchorY = 968 + crankBobY * 0.4;
  let rodAngle = state.rodTiltX * 0.065;
  let rodScale = 1;

  if (state.phase === 'READY' && state.castCharge > 0.01) {
    const c = clampUnit(state.castCharge, 0, 1);
    rodAnchorY += c * 64;
    rodAnchorX += c * 34 + state.castAimX * 28;
    rodAngle += c * 0.28 + state.castAimX * 0.14;
    rodScale = 1 + c * 0.08;
    bendX += c * 55;
    bendY += c * 38;
  } else if (state.phase === 'CASTING') {
    const t = clampUnit(state.castProgress, 0, 1);
    const aim = state.castTarget?.x ?? 0;
    if (t < 0.18) {
      // Stage 1: Backswing load
      const p = t / 0.18;
      rodAnchorY += 68 * p;
      rodAnchorX += 38 * p;
      rodAngle += 0.34 * p;
      rodScale = 1 + 0.09 * p;
      bendX += 64 * p;
      bendY += 42 * p;
    } else if (t < 0.44) {
      // Stage 2: Explosive forward whip swing
      const p = (t - 0.18) / 0.26;
      const e = 1 - Math.pow(1 - p, 3);
      rodAnchorY += 68 + (-72 - 68) * e;
      rodAnchorX += 38 + (aim * 55 - 24 - 38) * e;
      rodAngle += 0.34 + (-0.24 + aim * 0.28 - 0.34) * e;
      rodScale = 1.09 + (0.9 - 1.09) * e;
      bendX += 64 + (-58 + aim * 45 - 64) * e;
      bendY += 42 + (-28 + Math.sin(p * Math.PI) * 56 - 42) * e;
    } else {
      // Stage 3: Damped follow-through settle
      const p = (t - 0.44) / 0.56;
      const settle = 1 - p;
      const bounce = Math.sin(p * Math.PI * 2.5) * settle * 24;
      rodAnchorY += -72 * settle;
      rodAnchorX += (aim * 55 - 24) * settle;
      rodAngle += (-0.24 + aim * 0.28) * settle;
      rodScale = 1 - 0.1 * settle;
      bendX += (-58 + aim * 45) * settle;
      bendY += -28 * settle + bounce;
    }
  } else if (state.phase === 'BITE' || state.phase === 'REELING') {
    const thrash = Math.sin(state.timeSec * 24) * (8 + tension * 14);
    const pullLift = state.isPullingReel ? 16 + tension * 18 : 0;
    rodAnchorY -= pullLift;
    rodAngle += state.isPullingReel ? 0.06 * (state.hookedFishX >= 0 ? -1 : 1) : 0;
    bendX += state.hookedFishX * 38 - 10 - tension * 18 + thrash * 0.5;
    bendY += 30 + tension * 48 + Math.abs(thrash) * 0.6;
  } else if (state.phase === 'LANDING' && state.landingPull) {
    const t = clampUnit(state.landingPull.progress, 0, 1);
    const lift = Math.sin(Math.min(1, t * 1.35) * Math.PI * 0.5);
    rodAnchorY -= lift * 86;
    rodAngle += lift * 0.12;
    rodScale = 1 + lift * 0.04;
    bendX -= 14 * (1 - t * 0.4);
    bendY += 22 * (1 - t * 0.5);
  } else if (state.rodTwitch > 0.01) {
    bendX -= state.rodTwitch * 18;
    bendY += state.rodTwitch * 24;
  }

  const drawW = 572;
  const drawH = 487;
  const drawLeft = -286;
  const drawTop = -460;

  // Compute exact bent tip coordinates in world space (tip sits at 43% across top of rod_fpv)
  const tipLocalX = (drawLeft + 0.43 * drawW + bendX) * rodScale;
  const tipLocalY = (drawTop + 4 + bendY) * rodScale;
  const cosA = Math.cos(rodAngle);
  const sinA = Math.sin(rodAngle);
  const rodTipX = rodAnchorX + tipLocalX * cosA - tipLocalY * sinA;
  const rodTipY = rodAnchorY + tipLocalX * sinA + tipLocalY * cosA;

  // Cast whip motion-whoosh arc behind rod tip during Stage 2
  if (state.phase === 'CASTING' && state.castProgress >= 0.2 && state.castProgress <= 0.42) {
    const whooshAlpha = Math.sin(((state.castProgress - 0.2) / 0.22) * Math.PI) * 0.55;
    ctx.save();
    ctx.strokeStyle = `rgba(255, 252, 230, ${whooshAlpha.toFixed(2)})`;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(rodTipX + 46, rodTipY - 38);
    ctx.quadraticCurveTo(rodTipX + 18, rodTipY - 22, rodTipX, rodTipY);
    ctx.stroke();
    ctx.restore();
  }

  // 5. Real Lure Sprite, Hooked Fighting Fish, and Exact Line-to-Mouth Rendering
  const lureSprite = getSpriteSource(`lure_${state.lureId}`);

  if (state.phase === 'CASTING' && state.castTarget) {
    if (state.castProgress < 0.26) {
      // Lure swings hooked near rod tip during backswing & early whip
      const lx = rodTipX + 6;
      const ly = rodTipY + 18;
      ctx.strokeStyle = 'rgba(240, 250, 255, 0.78)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(rodTipX, rodTipY);
      ctx.lineTo(lx, ly);
      ctx.stroke();

      ctx.save();
      ctx.translate(lx, ly);
      ctx.rotate(state.rodTiltX * 0.3);
      ctx.drawImage(lureSprite, -13, -13, 26, 26);
      ctx.restore();
    } else {
      const targetProj = projectLakePoint(state.castTarget.x, state.castTarget.depth);
      const flightT = clampUnit((state.castProgress - 0.26) / 0.74, 0, 1);
      const arcY = -Math.sin(flightT * Math.PI) * (130 + state.castTarget.depth * 115);
      const lx = rodTipX + (targetProj.x - rodTipX) * flightT;
      const ly = rodTipY + (targetProj.y - rodTipY) * flightT + arcY;
      const lureScale = 0.85 * (1 - flightT) + targetProj.scale * flightT;
      const sz = Math.max(14, 34 * lureScale);

      ctx.strokeStyle = 'rgba(240, 250, 255, 0.78)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(rodTipX, rodTipY);
      ctx.quadraticCurveTo((rodTipX + lx) * 0.5, Math.min(rodTipY, ly) - 48, lx, ly);
      ctx.stroke();

      ctx.save();
      ctx.translate(lx, ly);
      ctx.rotate(flightT * 6.5);
      ctx.drawImage(lureSprite, -sz * 0.5, -sz * 0.5, sz, sz);
      ctx.restore();
    }
  } else if (state.phase === 'RETRIEVING' && state.lureState) {
    const proj = projectLakePoint(state.lureState.x, state.lureState.depth);
    const sinkOffset = state.lureState.waterColumn * 14 * proj.scale;
    const wobble =
      state.lureState.lastCadence === 'TWITCH' || state.lureState.lastCadence === 'FAST'
        ? Math.sin(state.timeSec * 22) * 5 * proj.scale
        : Math.sin(state.timeSec * 5) * 1.5 * proj.scale;
    const lx = proj.x + wobble;
    const ly = proj.y + sinkOffset;

    ctx.strokeStyle = 'rgba(235, 250, 255, 0.72)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(rodTipX, rodTipY);
    ctx.quadraticCurveTo(
      (rodTipX + lx) * 0.5,
      Math.max(LAKE_HORIZON_Y, (rodTipY + ly) * 0.5 + 32),
      lx,
      ly,
    );
    ctx.stroke();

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

    drawLureActionVfx(ctx, state.lureId, lx, ly, proj.scale, state.lureState, state.timeSec);

    const sz = Math.max(16, 36 * proj.scale);
    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(wobble * 0.06);
    ctx.globalAlpha = state.lureState.waterColumn > 0.55 ? 0.78 : 0.96;
    ctx.drawImage(lureSprite, -sz * 0.5, -sz * 0.5, sz, sz);
    ctx.restore();
  } else if ((state.phase === 'BITE' || state.phase === 'REELING') && state.reel) {
    const activeJump = state.jumps.find((j) => j.ageSec < j.durationSec);
    const fishDist = Math.max(0.06, state.reel.fishDistance);
    const proj = projectLakePoint(state.hookedFishX, fishDist);
    const fishSprite = getSpriteSource(`fish_${state.reel.speciesId}`);

    let mouth: { x: number; y: number };

    if (activeJump) {
      // Case A: Breaching airborne hooked fish with line locked to mouth
      const jt = activeJump.ageSec / activeJump.durationSec;
      const jumpArcY = Math.sin(jt * Math.PI) * activeJump.heightPx * proj.scale;
      const fw = Math.max(68, 128 * proj.scale);
      const fh = Math.max(34, 64 * proj.scale);
      const worldAngle = (jt - 0.5) * 1.15 * activeJump.facing - 0.25 * activeJump.facing;

      drawHookedFishSprite(
        ctx,
        fishSprite,
        proj.x,
        proj.y - jumpArcY,
        fw,
        fh,
        activeJump.facing,
        worldAngle,
        state.timeSec,
        7 * proj.scale,
        24,
      );
      mouth = getFishMouthWorldPos(
        proj.x,
        proj.y - jumpArcY,
        fw,
        fh,
        activeJump.facing,
        worldAngle,
      );
    } else {
      // Case B: Pulling hooked fish up onto the water surface
      const emerge = clampUnit(1 - (fishDist - 0.06) / 0.65, 0.25, 1.0);
      const pullLift = state.isPullingReel ? 9 * proj.scale : 0;
      const fw = Math.max(66, 126 * proj.scale);
      const fh = Math.max(33, 63 * proj.scale);
      const fx = proj.x;
      const fy = proj.y + fh * (0.28 - emerge * 0.38) - pullLift;
      const noseUp = -0.32 - emerge * 0.26 - (state.isPullingReel ? 0.14 : 0);
      const worldAngle = state.hookedFishFacing === 1 ? noseUp : -noseUp;

      // Churning white water wake behind & around surfacing fish
      ctx.save();
      ctx.strokeStyle = 'rgba(240, 255, 252, 0.62)';
      ctx.lineWidth = Math.max(1.8, 3 * proj.scale);
      ctx.beginPath();
      ctx.ellipse(
        proj.x - state.hookedFishFacing * 10 * proj.scale,
        proj.y + 3 * proj.scale,
        fw * 0.42,
        Math.max(4, 10 * proj.scale),
        0,
        0,
        Math.PI * 2,
      );
      ctx.stroke();
      ctx.restore();

      drawHookedFishSprite(
        ctx,
        fishSprite,
        fx,
        fy,
        fw,
        fh,
        state.hookedFishFacing,
        worldAngle,
        state.timeSec,
        (5 + tension * 5) * proj.scale,
        22,
        proj.y + fh * 0.14,
      );

      // Bright water-surface foam collar right at surface cutline
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.78)';
      ctx.lineWidth = Math.max(2, 3.2 * proj.scale);
      ctx.beginPath();
      ctx.moveTo(proj.x - fw * 0.34, proj.y + 2);
      ctx.quadraticCurveTo(proj.x, proj.y + 6 * proj.scale, proj.x + fw * 0.34, proj.y + 2);
      ctx.stroke();
      ctx.restore();

      mouth = getFishMouthWorldPos(fx, fy, fw, fh, state.hookedFishFacing, worldAngle);
    }

    // Taut fishing line directly from rod tip to fish's exact mouth
    const midVib = Math.sin(state.timeSec * 55) * tension * 2;
    ctx.strokeStyle = tension > 0.75 ? 'rgba(255, 210, 170, 0.92)' : 'rgba(240, 252, 255, 0.88)';
    ctx.lineWidth = tension > 0.75 ? 2.1 : 1.7;
    ctx.beginPath();
    ctx.moveTo(rodTipX, rodTipY);
    ctx.quadraticCurveTo((rodTipX + mouth.x) * 0.5 + midVib, (rodTipY + mouth.y) * 0.5 + 3, mouth.x, mouth.y);
    ctx.stroke();

    // Hooked lure tucked directly at fish's mouth
    const lureSz = Math.max(12, 22 * proj.scale);
    ctx.save();
    ctx.translate(mouth.x, mouth.y);
    ctx.rotate(state.hookedFishFacing * 0.25);
    ctx.drawImage(lureSprite, -lureSz * 0.5, -lureSz * 0.5, lureSz, lureSz);
    ctx.restore();

    if (state.phase === 'BITE') {
      const bounce = Math.abs(Math.sin(state.timeSec * 14)) * 6;
      ctx.fillStyle = '#ffe58f';
      ctx.fillRect(Math.round(mouth.x - 3), Math.round(mouth.y - 36 - bounce), 6, 16);
      ctx.fillRect(Math.round(mouth.x - 3), Math.round(mouth.y - 16 - bounce), 6, 6);
    }
  }

  // P1: Landing Pull Animation (hoist fish completely out of water dangling by its mouth!)
  if (state.phase === 'LANDING' && state.landingPull) {
    const t = clampUnit(state.landingPull.progress, 0, 1);
    const e = 1 - Math.pow(1 - t, 2.2);
    const startProj = projectLakePoint(state.landingPull.startX, state.landingPull.startDepth);
    const fx = startProj.x + (218 - startProj.x) * e;
    const fy = startProj.y + (545 - startProj.y) * e - Math.sin(t * Math.PI) * 85;
    const scale = startProj.scale * (1 - e) + 1.38 * e;
    const fishSprite = getSpriteSource(`fish_${state.landingPull.speciesId}`);
    const fw = 150 * scale;
    const fh = 75 * scale;
    const worldAngle = -1.04 + Math.sin(t * Math.PI * 6) * 0.12;

    drawHookedFishSprite(
      ctx,
      fishSprite,
      fx,
      fy,
      fw,
      fh,
      1,
      worldAngle,
      state.timeSec,
      11 * scale,
      26,
    );

    const mouth = getFishMouthWorldPos(fx, fy, fw, fh, 1, worldAngle);

    ctx.strokeStyle = 'rgba(240, 252, 255, 0.9)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(rodTipX, rodTipY);
    ctx.lineTo(mouth.x, mouth.y);
    ctx.stroke();

    const lureSz = Math.max(14, 24 * scale);
    ctx.save();
    ctx.translate(mouth.x, mouth.y);
    ctx.drawImage(lureSprite, -lureSz * 0.5, -lureSz * 0.5, lureSz, lureSz);
    ctx.restore();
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

  // 7. Foreground Two-Handed First-Person POV Rod (Lower hands + 16-slice bending upper shaft)
  ctx.save();
  ctx.translate(rodAnchorX, rodAnchorY);
  ctx.rotate(rodAngle);
  ctx.scale(rodScale, rodScale);

  if (rodRawW > 0 && rodRawH > 0) {
    const splitRatio = 0.6; // top 60% bends parabolically, bottom 40% holds hands & reel
    const srcSplitY = Math.round(rodRawH * splitRatio);
    const dstSplitY = drawTop + drawH * splitRatio;

    // Lower hands + spinning reel
    ctx.drawImage(
      rodImg,
      0,
      srcSplitY,
      rodRawW,
      rodRawH - srcSplitY,
      drawLeft,
      dstSplitY,
      drawW,
      drawH * (1 - splitRatio),
    );

    // 16-slice bent upper rod shaft
    const slices = 16;
    const srcSliceH = srcSplitY / slices;
    const dstSliceH = (drawH * splitRatio) / slices;
    for (let s = 0; s < slices; s += 1) {
      const tBottom = (slices - s) / slices; // 1 at tip, 0 at grip
      const bendFactor = Math.pow(tBottom, 2.1);
      const sx = drawLeft + bendX * bendFactor;
      const sy = drawTop + s * dstSliceH + bendY * bendFactor;
      ctx.drawImage(
        rodImg,
        0,
        s * srcSliceH,
        rodRawW,
        srcSliceH + 0.8,
        sx,
        sy,
        drawW,
        dstSliceH + 0.8,
      );
    }

    // Animated rotating crank-knob highlight glint when actively cranking
    if (state.phase === 'REELING' || (state.phase === 'RETRIEVING' && state.lureState && state.lureState.velocityDepth > 0.005)) {
      const knobCenterX = drawLeft + drawW * 0.39;
      const knobCenterY = drawTop + drawH * 0.69;
      const kx = knobCenterX + Math.cos(state.reelCrankPhase) * 14;
      const ky = knobCenterY + Math.sin(state.reelCrankPhase) * 14;
      ctx.fillStyle = 'rgba(255, 240, 175, 0.72)';
      ctx.beginPath();
      ctx.arc(kx, ky, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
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
    ctx.fillRect(Math.round(cx - 3), Math.round(arrowY + (state.showSwipeHint === 'up' ? 20 : -28)), 6, 18);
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

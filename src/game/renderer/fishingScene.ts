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

  // P1: Fish Breach / Jump during REELING
  for (const j of state.jumps) {
    const t = j.ageSec / j.durationSec;
    if (t >= 1) continue;
    const proj = projectLakePoint(j.x, j.depth);
    const jumpArcY = Math.sin(t * Math.PI) * j.heightPx * proj.scale;
    const fishSprite = getSpriteSource(`fish_${j.speciesId}`);
    const drawW = 110 * proj.scale;
    const drawH = 55 * proj.scale;
    const angle = (t - 0.5) * -1.4 * j.facing;
    ctx.save();
    ctx.translate(proj.x, proj.y - jumpArcY);
    ctx.scale(j.facing, 1);
    ctx.rotate(angle);
    ctx.drawImage(fishSprite, -drawW * 0.5, -drawH * 0.5, drawW, drawH);
    ctx.restore();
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

  // Dynamic bend parameters driven by cast whip, retrieve twitch, and reeling tension
  const tension = state.reel?.tension ?? 0;
  let bendX = state.rodTiltX * 26;
  let bendY = 0;

  if (state.phase === 'CASTING') {
    if (state.castProgress < 0.25) {
      // Pull-back anticipation
      bendX += 14;
      bendY -= 26;
    } else {
      // Whip forward
      const whip = Math.sin(((state.castProgress - 0.25) / 0.75) * Math.PI);
      bendX -= whip * 28;
      bendY += whip * 38;
    }
  } else if (state.phase === 'BITE' || state.phase === 'REELING') {
    const thrash = Math.sin(state.timeSec * 24) * (8 + tension * 14);
    bendX -= 12 + tension * 22 + thrash * 0.5;
    bendY += 28 + tension * 46 + Math.abs(thrash) * 0.6;
  } else if (state.rodTwitch > 0.01) {
    bendX -= state.rodTwitch * 18;
    bendY += state.rodTwitch * 24;
  }

  // Subtle two-handed reeling crank bobbing
  const crankBobX = Math.cos(state.reelCrankPhase) * (state.phase === 'REELING' || state.phase === 'RETRIEVING' ? 4.5 : 0);
  const crankBobY = Math.sin(state.reelCrankPhase) * (state.phase === 'REELING' || state.phase === 'RETRIEVING' ? 4.5 : 0);

  const rodAnchorX = 270 + state.rodTiltX * 24 + crankBobX * 0.35;
  const rodAnchorY = 968 + crankBobY * 0.4;
  const rodAngle = state.rodTiltX * 0.065 + (state.phase === 'CASTING' && state.castProgress < 0.25 ? 0.06 : 0);

  const drawW = 572;
  const drawH = 487;
  const drawLeft = -286;
  const drawTop = -460;

  // Compute exact bent tip coordinates in world space (tip sits at 43% across top of rod_fpv)
  const tipLocalX = drawLeft + 0.43 * drawW + bendX;
  const tipLocalY = drawTop + 4 + bendY;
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
  } else if (state.lureState && state.phase !== 'READY' && state.phase !== 'CAUGHT' && state.phase !== 'LANDING') {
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
    const slack = state.phase === 'RETRIEVING' ? 32 : 6;
    ctx.quadraticCurveTo(
      (rodTipX + lx) * 0.5,
      Math.max(LAKE_HORIZON_Y, (rodTipY + ly) * 0.5 + slack),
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

    if (state.phase === 'BITE' || state.phase === 'REELING') {
      const bounce = Math.abs(Math.sin(state.timeSec * 14)) * 6;
      ctx.fillStyle = '#ffe58f';
      ctx.fillRect(Math.round(lx - 3), Math.round(ly - 34 - bounce), 6, 16);
      ctx.fillRect(Math.round(lx - 3), Math.round(ly - 14 - bounce), 6, 6);
    }
  }

  // P1: Landing Pull Animation (fish arcs out of water toward camera!)
  if (state.phase === 'LANDING' && state.landingPull) {
    const t = state.landingPull.progress;
    const startProj = projectLakePoint(state.landingPull.startX, state.landingPull.startDepth);
    const fx = startProj.x + (270 - startProj.x) * t;
    const fy = startProj.y + (440 - startProj.y) * t - Math.sin(t * Math.PI) * 140;
    const scale = startProj.scale * (1 - t) + 1.55 * t;
    const fishSprite = getSpriteSource(`fish_${state.landingPull.speciesId}`);
    const fw = 150 * scale;
    const fh = 75 * scale;

    ctx.strokeStyle = 'rgba(240, 250, 255, 0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(rodTipX, rodTipY);
    ctx.lineTo(fx, fy);
    ctx.stroke();

    ctx.save();
    ctx.translate(fx, fy);
    ctx.rotate(Math.sin(t * Math.PI * 5) * 0.16);
    ctx.drawImage(fishSprite, -fw * 0.5, -fh * 0.5, fw, fh);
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

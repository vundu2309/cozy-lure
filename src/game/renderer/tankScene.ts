import { getSpriteSource } from '@/game/renderer/assetLoader';
import {
  LOGICAL_HEIGHT,
  LOGICAL_WIDTH,
  projectTankDepth,
} from '@/game/renderer/perspective';
import { getSpriteOutlineCanvas, getTintedSpriteCanvas } from '@/game/renderer/spriteHighlight';
import type { CaughtFish } from '@/game/simulation/types';

export interface TankFishSwim {
  fish: CaughtFish;
  x: number;
  y: number;
  z: number; // 0 (back) .. 1 (front)
  vx: number;
  vy: number;
  facing: 1 | -1;
  renderScaleX: number;
  phaseOffset: number;
  burstTimerSec: number; // startled dart burst when tapped
}

export interface TankTapRipple {
  x: number;
  y: number;
  ageSec: number;
  maxAgeSec: number;
}

function createTankSwimmer(fish: CaughtFish, idx: number): TankFishSwim {
  const seed = (idx * 73 + fish.lengthCm * 3) % 100;
  const facing: 1 | -1 = idx % 2 === 0 ? 1 : -1;
  return {
    fish,
    x: 92 + ((seed * 3.4) % 350),
    y: 230 + ((idx * 94) % 470),
    z: ((idx * 31) % 10) / 10,
    vx: facing * (22 + (idx % 3) * 11),
    vy: (idx % 2 === 0 ? 1 : -1) * (5 + (idx % 3) * 2),
    facing,
    renderScaleX: facing,
    phaseOffset: idx * 1.37,
    burstTimerSec: 0,
  };
}

export function buildTankSwimmers(tankFish: CaughtFish[]): TankFishSwim[] {
  return tankFish.map((fish, idx) => createTankSwimmer(fish, idx));
}

export function syncTankSwimmers(
  existing: TankFishSwim[],
  tankFish: CaughtFish[],
): TankFishSwim[] {
  const existingMap = new Map<string, TankFishSwim>();
  for (const swimmer of existing) {
    existingMap.set(swimmer.fish.uid, swimmer);
  }

  return tankFish.map((fish, idx) => {
    const prev = existingMap.get(fish.uid);
    if (prev) {
      return {
        ...prev,
        fish,
      };
    }
    return createTankSwimmer(fish, idx);
  });
}

export function stepTankSwimmers(swimmers: TankFishSwim[], dtSec: number): void {
  for (const s of swimmers) {
    if (s.burstTimerSec > 0) {
      s.burstTimerSec = Math.max(0, s.burstTimerSec - dtSec);
    }
    const speedMult = s.burstTimerSec > 0 ? 2.4 : 1.0;

    s.x += s.vx * speedMult * dtSec;
    s.y += s.vy * speedMult * dtSec;

    if (s.x < 78) {
      s.x = 78;
      s.vx = Math.abs(s.vx);
      s.facing = 1;
    } else if (s.x > 462) {
      s.x = 462;
      s.vx = -Math.abs(s.vx);
      s.facing = -1;
    }

    if (s.y < 210) {
      s.y = 210;
      s.vy = Math.abs(s.vy);
    } else if (s.y > 730) {
      s.y = 730;
      s.vy = -Math.abs(s.vy);
    }

    s.renderScaleX += (s.facing - s.renderScaleX) * Math.min(1, dtSec * 8);
  }
}

export function hitTestTankFish(
  swimmers: TankFishSwim[],
  logicalX: number,
  logicalY: number,
): TankFishSwim | null {
  const ordered = [...swimmers].sort((a, b) => b.z - a.z);
  for (const s of ordered) {
    const depth = projectTankDepth(s.z);
    const radiusX = 56 * depth.scale;
    const radiusY = 36 * depth.scale;
    if (Math.abs(logicalX - s.x) <= radiusX && Math.abs(logicalY - s.y) <= radiusY) {
      return s;
    }
  }
  return null;
}

/**
 * Draws a fish sprite with 14-slice sinusoidal tail & body undulation (P0 swimming animation).
 */
function drawUndulatingFish(
  ctx: CanvasRenderingContext2D,
  sprite: HTMLImageElement | HTMLCanvasElement,
  rawW: number,
  rawH: number,
  drawW: number,
  drawH: number,
  timeSec: number,
  phaseOffset: number,
  isBursting: boolean,
): void {
  const slices = 14;
  const freq = isBursting ? 16 : 6.8;
  const maxAmp = isBursting ? drawH * 0.14 : drawH * 0.08;
  const srcSliceW = rawW / slices;
  const dstSliceW = drawW / slices;

  // Source sprite faces RIGHT: slice 0 = tail (left), slice 13 = nose (right)
  for (let i = 0; i < slices; i += 1) {
    const tailFactor = (slices - 1 - i) / (slices - 1); // 1 at tail, 0 at nose
    const waveY =
      Math.sin(timeSec * freq - tailFactor * 3.8 + phaseOffset) *
      maxAmp *
      Math.pow(tailFactor, 1.7);

    const sx = i * srcSliceW;
    const dx = -drawW * 0.5 + i * dstSliceW;
    ctx.drawImage(
      sprite,
      sx,
      0,
      srcSliceW + 0.6,
      rawH,
      dx,
      -drawH * 0.5 + waveY,
      dstSliceW + 0.6,
      drawH,
    );
  }
}

export function renderTankScene(
  ctx: CanvasRenderingContext2D,
  swimmers: TankFishSwim[],
  selectedUid: string | null,
  tapRipples: TankTapRipple[],
  timeSec: number,
): void {
  ctx.clearRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

  // 1. High-res Glass Tank background
  const bg = getSpriteSource('tank_bg');
  ctx.drawImage(bg, 0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

  // Animated swaying sunlight god-rays through water
  ctx.save();
  for (let r = 0; r < 3; r += 1) {
    const sway = Math.sin(timeSec * 0.55 + r * 1.4) * 18;
    const topX = 110 + r * 120 + sway;
    const botX = 165 + r * 115 - sway * 0.6;
    const rayGrad = ctx.createLinearGradient(topX, 150, botX, 780);
    rayGrad.addColorStop(0, 'rgba(215, 255, 250, 0.14)');
    rayGrad.addColorStop(1, 'rgba(180, 245, 240, 0)');
    ctx.fillStyle = rayGrad;
    ctx.beginPath();
    ctx.moveTo(topX - 24, 148);
    ctx.lineTo(topX + 34, 148);
    ctx.lineTo(botX + 68, 780);
    ctx.lineTo(botX - 48, 780);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Animated top water surface ripple highlight
  for (let w = 0; w < 6; w += 1) {
    const wx = 55 + ((w * 74 + Math.sin(timeSec * 1.6 + w) * 16) % 410);
    const wy = 152 + Math.sin(timeSec * 2.4 + w) * 3;
    ctx.fillStyle = 'rgba(235, 255, 255, 0.32)';
    ctx.fillRect(Math.round(wx), Math.round(wy), 34, 3);
  }

  // P2: Back swaying aquatic plant cluster
  const plantSprite = getSpriteSource('vfx_aquatic_plant');
  ctx.save();
  ctx.translate(145, 792);
  ctx.transform(1, 0, Math.sin(timeSec * 1.1) * 0.045, 1, 0, 0);
  ctx.globalAlpha = 0.65;
  ctx.drawImage(plantSprite, -55, -165, 110, 165);
  ctx.restore();

  // 2. Depth-sorted undulating fish swimmers (NO fillRect bounding box!)
  const sorted = [...swimmers].sort((a, b) => a.z - b.z);
  for (const s of sorted) {
    const spriteKey = `fish_${s.fish.speciesId}`;
    const rawSprite = getSpriteSource(spriteKey);
    const rawW = rawSprite instanceof HTMLImageElement ? rawSprite.naturalWidth : rawSprite.width;
    const rawH = rawSprite instanceof HTMLImageElement ? rawSprite.naturalHeight : rawSprite.height;

    const depth = projectTankDepth(s.z);
    const sizeFactor = Math.max(0.38, Math.min(0.68, 0.34 + (s.fish.lengthCm / 95) * 0.34));
    const drawW = Math.max(64, Math.round(rawW * depth.scale * sizeFactor));
    const drawH = Math.max(32, Math.round(rawH * depth.scale * sizeFactor));

    const bob = Math.sin(timeSec * 2.4 + s.phaseOffset) * 5;
    const pitch = Math.atan2(s.vy, Math.abs(s.vx)) * 0.45 * s.facing;
    const isSelected = s.fish.uid === selectedUid;
    const isBursting = s.burstTimerSec > 0;

    const spriteToDraw =
      depth.tintAlpha > 0.04 && !isSelected
        ? getTintedSpriteCanvas(spriteKey, rawSprite, '#1c6c78', depth.tintAlpha)
        : rawSprite;

    ctx.save();
    ctx.translate(s.x, s.y + bob);
    ctx.rotate(pitch);
    ctx.scale(s.renderScaleX, 1);

    if (isSelected) {
      const pad = 4;
      const outline = getSpriteOutlineCanvas(spriteKey, rawSprite, '#ffe58f', pad);
      drawUndulatingFish(
        ctx,
        outline,
        outline.width,
        outline.height,
        drawW + pad * 2,
        drawH + pad * 2,
        timeSec,
        s.phaseOffset,
        isBursting,
      );
    }

    drawUndulatingFish(
      ctx,
      spriteToDraw,
      rawW,
      rawH,
      drawW,
      drawH,
      timeSec,
      s.phaseOffset,
      isBursting,
    );
    ctx.restore();

    const bubbleCycle = (timeSec * (isBursting ? 1.4 : 0.45) + s.phaseOffset) % 1;
    if (bubbleCycle < 0.78) {
      const bx = s.x + s.facing * (drawW * 0.36) + Math.sin(timeSec * 5 + s.phaseOffset) * 3;
      const by = s.y - bubbleCycle * 52;
      ctx.strokeStyle = `rgba(225, 252, 255, ${(0.65 * (1 - bubbleCycle)).toFixed(2)})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(bx, by, 2.5, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  // P2: Front swaying foreground aquatic plants on bottom-left and bottom-right
  ctx.save();
  ctx.translate(82, 830);
  ctx.transform(1, 0, Math.sin(timeSec * 1.45 + 0.6) * 0.06, 1, 0, 0);
  ctx.drawImage(plantSprite, -65, -180, 130, 180);
  ctx.restore();

  ctx.save();
  ctx.translate(456, 830);
  ctx.scale(-1, 1);
  ctx.transform(1, 0, Math.sin(timeSec * 1.35 + 1.8) * 0.06, 1, 0, 0);
  ctx.drawImage(plantSprite, -62, -172, 124, 172);
  ctx.restore();

  // P1: Glass-tap expanding ripple rings
  for (const r of tapRipples) {
    const t = r.ageSec / r.maxAgeSec;
    if (t >= 1) continue;
    ctx.strokeStyle = `rgba(225, 252, 255, ${((1 - t) * 0.75).toFixed(2)})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(r.x, r.y, 10 + t * 52, 0, Math.PI * 2);
    ctx.stroke();
  }

  // 3. Rising glass-tank bubbles & luminous plankton specks
  for (let b = 0; b < 14; b += 1) {
    const speed = 42 + (b % 4) * 14;
    const progress = ((timeSec * speed + b * 67) % 620) / 620;
    const bx = 56 + ((b * 37) % 428) + Math.sin(timeSec * 2.2 + b) * 7;
    const by = 780 - progress * 620;
    const radius = b % 3 === 0 ? 4.5 : b % 2 === 0 ? 3 : 2;
    ctx.strokeStyle = `rgba(220, 252, 255, ${(0.55 * (1 - progress * 0.5)).toFixed(2)})`;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(bx, by, radius, 0, Math.PI * 2);
    ctx.stroke();
  }

  for (let p = 0; p < 10; p += 1) {
    const pxPos = 60 + ((p * 47 + Math.sin(timeSec * 0.7 + p) * 24) % 420);
    const pyPos = 220 + ((p * 61 + Math.cos(timeSec * 0.6 + p) * 30) % 520);
    const alpha = 0.18 + 0.24 * Math.sin(timeSec * 2 + p);
    ctx.fillStyle = `rgba(215, 255, 240, ${Math.max(0, alpha).toFixed(2)})`;
    ctx.fillRect(Math.round(pxPos), Math.round(pyPos), 2, 2);
  }
}

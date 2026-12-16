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
  renderScaleX: number; // smooth turn transition
  phaseOffset: number;
}

export function buildTankSwimmers(tankFish: CaughtFish[]): TankFishSwim[] {
  return tankFish.map((fish, idx) => {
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
    };
  });
}

export function stepTankSwimmers(swimmers: TankFishSwim[], dtSec: number): void {
  for (const s of swimmers) {
    s.x += s.vx * dtSec;
    s.y += s.vy * dtSec;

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

    // Smooth turn-around easing instead of abrupt mirror snap
    s.renderScaleX += (s.facing - s.renderScaleX) * Math.min(1, dtSec * 8);
  }
}

export function hitTestTankFish(
  swimmers: TankFishSwim[],
  logicalX: number,
  logicalY: number,
): CaughtFish | null {
  const ordered = [...swimmers].sort((a, b) => b.z - a.z);
  for (const s of ordered) {
    const depth = projectTankDepth(s.z);
    const radiusX = 56 * depth.scale;
    const radiusY = 36 * depth.scale;
    if (Math.abs(logicalX - s.x) <= radiusX && Math.abs(logicalY - s.y) <= radiusY) {
      return s.fish;
    }
  }
  return null;
}

export function renderTankScene(
  ctx: CanvasRenderingContext2D,
  swimmers: TankFishSwim[],
  selectedUid: string | null,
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

  // 2. Depth-sorted fish swimmers (NO fillRect bounding box! Uses source-atop tinting)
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
    const swimFlexX = 1 + Math.sin(timeSec * 6.2 + s.phaseOffset) * 0.035;
    const isSelected = s.fish.uid === selectedUid;

    const spriteToDraw =
      depth.tintAlpha > 0.04 && !isSelected
        ? getTintedSpriteCanvas(spriteKey, rawSprite, '#1c6c78', depth.tintAlpha)
        : rawSprite;

    ctx.save();
    ctx.translate(s.x, s.y + bob);
    ctx.rotate(pitch);
    ctx.scale(s.renderScaleX * swimFlexX, 1);

    if (isSelected) {
      const pad = 4;
      const outline = getSpriteOutlineCanvas(spriteKey, rawSprite, '#ffe58f', pad);
      ctx.drawImage(
        outline,
        -drawW * 0.5 - pad,
        -drawH * 0.5 - pad,
        drawW + pad * 2,
        drawH + pad * 2,
      );
    }

    ctx.drawImage(spriteToDraw, -drawW * 0.5, -drawH * 0.5, drawW, drawH);
    ctx.restore();

    // Occasional tiny bubble rising near fish mouth
    const bubbleCycle = (timeSec * 0.45 + s.phaseOffset) % 1;
    if (bubbleCycle < 0.75) {
      const bx = s.x + s.facing * (drawW * 0.36) + Math.sin(timeSec * 5 + s.phaseOffset) * 3;
      const by = s.y - bubbleCycle * 52;
      ctx.strokeStyle = `rgba(225, 252, 255, ${(0.65 * (1 - bubbleCycle)).toFixed(2)})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(bx, by, 2.5, 0, Math.PI * 2);
      ctx.stroke();
    }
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

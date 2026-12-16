import { getSpriteSource } from '@/game/renderer/assetLoader';
import {
  LOGICAL_HEIGHT,
  LOGICAL_WIDTH,
  projectTankDepth,
} from '@/game/renderer/perspective';
import { getSpriteOutlineCanvas } from '@/game/renderer/spriteHighlight';
import type { CaughtFish } from '@/game/simulation/types';

export interface TankFishSwim {
  fish: CaughtFish;
  x: number; // 18..162
  y: number; // 64..248
  z: number; // 0 (back) .. 1 (front)
  vx: number;
  vy: number;
  facing: 1 | -1;
}

export function buildTankSwimmers(tankFish: CaughtFish[]): TankFishSwim[] {
  return tankFish.map((fish, idx) => {
    const seed = (idx * 37 + fish.lengthCm) % 100;
    const facing: 1 | -1 = idx % 2 === 0 ? 1 : -1;
    return {
      fish,
      x: 28 + ((seed * 1.1) % 120),
      y: 74 + ((idx * 29) % 158),
      z: ((idx * 31) % 10) / 10,
      vx: facing * (8 + (idx % 3) * 4),
      vy: ((idx % 2 === 0 ? 1 : -1) * 2.5),
      facing,
    };
  });
}

export function stepTankSwimmers(swimmers: TankFishSwim[], dtSec: number): void {
  for (const s of swimmers) {
    s.x += s.vx * dtSec;
    s.y += s.vy * dtSec;

    if (s.x < 26) {
      s.x = 26;
      s.vx = Math.abs(s.vx);
      s.facing = 1;
    } else if (s.x > 154) {
      s.x = 154;
      s.vx = -Math.abs(s.vx);
      s.facing = -1;
    }

    if (s.y < 68) {
      s.y = 68;
      s.vy = Math.abs(s.vy);
    } else if (s.y > 246) {
      s.y = 246;
      s.vy = -Math.abs(s.vy);
    }
  }
}

export function hitTestTankFish(
  swimmers: TankFishSwim[],
  logicalX: number,
  logicalY: number,
): CaughtFish | null {
  // Check front-to-back (higher z first)
  const ordered = [...swimmers].sort((a, b) => b.z - a.z);
  for (const s of ordered) {
    const depth = projectTankDepth(s.z);
    const radiusX = 18 * depth.scale;
    const radiusY = 12 * depth.scale;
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
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

  // 1. Background tank with sunlit caustics & sand depth
  const bg = getSpriteSource('tank_bg');
  ctx.drawImage(bg, 0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

  const usingProceduralBg = !(bg instanceof HTMLImageElement);
  if (usingProceduralBg) {
    const backPlants = [24, 72, 140];
    for (const pxPos of backPlants) {
      const sway = Math.round(Math.sin(timeSec * 1.4 + pxPos) * 1.5);
      ctx.fillStyle = 'rgba(42, 110, 92, 0.65)';
      ctx.fillRect(pxPos + sway, 206, 3, 44);
      ctx.fillRect(pxPos - 2 + sway, 218, 7, 4);
    }
  }

  // 2. Depth-sorted fish swimmers (back z=0 small/tinted -> front z=1 large/crisp)
  const sorted = [...swimmers].sort((a, b) => a.z - b.z);
  for (const s of sorted) {
    const spriteKey = `fish_${s.fish.speciesId}`;
    const sprite = getSpriteSource(spriteKey);
    const rawW = sprite instanceof HTMLImageElement ? sprite.naturalWidth : sprite.width;
    const rawH = sprite instanceof HTMLImageElement ? sprite.naturalHeight : sprite.height;

    const depth = projectTankDepth(s.z);
    const sizeFactor = Math.max(0.42, Math.min(0.82, s.fish.lengthCm / 95));
    const drawW = Math.max(18, Math.round(rawW * depth.scale * sizeFactor));
    const drawH = Math.max(10, Math.round(rawH * depth.scale * sizeFactor));

    const bob = Math.sin(timeSec * 2.2 + s.x * 0.1) * 1.5;
    const isSelected = s.fish.uid === selectedUid;

    ctx.save();
    ctx.translate(Math.round(s.x), Math.round(s.y + bob));
    ctx.scale(s.facing, 1);

    if (isSelected) {
      const outline = getSpriteOutlineCanvas(spriteKey, sprite, '#ffe58f');
      ctx.drawImage(outline, -drawW / 2 - 1, -drawH / 2 - 1, drawW + 2, drawH + 2);
    }

    ctx.drawImage(sprite, -drawW / 2, -drawH / 2, drawW, drawH);

    // Subtle water depth haze for back-layer fish
    if (depth.tintAlpha > 0.04 && !isSelected) {
      ctx.fillStyle = `rgba(26, 98, 108, ${depth.tintAlpha.toFixed(2)})`;
      ctx.fillRect(-drawW / 2, -drawH / 2, drawW, drawH);
    }
    ctx.restore();
  }

  // 3. Front-layer plants (procedural fallback only) & rising bubbles
  if (usingProceduralBg) {
    const frontPlants = [18, 152];
    for (const pxPos of frontPlants) {
      const sway = Math.round(Math.sin(timeSec * 1.8 + pxPos) * 2);
      ctx.fillStyle = '#3f9966';
      ctx.fillRect(pxPos + sway, 192, 5, 68);
      ctx.fillRect(pxPos - 3 + sway, 208, 11, 5);
    }
  }

  for (let b = 0; b < 7; b += 1) {
    const bx = 26 + ((b * 23) % 130) + Math.sin(timeSec * 2 + b) * 2;
    const by = 250 - ((timeSec * (14 + (b % 3) * 5) + b * 31) % 190);
    const sz = b % 2 === 0 ? 3 : 2;
    ctx.fillStyle = 'rgba(205, 248, 250, 0.55)';
    ctx.fillRect(Math.round(bx), Math.round(by), sz, sz);
  }
}

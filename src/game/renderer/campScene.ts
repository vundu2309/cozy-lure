import { CAMP_HOTSPOTS } from '@/data/campHotspots';
import { getSpriteSource } from '@/game/renderer/assetLoader';
import { LOGICAL_HEIGHT, LOGICAL_WIDTH } from '@/game/renderer/perspective';
import { getSpriteOutlineCanvas } from '@/game/renderer/spriteHighlight';
import type { CampHotspot, CampHotspotId, CaughtFish } from '@/game/simulation/types';

export interface CampRenderState {
  timeSec: number;
  hoveredId: CampHotspotId | null;
  pressedId: CampHotspotId | null;
  hintIds: Set<CampHotspotId>;
  tankFish: CaughtFish[];
}

export function hitTestCampHotspot(logicalX: number, logicalY: number): CampHotspot | null {
  // Iterate front-to-back (higher depthScale first) so foreground props win overlaps
  const sorted = [...CAMP_HOTSPOTS].sort((a, b) => b.depthScale - a.depthScale);
  for (const spot of sorted) {
    const halfW = spot.width * 0.5;
    const halfH = spot.height * 0.5;
    if (
      logicalX >= spot.x - halfW &&
      logicalX <= spot.x + halfW &&
      logicalY >= spot.y - halfH &&
      logicalY <= spot.y + halfH
    ) {
      return spot;
    }
  }
  return null;
}

export function renderCampScene(
  ctx: CanvasRenderingContext2D,
  state: CampRenderState,
): void {
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

  // 1. Base camp clearing background (separated from all interactive props)
  const bg = getSpriteSource('camp_bg_base');
  ctx.drawImage(bg, 0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

  // Subtle ambient fireflies in far/mid forest
  for (let i = 0; i < 6; i += 1) {
    const fx = 20 + ((i * 31 + Math.sin(state.timeSec * 0.7 + i) * 10) % 140);
    const fy = 85 + Math.cos(state.timeSec * 0.9 + i * 2) * 14 + (i % 3) * 14;
    const alpha = 0.35 + 0.35 * Math.sin(state.timeSec * 2.5 + i * 1.4);
    ctx.fillStyle = `rgba(255, 232, 130, ${alpha.toFixed(2)})`;
    ctx.fillRect(Math.round(fx), Math.round(fy), 2, 2);
  }

  // 2. Render separated interactive props sorted back-to-front by depthScale
  const sorted = [...CAMP_HOTSPOTS].sort((a, b) => a.depthScale - b.depthScale);

  for (const spot of sorted) {
    const sprite = getSpriteSource(spot.spriteKey);
    const rawW = sprite instanceof HTMLImageElement ? sprite.naturalWidth : sprite.width;
    const rawH = sprite instanceof HTMLImageElement ? sprite.naturalHeight : sprite.height;

    const isPressed = state.pressedId === spot.id;
    const isHovered = state.hoveredId === spot.id;
    const hasHint = state.hintIds.has(spot.id);

    const squashX = isPressed ? 1.08 : 1.0;
    const squashY = isPressed ? 0.92 : 1.0;

    const drawW = Math.round(rawW * spot.depthScale * squashX);
    const drawH = Math.round(rawH * spot.depthScale * squashY);
    const drawX = Math.round(spot.x - drawW * 0.5);
    const drawY = Math.round(spot.y - drawH * 0.5);

    // Ground contact shadow scaled with depth
    ctx.fillStyle = 'rgba(18, 28, 18, 0.32)';
    ctx.fillRect(
      Math.round(drawX + drawW * 0.14),
      Math.round(drawY + drawH - 4),
      Math.round(drawW * 0.72),
      4,
    );

    // 1px Pixel Highlight Outline when pressed, hovered, or gently pulsing hint
    const hintPulse = hasHint ? 0.45 + 0.45 * Math.sin(state.timeSec * 3.6) : 0;
    if (isPressed || isHovered || hasHint) {
      const outlineColor = isPressed || isHovered ? '#fff3b0' : '#ffd166';
      const outline = getSpriteOutlineCanvas(spot.spriteKey, sprite, outlineColor);
      ctx.save();
      ctx.globalAlpha = isPressed || isHovered ? 1 : hintPulse;
      ctx.drawImage(
        outline,
        drawX - Math.round(spot.depthScale),
        drawY - Math.round(spot.depthScale),
        drawW + Math.round(spot.depthScale * 2),
        drawH + Math.round(spot.depthScale * 2),
      );
      ctx.restore();
    }

    // Draw the separated entry sprite
    ctx.drawImage(sprite, drawX, drawY, drawW, drawH);

    // Dynamic micro-animations on separated props
    if (spot.id === 'campfire') {
      const flicker = Math.round(Math.sin(state.timeSec * 12) * 1.5);
      const flameX = Math.round(spot.x - 3 + flicker * 0.5);
      const flameY = Math.round(spot.y - 4 - Math.abs(flicker));
      ctx.fillStyle = '#ff9f1c';
      ctx.fillRect(flameX, flameY, 6, 7);
      ctx.fillStyle = '#ffe58f';
      ctx.fillRect(flameX + 1, flameY + 2, 4, 4);

      // Rising ember pixel
      const emberY = Math.round(spot.y - 10 - ((state.timeSec * 14) % 16));
      const emberX = Math.round(spot.x + Math.sin(state.timeSec * 4) * 3);
      ctx.fillStyle = 'rgba(255, 200, 90, 0.8)';
      ctx.fillRect(emberX, emberY, 1, 2);
    }

    if (spot.id === 'tank' && state.tankFish.length > 0) {
      // Mini swimming fish pixels inside the camp glass tank prop
      const shown = Math.min(4, state.tankFish.length);
      for (let i = 0; i < shown; i += 1) {
        const fx = drawX + 10 + ((Math.sin(state.timeSec * (1.2 + i * 0.3) + i) + 1) * 0.5) * (drawW - 24);
        const fy = drawY + 14 + (i % 3) * 4;
        ctx.fillStyle = i % 2 === 0 ? '#f4a261' : '#e9c46a';
        ctx.fillRect(Math.round(fx), Math.round(fy), 3, 2);
      }
    }
  }
}

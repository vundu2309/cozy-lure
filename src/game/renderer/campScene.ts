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
  ctx.clearRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

  // 1. Base camp clearing background
  const bg = getSpriteSource('camp_bg_base');
  ctx.drawImage(bg, 0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

  // P2 Ambient: Soft drifting sky clouds
  for (let c = 0; c < 3; c += 1) {
    const cx = ((state.timeSec * (3.5 + c * 1.4) + c * 185) % 620) - 40;
    const cy = 42 + c * 20;
    ctx.fillStyle = 'rgba(255, 253, 244, 0.14)';
    ctx.beginPath();
    ctx.ellipse(cx, cy, 42 + c * 12, 9, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Distant lake shimmering water glints
  for (let i = 0; i < 7; i += 1) {
    const gx = 205 + ((i * 29 + Math.sin(state.timeSec * 0.8 + i) * 12) % 175);
    const gy = 248 + (i % 4) * 14;
    const gw = 10 + (i % 3) * 6;
    const alpha = 0.25 + 0.35 * Math.sin(state.timeSec * 2.2 + i * 1.3);
    ctx.fillStyle = `rgba(232, 255, 245, ${Math.max(0, alpha).toFixed(2)})`;
    ctx.fillRect(Math.round(gx), Math.round(gy), gw, 2);
  }

  // P2 Ambient: Warm flickering lantern glow inside tent entrance
  const tentGlowPulse = 0.22 + 0.08 * Math.sin(state.timeSec * 5.2);
  const tentGrad = ctx.createRadialGradient(168, 502, 4, 168, 502, 54);
  tentGrad.addColorStop(0, `rgba(255, 224, 130, ${tentGlowPulse.toFixed(2)})`);
  tentGrad.addColorStop(1, 'rgba(255, 190, 90, 0)');
  ctx.fillStyle = tentGrad;
  ctx.beginPath();
  ctx.arc(168, 502, 54, 0, Math.PI * 2);
  ctx.fill();

  // Warm ambient campfire ground glow
  const campfireSpot = CAMP_HOTSPOTS.find((h) => h.id === 'campfire');
  if (campfireSpot) {
    const pulse = 1 + Math.sin(state.timeSec * 6.5) * 0.06;
    const glowR = 138 * pulse;
    const grad = ctx.createRadialGradient(
      campfireSpot.x,
      campfireSpot.y + 8,
      12,
      campfireSpot.x,
      campfireSpot.y + 8,
      glowR,
    );
    grad.addColorStop(0, 'rgba(255, 178, 76, 0.36)');
    grad.addColorStop(0.5, 'rgba(255, 130, 45, 0.14)');
    grad.addColorStop(1, 'rgba(255, 120, 40, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(campfireSpot.x, campfireSpot.y + 8, glowR, 0, Math.PI * 2);
    ctx.fill();
  }

  // 2. Render separated interactive props sorted back-to-front by depthScale
  const sorted = [...CAMP_HOTSPOTS].sort((a, b) => a.depthScale - b.depthScale);
  const fireSheet = getSpriteSource('prop_campfire_sheet');
  const fireSheetW = fireSheet instanceof HTMLImageElement ? fireSheet.naturalWidth : fireSheet.width;
  const fireSheetH = fireSheet instanceof HTMLImageElement ? fireSheet.naturalHeight : fireSheet.height;
  const fireFrameIdx = Math.floor(state.timeSec * 7.5) % 4;

  for (const spot of sorted) {
    const sprite = getSpriteSource(spot.spriteKey);
    const rawW = sprite instanceof HTMLImageElement ? sprite.naturalWidth : sprite.width;
    const rawH = sprite instanceof HTMLImageElement ? sprite.naturalHeight : sprite.height;

    const isPressed = state.pressedId === spot.id;
    const isHovered = state.hoveredId === spot.id;
    const hasHint = state.hintIds.has(spot.id);

    const idleBob = spot.id === 'map_sign' || spot.id === 'campfire' ? 0 : Math.sin(state.timeSec * 1.8 + spot.x) * 1.2;
    const squashX = isPressed ? 1.07 : isHovered ? 1.03 : 1.0;
    const squashY = isPressed ? 0.93 : isHovered ? 1.03 : 1.0;

    const drawW = Math.round(rawW * spot.depthScale * squashX);
    const drawH = Math.round(rawH * spot.depthScale * squashY);
    const drawX = Math.round(spot.x - drawW * 0.5);
    const drawY = Math.round(spot.y - drawH * 0.5 + idleBob);

    // Soft elliptical ground contact shadow
    ctx.fillStyle = 'rgba(18, 26, 16, 0.36)';
    ctx.beginPath();
    ctx.ellipse(
      spot.x,
      Math.round(spot.y + drawH * 0.44),
      Math.round(drawW * 0.38),
      Math.round(10 * spot.depthScale),
      0,
      0,
      Math.PI * 2,
    );
    ctx.fill();

    // Highlight outline on touch/hover or gentle hint breath
    const hintPulse = hasHint ? 0.35 + 0.45 * Math.sin(state.timeSec * 3.4) : 0;
    if (isPressed || isHovered || hasHint) {
      const outlineColor = isPressed || isHovered ? '#fff4b8' : '#ffd166';
      const pad = 3;
      const outline = getSpriteOutlineCanvas(spot.spriteKey, sprite, outlineColor, pad);
      ctx.save();
      ctx.globalAlpha = isPressed || isHovered ? 0.98 : hintPulse;
      ctx.drawImage(
        outline,
        drawX - Math.round(pad * spot.depthScale),
        drawY - Math.round(pad * spot.depthScale),
        drawW + Math.round(pad * 2 * spot.depthScale),
        drawH + Math.round(pad * 2 * spot.depthScale),
      );
      ctx.restore();
    }

    // P0: Draw 4-frame animated campfire sheet when loaded; otherwise single sprite
    if (spot.id === 'campfire' && fireSheet instanceof HTMLImageElement && fireSheetW >= 400) {
      const fw = Math.floor(fireSheetW / 4);
      ctx.drawImage(
        fireSheet,
        fireFrameIdx * fw,
        0,
        fw,
        fireSheetH,
        drawX,
        drawY,
        drawW,
        drawH,
      );
    } else {
      ctx.drawImage(sprite, drawX, drawY, drawW, drawH);
    }

    if (spot.id === 'campfire') {
      // Rising glowing embers
      for (let e = 0; e < 6; e += 1) {
        const life = (state.timeSec * 0.8 + e * 0.18) % 1;
        const ex = spot.x + Math.sin(state.timeSec * 3.2 + e * 2.1) * (10 + life * 12);
        const ey = spot.y - 26 - life * 78;
        ctx.fillStyle = `rgba(255, ${Math.round(220 - life * 90)}, 80, ${(1 - life).toFixed(2)})`;
        ctx.fillRect(Math.round(ex), Math.round(ey), 3, 3);
      }

      // Gentle drifting smoke wisps
      for (let sm = 0; sm < 3; sm += 1) {
        const life = (state.timeSec * 0.3 + sm * 0.33) % 1;
        const sx = spot.x + Math.sin(state.timeSec * 1.4 + sm * 2) * (8 + life * 18);
        const sy = spot.y - 54 - life * 102;
        const r = 7 + life * 15;
        ctx.fillStyle = `rgba(235, 232, 225, ${((1 - life) * 0.16).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(sx, sy, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    if (spot.id === 'tank') {
      // P2: Subtle water surface shimmer inside mini camp tank
      const shimmerX = drawX + drawW * 0.25 + Math.sin(state.timeSec * 2) * 5;
      ctx.fillStyle = 'rgba(220, 255, 255, 0.35)';
      ctx.fillRect(Math.round(shimmerX), Math.round(drawY + drawH * 0.25), 18, 2);

      if (state.tankFish.length > 0) {
        const shown = Math.min(4, state.tankFish.length);
        for (let i = 0; i < shown; i += 1) {
          const fx =
            drawX +
            drawW * 0.28 +
            ((Math.sin(state.timeSec * (1.3 + i * 0.35) + i * 1.7) + 1) * 0.5) * (drawW * 0.42);
          const fy = drawY + drawH * 0.34 + (i % 3) * 7 + Math.sin(state.timeSec * 3 + i) * 1.5;
          ctx.fillStyle = i % 2 === 0 ? '#f4a261' : '#ffd166';
          ctx.fillRect(Math.round(fx), Math.round(fy), 6, 3);
        }
      }
      const by = drawY + drawH * 0.45 - ((state.timeSec * 18) % 24);
      ctx.fillStyle = 'rgba(220, 250, 255, 0.72)';
      ctx.fillRect(Math.round(spot.x - 10), Math.round(by), 2, 2);
    }
  }

  // P2 Ambient: Wind-swaying foreground fern foliage framing bottom-left & bottom-right corners
  const foliage = getSpriteSource('vfx_camp_foliage');
  const swayL = Math.sin(state.timeSec * 1.4) * 0.04;
  ctx.save();
  ctx.translate(46, 966);
  ctx.rotate(swayL);
  ctx.drawImage(foliage, -90, -145, 180, 160);
  ctx.restore();

  const swayR = Math.sin(state.timeSec * 1.4 + 1.2) * 0.04;
  ctx.save();
  ctx.translate(494, 966);
  ctx.scale(-1, 1);
  ctx.rotate(swayR);
  ctx.drawImage(foliage, -85, -135, 170, 150);
  ctx.restore();

  // 3. Foreground drifting forest fireflies / sunlit pollen motes
  for (let i = 0; i < 12; i += 1) {
    const fx = ((i * 49 + state.timeSec * (8 + (i % 3) * 3)) % (LOGICAL_WIDTH - 20)) + 10;
    const fy = 260 + Math.sin(state.timeSec * 1.1 + i * 1.8) * 60 + (i % 5) * 90;
    const alpha = 0.25 + 0.45 * Math.sin(state.timeSec * 2.8 + i * 1.5);
    ctx.fillStyle = `rgba(255, 240, 165, ${Math.max(0, alpha).toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(fx, fy, i % 3 === 0 ? 2.4 : 1.6, 0, Math.PI * 2);
    ctx.fill();
  }
}

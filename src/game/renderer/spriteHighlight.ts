const outlineCache = new Map<string, HTMLCanvasElement>();
const tintCache = new Map<string, HTMLCanvasElement>();

/**
 * Generates and caches a crisp outline silhouette around any separated sprite.
 * Allows tapping / hinting interactive Camp entry props and tank fish cleanly.
 */
export function getSpriteOutlineCanvas(
  key: string,
  source: HTMLCanvasElement | HTMLImageElement,
  outlineColor = '#ffe58f',
  thickness = 3,
): HTMLCanvasElement {
  const w = source instanceof HTMLImageElement ? source.naturalWidth : source.width;
  const h = source instanceof HTMLImageElement ? source.naturalHeight : source.height;
  const cacheKey = `${key}_${w}x${h}_${outlineColor}_${thickness}`;
  const cached = outlineCache.get(cacheKey);
  if (cached) return cached;

  const pad = thickness;
  const out = document.createElement('canvas');
  out.width = w + pad * 2;
  out.height = h + pad * 2;
  const ctx = out.getContext('2d');
  if (!ctx || w === 0 || h === 0) {
    return out;
  }

  // Create solid color silhouette
  const tint = document.createElement('canvas');
  tint.width = w;
  tint.height = h;
  const tCtx = tint.getContext('2d');
  if (!tCtx) return out;
  tCtx.drawImage(source, 0, 0);
  tCtx.globalCompositeOperation = 'source-in';
  tCtx.fillStyle = outlineColor;
  tCtx.fillRect(0, 0, w, h);

  // Stamp ring offsets around center
  for (let dy = -pad; dy <= pad; dy += 1) {
    for (let dx = -pad; dx <= pad; dx += 1) {
      if (dx === 0 && dy === 0) continue;
      if (dx * dx + dy * dy <= pad * pad + 1) {
        ctx.drawImage(tint, pad + dx, pad + dy);
      }
    }
  }

  // Erase interior so only clean outer ring remains
  ctx.globalCompositeOperation = 'destination-out';
  ctx.drawImage(source, pad, pad);
  ctx.globalCompositeOperation = 'source-over';

  outlineCache.set(cacheKey, out);
  return out;
}

/**
 * Produces a depth-tinted copy of a transparent sprite using offscreen source-atop
 * compositing so tinting NEVER creates a colored rectangle box over transparent pixels.
 */
export function getTintedSpriteCanvas(
  key: string,
  source: HTMLCanvasElement | HTMLImageElement,
  tintColor: string,
  alpha: number,
): HTMLCanvasElement {
  const w = source instanceof HTMLImageElement ? source.naturalWidth : source.width;
  const h = source instanceof HTMLImageElement ? source.naturalHeight : source.height;
  const bucket = Math.round(alpha * 20) / 20;
  const cacheKey = `${key}_${w}x${h}_${tintColor}_${bucket}`;
  const cached = tintCache.get(cacheKey);
  if (cached) return cached;

  const out = document.createElement('canvas');
  out.width = Math.max(1, w);
  out.height = Math.max(1, h);
  const ctx = out.getContext('2d');
  if (!ctx || w === 0 || h === 0) return out;

  ctx.drawImage(source, 0, 0);
  if (bucket > 0.01) {
    ctx.globalCompositeOperation = 'source-atop';
    ctx.fillStyle = tintColor;
    ctx.globalAlpha = bucket;
    ctx.fillRect(0, 0, w, h);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }

  tintCache.set(cacheKey, out);
  return out;
}

export function clearSpriteOutlineCache(): void {
  outlineCache.clear();
  tintCache.clear();
}

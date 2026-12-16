const outlineCache = new Map<string, HTMLCanvasElement>();

/**
 * Generates and caches a crisp 1px pixel-art highlight outline around any separated sprite.
 * Allows tapping / hinting interactive Camp entry props and tank fish cleanly.
 */
export function getSpriteOutlineCanvas(
  key: string,
  source: HTMLCanvasElement | HTMLImageElement,
  outlineColor = '#ffe58f',
): HTMLCanvasElement {
  const cacheKey = `${key}_${outlineColor}`;
  const cached = outlineCache.get(cacheKey);
  if (cached) return cached;

  const w = source instanceof HTMLImageElement ? source.naturalWidth : source.width;
  const h = source instanceof HTMLImageElement ? source.naturalHeight : source.height;

  const out = document.createElement('canvas');
  out.width = w + 2;
  out.height = h + 2;
  const ctx = out.getContext('2d');
  if (!ctx || w === 0 || h === 0) {
    return out;
  }
  ctx.imageSmoothingEnabled = false;

  // Create tinted silhouette first
  const tint = document.createElement('canvas');
  tint.width = w;
  tint.height = h;
  const tCtx = tint.getContext('2d');
  if (!tCtx) return out;
  tCtx.imageSmoothingEnabled = false;
  tCtx.drawImage(source, 0, 0);
  tCtx.globalCompositeOperation = 'source-in';
  tCtx.fillStyle = outlineColor;
  tCtx.fillRect(0, 0, w, h);

  // Stamp 4-connected 1px cardinal neighbors + diagonals for crisp pixel outline
  const offsets: Array<[number, number]> = [
    [0, 1],
    [2, 1],
    [1, 0],
    [1, 2],
    [0, 0],
    [2, 0],
    [0, 2],
    [2, 2],
  ];
  for (const [ox, oy] of offsets) {
    ctx.drawImage(tint, ox, oy);
  }

  // Erase interior so only crisp 1px outer ring remains (prevents double blending)
  ctx.globalCompositeOperation = 'destination-out';
  ctx.drawImage(source, 1, 1);
  ctx.globalCompositeOperation = 'source-over';

  outlineCache.set(cacheKey, out);
  return out;
}

export function clearSpriteOutlineCache(): void {
  outlineCache.clear();
}

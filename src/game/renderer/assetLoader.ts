import { ASSET_MANIFEST } from '@/data/assetManifest';
import { getProceduralSprite } from '@/game/renderer/proceduralSprites';

const loadedImages = new Map<string, HTMLImageElement>();
let preloadStarted = false;

export function preloadManifestAssets(): void {
  if (preloadStarted) return;
  preloadStarted = true;

  for (const item of ASSET_MANIFEST) {
    if (!item.generated) continue;
    const img = new Image();
    img.onload = () => {
      if (img.naturalWidth > 0) {
        loadedImages.set(item.key, img);
      }
    };
    img.onerror = () => {
      // Procedural pixel-art fallback handles rendering cleanly
    };
    img.src = item.path;
  }
}

export function getSpriteSource(key: string): HTMLImageElement | HTMLCanvasElement {
  const img = loadedImages.get(key);
  if (img && img.complete && img.naturalWidth > 0) {
    return img;
  }
  return getProceduralSprite(key);
}

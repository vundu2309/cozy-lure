import { getSpeciesById } from '@/data/fishSpecies';
import { LOGICAL_HEIGHT, LOGICAL_WIDTH } from '@/game/renderer/perspective';

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  return [c, ctx];
}

function px(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string): void {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

function createCampBgBase(): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(LOGICAL_WIDTH, LOGICAL_HEIGHT);
  ctx.scale(LOGICAL_WIDTH / 180, LOGICAL_HEIGHT / 320);

  // Sky gradient bands (far sky)
  const skyBands = ['#73b8b5', '#88c7bc', '#a6d6c3', '#c8e5c9', '#e5efd3'];
  skyBands.forEach((col, i) => px(ctx, 0, i * 18, LOGICAL_WIDTH, 18, col));

  // Distant misty mountain hills (small, desaturated)
  px(ctx, 0, 74, 180, 34, '#6a9b8e');
  for (let x = 0; x < 180; x += 6) {
    const peak = Math.round(Math.sin(x * 0.05) * 8 + Math.cos(x * 0.11) * 4);
    px(ctx, x, 66 + peak, 6, 20, '#6a9b8e');
  }

  // Far pine/tropical forest tree line (small trees)
  for (let x = 2; x < 180; x += 9) {
    const h = 16 + ((x * 7) % 12);
    px(ctx, x, 92 - h, 7, h, '#467363');
    px(ctx, x + 2, 88 - h, 3, 5, '#598772');
  }

  // Midground denser forest trees (medium scale)
  const midTrees = [8, 28, 52, 126, 152, 168];
  for (const tx of midTrees) {
    px(ctx, tx + 4, 108, 4, 28, '#4a3525');
    px(ctx, tx - 4, 80, 20, 20, '#2e5945');
    px(ctx, tx - 1, 70, 14, 14, '#3a6e52');
    px(ctx, tx + 2, 64, 8, 8, '#4e8762');
  }

  // Distant edge of lake peeking on the right-mid
  px(ctx, 114, 122, 66, 20, '#3a8482');
  px(ctx, 122, 126, 36, 2, '#7ec9c4');

  // Grassy clearing ground (with subtle perspective bands: darker near, lighter far)
  px(ctx, 0, 136, 180, 44, '#5a8a4b');
  px(ctx, 0, 180, 180, 56, '#4c783f');
  px(ctx, 0, 236, 180, 84, '#3b6133');

  // Cozy dirt clearing path
  px(ctx, 36, 188, 108, 72, '#8b6848');
  px(ctx, 44, 194, 92, 58, '#9e7854');
  px(ctx, 56, 202, 68, 42, '#ab845f');

  // Cozy Tent in midground-left (intentionally empty clearing around it for separated props!)
  px(ctx, 20, 118, 66, 48, '#284534'); // tent shadow behind
  // Tent body
  for (let row = 0; row < 38; row += 1) {
    const half = Math.round(4 + row * 0.72);
    px(ctx, 52 - half, 122 + row, half * 2, 1, row % 2 === 0 ? '#d98c45' : '#cf823c');
  }
  // Tent entrance flap
  for (let row = 10; row < 38; row += 1) {
    const half = Math.round((row - 10) * 0.42);
    px(ctx, 52 - half, 122 + row, half * 2, 1, '#3b2c26');
  }
  // Tent warm lantern pixel inside
  px(ctx, 50, 144, 4, 6, '#ffd166');
  px(ctx, 51, 145, 2, 3, '#fff5cc');

  // Foreground framing leaves (large scale on bottom corners for clear depth)
  px(ctx, 0, 286, 28, 34, '#243d25');
  px(ctx, 4, 278, 16, 14, '#2f522f');
  px(ctx, 154, 288, 26, 32, '#243d25');
  px(ctx, 160, 280, 16, 12, '#2f522f');

  return c;
}

function createMap1LakeBg(): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(LOGICAL_WIDTH, LOGICAL_HEIGHT);
  ctx.scale(LOGICAL_WIDTH / 180, LOGICAL_HEIGHT / 320);

  // Sky
  const sky = ['#6eb8ba', '#89cbc4', '#b0dcc7', '#d8edd2'];
  sky.forEach((col, i) => px(ctx, 0, i * 22, LOGICAL_WIDTH, 22, col));

  // Soft sunlit clouds
  px(ctx, 26, 20, 28, 7, '#f2f7ec');
  px(ctx, 32, 16, 16, 5, '#ffffff');
  px(ctx, 120, 28, 32, 7, '#f2f7ec');

  // Far misty mountains (very small at horizon)
  for (let x = 0; x < 180; x += 4) {
    const h = Math.round(8 + Math.sin(x * 0.04) * 6 + Math.cos(x * 0.09) * 3);
    px(ctx, x, 86 - h, 4, h + 18, '#629489');
  }

  // Far shoreline jungle canopy (small trees along horizon y=86..104)
  for (let x = 0; x < 180; x += 7) {
    const th = 8 + ((x * 5) % 9);
    px(ctx, x, 104 - th, 7, th, '#2f5946');
    px(ctx, x + 1, 102 - th, 4, 3, '#417357');
  }

  // Water perspective plane (y = 104..266): lighter misty teal far -> deep rich emerald near
  for (let y = 104; y < 266; y += 1) {
    const nearT = (y - 104) / (266 - 104);
    const r = Math.round(78 - nearT * 52);
    const g = Math.round(145 - nearT * 54);
    const b = Math.round(138 - nearT * 52);
    px(ctx, 0, y, LOGICAL_WIDTH, 1, `rgb(${r},${g},${b})`);
  }

  // Left/right distant tree reflections
  px(ctx, 0, 104, 24, 48, 'rgba(30,65,52,0.35)');
  px(ctx, 156, 104, 24, 52, 'rgba(30,65,52,0.35)');

  // Near shore mud/grass bank (large foreground)
  px(ctx, 0, 266, 180, 54, '#3d5e31');
  px(ctx, 0, 266, 180, 6, '#6e583b');

  // Foreground lily pads & reeds (larger near shore)
  px(ctx, 12, 232, 16, 6, '#4c8044');
  px(ctx, 148, 224, 18, 6, '#4c8044');
  // Tall foreground reeds left & right
  px(ctx, 6, 242, 3, 76, '#2b4d2b');
  px(ctx, 13, 250, 3, 70, '#366134');
  px(ctx, 166, 246, 3, 74, '#2b4d2b');
  px(ctx, 172, 254, 3, 66, '#366134');

  return c;
}

function createTankBg(): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(LOGICAL_WIDTH, LOGICAL_HEIGHT);
  ctx.scale(LOGICAL_WIDTH / 180, LOGICAL_HEIGHT / 320);

  // Cozy wooden room frame around glass tank
  px(ctx, 0, 0, 180, 320, '#3a2920');
  px(ctx, 8, 44, 164, 238, '#173d47'); // glass interior

  // Water vertical depth gradient
  for (let y = 50; y < 276; y += 1) {
    const t = (y - 50) / 226;
    const r = Math.round(38 - t * 20);
    const g = Math.round(115 - t * 50);
    const b = Math.round(126 - t * 48);
    px(ctx, 10, y, 160, 1, `rgb(${r},${g},${b})`);
  }

  // Sunbeams from top
  ctx.fillStyle = 'rgba(180, 240, 235, 0.12)';
  ctx.beginPath();
  ctx.moveTo(30, 50);
  ctx.lineTo(70, 50);
  ctx.lineTo(100, 274);
  ctx.lineTo(44, 274);
  ctx.closePath();
  ctx.fill();

  // Sand bed with depth (far lighter/smaller pebbles -> near warmer/larger pebbles)
  px(ctx, 10, 246, 160, 30, '#a68d65');
  px(ctx, 10, 258, 160, 18, '#bfa57a');
  px(ctx, 32, 252, 8, 4, '#6d6b66');
  px(ctx, 126, 260, 14, 7, '#5c5b57');

  // Glass highlight border
  ctx.strokeStyle = '#8ad4d9';
  ctx.lineWidth = 2;
  ctx.strokeRect(9, 45, 162, 236);

  return c;
}

function createPropCampfire(): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(48, 48);
  // Stone ring
  const stones: Array<[number, number, number, number, string]> = [
    [10, 34, 6, 5, '#6d7378'],
    [17, 36, 7, 5, '#83898f'],
    [25, 36, 7, 5, '#6d7378'],
    [32, 33, 6, 5, '#595e63'],
    [12, 29, 6, 5, '#595e63'],
    [30, 29, 6, 5, '#6d7378'],
  ];
  for (const [x, y, w, h, col] of stones) px(ctx, x, y, w, h, col);
  // Crossed logs
  px(ctx, 15, 28, 18, 5, '#5e3c24');
  px(ctx, 18, 25, 12, 5, '#754c2e');
  // Base embers
  px(ctx, 18, 28, 12, 4, '#d94e28');
  px(ctx, 20, 26, 8, 4, '#f28729');
  px(ctx, 22, 22, 4, 6, '#ffd166');
  return c;
}

function createPropBackpack(): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(48, 48);
  // Fishing rod leaning out of backpack
  px(ctx, 32, 4, 2, 34, '#7a5230');
  px(ctx, 33, 4, 1, 20, '#b08354');
  px(ctx, 30, 28, 4, 4, '#d9c589'); // reel
  // Main olive-brown canvas backpack
  px(ctx, 12, 16, 20, 24, '#4c6b42');
  px(ctx, 14, 13, 16, 6, '#628554'); // top flap
  px(ctx, 14, 25, 16, 12, '#3d5735'); // front pocket
  // Straps & brass buckles
  px(ctx, 16, 15, 2, 14, '#7d4e2d');
  px(ctx, 26, 15, 2, 14, '#7d4e2d');
  px(ctx, 16, 22, 2, 2, '#f2c14e');
  px(ctx, 26, 22, 2, 2, '#f2c14e');
  // Lure box peeking on side
  px(ctx, 9, 28, 5, 10, '#c77e3c');
  return c;
}

function createPropTank(): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(48, 48);
  // Wooden stand legs
  px(ctx, 8, 32, 32, 4, '#734b2c');
  px(ctx, 10, 36, 4, 9, '#593921');
  px(ctx, 34, 36, 4, 9, '#593921');
  // Glass tank frame
  px(ctx, 7, 11, 34, 22, '#7bc7cf');
  px(ctx, 9, 14, 30, 17, '#226b75');
  // Water & sand inside
  px(ctx, 9, 27, 30, 4, '#bfa478');
  px(ctx, 13, 21, 3, 6, '#3d8f5c');
  px(ctx, 31, 19, 3, 8, '#3d8f5c');
  // Highlight streak on glass
  px(ctx, 11, 15, 2, 8, '#b5eff2');
  px(ctx, 14, 15, 1, 5, '#b5eff2');
  return c;
}

function createPropMapSign(): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(48, 48);
  // Wooden post
  px(ctx, 22, 10, 5, 34, '#6b4528');
  // Arrow signpost pointing right toward lake
  px(ctx, 10, 13, 26, 11, '#a87444');
  px(ctx, 36, 15, 4, 7, '#a87444');
  px(ctx, 40, 17, 2, 3, '#a87444');
  // Map parchment pinned on post
  px(ctx, 13, 15, 14, 7, '#efe2bc');
  px(ctx, 15, 17, 4, 3, '#4c968e');
  px(ctx, 20, 18, 5, 1, '#bf4f45');
  px(ctx, 19, 17, 2, 2, '#bf4f45');
  return c;
}

function createRodFpv(): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(64, 96);
  // Cork grip at bottom right
  px(ctx, 30, 74, 8, 22, '#c79c63');
  px(ctx, 32, 66, 6, 9, '#323842'); // reel seat
  px(ctx, 26, 68, 6, 8, '#9aa3ab'); // spinning reel
  // Tapered graphite rod shaft angling toward top-center
  for (let i = 0; i < 66; i += 1) {
    const t = i / 66;
    const x = Math.round(34 - t * 14);
    const y = Math.round(66 - i);
    const w = t < 0.4 ? 3 : t < 0.78 ? 2 : 1;
    px(ctx, x, y, w, 2, '#2d3b38');
    if (i % 15 === 0) {
      px(ctx, x - 1, y, 2, 2, '#d9c589'); // rod guides
    }
  }
  return c;
}

function createFishSprite(speciesId: string): HTMLCanvasElement {
  const sp = getSpeciesById(speciesId);
  const body = sp?.bodyColor ?? '#547347';
  const stripe = sp?.stripeColor ?? '#2e4527';
  const belly = sp?.bellyColor ?? '#dce3c8';
  const isLong = speciesId.includes('snakehead') || speciesId === 'barramundi';

  const w = isLong ? 64 : 48;
  const h = isLong ? 32 : 24;
  const [c, ctx] = makeCanvas(w, h);

  const cx = Math.floor(w * 0.5);
  const cy = Math.floor(h * 0.5);
  const bodyLen = isLong ? 38 : 26;
  const bodyH = isLong ? 12 : 11;

  // Tail fin
  px(ctx, cx - bodyLen / 2 - 7, cy - 5, 7, 10, stripe);
  px(ctx, cx - bodyLen / 2 - 9, cy - 6, 3, 4, body);
  px(ctx, cx - bodyLen / 2 - 9, cy + 2, 3, 4, body);

  // Dorsal & pectoral fins
  px(ctx, cx - 6, cy - bodyH / 2 - 3, isLong ? 18 : 10, 3, stripe);
  px(ctx, cx + 2, cy + 2, 5, 3, belly);

  // Body & belly
  px(ctx, cx - bodyLen / 2, cy - bodyH / 2, bodyLen, bodyH, body);
  px(ctx, cx - bodyLen / 2 + 2, cy + 1, bodyLen - 4, Math.floor(bodyH / 2), belly);

  // Stripes / markings
  for (let sx = -bodyLen / 2 + 5; sx < bodyLen / 2 - 6; sx += 6) {
    px(ctx, cx + sx, cy - bodyH / 2 + 1, 3, Math.floor(bodyH * 0.65), stripe);
  }
  if (speciesId === 'peacock_bass') {
    // Signature ocellus eyespot near tail
    px(ctx, cx - bodyLen / 2 + 3, cy - 2, 4, 4, '#f5d742');
    px(ctx, cx - bodyLen / 2 + 4, cy - 1, 2, 2, '#141414');
  }

  // Eye
  px(ctx, cx + bodyLen / 2 - 6, cy - 3, 3, 3, '#ffffff');
  px(ctx, cx + bodyLen / 2 - 5, cy - 2, 2, 2, '#141414');

  return c;
}

const proceduralCache = new Map<string, HTMLCanvasElement>();

export function getProceduralSprite(key: string): HTMLCanvasElement {
  const existing = proceduralCache.get(key);
  if (existing) return existing;

  let canvas: HTMLCanvasElement;
  switch (key) {
    case 'camp_bg_base':
      canvas = createCampBgBase();
      break;
    case 'map1_forest_lake_bg':
      canvas = createMap1LakeBg();
      break;
    case 'tank_bg':
      canvas = createTankBg();
      break;
    case 'prop_campfire':
      canvas = createPropCampfire();
      break;
    case 'prop_backpack':
      canvas = createPropBackpack();
      break;
    case 'prop_tank':
      canvas = createPropTank();
      break;
    case 'prop_map_sign':
      canvas = createPropMapSign();
      break;
    case 'rod_fpv':
      canvas = createRodFpv();
      break;
    default: {
      if (key.startsWith('fish_')) {
        canvas = createFishSprite(key.replace('fish_', ''));
      } else {
        const [fallback] = makeCanvas(24, 24);
        canvas = fallback;
      }
    }
  }

  proceduralCache.set(key, canvas);
  return canvas;
}

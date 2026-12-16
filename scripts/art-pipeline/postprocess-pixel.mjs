import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const root = process.cwd();
const promptsPath = path.join(root, 'scripts/art-pipeline/prompts.json');
const rawDir = path.join(root, 'raw-assets');

function isChromaMagenta(r, g, b) {
  // Pure magenta and near-magenta fringe around Gemini sprites
  const magentaScore = (r + b) * 0.5 - g;
  return (r > 155 && b > 145 && g < 115 && Math.abs(r - b) < 80 && magentaScore > 75);
}

async function processAsset(asset) {
  const rawPng = path.join(rawDir, `${asset.key}.png`);
  const rawWebp = path.join(rawDir, `${asset.key}.webp`);
  const rawJpg = path.join(rawDir, `${asset.key}.jpg`);
  const inputPath = [rawPng, rawWebp, rawJpg].find((p) => fs.existsSync(p));

  if (!inputPath) {
    return { key: asset.key, status: 'skipped (no raw file)' };
  }

  const outAbs = path.join(root, asset.outputPath);
  fs.mkdirSync(path.dirname(outAbs), { recursive: true });

  if (!asset.chromaKey) {
    // Slightly crop bottom 2% to avoid Gemini corner sparkle watermark while preserving 9:16 framing
    const meta = await sharp(inputPath).metadata();
    const cropW = Math.round((meta.width ?? 1080) * 0.98);
    const cropH = Math.round((meta.height ?? 1920) * 0.97);
    await sharp(inputPath)
      .extract({ left: 0, top: 0, width: cropW, height: cropH })
      .resize(asset.width, asset.height, { kernel: sharp.kernel.nearest, fit: 'cover' })
      .png()
      .toFile(outAbs);
    return { key: asset.key, status: 'processed (background)' };
  }

  // Remove chroma key & bottom-right Gemini sparkle corner, then trim & nearest-neighbor resize
  const { data, info } = await sharp(inputPath)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const rgba = Buffer.from(data);
  const sparkleStartX = Math.floor(info.width * 0.86);
  const sparkleStartY = Math.floor(info.height * 0.86);

  for (let y = 0; y < info.height; y += 1) {
    for (let x = 0; x < info.width; x += 1) {
      const i = (y * info.width + x) * 4;
      if (x >= sparkleStartX && y >= sparkleStartY) {
        rgba[i + 3] = 0;
        continue;
      }
      const r = rgba[i];
      const g = rgba[i + 1];
      const b = rgba[i + 2];
      if (isChromaMagenta(r, g, b)) {
        rgba[i + 3] = 0;
      }
    }
  }

  // Gentle 1px defringe pass: remove isolated semi-magenta border pixels adjacent to transparent pixels
  const copyAlpha = new Uint8Array(info.width * info.height);
  for (let p = 0; p < copyAlpha.length; p += 1) {
    copyAlpha[p] = rgba[p * 4 + 3];
  }
  for (let y = 1; y < info.height - 1; y += 1) {
    for (let x = 1; x < info.width - 1; x += 1) {
      const idx = y * info.width + x;
      if (copyAlpha[idx] === 0) continue;
      const touchesTrans =
        copyAlpha[idx - 1] === 0 ||
        copyAlpha[idx + 1] === 0 ||
        copyAlpha[idx - info.width] === 0 ||
        copyAlpha[idx + info.width] === 0;
      if (touchesTrans) {
        const i = idx * 4;
        const r = rgba[i];
        const g = rgba[i + 1];
        const b = rgba[i + 2];
        if ((r + b) * 0.5 - g > 38) {
          rgba[i + 3] = 0;
        }
      }
    }
  }

  // Note: resize first to pixel grid with nearest OR trim then resize.
  // Downsampling crisp pixel-art first via nearest to ~2x target or trim->nearest preserves crisp silhouettes.
  await sharp(rgba, { raw: { width: info.width, height: info.height, channels: 4 } })
    .trim()
    .resize(asset.width, asset.height, {
      kernel: sharp.kernel.nearest,
      fit: 'contain',
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    })
    .png()
    .toFile(outAbs);

  return { key: asset.key, status: 'processed (chroma-keyed sprite)' };
}

async function main() {
  const config = JSON.parse(fs.readFileSync(promptsPath, 'utf8'));
  const results = [];
  const generatedKeys = new Set();
  for (const asset of config.assets) {
    const res = await processAsset(asset);
    results.push(res);
    if (res.status.startsWith('processed')) {
      generatedKeys.add(asset.key);
    }
  }

  if (generatedKeys.size > 0) {
    const manifestPath = path.join(root, 'src/data/assetManifest.ts');
    let manifestSrc = fs.readFileSync(manifestPath, 'utf8');
    for (const key of generatedKeys) {
      const re = new RegExp(`(key:\\s*'${key}'[^}]*generated:\\s*)false`);
      manifestSrc = manifestSrc.replace(re, '$1true');
    }
    fs.writeFileSync(manifestPath, manifestSrc, 'utf8');
  }

  console.log(JSON.stringify(results, null, 2));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

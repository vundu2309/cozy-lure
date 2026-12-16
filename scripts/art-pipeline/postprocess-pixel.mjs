import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const root = process.cwd();
const promptsPath = path.join(root, 'scripts/art-pipeline/prompts.json');
const rawDir = path.join(root, 'raw-assets');

function isChromaMagenta(r, g, b) {
  const magentaScore = (r + b) * 0.5 - g;
  return r > 150 && b > 140 && g < 120 && Math.abs(r - b) < 85 && magentaScore > 70;
}

function defringePass(rgba, width, height) {
  const alphaSnapshot = new Uint8Array(width * height);
  for (let p = 0; p < alphaSnapshot.length; p += 1) {
    alphaSnapshot[p] = rgba[p * 4 + 3];
  }
  for (let y = 1; y < height - 1; y += 1) {
    for (let x = 1; x < width - 1; x += 1) {
      const idx = y * width + x;
      if (alphaSnapshot[idx] === 0) continue;
      const touchesTrans =
        alphaSnapshot[idx - 1] === 0 ||
        alphaSnapshot[idx + 1] === 0 ||
        alphaSnapshot[idx - width] === 0 ||
        alphaSnapshot[idx + width] === 0;
      if (!touchesTrans) continue;

      const i = idx * 4;
      const r = rgba[i];
      const g = rgba[i + 1];
      const b = rgba[i + 2];
      const magentaExcess = (r + b) * 0.5 - g;
      if (magentaExcess > 30) {
        rgba[i + 3] = 0;
      } else if (magentaExcess > 12) {
        // Neutralize pink color bleed on edge pixel without erasing dark outline
        rgba[i] = Math.min(r, g + 10);
        rgba[i + 2] = Math.min(b, g + 10);
      }
    }
  }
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
    // Crop bottom-right 3% margin cleanly to exclude Gemini corner sparkle, then lanczos3 resize
    const meta = await sharp(inputPath).metadata();
    const cropW = Math.round((meta.width ?? 1080) * 0.985);
    const cropH = Math.round((meta.height ?? 1920) * 0.97);
    await sharp(inputPath)
      .extract({ left: 0, top: 0, width: cropW, height: cropH })
      .resize(asset.width, asset.height, { kernel: sharp.kernel.lanczos3, fit: 'cover' })
      .png()
      .toFile(outAbs);
    return { key: asset.key, status: 'processed (background lanczos3)' };
  }

  const { data, info } = await sharp(inputPath)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const rgba = Buffer.from(data);
  const sparkleStartX = Math.floor(info.width * 0.915);
  const sparkleStartY = Math.floor(info.height * 0.92);

  for (let y = 0; y < info.height; y += 1) {
    for (let x = 0; x < info.width; x += 1) {
      const i = (y * info.width + x) * 4;
      const r = rgba[i];
      const g = rgba[i + 1];
      const b = rgba[i + 2];
      // Remove isolated pale Gemini corner sparkle when it sits in magenta background (never punch holes in opaque sleeves)
      if (asset.key !== 'rod_fpv' && x >= sparkleStartX && y >= sparkleStartY && r > 190 && b > 190 && g > 130) {
        rgba[i + 3] = 0;
        continue;
      }
      if (isChromaMagenta(r, g, b)) {
        rgba[i + 3] = 0;
      }
    }
  }

  // Two defringe passes remove soft JPEG/WebP magenta edge bleeding cleanly
  defringePass(rgba, info.width, info.height);
  defringePass(rgba, info.width, info.height);

  await sharp(rgba, { raw: { width: info.width, height: info.height, channels: 4 } })
    .trim()
    .resize(asset.width, asset.height, {
      kernel: sharp.kernel.lanczos3,
      fit: 'contain',
      position: asset.key === 'rod_fpv' ? 'south' : 'centre',
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    })
    .png()
    .toFile(outAbs);

  return { key: asset.key, status: 'processed (chroma-keyed lanczos3)' };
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

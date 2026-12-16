import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const root = process.cwd();
const promptsPath = path.join(root, 'scripts/art-pipeline/prompts.json');
const rawDir = path.join(root, 'raw-assets');

function isChromaMagenta(r, g, b) {
  // Generous tolerance for Gemini-generated magenta backgrounds (#FF00FF)
  return r > 185 && g < 95 && b > 175 && Math.abs(r - b) < 70;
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
    await sharp(inputPath)
      .resize(asset.width, asset.height, { kernel: sharp.kernel.nearest, fit: 'cover' })
      .png()
      .toFile(outAbs);
    return { key: asset.key, status: 'processed (background)' };
  }

  // First resize with nearest/contain or read raw pixels to remove chroma key cleanly
  const { data, info } = await sharp(inputPath)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const rgba = Buffer.from(data);
  for (let i = 0; i < rgba.length; i += 4) {
    const r = rgba[i];
    const g = rgba[i + 1];
    const b = rgba[i + 2];
    if (isChromaMagenta(r, g, b)) {
      rgba[i + 3] = 0;
    }
  }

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

  // Update generated flags in src/data/assetManifest.ts automatically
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

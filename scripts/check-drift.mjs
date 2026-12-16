import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const errors = [];

function readText(relPath) {
  return fs.readFileSync(path.join(root, relPath), 'utf8');
}

function listFilesRecursive(dirRel, extFilter = ['.ts', '.tsx']) {
  const base = path.join(root, dirRel);
  if (!fs.existsSync(base)) return [];
  const results = [];
  for (const entry of fs.readdirSync(base, { withFileTypes: true })) {
    const rel = path.join(dirRel, entry.name);
    if (entry.isDirectory()) {
      results.push(...listFilesRecursive(rel, extFilter));
    } else if (extFilter.some((ext) => entry.name.endsWith(ext))) {
      results.push(rel);
    }
  }
  return results;
}

// 1. Pure simulation boundary check: no React/DOM/Zustand imports in src/game/simulation/
const simFiles = listFilesRecursive('src/game/simulation', ['.ts']);
if (simFiles.length === 0) {
  errors.push('Missing pure simulation files under src/game/simulation/');
}
for (const file of simFiles) {
  if (file.includes('__tests__') || file.endsWith('.test.ts')) continue;
  const content = readText(file);
  if (/from\s+['"](react|react-dom|zustand)['"]/.test(content)) {
    errors.push(`Boundary violation: ${file} must not import React or Zustand.`);
  }
  if (/\b(window|document)\./.test(content)) {
    errors.push(`Boundary violation: ${file} must not reference window or document.`);
  }
}

// 2. Real fish catalog invariants
const mapsSource = readText('src/data/maps.ts');
const mapIds = new Set([...mapsSource.matchAll(/id:\s*['"]([a-z0-9_]+)['"]/g)].map((m) => m[1]));
if (mapIds.size === 0) {
  errors.push('src/data/maps.ts must define at least one map id.');
}

const fishSource = readText('src/data/fishSpecies.ts');
const scientificMatches = [...fishSource.matchAll(/scientificName:\s*['"]([^'"]+)['"]/g)].map((m) => m[1]);
if (scientificMatches.length < 7) {
  errors.push(`Expected at least 7 real fish species in src/data/fishSpecies.ts, found ${scientificMatches.length}.`);
}
for (const sci of scientificMatches) {
  if (!/^[A-Z][a-z]+\s+[a-z]+$/.test(sci)) {
    errors.push(`Invalid Latin binomial scientificName "${sci}" in src/data/fishSpecies.ts.`);
  }
}
const fishMapRefs = [...fishSource.matchAll(/mapIds:\s*\[([^\]]+)\]/g)];
for (const ref of fishMapRefs) {
  const ids = [...ref[1].matchAll(/['"]([a-z0-9_]+)['"]/g)].map((m) => m[1]);
  if (ids.length === 0) {
    errors.push('Fish species found with empty mapIds.');
  }
  for (const id of ids) {
    if (!mapIds.has(id)) {
      errors.push(`Fish species references unknown mapId "${id}".`);
    }
  }
}
const speedRefs = [...fishSource.matchAll(/preferredSpeeds:\s*\[([^\]]*)\]/g)];
for (const ref of speedRefs) {
  if (!ref[1].trim()) {
    errors.push('Fish species found with empty preferredSpeeds.');
  }
}

// 3. Separated Camp entry props & hitbox check
const hotspotSource = readText('src/data/campHotspots.ts');
const spriteKeys = [...hotspotSource.matchAll(/spriteKey:\s*['"]([^'"]+)['"]/g)].map((m) => m[1]);
const requiredProps = ['prop_campfire', 'prop_backpack', 'prop_tank', 'prop_map_sign'];
for (const req of requiredProps) {
  if (!spriteKeys.includes(req)) {
    errors.push(`Camp hotspots missing separated entry sprite "${req}" in src/data/campHotspots.ts.`);
  }
}
const widths = [...hotspotSource.matchAll(/width:\s*(\d+)/g)].map((m) => Number(m[1]));
const heights = [...hotspotSource.matchAll(/height:\s*(\d+)/g)].map((m) => Number(m[1]));
if (widths.some((w) => w < 48) || heights.some((h) => h < 48) || widths.length < 4) {
  errors.push('All Camp hotspot hitboxes must be at least 48x48 logical px at 540x960.');
}

// 4. Hi-Bit resolution & visual regression guards
const perspSource = readText('src/game/renderer/perspective.ts');
const widthMatch = perspSource.match(/LOGICAL_WIDTH\s*=\s*(\d+)/);
if (!widthMatch || Number(widthMatch[1]) < 540) {
  errors.push('LOGICAL_WIDTH in src/game/renderer/perspective.ts must be >= 540 to avoid pixel shattering.');
}

const tankSource = readText('src/game/renderer/tankScene.ts');
if (!tankSource.includes('getTintedSpriteCanvas')) {
  errors.push('tankScene.ts must use getTintedSpriteCanvas for depth tinting instead of bounding-box fillRect.');
}

const uiFiles = listFilesRecursive('src/ui', ['.tsx']);
for (const file of uiFiles) {
  const content = readText(file);
  if (content.includes('linear-gradient(')) {
    errors.push(`Placeholder swatch violation: ${file} must use real PNG sprites instead of linear-gradient boxes.`);
  }
}

// 5. Failure memory check
const failureFiles = listFilesRecursive('docs/failures', ['.md']).filter((f) => !f.endsWith('README.md'));
for (const file of failureFiles) {
  const content = readText(file);
  if (!/^##\s+Detection\b/m.test(content)) {
    errors.push(`Failure memory note ${file} must include a "## Detection" section.`);
  }
}

// 6. Asset manifest check
const manifestSource = readText('src/data/assetManifest.ts');
const assetEntries = [...manifestSource.matchAll(/path:\s*['"]([^'"]+)['"][^}]*generated:\s*(true|false)/g)];
if (assetEntries.length < 28) {
  errors.push(`Expected at least 28 assets in assetManifest.ts, found ${assetEntries.length}.`);
}
for (const [, assetPath, isGen] of assetEntries) {
  const diskPath = path.join(root, 'public', assetPath.replace(/^\//, ''));
  if (isGen === 'true' && !fs.existsSync(diskPath)) {
    errors.push(`Missing generated asset on disk: public/${assetPath}`);
  }
}

if (errors.length > 0) {
  console.error('Drift check failed:');
  for (const err of errors) {
    console.error(` - ${err}`);
  }
  process.exit(1);
}

console.log(`Drift check passed (${simFiles.length} sim files, ${scientificMatches.length} real fish species, ${assetEntries.length} assets, 540x960 Hi-Bit).`);

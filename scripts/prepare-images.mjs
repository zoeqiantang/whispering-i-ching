// Prepare the user-supplied PNG images in assets/ as compressed WebP files.
//
// Usage (from the project root):
//
//   1. Install sharp once, outside the project, so package.json stays unchanged:
//        npm install sharp --prefix "%TEMP%\wic-image-tools" --no-save --no-package-lock
//      (PowerShell: npm install sharp --prefix "$env:TEMP\wic-image-tools" --no-save --no-package-lock)
//      Any other folder works too; point SHARP_DIR at it.
//   2. Run:
//        node scripts/prepare-images.mjs
//      or, with a custom install folder:
//        $env:SHARP_DIR = "D:\tools\sharp-install"; node scripts/prepare-images.mjs
//
// If sharp is installed in the project itself, it is picked up automatically.
//
// The original PNGs are only read, never modified. Outputs:
//   assets/background.webp     native width (no upscaling), <= 400 KB
//   assets/coin-heads.webp     200x200, circular crop, transparent outside the coin and in the hole
//   assets/coin-tails.webp     same as heads, cropped the same way so both coins line up
//   assets/paper-texture.webp  native size, <= 250 KB
//   assets/ink-mountains.webp  1600px wide, white background kept, <= 150 KB

import { createRequire } from 'node:module';
import { statSync } from 'node:fs';
import { writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ASSETS = path.join(ROOT, 'assets');

const COIN_SIZE = 200;
// Pixels whose darkest channel is above this value count as white background.
const WHITE_THRESHOLD = 225;
// Shrink the detected coin radius slightly to cut the anti-aliased white fringe.
const RADIUS_SHRINK = 0.985;
// Make the white square hole transparent so the surface behind the coin shows through.
const HOLE_TRANSPARENT = true;

async function loadSharp() {
  try {
    return (await import('sharp')).default;
  } catch {
    const dir = process.env.SHARP_DIR ?? path.join(os.tmpdir(), 'wic-image-tools');
    const require = createRequire(path.join(dir, 'index.js'));
    try {
      return require('sharp');
    } catch {
      console.error(`sharp not found in the project or in ${dir}. See the install note at the top of this file.`);
      process.exit(1);
    }
  }
}

const sharp = await loadSharp();

/** Encode with decreasing quality until the result fits in maxBytes. */
async function encodeWebpUnder(pipelineFactory, maxBytes, startQuality, extra = {}) {
  for (let q = startQuality; q >= 40; q -= 5) {
    const buf = await pipelineFactory().webp({ quality: q, effort: 6, ...extra }).toBuffer();
    if (buf.length <= maxBytes) return { buf, quality: q };
  }
  throw new Error(`Could not get below ${maxBytes} bytes`);
}

async function writeOutput(name, buf, note) {
  const file = path.join(ASSETS, name);
  await writeFile(file, buf);
  const meta = await sharp(file).metadata();
  console.log(`${name}: ${meta.width}x${meta.height}, ${(statSync(file).size / 1024).toFixed(1)} KB ${note}`);
}

// The coin sources may already have a transparent background, a white one, or both,
// so mostly transparent pixels count as background as well as near-white ones.
function isWhite(data, i) {
  return data[i + 3] < 128 || Math.min(data[i], data[i + 1], data[i + 2]) > WHITE_THRESHOLD;
}

/**
 * Find the coin's bounding circle. A row or column counts as part of the coin
 * when it has more than a few non-white pixels, which ignores isolated specks.
 */
function detectCircle(data, width, height) {
  const rows = new Uint32Array(height);
  const cols = new Uint32Array(width);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (!isWhite(data, (y * width + x) * 4)) {
        rows[y]++;
        cols[x]++;
      }
    }
  }
  const minCount = Math.max(3, Math.round(width * 0.003));
  const first = (arr) => arr.findIndex((c) => c > minCount);
  const last = (arr) => arr.length - 1 - [...arr].reverse().findIndex((c) => c > minCount);
  const top = first(rows), bottom = last(rows), left = first(cols), right = last(cols);
  return {
    cx: (left + right + 1) / 2,
    cy: (top + bottom + 1) / 2,
    r: (right - left + 1 + bottom - top + 1) / 4,
    box: { left, top, right, bottom },
  };
}

/** Flood-fill connected white pixels from the given seeds and return a mask. */
function floodWhite(data, width, height, seeds) {
  const mask = new Uint8Array(width * height);
  const stack = [];
  for (const [x, y] of seeds) {
    const p = y * width + x;
    if (isWhite(data, p * 4) && !mask[p]) { mask[p] = 1; stack.push(p); }
  }
  while (stack.length) {
    const p = stack.pop();
    const x = p % width, y = (p - x) / width;
    const next = [];
    if (x > 0) next.push(p - 1);
    if (x < width - 1) next.push(p + 1);
    if (y > 0) next.push(p - width);
    if (y < height - 1) next.push(p + width);
    for (const n of next) {
      if (!mask[n] && isWhite(data, n * 4)) { mask[n] = 1; stack.push(n); }
    }
  }
  return mask;
}

async function prepareCoin(srcName, outName) {
  const { data: src, info } = await sharp(path.join(ASSETS, srcName))
    .ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const circle = detectCircle(src, info.width, info.height);
  const r = circle.r * RADIUS_SHRINK;
  const side = Math.round(r * 2);
  const left = Math.max(0, Math.round(circle.cx - side / 2));
  const top = Math.max(0, Math.round(circle.cy - side / 2));
  const w = Math.min(side, info.width - left);
  const h = Math.min(side, info.height - top);
  console.log(`${srcName}: ${info.width}x${info.height}, coin box ${JSON.stringify(circle.box)}, ` +
    `centre (${circle.cx.toFixed(1)}, ${circle.cy.toFixed(1)}), radius ${circle.r.toFixed(1)}`);

  const { data } = await sharp(src, { raw: info })
    .extract({ left, top, width: w, height: h }).raw().toBuffer({ resolveWithObject: true });

  // White background reachable from the crop corners, and the white hole reachable from the centre.
  const outside = floodWhite(data, w, h, [[0, 0], [w - 1, 0], [0, h - 1], [w - 1, h - 1]]);
  const hole = HOLE_TRANSPARENT
    ? floodWhite(data, w, h, [[Math.floor(w / 2), Math.floor(h / 2)]])
    : new Uint8Array(w * h);

  const c = side / 2;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const p = y * w + x;
      const d = Math.hypot(x + 0.5 - c, y + 0.5 - c);
      // Anti-aliased circular edge (1px ramp at full resolution).
      let a = Math.min(1, Math.max(0, r - d + 0.5));
      if (outside[p] || hole[p]) a = 0;
      // Never make a pixel more opaque than it is in the source.
      data[p * 4 + 3] = Math.min(data[p * 4 + 3], Math.round(a * 255));
    }
  }

  const buf = await sharp(data, { raw: { width: w, height: h, channels: 4 } })
    .resize(COIN_SIZE, COIN_SIZE, { fit: 'fill', kernel: 'lanczos3' })
    .webp({ quality: 85, alphaQuality: 100, effort: 6 })
    .toBuffer();
  await writeOutput(outName, buf, '(circular crop, alpha)');
}

async function main() {
  // Background: the source is 1672px wide; keep the native width instead of upscaling.
  const bg = await encodeWebpUnder(() => sharp(path.join(ASSETS, 'background.png')), 400 * 1024, 82);
  await writeOutput('background.webp', bg.buf, `(quality ${bg.quality})`);

  await prepareCoin('coin-heads.png', 'coin-heads.webp');
  await prepareCoin('coin-tails.png', 'coin-tails.webp');

  const paper = await encodeWebpUnder(
    () => sharp(path.join(ASSETS, 'paper-texture.png')).resize({ width: 1600, height: 1600, fit: 'inside', withoutEnlargement: true }),
    250 * 1024, 75);
  await writeOutput('paper-texture.webp', paper.buf, `(quality ${paper.quality})`);

  // Ink mountains: flatten onto white so the multiply blend keeps a white base.
  const ink = await encodeWebpUnder(
    () => sharp(path.join(ASSETS, 'ink-mountains.png'))
      .flatten({ background: '#ffffff' })
      .resize({ width: 1600, withoutEnlargement: true }),
    150 * 1024, 80);
  await writeOutput('ink-mountains.webp', ink.buf, `(quality ${ink.quality})`);
}

await main();

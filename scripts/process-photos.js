import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import heicConvert from 'heic-convert';
import sharp from 'sharp';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const RAW_DIR = path.join(ROOT_DIR, 'raw-photos');
const DONE_DIR = path.join(RAW_DIR, 'done');
const OUTPUT_DIR = path.join(ROOT_DIR, 'public', 'images');

const TARGET_WIDTH = 800;
const TARGET_HEIGHT = 1000;

/**
 * Moves a file, falling back to copy + unlink if rename fails across devices.
 * @param {string} src
 * @param {string} dest
 */
async function moveFile(src, dest) {
  try {
    await fs.rename(src, dest);
  } catch (err) {
    if (err.code !== 'EXDEV') throw err;
    await fs.copyFile(src, dest);
    await fs.unlink(src);
  }
}

/**
 * Validates CLI arguments and resolves safe input/output paths.
 * @param {string[]} argv
 */
function parseArgs(argv) {
  const [, , rawInput, rawSlug] = argv;

  if (!rawInput || !rawSlug) {
    throw new Error(
      'Usage: node scripts/process-photos.js <input-filename-in-raw-photos> <output-slug>'
    );
  }

  const inputFilename = path.basename(rawInput);
  if (inputFilename !== rawInput && rawInput.includes('..')) {
    throw new Error(`Invalid input filename: "${rawInput}"`);
  }

  const slug = rawSlug.trim().replace(/\.webp$/i, '');
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
    throw new Error(
      `Invalid output slug "${rawSlug}". Use lowercase letters, numbers, and hyphens (e.g. "daisy-granny-square-tote").`
    );
  }

  return {
    inputFilename,
    slug,
    inputPath: path.join(RAW_DIR, inputFilename),
    donePath: path.join(DONE_DIR, inputFilename),
    outputPath: path.join(OUTPUT_DIR, `${slug}.webp`),
  };
}

/**
 * Loads an image path or decoded buffer (decoding HEIC/HEIF via heic-convert).
 * @param {string} inputPath
 */
async function loadImageSource(inputPath) {
  const ext = path.extname(inputPath).toLowerCase();
  if (ext === '.heic' || ext === '.heif') {
    const rawBuffer = await fs.readFile(inputPath);
    return heicConvert({ buffer: rawBuffer, format: 'PNG' });
  }
  return inputPath;
}

/**
 * Processes a raw product photo into an 800x1000 4:5 warm-boosted WebP image
 * and archives the original into raw-photos/done/.
 */
async function main() {
  const { inputFilename, slug, inputPath, donePath, outputPath } = parseArgs(process.argv);

  await fs.mkdir(DONE_DIR, { recursive: true });
  await fs.mkdir(OUTPUT_DIR, { recursive: true });

  await fs.access(inputPath);
  const imageSource = await loadImageSource(inputPath);

  await sharp(imageSource)
    .rotate()
    .resize(TARGET_WIDTH, TARGET_HEIGHT, {
      fit: 'cover',
      position: 'centre',
    })
    .flatten({ background: '#FAF0EB' })
    .toColorspace('srgb')
    .modulate({
      brightness: 1.05,
      saturation: 1.06,
    })
    .recomb([
      [1.03, 0, 0],
      [0, 1.01, 0],
      [0, 0, 0.96],
    ])
    .webp({ quality: 85 })
    .toFile(outputPath);

  await moveFile(inputPath, donePath);

  console.log(`Processed: raw-photos/${inputFilename} -> public/images/${slug}.webp`);
  console.log(`Archived:  raw-photos/done/${inputFilename}`);
}

main().catch((err) => {
  console.error(`Error: ${err.message}`);
  process.exit(1);
});

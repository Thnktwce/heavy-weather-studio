// Generates WebP siblings for PNG/JPEG files in public/media and the default
// Open Graph image. Originals stay in place: old links keep working.
// Runs before every build; files are regenerated only when the source is newer.
import { readdir, readFile, stat, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const root = path.resolve(import.meta.dirname, '..');
const mediaDir = path.join(root, 'public', 'media');
const ogDir = path.join(root, 'public', 'og');

const newer = async (src, out) => !existsSync(out) || (await stat(src)).mtimeMs > (await stat(out)).mtimeMs;

let made = 0;
for (const name of await readdir(mediaDir)) {
  if (!/\.(png|jpe?g)$/i.test(name)) continue;
  const src = path.join(mediaDir, name);
  const out = src.replace(/\.(png|jpe?g)$/i, '.webp');
  if (!(await newer(src, out))) continue;
  await sharp(src).resize({ width: 1600, withoutEnlargement: true }).webp({ quality: 82 }).toFile(out);
  made++;
}

// The hero plate (design.json → heroImage) also gets narrow variants for srcset.
// Keep the widths in step with VARIANT_WIDTHS in src/lib/media.ts.
const { heroImage, background } = JSON.parse(await readFile(path.join(root, 'src', 'data', 'design.json'), 'utf8'));
const heroSrc = /^\/media\/[^/]+\.(png|jpe?g|webp)$/i.test(heroImage ?? '') ? path.join(root, 'public', heroImage) : null;
// The living plate uses the same engraving without the baked copper line.
const plates = [heroSrc, path.join(root, 'public', 'media', 'polyus-hero-atlas-live.webp')].filter((f) => f && existsSync(f));
for (const plate of plates) {
  for (const width of [480, 800]) {
    const out = plate.replace(/\.(png|jpe?g|webp)$/i, `-${width}.webp`);
    if (!(await newer(plate, out))) continue;
    await sharp(plate).resize({ width, withoutEnlargement: true }).webp({ quality: 80 }).toFile(out);
    made++;
  }
}

await mkdir(ogDir, { recursive: true });
const ogOut = path.join(ogDir, 'default.jpg');
if (heroSrc && existsSync(heroSrc) && (await newer(heroSrc, ogOut))) {
  // Same blend as on the page: the drawing is multiplied onto the paper colour.
  const plate = await sharp(heroSrc).resize(1200, 630, { fit: 'cover', position: 'centre' }).toBuffer();
  await sharp({ create: { width: 1200, height: 630, channels: 3, background: background ?? '#F7F2E8' } })
    .composite([{ input: plate, blend: 'multiply' }])
    .jpeg({ quality: 84 }).toFile(ogOut);
  made++;
}

console.log(`[images] ${made} file(s) generated`);

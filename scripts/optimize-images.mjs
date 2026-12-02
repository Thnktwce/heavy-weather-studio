// Generates WebP siblings for PNG/JPEG files in public/media and the default
// Open Graph image. Originals stay in place: old links keep working.
// Runs before every build; files are regenerated only when the source is newer.
import { readdir, stat, mkdir } from 'node:fs/promises';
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

await mkdir(ogDir, { recursive: true });
const ogSrc = path.join(mediaDir, 'hero.webp');
const ogOut = path.join(ogDir, 'default.jpg');
if (existsSync(ogSrc) && (await newer(ogSrc, ogOut))) {
  await sharp(ogSrc).resize(1200, 630, { fit: 'cover', position: 'attention' }).modulate({ brightness: 0.8 }).jpeg({ quality: 84 }).toFile(ogOut);
  made++;
}

console.log(`[images] ${made} file(s) generated`);

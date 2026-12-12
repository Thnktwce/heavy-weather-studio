import { existsSync } from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const publicDir = path.resolve(process.cwd(), 'public');

/** Only images that live on this site (same origin, known extension). */
export const safeImage = (value: unknown): string | null => {
  if (typeof value !== 'string' || !value.trim()) return null;
  if (!value.startsWith('/') || value.startsWith('//')) return null;
  return /\.(avif|gif|jpe?g|png|webp)$/i.test(value) ? value : null;
};

/** External links must be https. */
export const safeLink = (value: unknown): string | null => {
  if (typeof value !== 'string') return null;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' ? url.href : null;
  } catch {
    return null;
  }
};

export type VideoSource = { type: 'file' | 'embed'; url: string };

/** YouTube (privacy-enhanced), Vimeo, or an MP4/WebM file on this site. */
export const videoSource = (value: unknown): VideoSource | null => {
  if (typeof value !== 'string' || !value.trim()) return null;
  if (value.startsWith('/') && !value.startsWith('//') && /\.(mp4|webm)$/i.test(value)) return { type: 'file', url: value };
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:') return null;
    const host = url.hostname.toLowerCase();
    let id: string | null | undefined = null;
    if (['youtube.com', 'www.youtube.com', 'm.youtube.com', 'youtube-nocookie.com', 'www.youtube-nocookie.com'].includes(host)) {
      id = url.pathname === '/watch' ? url.searchParams.get('v') : url.pathname.match(/^\/(?:embed|shorts|live)\/([\w-]{11})\/?$/)?.[1];
      if (/^[\w-]{11}$/.test(id || '')) return { type: 'embed', url: `https://www.youtube-nocookie.com/embed/${id}` };
    }
    if (host === 'youtu.be' && /^\/[\w-]{11}\/?$/.test(url.pathname)) {
      return { type: 'embed', url: `https://www.youtube-nocookie.com/embed/${url.pathname.split('/')[1]}` };
    }
    if (['vimeo.com', 'www.vimeo.com', 'player.vimeo.com'].includes(host)) {
      id = url.pathname.match(/^\/(?:video\/)?(\d+)\/?$/)?.[1];
      if (id) return { type: 'embed', url: `https://player.vimeo.com/video/${id}` };
    }
  } catch {
    /* unsupported URL */
  }
  return null;
};

/** Widths generated for the hero plate by scripts/optimize-images.mjs: <name>-<width>.webp. */
export const VARIANT_WIDTHS = [480, 800];

export type ImageInfo = { src: string; webp: string | null; variants: { url: string; width: number }[]; width?: number; height?: number };
const cache = new Map<string, Promise<ImageInfo>>();

/** Intrinsic size (prevents layout shift) and the generated WebP sibling, if any. */
export const imageInfo = (src: string): Promise<ImageInfo> => {
  if (!cache.has(src)) {
    cache.set(
      src,
      (async () => {
        const file = path.join(publicDir, decodeURIComponent(src));
        if (!existsSync(file)) return { src, webp: null, variants: [] };
        const webpPath = /\.(png|jpe?g)$/i.test(src) ? src.replace(/\.(png|jpe?g)$/i, '.webp') : null;
        const webp = webpPath && existsSync(path.join(publicDir, webpPath)) ? webpPath : null;
        const base = src.replace(/\.(png|jpe?g|webp)$/i, '');
        const variants = VARIANT_WIDTHS.map((w) => ({ url: `${base}-${w}.webp`, width: w })).filter((v) => existsSync(path.join(publicDir, v.url)));
        try {
          const meta = await sharp(file).metadata();
          return { src, webp, variants, width: meta.width, height: meta.height };
        } catch {
          return { src, webp, variants };
        }
      })(),
    );
  }
  return cache.get(src)!;
};

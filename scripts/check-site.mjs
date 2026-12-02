// Post-build checks on dist/: SEO metadata, hreflang reciprocity, headings, image alt,
// internal links and forbidden public mentions. Exit code 1 on any error.
import { readdir, readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';

const dist = path.resolve(import.meta.dirname, '..', 'dist');
const SITE = 'https://polyus.dev';
const FORBIDDEN = [/heavy\s*weather/i, /\bsett(\.ai)?\b/i];

const walk = async (dir) => (await readdir(dir, { withFileTypes: true })).flatMap((d) => [d]).reduce(async (acc, d) => {
  const list = await acc;
  const p = path.join(dir, d.name);
  return d.isDirectory() ? [...list, ...(await walk(p))] : [...list, p];
}, Promise.resolve([]));

const files = (await walk(dist)).filter((f) => f.endsWith('.html'));
const errors = [];
const warn = [];
const pages = new Map();

const attr = (html, re) => [...html.matchAll(re)].map((m) => m[1]);

for (const file of files) {
  const rel = '/' + path.relative(dist, file).replace(/\\/g, '/').replace(/index\.html$/, '');
  const html = await readFile(file, 'utf8');
  const is404 = rel === '/404.html';
  const lang = html.match(/<html[^>]*\slang="([^"]+)"/)?.[1];
  const title = html.match(/<title>([^<]*)<\/title>/)?.[1];
  const desc = html.match(/<meta name="description" content="([^"]*)"/)?.[1];
  const canonical = html.match(/<link rel="canonical" href="([^"]+)"/)?.[1];
  const alternates = Object.fromEntries([...html.matchAll(/<link rel="alternate" hreflang="([^"]+)" href="([^"]+)"/g)].map((m) => [m[1], m[2]]));
  const h1 = (html.match(/<h1[\s>]/g) || []).length;
  const imgsNoAlt = (html.match(/<img(?![^>]*\salt(?:=|[\s>]))[^>]*>/g) || []).length;
  const noindex = /<meta name="robots" content="noindex"/.test(html);
  pages.set(rel, { canonical, alternates, noindex });

  if (!lang) errors.push(`${rel}: no <html lang>`);
  if (!title) errors.push(`${rel}: no <title>`);
  if (!desc) errors.push(`${rel}: no meta description`);
  if (!is404 && canonical !== SITE + rel) errors.push(`${rel}: canonical ${canonical} ≠ ${SITE + rel}`);
  if (h1 !== 1) errors.push(`${rel}: ${h1} <h1> elements`);
  if (imgsNoAlt) errors.push(`${rel}: ${imgsNoAlt} <img> without alt`);
  if (!/<meta property="og:image" content="https:/.test(html)) errors.push(`${rel}: no absolute og:image`);
  const text = html.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<[^>]+>/g, ' ');
  for (const re of FORBIDDEN) if (re.test(text)) errors.push(`${rel}: forbidden public mention ${re}`);

  for (const href of attr(html, /\shref="(\/[^"#?]*)/g)) {
    if (href.startsWith('//')) continue;
    const target = path.join(dist, decodeURIComponent(href));
    const ok = existsSync(target) && (!href.endsWith('/') || existsSync(path.join(target, 'index.html')));
    if (!ok && !existsSync(target + '.html')) errors.push(`${rel}: broken link ${href}`);
  }
  for (const src of attr(html, /\ssrc(?:set)?="(\/[^"\s?]+)/g)) {
    if (src.startsWith('/_astro/') || src.startsWith('//')) continue;
    if (!existsSync(path.join(dist, decodeURIComponent(src)))) errors.push(`${rel}: missing asset ${src}`);
  }
}

for (const [rel, page] of pages) {
  if (page.noindex) continue;
  for (const [hl, href] of Object.entries(page.alternates)) {
    if (hl === 'x-default') continue;
    const otherRel = href.replace(SITE, '');
    const other = pages.get(otherRel);
    if (!other) errors.push(`${rel}: hreflang ${hl} → missing page ${otherRel}`);
    else if (otherRel !== rel && !Object.values(other.alternates).includes(SITE + rel)) errors.push(`${rel}: hreflang not reciprocal with ${otherRel}`);
  }
  if (!Object.keys(page.alternates).length) warn.push(`${rel}: no hreflang alternates`);
}

const sitemap = existsSync(path.join(dist, 'sitemap-0.xml')) ? await readFile(path.join(dist, 'sitemap-0.xml'), 'utf8') : '';
const inSitemap = new Set(attr(sitemap, /<loc>([^<]+)<\/loc>/g));
for (const [rel, page] of pages) if (!page.noindex && rel !== '/404.html' && !inSitemap.has(SITE + rel)) errors.push(`${rel}: not in sitemap`);
if (!existsSync(path.join(dist, 'robots.txt'))) errors.push('robots.txt missing');
if (!existsSync(path.join(dist, 'CNAME'))) errors.push('CNAME missing');

console.log(`[check-site] ${files.length} pages, ${inSitemap.size} sitemap URLs`);
warn.forEach((w) => console.log('  warn:', w));
errors.forEach((e) => console.log('  ERROR:', e));
if (errors.length) process.exit(1);
console.log('[check-site] OK');

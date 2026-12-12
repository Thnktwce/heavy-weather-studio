import { design, pages } from './data';
import { safeLink } from './media';

export type Network = { id: 'github' | 'itch' | 'x' | 'linkedin'; name: string; handle: string; url: string };

/** Public address from pages.json; an empty or malformed value hides every mail link. */
export const email = /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(pages.site.email) ? pages.site.email : null;

const slug = (url: string) => new URL(url).pathname.split('/').filter(Boolean).pop() ?? '';

/** Profiles in display order. A network without a link in design.json is simply not shown. */
export const networks: Network[] = (
  [
    ['github', 'GitHub', design.githubUrl, (u: string) => slug(u)],
    ['itch', 'itch.io', design.itchUrl, (u: string) => new URL(u).hostname],
    ['x', 'X', design.xUrl, (u: string) => `@${slug(u)}`],
    ['linkedin', 'LinkedIn', design.linkedinUrl, (u: string) => decodeURIComponent(slug(u)).replace(/-[\da-f]{6,}$/, '')], // without LinkedIn's id tail
  ] as const
).flatMap(([id, name, value, handle]) => {
  const url = safeLink(value);
  return url ? [{ id, name, url, handle: handle(url) }] : [];
});

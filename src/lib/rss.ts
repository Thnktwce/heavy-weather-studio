import { localePath, type Lang } from './i18n';
import { getArticles } from './journal';

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export const rssFeed = async (lang: Lang, site: URL) => {
  const articles = (await getArticles(lang)).filter((a) => a.data.status === 'published');
  const home = new URL(localePath(lang, '/journal/'), site).href;
  const items = articles
    .map((a) => {
      const url = new URL(localePath(lang, `/journal/${a.data.slug}/`), site).href;
      return `<item><title>${esc(a.data.title)}</title><link>${url}</link><guid>${url}</guid><pubDate>${a.data.date.toUTCString()}</pubDate><description>${esc(a.data.description)}</description><category>${esc(a.data.rubric)}</category></item>`;
    })
    .join('');
  const xml = `<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>POLYUS JOURNAL</title><link>${home}</link><description>${lang === 'ru' ? 'Геймдизайн, инженерия и производство креативов' : 'Game design, engineering and creative production'}</description><language>${lang}</language>${items}</channel></rss>`;
  return new Response(xml, { headers: { 'Content-Type': 'application/rss+xml; charset=utf-8' } });
};

import { getCollection, type CollectionEntry } from 'astro:content';
import type { Lang, Rubric } from './i18n';

export type Article = CollectionEntry<'journal'>;

/** Published articles in a language, newest first. Drafts are visible only in `astro dev`. */
export const getArticles = async (lang: Lang): Promise<Article[]> => {
  const all = await getCollection('journal', ({ data }) => data.lang === lang && (import.meta.env.DEV || data.status === 'published'));
  return all.sort((a, b) => b.data.date.getTime() - a.data.date.getTime());
};

export const getTranslation = async (article: Article): Promise<Article | undefined> => {
  const other: Lang = article.data.lang === 'ru' ? 'en' : 'ru';
  return (await getArticles(other)).find((a) => a.data.translationKey === article.data.translationKey);
};

export const usedRubrics = (articles: Article[]): Rubric[] => [...new Set(articles.map((a) => a.data.rubric))];

export const readingMinutes = (body: string | undefined) => Math.max(1, Math.round((body ?? '').split(/\s+/).filter(Boolean).length / 180));

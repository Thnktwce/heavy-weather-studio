import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

// POLYUS JOURNAL. One file per language: <slug>.<lang>.mdx, linked by translationKey.
// Drafts are rendered in `astro dev` only; the production build keeps published articles.
const journal = defineCollection({
  loader: glob({ pattern: '**/*.{md,mdx}', base: './src/content/journal' }),
  schema: z.object({
    title: z.string(),
    description: z.string(),
    lang: z.enum(['ru', 'en']),
    slug: z.string().regex(/^[a-z0-9-]+$/),
    translationKey: z.string(),
    rubric: z.enum(['game-design', 'engineering', 'creative-development', 'developers-notes']),
    tags: z.array(z.string()).default([]),
    date: z.coerce.date(),
    updated: z.coerce.date().optional(),
    cover: z.string().optional(),
    coverAlt: z.string().optional(),
    related: z.array(z.string()).default([]),
    status: z.enum(['draft', 'published']).default('draft'),
    notionUrl: z.string().url().optional(),
  }),
});

export const collections = { journal };

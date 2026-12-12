# POLYUS — Technical Game Designer

**[polyus.dev](https://polyus.dev)** · personal professional platform: game design case studies, engineering (Enterprise Engine), Creative Development / Playable Ads and POLYUS JOURNAL.

[![polyus.dev](docs/screenshot.jpg)](https://polyus.dev)

## Stack

Static [Astro](https://astro.build) site on GitHub Pages. No server, no paid services.

- Russian at the root (`/`), English under `/en/`; every page has its own URL, canonical and hreflang.
- Content lives in the repository: `src/data/*.json` (edited through [Pages CMS](https://pagescms.org/)) and `src/content/journal/*.mdx`.
- JavaScript only where there is interaction: video on click, Engine slides and module map, playable stage, analytics hook.
- Images: WebP siblings and the default Open Graph image are generated before each build (`scripts/optimize-images.mjs`).

## Commands

| Command | What it does |
| --- | --- |
| `npm install` | Install dependencies |
| `npm run dev` | Local dev server at `http://localhost:4321` (shows journal drafts and the `/dev/playable/` test bench) |
| `npm run build` | Optimize images and build `dist/` |
| `npm run check:site` | Post-build checks: metadata, hreflang, sitemap, links, alt text, forbidden mentions |
| `npm run preview` | Serve the built `dist/` |

## Layout

```
src/
  data/            JSON content (Pages CMS): texts, projects, creatives, design, Engine, pages, playables
  content/journal/ Journal articles, one file per language: <slug>.<lang>.mdx
  views/           Page templates (one per page type, rendered for both languages)
  pages/           Routes: RU at the root, EN under en/
  components/      Header, cards, case blocks, Engine map, playable stage, contacts
  scripts/         Analytics hook, playable stage element
  styles/          tokens.css (colours, type, fonts), base.css (frame), components.css, pages.css
public/            Media, self-hosted fonts (OFL), favicon, CNAME, robots.txt — served as is
scripts/           Image optimization and post-build checks
```

Deployment: `.github/workflows/deploy.yml` builds on every push to `main`. Before the first run, set **Settings → Pages → Source** to **GitHub Actions**.

Editing notes: [docs/CMS.md](docs/CMS.md).

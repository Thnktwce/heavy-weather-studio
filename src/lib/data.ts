import projectsJson from '../data/projects.json';
import creativesJson from '../data/creatives.json';
import designJson from '../data/design.json';
import enterpriseJson from '../data/enterprise.json';
import engineModulesJson from '../data/engine-modules.json';
import pagesJson from '../data/pages.json';
import playablesJson from '../data/playables.json';
import type { Lang } from './i18n';

export type Fact = { label: string; value: string };
export type Titled = { title: string; text: string };

/** Per-language copy of a game case. Fields after `currentState` are the case template additions. */
export type GameCopy = {
  status?: string;
  genre?: string;
  subtitle?: string;
  description?: string;
  facts?: Fact[];
  cases?: { label: string; text: string }[];
  about?: string;
  contribution?: string;
  designDecisions?: Titled[];
  currentState?: string;
  imageAlt?: string;
  cardRole?: string;
  cardPlatform?: string;
  cardSummary?: string;
  /** One sentence: what I did on this project. */
  cardContribution?: string;
  /** Short result shown with a link to Game.resultUrl. */
  resultText?: string;
  concept?: string;
  challenges?: Titled[];
  constraints?: string;
  systems?: Titled[];
  implementation?: string;
  testing?: string;
  results?: string;
  collaborators?: { name: string; role: string }[];
  aiNote?: string;
};

export type Game = {
  slug: string;
  name: string;
  category?: string;
  featured?: boolean;
  published?: boolean;
  image?: string;
  imageFit?: string;
  /** object-position of the cover inside a cropped card frame, e.g. "center top". */
  imagePosition?: string;
  /** Frame for the project entry when it differs from the cover. */
  cardImage?: string;
  cardImagePosition?: string;
  resultUrl?: string;
  icon?: string;
  videoUrl?: string;
  stores?: { platform: string; url: string }[];
  screenshots?: { image: string; ruAlt?: string; enAlt?: string }[];
  ru?: GameCopy;
  en?: GameCopy;
};

const games = (projectsJson as Game[]).filter((g) => g && g.published !== false && /^[a-z0-9-]+$/.test(g.slug || '') && g.name);

/** Featured game with an image first, the rest in file order (same rule as the old site). */
export const getGames = (lang: Lang) => {
  const visible = games.filter((g) => g[lang]);
  const featured = visible.find((g) => g.featured && g.image) || visible.find((g) => g.image);
  return featured ? [featured, ...visible.filter((g) => g !== featured)] : visible;
};

export type Creative = {
  slug: string;
  name: string;
  published?: boolean;
  videoUrl?: string;
  image?: string;
  aspect?: 'portrait' | 'landscape' | 'square';
  ru?: { role?: string; description?: string; contribution?: string };
  en?: { role?: string; description?: string; contribution?: string };
};
export const getCreatives = (lang: Lang) => (creativesJson as Creative[]).filter((c) => c && c.published === true && c.name && c[lang]);

export type Playable = {
  slug: string;
  published?: boolean;
  src: string;
  poster?: string;
  orientation?: 'portrait' | 'landscape';
  sameOrigin?: boolean;
  tech?: string;
  sizeKb?: number;
  files?: number;
  devices?: string[];
  ru?: { title: string; mechanic: string; production?: string };
  en?: { title: string; mechanic: string; production?: string };
};
export const getPlayables = (lang: Lang) => (playablesJson as Playable[]).filter((p) => p && p.published === true && p[lang]);

export const design = designJson as {
  background?: string;
  panel?: string;
  ink?: string;
  muted?: string;
  accent?: string;
  night?: string;
  heroImage?: string;
  headlineScale?: string;
  githubUrl?: string;
  itchUrl?: string;
  xUrl?: string;
  linkedinUrl?: string;
};

export const engine = enterpriseJson;
export const engineModules = engineModulesJson;

export const pages = pagesJson;
export const pageCopy = (lang: Lang) => pagesJson[lang];

/** Where playable builds are served from. A separate origin keeps them away from the site's data. */
export const PLAYABLES_ORIGIN = 'https://play.polyus.dev';

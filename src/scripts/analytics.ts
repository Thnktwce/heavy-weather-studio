/**
 * POLYUS analytics: one entry point, provider-agnostic.
 *
 * No provider is connected yet. `track()` forwards events to `window.polyusAnalytics`
 * when a provider adapter defines it, emits a `polyus:track` DOM event, and logs to the
 * console when localStorage `polyus-debug` is set. Nothing personal is ever sent:
 * no form text, no emails, no identifiers.
 *
 * Career and business scenarios stay apart by event name. A click on a contact link is
 * `*_contact_click`, never a submitted request; `contact_submit` fires only after a form
 * service confirms delivery.
 */

export type EventName =
  | 'case_open'
  | 'cv_download'
  | 'engine_explore'
  | 'playable_start'
  | 'playable_complete'
  | 'journal_read'
  | 'career_contact_click'
  | 'business_contact_click'
  | 'contact_submit';

type Params = Record<string, string | number | boolean | undefined>;

const UTM_KEY = 'polyus-utm';
const UTM_FIELDS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'] as const;
const sent = new Set<string>();

declare global {
  interface Window {
    polyusAnalytics?: (name: EventName, params: Params) => void;
  }
}

const storage = (kind: 'local' | 'session') => {
  try {
    return kind === 'local' ? window.localStorage : window.sessionStorage;
  } catch {
    return null;
  }
};

/** First touch of the session: UTM from the landing URL, kept for conversion events. */
const captureUtm = () => {
  const query = new URLSearchParams(location.search);
  const found = Object.fromEntries(UTM_FIELDS.map((k) => [k, query.get(k)?.slice(0, 100)]).filter(([, v]) => v));
  const session = storage('session');
  if (Object.keys(found).length && session && !session.getItem(UTM_KEY)) session.setItem(UTM_KEY, JSON.stringify(found));
};

const utm = (): Params => {
  try {
    return JSON.parse(storage('session')?.getItem(UTM_KEY) || '{}');
  } catch {
    return {};
  }
};

export const track = (name: EventName, params: Params = {}, options: { once?: string } = {}) => {
  if (options.once) {
    if (sent.has(options.once)) return;
    sent.add(options.once);
  }
  const payload: Params = { lang: document.documentElement.lang, ...params, ...utm() };
  try {
    window.polyusAnalytics?.(name, payload);
  } catch {
    /* a provider error must never break the page */
  }
  window.dispatchEvent(new CustomEvent('polyus:track', { detail: { name, payload } }));
  if (storage('local')?.getItem('polyus-debug')) console.info('[track]', name, payload);
};

const dataParams = (el: HTMLElement): Params => {
  const out: Params = {};
  for (const [key, value] of Object.entries(el.dataset)) {
    if (key.startsWith('trackParam')) out[key.slice(10).replace(/^./, (c) => c.toLowerCase())] = value;
  }
  return out;
};

/** journal_read: 60 % of the article scrolled and 30 s of visible time. */
const watchReading = (article: HTMLElement, params: Params) => {
  let visibleMs = 0;
  let last = performance.now();
  let deep = false;
  const tick = () => {
    const now = performance.now();
    if (document.visibilityState === 'visible') visibleMs += now - last;
    last = now;
    const rect = article.getBoundingClientRect();
    const read = (window.innerHeight - rect.top) / Math.max(rect.height, 1);
    if (read >= 0.6) deep = true;
    if (deep && visibleMs >= 30000) {
      track('journal_read', params, { once: 'journal_read' });
      clearInterval(timer);
    }
  };
  const timer = window.setInterval(tick, 1000);
};

export const initAnalytics = () => {
  captureUtm();

  const body = document.body;
  if (body.dataset.trackView) {
    let params: Params = {};
    try {
      params = JSON.parse(body.dataset.trackParams || '{}');
    } catch {
      /* ignore */
    }
    track(body.dataset.trackView as EventName, params, { once: `view:${body.dataset.trackView}` });
  }

  document.addEventListener('click', (event) => {
    const target = (event.target as HTMLElement | null)?.closest<HTMLElement>('[data-track]');
    if (!target) return;
    track(target.dataset.track as EventName, dataParams(target));
  });

  const article = document.querySelector<HTMLElement>('[data-journal-article]');
  if (article) watchReading(article, { article: article.dataset.journalArticle, rubric: article.dataset.rubric });
};

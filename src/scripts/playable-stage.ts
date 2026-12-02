/**
 * <polyus-playable> — runs one playable build in an isolated iframe.
 *
 * - Nothing loads until the visitor presses Play; only one stage plays at a time.
 * - Builds live on a separate origin (play.polyus.dev). With `data-same-origin="false"`
 *   the frame gets an opaque origin instead (used by the local test page).
 * - Protocol `polyus-playable/1` over postMessage. Build → site: ready, start, progress,
 *   complete, cta, error. Site → build: pause, resume, mute, unmute.
 *   Messages are accepted only from this stage's own frame and expected origin.
 * - Closing or replaying removes the iframe (src → about:blank first) so the browser
 *   frees the WebGL context and memory.
 */
import { track } from './analytics';

type Msg = { protocol?: string; type?: string; [k: string]: unknown };
const READY_TIMEOUT_MS = 20000;
let activeStage: PolyusPlayable | null = null;

class PolyusPlayable extends HTMLElement {
  private frame: HTMLIFrameElement | null = null;
  private timer = 0;
  private startedAt = 0;
  private started = false;
  private muted = false;
  private observer: IntersectionObserver | null = null;

  private get stage() { return this.querySelector<HTMLElement>('[data-stage]')!; }
  private get frameBox() { return this.querySelector<HTMLElement>('[data-frame]')!; }
  private get overlay() { return this.querySelector<HTMLElement>('[data-overlay]')!; }
  private get labels(): Record<string, string> {
    try { return JSON.parse(this.dataset.labels || '{}'); } catch { return {}; }
  }
  private get expectedOrigin() {
    return this.dataset.sameOrigin === 'false' ? 'null' : new URL(this.dataset.src || '', location.href).origin;
  }

  connectedCallback() {
    this.querySelector('[data-play]')?.addEventListener('click', () => this.load());
    this.querySelector('[data-close]')?.addEventListener('click', () => this.unload(true));
    this.querySelector('[data-replay]')?.addEventListener('click', () => this.load());
    this.querySelector('[data-mute]')?.addEventListener('click', () => this.toggleMute());
    this.querySelector('[data-fullscreen]')?.addEventListener('click', () => this.toggleFullscreen());
    window.addEventListener('message', this.onMessage);
    document.addEventListener('visibilitychange', this.onVisibility);
    document.addEventListener('keydown', this.onKey);
  }

  disconnectedCallback() {
    this.unload(false);
    window.removeEventListener('message', this.onMessage);
    document.removeEventListener('visibilitychange', this.onVisibility);
    document.removeEventListener('keydown', this.onKey);
  }

  load() {
    if (activeStage && activeStage !== this) activeStage.unload(true);
    this.unload(false);
    activeStage = this;
    this.started = false;
    const frame = document.createElement('iframe');
    frame.title = this.dataset.title || 'Playable';
    frame.setAttribute('sandbox', this.dataset.sameOrigin === 'false' ? 'allow-scripts' : 'allow-scripts allow-same-origin');
    frame.allow = 'fullscreen; autoplay';
    frame.referrerPolicy = 'no-referrer';
    frame.src = this.dataset.src || 'about:blank';
    this.frame = frame;
    this.frameBox.querySelector('[data-poster]')?.setAttribute('hidden', '');
    this.frameBox.append(frame);
    this.showOverlay('loading');
    this.setControls(true);
    this.timer = window.setTimeout(() => this.fail('timeout'), READY_TIMEOUT_MS);
    this.observer = new IntersectionObserver(([entry]) => this.post(entry.isIntersecting ? 'resume' : 'pause'), { threshold: 0.25 });
    this.observer.observe(this);
  }

  unload(showPoster: boolean) {
    window.clearTimeout(this.timer);
    this.observer?.disconnect();
    this.observer = null;
    if (this.frame) {
      this.frame.src = 'about:blank';
      this.frame.remove();
      this.frame = null;
    }
    if (activeStage === this) activeStage = null;
    this.classList.remove('is-fullscreen');
    if (showPoster) {
      this.frameBox.querySelector('[data-poster]')?.removeAttribute('hidden');
      this.overlay.hidden = true;
      this.setControls(false);
    }
  }

  private post(type: string) {
    if (!this.frame?.contentWindow) return;
    this.frame.contentWindow.postMessage({ protocol: 'polyus-playable/1', type }, this.dataset.sameOrigin === 'false' ? '*' : this.expectedOrigin);
  }

  private onMessage = (event: MessageEvent) => {
    if (!this.frame || event.source !== this.frame.contentWindow || event.origin !== this.expectedOrigin) return;
    const msg = event.data as Msg;
    if (!msg || msg.protocol !== 'polyus-playable/1') return;
    const slug = this.dataset.slug || '';
    const mode = this.classList.contains('is-fullscreen') || matchMedia('(max-width: 700px)').matches ? 'mobile' : 'desktop';
    switch (msg.type) {
      case 'ready':
        window.clearTimeout(this.timer);
        this.overlay.hidden = true;
        if (this.muted) this.post('mute');
        break;
      case 'start':
        if (!this.started) {
          this.started = true;
          this.startedAt = performance.now();
          track('playable_start', { playable: slug, mode });
        }
        break;
      case 'complete':
        track('playable_complete', { playable: slug, duration_s: Math.round((performance.now() - (this.startedAt || performance.now())) / 1000) });
        this.showOverlay('complete');
        break;
      case 'cta':
        this.showOverlay('complete');
        break;
      case 'error':
        this.fail('error');
        break;
    }
  };

  private onVisibility = () => this.post(document.visibilityState === 'visible' ? 'resume' : 'pause');
  private onKey = (event: KeyboardEvent) => {
    if (event.key === 'Escape' && this.classList.contains('is-fullscreen')) this.toggleFullscreen();
  };

  private fail(reason: 'timeout' | 'error') {
    window.clearTimeout(this.timer);
    if (this.frame) {
      this.frame.src = 'about:blank';
      this.frame.remove();
      this.frame = null;
    }
    this.showOverlay(reason === 'timeout' ? 'timeout' : 'error');
  }

  private showOverlay(state: 'loading' | 'complete' | 'timeout' | 'error') {
    const L = this.labels;
    const o = this.overlay;
    o.hidden = false;
    o.dataset.state = state;
    const make = (tag: string, cls: string, text: string) => {
      const n = document.createElement(tag);
      n.className = cls;
      n.textContent = text;
      return n;
    };
    if (state === 'loading') {
      o.replaceChildren(make('p', 'status', L.loading || 'Loading…'));
      return;
    }
    const replay = make('button', '', L.replay || 'Play again');
    (replay as HTMLButtonElement).type = 'button';
    replay.addEventListener('click', () => this.load());
    const children: HTMLElement[] = [make('p', 'status', state === 'complete' ? L.complete || 'Done' : L.failed || 'The demo did not start')];
    if (state !== 'complete') children.push(make('p', '', L.failedText || ''));
    children.push(replay);
    if (state === 'complete' && this.dataset.cta) {
      const cta = make('a', 'primary', L.cta || 'Discuss a project');
      (cta as HTMLAnchorElement).href = this.dataset.cta;
      cta.dataset.track = 'business_contact_click';
      cta.dataset.trackParamChannel = 'playable';
      cta.dataset.trackParamPlayable = this.dataset.slug || '';
      children.push(cta);
    }
    o.replaceChildren(...children);
  }

  private setControls(on: boolean) {
    this.querySelectorAll<HTMLElement>('[data-when-active]').forEach((b) => (b.hidden = !on));
  }

  private toggleMute() {
    this.muted = !this.muted;
    this.post(this.muted ? 'mute' : 'unmute');
    const b = this.querySelector('[data-mute]');
    if (b) b.textContent = this.muted ? this.labels.unmute || 'Sound on' : this.labels.mute || 'Mute';
  }

  private toggleFullscreen() {
    const on = !this.classList.contains('is-fullscreen');
    this.classList.toggle('is-fullscreen', on);
    document.documentElement.style.overflow = on ? 'hidden' : '';
    const b = this.querySelector('[data-fullscreen]');
    if (b) b.textContent = on ? this.labels.exitFull || 'Exit' : this.labels.full || 'Full screen';
  }
}

if (!customElements.get('polyus-playable')) customElements.define('polyus-playable', PolyusPlayable);

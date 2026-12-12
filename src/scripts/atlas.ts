// <polyus-atlas>: the hero engraving floats in an endless grid that rolls away to the horizon.
// Plain WebGL2, no libraries. One unit is the height of the stage; the ground point (x, h, z)
// lands on the screen at (centre + (x - camera) / z, horizon + (EYE - h) / z).

const HORIZON = 0.36;
const EYE = 1.15;
const FAR = 46;
const HALF = 44;
const BLOCK_Z = 4.6;
const SPEED = 0.42;
/** Cut-outs in polyus-atlas-islands.webp: x, y, width, height in pixels. */
const SPRITES = [[8, 8, 326, 138], [346, 8, 286, 126], [8, 158, 380, 166], [400, 158, 322, 106], [8, 336, 314, 118], [334, 336, 244, 78]];
/** Islands that drift away with the grid: lane, start, sprite, size. They repeat every LOOP units. */
const LOOP = 40;
const DRIFT = [[-5.2, 1, 0, 1.1], [4.9, 5, 3, 1.2], [-9.5, 8, 4, 2.1], [8.6, 12, 1, 1.3], [-4.6, 16, 3, 1], [13.5, 19, 5, 2.6], [5.4, 23, 2, 1.1], [-13, 26, 2, 1.8], [-6.2, 31, 5, 1.6], [7.4, 34, 4, 1.9]];

const WAVES = `
uniform float uTime; uniform float uShift; uniform float uCam; uniform vec2 uView;
float wave(float x, float z){
  float w = z - uShift;
  float h = sin(x*.42 + uTime*.35)*.13 + sin(w*.55 - x*.2 + uTime*.5)*.12 + sin((x + w)*.23 - uTime*.28)*.16;
  float d = length(vec2(x, (z - ${BLOCK_Z.toFixed(1)})*1.2));
  return h + sin(d*1.7 - uTime*1.5)*.11*exp(-d*.16);
}
vec4 place(float x, float h, float z){
  vec2 p = vec2((x - uCam)/z, ${HORIZON} + (${EYE} - h)/z);
  return vec4(p.x*2.*uView.y/uView.x, 1. - p.y*2., 0., 1.);
}`;
const GRID_V = `#version 300 es
precision highp float; in vec3 aPoint; uniform float uRoof; out float vInk;${WAVES}
void main(){
  float z = aPoint.y + mod(uShift, 5.);
  float h = wave(aPoint.x, z);
  vInk = smoothstep(.7, 2.2, z)*pow(1. - smoothstep(2., ${FAR.toFixed(1)}, z), 2.2)*mix(.3, .52, aPoint.z)*mix(1., .42, uRoof);
  gl_Position = uRoof > .5 ? place(aPoint.x, ${(EYE * 2).toFixed(1)} - h*.6 + .5, z) : place(aPoint.x, h, z);
}`;
const GRID_F = `#version 300 es
precision mediump float; in float vInk; uniform float uFade; out vec4 c;
void main(){ float a = vInk*uFade; c = vec4(vec3(.125,.145,.19)*a, a); }`;
const QUAD_V = `#version 300 es
precision highp float; in vec2 aCorner; uniform vec4 uRect; uniform vec4 uCut; uniform vec2 uView; out vec2 vUv;
void main(){
  vec2 p = uRect.xy + aCorner*uRect.zw; vUv = uCut.xy + aCorner*uCut.zw;
  gl_Position = vec4(p.x*2.*uView.y/uView.x, 1. - p.y*2., 0., 1.);
}`;
const SPRITE_F = `#version 300 es
precision mediump float; in vec2 vUv; uniform sampler2D uArt; uniform float uHaze; uniform float uFade; out vec4 c;
void main(){ vec4 t = texture(uArt, vUv); t.rgb = mix(t.rgb, vec3(.9,.925,.91)*t.a, uHaze); c = t*uFade; }`;
// The engraving: near edge slides more than the far one, and the hatched water ripples.
const BLOCK_F = `#version 300 es
precision highp float; in vec2 vUv; uniform sampler2D uArt; uniform sampler2D uSea; uniform float uTime; uniform float uLean; out vec4 c;
void main(){
  vec2 uv = vUv; uv.x -= uLean*(clamp((uv.y - .4)/.43, 0., 1.) - .5);
  float s = texture(uSea, uv).r;
  float swell = sin(uv.x*34. + uv.y*21. - uTime*1.1);
  uv += s*vec2(sin(uv.y*190. - uTime*1.7 + swell*1.4)*.0016, sin(uv.x*52. - uTime*1.3 + uv.y*30.)*.0013);
  c = texture(uArt, uv);
  float glint = smoothstep(.55, 1., sin(uv.x*13. - uv.y*30. + uTime*.55)*.6 + swell*.4);
  c.rgb = mix(c.rgb, c.a*vec3(.985,.965,.933), s*glint*.5);
}`;

type Stop = [number, number];

class Atlas extends HTMLElement {
  private gl: WebGL2RenderingContext | null = null;
  private draw: ((time: number) => void) | null = null;
  private playing = !matchMedia('(prefers-reduced-motion: reduce)').matches;
  /** With reduced motion the scene rests on a frame where the route is complete. */
  private time = this.playing ? 6 : 12.4;
  private last = 0;
  private frame = 0;
  private seen = false;
  private aim = 0;
  private lean = 0;

  async connectedCallback() {
    if (this.gl) return;
    const canvas = this.querySelector('canvas')!;
    const art = this.querySelector<HTMLImageElement>('.plate-scene img')!;
    const gl = canvas.getContext('webgl2', { alpha: true, antialias: true, powerPreference: 'low-power' });
    if (!gl) return;
    this.gl = gl;
    const load = (src: string) => {
      const img = new Image();
      img.src = src;
      return img.decode().then(() => img);
    };
    try {
      const [islands, sea] = await Promise.all([load(this.dataset.islands!), load(this.dataset.sea!), art.decode()]);
      this.draw = this.prepare(gl, canvas, art, islands, sea);
    } catch {
      return; // The still drawing stays.
    }
    this.classList.add('is-live');

    const button = this.querySelector<HTMLButtonElement>('.plate-toggle')!;
    button.hidden = false;
    button.addEventListener('click', () => this.toggle(!this.playing));
    this.toggle(this.playing);

    new ResizeObserver(() => {
      const k = Math.min(devicePixelRatio, 2);
      canvas.width = Math.round(canvas.clientWidth * k);
      canvas.height = Math.round(canvas.clientHeight * k);
      this.draw?.(this.time);
    }).observe(canvas);
    new IntersectionObserver(([entry]) => {
      this.seen = entry.isIntersecting;
      this.run();
    }).observe(canvas);
    canvas.addEventListener('webglcontextlost', () => {
      this.draw = null;
      this.classList.remove('is-live');
      button.hidden = true;
    });
    addEventListener('pointermove', (e) => e.pointerType === 'mouse' && (this.aim = e.clientX / innerWidth - 0.5), { passive: true });
  }

  private toggle(playing: boolean) {
    this.playing = playing;
    const button = this.querySelector<HTMLButtonElement>('.plate-toggle')!;
    button.setAttribute('aria-label', (playing ? this.dataset.pause : this.dataset.play)!);
    button.classList.toggle('is-paused', !playing);
    this.run();
  }

  private run() {
    cancelAnimationFrame(this.frame);
    if (!this.seen || !this.playing || !this.draw) return;
    this.last = performance.now();
    const step = (now: number) => {
      const dt = Math.min(0.05, Math.max(0, (now - this.last) / 1000));
      this.last = now;
      this.time += dt;
      this.lean += (this.aim - this.lean) * Math.min(1, dt * 2.2);
      this.draw?.(this.time);
      this.frame = requestAnimationFrame(step);
    };
    this.frame = requestAnimationFrame(step);
  }

  private prepare(gl: WebGL2RenderingContext, canvas: HTMLCanvasElement, art: HTMLImageElement, islands: HTMLImageElement, sea: HTMLImageElement) {
    const program = (vs: string, fs: string) => {
      const p = gl.createProgram()!;
      for (const [type, source] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]] as const) {
        const s = gl.createShader(type)!;
        gl.shaderSource(s, source);
        gl.compileShader(s);
        gl.attachShader(p, s);
      }
      gl.bindAttribLocation(p, 0, vs === GRID_V ? 'aPoint' : 'aCorner');
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) ?? 'shader');
      const at = new Map<string, WebGLUniformLocation | null>();
      return { p, u: (name: string) => (at.has(name) ? at.get(name)! : (at.set(name, gl.getUniformLocation(p, name)), at.get(name)!)) };
    };
    const grid = program(GRID_V, GRID_F);
    const sprite = program(QUAD_V, SPRITE_F);
    const block = program(QUAD_V, BLOCK_F);

    const mesh = (data: number[], size: number) => {
      const vao = gl.createVertexArray();
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, size, gl.FLOAT, false, 0, 0);
      return { vao, count: data.length / size };
    };
    const lines: number[] = [];
    for (let x = -HALF; x <= HALF; x++) for (let z = -5; z < FAR; z += 0.5) lines.push(x, z, +(x % 5 === 0), x, z + 0.5, +(x % 5 === 0));
    for (let z = -5; z < FAR; z++) for (let x = -HALF; x < HALF; x += 0.5) lines.push(x, z, +(z % 5 === 0), x + 0.5, z, +(z % 5 === 0));
    const net = mesh(lines, 3);
    const quad = mesh([0, 0, 1, 0, 0, 1, 1, 1], 2);

    const texture = (img: HTMLImageElement) => {
      const t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return t;
    };
    const tex = { art: texture(art), islands: texture(islands), sea: texture(sea) };
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

    const scene = this.querySelector<HTMLElement>('.plate-scene')!;
    const route = this.routeDrawer();
    const start = this.time;

    return (time: number) => {
      const W = canvas.width;
      const H = canvas.height;
      if (!W || !H) return;
      const aspect = W / H;
      const fade = this.playing ? Math.min(1, (time - start) / 1.4 + 0.35) : 1;
      const cam = Math.sin(time * 0.21) * 0.3 + this.lean * 0.9;
      const shift = time * SPEED;
      // Scrolling the page away pulls the camera back.
      const box = canvas.getBoundingClientRect();
      const gone = this.playing ? Math.min(1, Math.max(0, -box.top / box.height)) : 0;

      gl.viewport(0, 0, W, H);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);

      gl.useProgram(grid.p);
      gl.bindVertexArray(net.vao);
      gl.uniform2f(grid.u('uView'), W, H);
      gl.uniform1f(grid.u('uTime'), time);
      gl.uniform1f(grid.u('uShift'), shift);
      gl.uniform1f(grid.u('uCam'), cam);
      gl.uniform1f(grid.u('uFade'), fade);
      for (const roof of [1, 0]) {
        gl.uniform1f(grid.u('uRoof'), roof);
        gl.drawArrays(gl.LINES, 0, net.count);
      }

      // Scene box of the still drawing, in stage heights.
      const sw = scene.offsetWidth / canvas.clientHeight;
      const sh = scene.offsetHeight / canvas.clientHeight;
      const sx = (scene.offsetLeft + scene.offsetWidth / 2) / canvas.clientHeight - aspect / 2;
      const sy = scene.offsetTop / canvas.clientHeight;
      const z = BLOCK_Z * (1 + Math.sin(time * 0.26) * 0.035 + gone * 1.3);
      const k = BLOCK_Z / z;
      const bob = Math.sin(time * 0.62) * 0.011;
      const bx = sx * k - cam / z - (sw * k) / 2;
      const by = HORIZON + (sy - HORIZON) * k + bob;
      const lean = (cam * 0.052) / sw;

      const drift = DRIFT.map(([x, from, art, size]) => ({ x, z: 1.1 + ((from + shift) % LOOP), art, size })).sort((a, b) => b.z - a.z);
      const island = (d: (typeof drift)[number]) => {
        const [ax, ay, aw, ah] = SPRITES[d.art];
        const s = (d.size * 0.0042) / d.z;
        const show = Math.min(1, Math.max(0, (d.z - 1.5) / 1.4)) * Math.min(1, (LOOP - d.z) / 9);
        if (show <= 0) return;
        const y = HORIZON + (EYE - 0.1 - Math.sin(time * 0.5 + d.x) * 0.06) / d.z;
        gl.uniform4f(sprite.u('uRect'), (d.x - cam) / d.z - (aw * s) / 2, y - ah * s, aw * s, ah * s);
        gl.uniform4f(sprite.u('uCut'), ax / islands.naturalWidth, ay / islands.naturalHeight, aw / islands.naturalWidth, ah / islands.naturalHeight);
        gl.uniform1f(sprite.u('uHaze'), Math.min(0.85, d.z / 34));
        gl.uniform1f(sprite.u('uFade'), show * fade);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      };
      const sprites = (near: boolean) => {
        gl.useProgram(sprite.p);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, tex.islands);
        gl.uniform2f(sprite.u('uView'), W, H);
        for (const d of drift) if (d.z < z === near) island(d);
      };
      gl.bindVertexArray(quad.vao);
      sprites(false);

      gl.useProgram(block.p);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, tex.sea);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, tex.art);
      gl.uniform1i(block.u('uSea'), 1);
      gl.uniform2f(block.u('uView'), W, H);
      gl.uniform4f(block.u('uRect'), bx, by, sw * k, sh * k);
      gl.uniform4f(block.u('uCut'), 0, 0, 1, 1);
      gl.uniform1f(block.u('uTime'), time);
      gl.uniform1f(block.u('uLean'), -lean);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      sprites(true);

      const px = canvas.clientHeight;
      route(time, -lean, `translate(${((bx + (sw * k) / 2 - sx) * px).toFixed(2)}px,${((by - sy) * px).toFixed(2)}px) scale(${k.toFixed(4)})`);
    };
  }

  /** The copper dot hops along the islands on its own; the route follows the leaning drawing. */
  private routeDrawer() {
    const svg = this.querySelector<SVGSVGElement>('.plate-route')!;
    const arcs = [...svg.querySelectorAll('path')];
    const spots = [...svg.querySelectorAll('circle:not(.plate-dot)')];
    const dot = svg.querySelector('.plate-dot')!;
    const stops: Stop[] = JSON.parse(this.dataset.stops!);
    const HOP = 1.5;
    const REST = 0.55;
    const CYCLE = 3 * (HOP + REST) + 3.4;

    return (time: number, lean: number, transform: string) => {
      svg.style.transform = transform;
      const at = stops.map(([x, y]): Stop => [x + lean * 1200 * (Math.min(1, Math.max(0, (y / 800 - 0.4) / 0.43)) - 0.5), y]);
      const clock = (time - 5) % CYCLE;
      // The finished route holds for a moment, fades, and the dot starts again.
      const out = Math.min(1, Math.max(0, (clock - CYCLE + 1.2) / 0.8));
      const back = Math.min(1, clock / 0.4);
      let [dx, dy] = at[0];
      arcs.forEach((arc, i) => {
        const [ax, ay] = at[i];
        const [bx, by] = at[i + 1];
        const cx = (ax + bx) / 2;
        const cy = (ay + by) / 2 - 46 - Math.hypot(bx - ax, by - ay) * 0.62;
        const raw = Math.min(1, Math.max(0, (clock - REST - i * (HOP + REST)) / HOP));
        const t = raw * raw * (3 - 2 * raw);
        arc.setAttribute('d', `M${ax} ${ay}Q${cx} ${cy} ${bx} ${by}`);
        arc.style.strokeDashoffset = String(1 - t);
        arc.style.opacity = t === 0 ? '0' : String(1 - out);
        if (t > 0) {
          const p = arc.getPointAtLength(arc.getTotalLength() * t);
          [dx, dy] = [p.x, p.y];
        }
      });
      spots.forEach((s, i) => s.setAttribute('cx', String(at[i][0])));
      dot.setAttribute('cx', dx.toFixed(2));
      dot.setAttribute('cy', dy.toFixed(2));
      (dot as SVGElement).style.opacity = String(Math.min(back, 1 - out));
    };
  }
}
customElements.define('polyus-atlas', Atlas);

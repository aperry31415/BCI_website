/**
 * The soundtrack: `public/background_music.m4a`, decoded once and then played
 * on a seam-free loop.
 *
 * A plain `loop = true` cuts the tail hard against the head, which is audible
 * on anything with a reverb tail. Instead the buffer is scheduled twice over:
 * the next pass starts XFADE seconds before the current one ends, and the two
 * are crossfaded with equal-power curves so the sum of their gains stays flat.
 */

const SRC = `${import.meta.env.BASE_URL}background_music.m4a`;

/**
 * The download starts at import, not at the first click: 5 MB over a slow
 * connection was the whole of the delay before the music came in. By the time
 * anyone has pressed a key the bytes are usually already here, and `Chrome`
 * shows a spinner on the sound button for the cases where they are not.
 */
const BYTES: Promise<ArrayBuffer | null> = fetch(SRC)
  .then((r) => (r.ok ? r.arrayBuffer() : null))
  .catch(() => null);

/** seconds of overlap between the end of one pass and the start of the next */
const XFADE = 8;
/** the very first entrance is short — nobody wants to wait 8s for the music */
const FIRST_IN = 0.9;
/** how far ahead of a crossfade we wake up to schedule the next pass */
const LOOKAHEAD = 2;

/** what is left of the music while the video is playing */
const DUCK = 1 / 3;

/**
 * Most tracks fade themselves in and out at the ends. Crossfading over those
 * fades blends silence with silence and leaves a hole where the seam is, so
 * find the body of the track first and loop only that.
 */
function findBody(buf: AudioBuffer) {
  const sr = buf.sampleRate;
  const d = buf.getChannelData(0);
  const w = Math.floor(sr * 0.25);
  const n = Math.floor(d.length / w);
  if (n < 8) return { start: 0, end: buf.duration };

  const rms = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    let sum = 0;
    for (let j = i * w; j < (i + 1) * w; j++) sum += d[j] * d[j];
    rms[i] = Math.sqrt(sum / w);
  }
  // "full level" for this track, robust to a quiet passage in the middle
  const ref = Array.from(rms).sort((a, b) => a - b)[Math.floor(n * 0.7)];
  const thr = ref * 0.4;

  let a = 0;
  while (a < n - 1 && rms[a] < thr) a++;
  let b = n - 1;
  while (b > a + 1 && rms[b] < thr) b--;

  const start = a * 0.25;
  const end = (b + 1) * 0.25;
  // a detector that trimmed away most of the track got it wrong
  return end - start > buf.duration * 0.5 ? { start, end } : { start: 0, end: buf.duration };
}

/** equal-power curves: sin²+cos² = 1, so the crossfade holds a constant level */
function curve(rising: boolean, steps = 160) {
  const a = new Float32Array(steps);
  for (let i = 0; i < steps; i++) {
    const t = i / (steps - 1);
    a[i] = Math.cos((rising ? 1 - t : t) * 0.5 * Math.PI);
  }
  return a;
}
const UP = curve(true);
const DOWN = curve(false);

type Prefs = {
  muted: boolean;
  volume: number;
  /** what to come back to when unmuting */
  lastVolume: number;
};

const STORE = "bci-ambience";
const DEFAULT_VOLUME = 0.38;

function loadPrefs(): Prefs {
  try {
    const raw = localStorage.getItem(STORE);
    if (raw) {
      const p = JSON.parse(raw) as Partial<Prefs>;
      const clamp = (v: unknown, fallback: number) =>
        typeof v === "number" && isFinite(v) ? Math.min(1, Math.max(0, v)) : fallback;
      const volume = clamp(p.volume, DEFAULT_VOLUME);
      const last = clamp(p.lastVolume, volume > 0 ? volume : DEFAULT_VOLUME);
      return { muted: !!p.muted || volume === 0, volume: p.muted ? 0 : volume, lastVolume: last || DEFAULT_VOLUME };
    }
  } catch {
    /* private browsing, blocked storage — defaults are fine */
  }
  return { muted: false, volume: DEFAULT_VOLUME, lastVolume: DEFAULT_VOLUME };
}

class Ambience {
  prefs = loadPrefs();
  /** true once the file is in hand and playing */
  loaded = false;
  /** true while the track is still on its way */
  loading = false;
  private playing = false;
  /** the video slide pulls the music down out of the way */
  private ducked = false;
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private buffer: AudioBuffer | null = null;
  /** the part of the track worth looping, with its own fades trimmed off */
  private body = { start: 0, end: 0 };
  private listeners = new Set<() => void>();

  subscribe(fn: () => void) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private emit() {
    this.listeners.forEach((f) => f());
    try {
      localStorage.setItem(STORE, JSON.stringify(this.prefs));
    } catch {
      /* nothing to do */
    }
  }

  get started() {
    return this.ctx !== null;
  }

  /**
   * Build the graph and decode the track ahead of time. A context made before
   * any user gesture is simply born suspended, which is fine — doing the work
   * here means the first click has nothing left to wait for but a resume.
   */
  prepare() {
    if (this.ctx) return;
    const Ctor =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    const ctx = new Ctor();
    this.ctx = ctx;

    const master = ctx.createGain();
    master.gain.value = this.target();
    master.connect(ctx.destination);
    this.master = master;

    void this.load();
  }

  /** called from a real user gesture: everything is ready, so just let it run */
  start() {
    this.prepare();
    const ctx = this.ctx;
    if (!ctx) return;
    if (ctx.state === "suspended") void ctx.resume();
    if (this.buffer && !this.playing) this.begin();
    this.emit();
  }

  private async load() {
    const ctx = this.ctx;
    if (!ctx) return;
    this.loading = true;
    this.emit();
    try {
      const bytes = await BYTES;
      if (!bytes) throw new Error("not served");
      this.buffer = await ctx.decodeAudioData(bytes.slice(0));
      this.body = findBody(this.buffer);
      this.loaded = true;
      this.loading = false;
      // if the viewer has already clicked, the context is running and this
      // starts straight away; otherwise `start` picks it up
      if (ctx.state === "running") this.begin();
      this.emit();
    } catch {
      // no file, or a codec the browser will not take: the site is silent,
      // which is the right failure for background music
      this.loaded = false;
      this.loading = false;
      this.emit();
    }
  }

  /** first pass of the track */
  private begin() {
    if (!this.ctx || this.playing) return;
    this.playing = true;
    this.play(this.ctx.currentTime + 0.03, true);
  }

  /** schedule one pass of the track, and arrange for the one after it */
  private play(when: number, first = false) {
    const ctx = this.ctx;
    const buf = this.buffer;
    if (!ctx || !buf || !this.master) return;

    const { start, end } = this.body;
    const len = end - start;
    const xf = Math.min(XFADE, len / 3);
    const fadeIn = first ? Math.min(FIRST_IN, xf) : xf;

    const src = ctx.createBufferSource();
    src.buffer = buf;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, when);
    g.gain.setValueCurveAtTime(UP, when, fadeIn);
    g.gain.setValueCurveAtTime(DOWN, when + len - xf, xf);
    src.connect(g).connect(this.master);
    src.start(when, start, len + 0.05);

    // the next pass begins while this one is still fading out
    const next = when + len - xf;
    const wake = Math.max(50, (next - ctx.currentTime - LOOKAHEAD) * 1000);
    window.setTimeout(() => this.play(next), wake);
  }

  private target() {
    if (this.prefs.muted) return 0;
    return this.prefs.volume * 0.8 * (this.ducked ? DUCK : 1);
  }

  private apply(timeConstant = 0.25) {
    if (!this.master || !this.ctx) return;
    this.master.gain.cancelScheduledValues(this.ctx.currentTime);
    this.master.gain.setTargetAtTime(this.target(), this.ctx.currentTime, timeConstant);
  }

  /** mute and the volume slider are two views of one thing: muting parks the
   *  slider at zero, unmuting brings it back to where it was */
  setMuted(muted: boolean) {
    if (muted) {
      const keep = this.prefs.volume > 0 ? this.prefs.volume : this.prefs.lastVolume;
      this.prefs = { muted: true, volume: 0, lastVolume: keep || DEFAULT_VOLUME };
    } else {
      const back = this.prefs.lastVolume > 0 ? this.prefs.lastVolume : DEFAULT_VOLUME;
      this.prefs = { muted: false, volume: back, lastVolume: back };
      this.start();
    }
    this.apply();
    this.emit();
  }

  /** dragging the slider to zero is muting; dragging it back up unmutes */
  setVolume(volume: number) {
    const v = Math.min(1, Math.max(0, volume));
    this.prefs = {
      muted: v === 0,
      volume: v,
      lastVolume: v > 0 ? v : this.prefs.lastVolume || DEFAULT_VOLUME,
    };
    if (v > 0) this.start();
    this.apply(0.08);
    this.emit();
  }

  /** the video has its own sound; get out of its way, slowly */
  setDucked(ducked: boolean) {
    if (this.ducked === ducked) return;
    this.ducked = ducked;
    this.apply(ducked ? 0.45 : 1.1);
  }
}

export const ambience = new Ambience();

// Download and decode immediately. Playback still waits for a real gesture,
// but by then there is nothing left to do but resume the context.
if (!ambience.prefs.muted) ambience.prepare();

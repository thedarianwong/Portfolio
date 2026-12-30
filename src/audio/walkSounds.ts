// The Hall of Fame walk-in, "The Induction", as sound (M4-5). Made in code with Web Audio: no files, no
// libraries, $0. It is driven by the 'walkin:beat' event, one call per beat start (src/audio/audio.ts wires it).
//
// What you hear, beat by beat (docs/walkins/walk-of-fame/treatment.md):
//   turn    the crowd murmur falls away
//   pull    a low rumble starts and rises, with a thin riser over it
//   tunnel  footsteps, each quicker than the last
//   hold    near silence (a soft rumble only if the room is late)
//   hit     one deep boom, wide, with a long hall tail
//   glide   a softer boom as each side frame lights
//   crown   the biggest boom, then a warm brass-like swell that resolves and fades in about 1.5 s
//
// The booms and the rumble carry upper harmonics (a sawtooth through a falling low-pass and a mid
// "thump"), because a phone speaker cannot play below about 150 Hz and would otherwise play nothing.
// The frame booms climb E1, A1, B1, E2 and the brass lands on E major, so the build-up resolves.
//
// Everything goes through one walk mix and a limiter, so nothing clips. A skip fades the mix in 0.1 s and
// every source is stopped by 0.2 s. Reverb and noise buffers are built once per context, outside a beat.
import { WALK_TUNING } from '../paths/tuning';

const T = WALK_TUNING.projects;
export type Ctx = BaseAudioContext;
/** What the shared beats (turn, pull, tunnel, hold) read from a room's tuning. */
export interface SharedTuning {
  turn: { duration: number };
  pull: { duration: number };
  hold: { duration: number };
}

/** The fade a skip, an interruption, Sound Off or a hidden tab gets. */
export const FADE_SECONDS = 0.1;
export const SILENT_BY_SECONDS = 0.2;
/** The brass swell is gone this long after it starts. */
export const BRASS_SECONDS = 1.5;
export const FLOOR = 0.0001;

/** Where the frame booms sit: E1, A1, B1, E2 (Hz). */
const NOTE = { hit: 41.2, left: 55, right: 61.74, crown: 82.41 } as const;
/** E major for the brass: E3, B3, E4, G#4. */
const CHORD = [164.81, 246.94, 329.63, 415.3] as const;

const buffers = new WeakMap<Ctx, { noise: AudioBuffer; hall: AudioBuffer }>();

function lcg(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return (s / 0xffffffff) * 2 - 1;
  };
}

/** Builds (once per context) the looping noise and the hall's impulse response. Safe to call early. */
export function prepareWalkBuffers(ctx: Ctx): { noise: AudioBuffer; hall: AudioBuffer } {
  const have = buffers.get(ctx);
  if (have !== undefined) return have;
  const rate = ctx.sampleRate;
  const noise = ctx.createBuffer(1, Math.ceil(rate * 2), rate);
  const n = noise.getChannelData(0);
  const rnd = lcg(7);
  for (let i = 0; i < n.length; i++) n[i] = rnd();
  // A stone hall: 2.4 s, stereo, the tail getting darker as it dies.
  const length = Math.ceil(rate * 2.4);
  const hall = ctx.createBuffer(2, length, rate);
  for (let c = 0; c < 2; c++) {
    const data = hall.getChannelData(c);
    const r = lcg(101 + c * 977);
    let lp = 0;
    const pre = Math.floor(rate * 0.018);
    for (let i = pre; i < length; i++) {
      const t = (i - pre) / rate;
      const k = Math.min(0.97, 0.25 + t * 0.35); // more smoothing later = darker
      lp = lp * k + r() * (1 - k);
      data[i] = lp * Math.exp(-t * 2.6) * 2.2;
    }
  }
  const made = { noise, hall };
  buffers.set(ctx, made);
  return made;
}

/** Sets `param` to the first point at `at` plus its time, then ramps to each next point. Times are offsets. */
export function curve(param: AudioParam, at: number, points: ReadonlyArray<readonly [number, number]>, linear = false): void {
  const [t0, v0] = points[0]!;
  param.setValueAtTime(Math.max(FLOOR, v0), at + t0);
  for (let i = 1; i < points.length; i++) {
    const [t, v] = points[i]!;
    if (linear) param.linearRampToValueAtTime(v, at + t);
    else param.exponentialRampToValueAtTime(Math.max(FLOOR, v), at + t);
  }
}

export interface WalkOptions {
  /** Reduced motion plays the same beats in 2.4 s, so the in-beat times shrink with them. */
  compact?: boolean;
}

/** One walk-in's sound: created at its first beat, released after its tail. */
export class WalkVoice {
  protected readonly bus: GainNode;
  private readonly limiter: DynamicsCompressorNode;
  private readonly send: GainNode;
  private readonly hall: ConvolverNode;
  protected readonly live = new Set<AudioScheduledSourceNode>();
  private readonly nodes: AudioNode[] = [];
  private rumbleDuck: GainNode | null = null;
  private lateBed: { gain: GainNode; sources: AudioScheduledSourceNode[] } | null = null;
  private pad: GainNode | null = null;
  readonly createdAt: number;
  private stopped = false;
  private readonly played = new Set<string>();

  constructor(
    protected readonly ctx: Ctx,
    out: AudioNode,
    protected readonly opts: WalkOptions = {},
    private readonly t: SharedTuning = T,
  ) {
    const { hall } = prepareWalkBuffers(ctx);
    this.createdAt = ctx.currentTime;
    this.bus = ctx.createGain();
    this.bus.gain.value = 0.72; // headroom under the limiter
    this.limiter = ctx.createDynamicsCompressor();
    // A brick-wall-ish limiter: nothing the layers add up to gets past about -2 dBFS.
    this.limiter.threshold.value = -6;
    this.limiter.knee.value = 0;
    this.limiter.ratio.value = 20;
    this.limiter.attack.value = 0.002;
    this.limiter.release.value = 0.15;
    this.hall = ctx.createConvolver();
    this.hall.buffer = hall;
    this.send = ctx.createGain();
    this.send.gain.value = 1;
    this.send.connect(this.hall);
    const wet = ctx.createGain();
    wet.gain.value = 0.9;
    this.hall.connect(wet);
    wet.connect(this.bus);
    this.bus.connect(this.limiter);
    this.limiter.connect(out);
    this.nodes.push(this.bus, this.limiter, this.send, this.hall, wet);
  }

  /** Plays one beat that starts at `at` (context time). */
  beat(name: string, at: number): void {
    // Each beat plays once, even if its event arrives twice.
    if (this.stopped || this.played.has(name)) return;
    this.played.add(name);
    switch (name) {
      case 'turn':
        this.turn(at);
        break;
      case 'pull':
        this.pull(at);
        break;
      case 'tunnel':
        this.tunnel(at);
        break;
      case 'hold':
        this.hold(at);
        break;
      // The Hall of Fame's own booms: a room with beats of its own never plays them.
      case 'hit':
        if (this.hasBooms) this.hit(at);
        break;
      case 'glide':
        if (this.hasBooms) this.glide(at);
        break;
      case 'crown':
        if (this.hasBooms) this.crown(at);
        break;
      default:
        this.room(name, at);
        break;
    }
  }

  /** True for the Hall of Fame only: its hit, glide and crown booms. */
  protected readonly hasBooms: boolean = true;

  /** A room's own beats. The Hall of Fame has none beyond the ones above. */
  protected room(name: string, at: number): void {
    void name;
    void at;
  }

  /** Fades the walk in 0.1 s and stops every source by 0.2 s. Safe to call twice. */
  stop(at = this.ctx.currentTime): void {
    if (this.stopped) return;
    this.stopped = true;
    this.bus.gain.cancelScheduledValues(at);
    this.bus.gain.setValueAtTime(this.bus.gain.value, at);
    this.bus.gain.linearRampToValueAtTime(0, at + FADE_SECONDS);
    for (const s of [...this.live]) {
      try {
        s.stop(at + SILENT_BY_SECONDS);
      } catch {
        // Already stopped.
      }
    }
  }

  /** Disconnects the mix. Call after the last source has ended (a stop, or the tail of the last boom). */
  dispose(): void {
    for (const s of this.live) {
      try {
        s.stop();
      } catch {
        // Already stopped.
      }
      s.disconnect();
    }
    this.live.clear();
    for (const n of this.nodes) n.disconnect();
    this.nodes.length = 0;
  }

  // ---- building blocks -------------------------------------------------------------------------

  protected track<N extends AudioScheduledSourceNode>(node: N, start: number, end: number): N {
    node.start(start);
    node.stop(end);
    this.live.add(node);
    node.onended = () => {
      this.live.delete(node);
      node.disconnect();
    };
    return node;
  }

  protected gain(to: AudioNode, wet = 0): GainNode {
    const g = this.ctx.createGain();
    g.gain.value = 0;
    g.connect(to);
    if (wet > 0) {
      const s = this.ctx.createGain();
      s.gain.value = wet;
      g.connect(s);
      s.connect(this.send);
    }
    return g;
  }

  protected osc(type: OscillatorType, from: number, to: number, at: number, glideTime: number, end: number, dest: AudioNode): OscillatorNode {
    const o = this.ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(from, at);
    if (to !== from) o.frequency.exponentialRampToValueAtTime(to, at + glideTime);
    o.connect(dest);
    return this.track(o, at, end);
  }

  protected noise(at: number, end: number, dest: AudioNode, loop = true): AudioBufferSourceNode {
    const s = this.ctx.createBufferSource();
    s.buffer = prepareWalkBuffers(this.ctx).noise;
    s.loop = loop;
    s.connect(dest);
    return this.track(s, at, end);
  }

  protected filter(type: BiquadFilterType, freq: number, q: number, to: AudioNode): BiquadFilterNode {
    const f = this.ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    f.connect(to);
    return f;
  }

  // ---- the beats -------------------------------------------------------------------------------

  /** The arena murmur, two bands sliding down and out. */
  protected turn(at: number): void {
    const len = this.opts.compact ? 0.9 : this.t.turn.duration;
    for (const [freq, end, level] of [[900, 300, 0.9], [380, 160, 0.7]] as const) {
      const g = this.gain(this.bus, 0.35);
      curve(g.gain, at, [[0, FLOOR], [0.04, level], [len, FLOOR]]);
      const f = this.filter('bandpass', freq, 0.8, g);
      f.frequency.setValueAtTime(freq, at);
      f.frequency.exponentialRampToValueAtTime(end, at + len);
      this.noise(at, at + len + 0.05, f);
    }
  }

  /** A low rumble that rises for the whole pull, with a thin riser over it. */
  private pull(at: number): void {
    const len = this.opts.compact ? 0.25 : this.t.pull.duration;
    const end = at + len + 0.6;
    const duck = this.gain(this.bus, 0.15);
    duck.gain.setValueAtTime(1, at);
    this.rumbleDuck = duck;
    const env = this.gain(duck);
    curve(env.gain, at, [[0, 0.02], [len, 0.3]]);
    // Sub and its upper partials: sine, a saw through a rising low-pass, and a body of noise.
    this.osc('sine', 34, 58, at, len, end, env);
    const body = this.filter('lowpass', 300, 0.7, env);
    body.frequency.setValueAtTime(300, at);
    body.frequency.exponentialRampToValueAtTime(900, at + len);
    const saw = this.osc('sawtooth', 34, 58, at, len, end, body);
    saw.detune.value = 6;
    const dirt = this.filter('lowpass', 120, 0.7, env);
    dirt.frequency.setValueAtTime(120, at);
    dirt.frequency.exponentialRampToValueAtTime(420, at + len);
    this.noise(at, end, dirt);
    // The riser: thin, climbing, the build-up.
    const rise = this.gain(duck, 0.4);
    curve(rise.gain, at, [[0, FLOOR], [len, 0.07]]);
    const rf = this.filter('lowpass', 500, 1.2, rise);
    rf.frequency.setValueAtTime(500, at);
    rf.frequency.exponentialRampToValueAtTime(2600, at + len);
    this.osc('sawtooth', 110, 330, at, len, end, rf);
    this.osc('sawtooth', 110, 330, at, len, end, rf).detune.value = -9;
  }

  /** Footsteps down the corridor, each gap shorter than the one before. */
  private tunnel(at: number): void {
    const k = this.opts.compact ? 0.5 : 1;
    // All five land inside the 0.4 s beat, so the hold that follows is clear.
    const gaps = [0, 0.127, 0.1, 0.077, 0.057];
    let t = at;
    gaps.forEach((gap, i) => {
      t += gap * k;
      this.step(t, 0.3 + i * 0.07);
    });
  }

  protected step(at: number, level: number): void {
    const g = this.gain(this.bus, 0.5);
    curve(g.gain, at, [[0, FLOOR], [0.004, level], [0.11, FLOOR]]);
    this.osc('sine', 120, 52, at, 0.09, at + 0.14, g);
    this.osc('triangle', 240, 110, at, 0.06, at + 0.14, g);
    const click = this.gain(this.bus, 0.3);
    curve(click.gain, at, [[0, FLOOR], [0.002, level * 0.5], [0.035, FLOOR]]);
    this.noise(at, at + 0.06, this.filter('bandpass', 1400, 1.1, click));
  }

  /** Near silence: the rumble is ducked to a whisper. A soft bed starts only if the black runs long. */
  private hold(at: number): void {
    const duck = this.rumbleDuck;
    if (duck !== null) {
      duck.gain.cancelScheduledValues(at);
      duck.gain.setValueAtTime(1, at);
      duck.gain.linearRampToValueAtTime(0.02, at + 0.06);
    }
    const planned = this.opts.compact ? 0.2 : this.t.hold.duration;
    const bed = this.gain(this.bus);
    const start = at + planned + 0.05;
    curve(bed.gain, start, [[0, FLOOR], [0.5, 0.1]], true);
    const sources: AudioScheduledSourceNode[] = [this.osc('sine', 42, 42, start, 0, start + 12, bed)];
    const rumble = this.filter('lowpass', 90, 0.7, bed);
    sources.push(this.noise(start, start + 12, rumble));
    this.lateBed = { gain: bed, sources };
  }

  /**
   * One boom: a sine that drops from a high start to `f`, a mid thump, a sawtooth through a falling
   * low-pass (the upper harmonics a phone can play), and a crack of noise. `tail` is its length in seconds.
   */
  private boom(at: number, f: number, level: number, tail: number, wet: number): void {
    const sub = this.gain(this.bus);
    curve(sub.gain, at, [[0, FLOOR], [0.006, level * 0.95], [tail, FLOOR]]);
    this.osc('sine', f * 2.6, f, at, 0.32, at + tail + 0.05, sub);

    const thump = this.gain(this.bus, wet);
    curve(thump.gain, at, [[0, FLOOR], [0.005, level * 0.55], [tail * 0.6, FLOOR]]);
    this.osc('triangle', f * 5, f * 2, at, 0.25, at + tail, thump);

    const grit = this.gain(this.bus, wet);
    curve(grit.gain, at, [[0, FLOOR], [0.004, level * 0.32], [tail * 0.45, FLOOR]]);
    const lp = this.filter('lowpass', 2400, 0.9, grit);
    lp.frequency.setValueAtTime(2400, at);
    lp.frequency.exponentialRampToValueAtTime(260, at + tail * 0.4);
    this.osc('sawtooth', f * 4, f * 3, at, 0.3, at + tail, lp);
    this.osc('sawtooth', f * 4, f * 3, at, 0.3, at + tail, lp).detune.value = 11;

    const crack = this.gain(this.bus, wet * 1.4);
    curve(crack.gain, at, [[0, FLOOR], [0.002, level * 0.6], [0.4, FLOOR]]);
    const nf = this.filter('lowpass', 4200, 0.7, crack);
    nf.frequency.setValueAtTime(4200, at);
    nf.frequency.exponentialRampToValueAtTime(250, at + 0.35);
    this.noise(at, at + 0.5, nf);
  }

  /** The hall bursts open: one deep, wide boom with a long tail, and a gold rise that climbs behind it. */
  private hit(at: number): void {
    this.rumbleDuck?.gain.cancelScheduledValues(at);
    this.rumbleDuck?.gain.setValueAtTime(this.rumbleDuck.gain.value, at);
    this.rumbleDuck?.gain.linearRampToValueAtTime(0, at + 0.05);
    if (this.lateBed !== null) {
      const { gain, sources } = this.lateBed;
      gain.gain.cancelScheduledValues(at);
      gain.gain.setValueAtTime(gain.gain.value, at);
      gain.gain.linearRampToValueAtTime(0, at + 0.06);
      for (const s of sources) s.stop(at + 0.1);
      this.lateBed = null;
    }
    this.boom(at, NOTE.hit, 1.25, 2.6, 0.8);
    // The hall's air opening up: a soft chord that swells under the boom.
    const air = this.gain(this.bus, 0.6);
    curve(air.gain, at, [[0, FLOOR], [0.5, 0.05], [1.4, FLOOR]], false);
    for (const hz of [82.41, 123.47, 164.81]) this.osc('triangle', hz, hz, at, 0, at + 1.5, air);
  }

  /** A softer boom as each side frame lights, climbing: A1 on the left, B1 on the right. */
  private glide(at: number): void {
    const span = this.opts.compact ? 0.4 : T.glide.duration;
    const scale = span / T.glide.duration;
    this.boom(at + T.glide.left.at * scale, NOTE.left, 0.55, 1.5, 0.7);
    this.boom(at + T.glide.right.at * scale, NOTE.right, 0.62, 1.6, 0.7);
    // A pad builds under the walk towards the crown.
    const pad = this.gain(this.bus, 0.5);
    curve(pad.gain, at, [[0, FLOOR], [span, 0.06]]);
    for (const hz of [82.41, 123.47]) this.osc('triangle', hz, hz, at, 0, at + span + 1.6, pad);
    this.pad = pad;
  }

  /** The centre frame: the biggest boom, then brass that swells, resolves on E major and fades. */
  private crown(at: number): void {
    const centre = at + T.crown.centre.at;
    this.boom(centre, NOTE.crown, 1, 2.4, 0.9);
    if (this.pad !== null) {
      this.pad.gain.cancelScheduledValues(at);
      this.pad.gain.setValueAtTime(this.pad.gain.value, at);
      this.pad.gain.linearRampToValueAtTime(0, at + 0.9);
    }
    this.brass(centre + 0.05);
  }

  /** Detuned saws through a moving low-pass, scooped up into the chord; gone BRASS_SECONDS after `at`. */
  private brass(at: number): void {
    const out = this.gain(this.bus, 0.55);
    curve(out.gain, at, [[0, FLOOR], [0.38, 0.2], [0.85, 0.2], [BRASS_SECONDS, FLOOR]]);
    const lp = this.filter('lowpass', 400, 0.9, out);
    lp.frequency.setValueAtTime(400, at);
    lp.frequency.exponentialRampToValueAtTime(2800, at + 0.5);
    lp.frequency.exponentialRampToValueAtTime(900, at + BRASS_SECONDS);
    const end = at + BRASS_SECONDS + 0.05;
    for (const hz of CHORD) {
      for (const cents of [-8, 8]) {
        const o = this.ctx.createOscillator();
        o.type = 'sawtooth';
        o.frequency.setValueAtTime(hz * 0.944, at); // a whole step... almost: scooped up into place
        o.frequency.exponentialRampToValueAtTime(hz, at + 0.3);
        o.detune.value = cents;
        o.connect(lp);
        this.track(o, at, end);
      }
    }
    this.osc('sine', CHORD[0] / 2, CHORD[0] / 2, at, 0, end, out);
  }
}

export interface WalkSounds {
  /** Builds the noise and hall buffers now (call when the context is first made, never inside a beat). */
  prepare(ctx: AudioContext): void;
  /**
   * One beat. `play` is false while muted, hidden or in simple mode: nothing is created, and a walk that is
   * under way is faded out. A skipped beat or an 'interrupted' one fades the walk and plays nothing.
   */
  beat(ctx: AudioContext, out: AudioNode, name: string, skipped: boolean, play: boolean): void;
  /** True while a walk-in's sound is live, so the context is not suspended under it. */
  active(): boolean;
  /** Fade out now (Sound Off, a hidden tab, simple mode). */
  stop(): void;
  dispose(): void;
}

/** Makes the voice for one walk-in. Each room with its own beats passes its own. */
export type VoiceFactory = (ctx: Ctx, out: AudioNode, opts: WalkOptions) => WalkVoice;

export function createWalkSounds(opts: WalkOptions = {}, make: VoiceFactory = (c, o, w) => new WalkVoice(c, o, w)): WalkSounds {
  let voice: WalkVoice | null = null;
  /** A walk that has ended naturally and is only ringing out its hall tail. */
  let tail: WalkVoice | null = null;
  let ctxOf: BaseAudioContext | null = null;
  /** Every pending clean-up. A second stop must never cancel the first one's: its nodes would stay for good. */
  const pending = new Set<ReturnType<typeof setTimeout>>();
  function later(fn: () => void, ms: number): ReturnType<typeof setTimeout> {
    const id = setTimeout(() => {
      pending.delete(id);
      fn();
    }, ms);
    pending.add(id);
    return id;
  }
  let tailRelease: ReturnType<typeof setTimeout> | undefined;

  function fadeTail(): void {
    const t = tail;
    tail = null;
    if (t === null) return;
    // Its natural-end timer is replaced by the fade's own.
    if (tailRelease !== undefined) {
      clearTimeout(tailRelease);
      pending.delete(tailRelease);
    }
    t.stop();
    later(() => t.dispose(), SILENT_BY_SECONDS * 1000 + 100);
  }

  function end(fade: boolean): void {
    const v = voice;
    voice = null;
    if (fade) fadeTail();
    if (v === null) return;
    if (fade) {
      v.stop();
      later(() => v.dispose(), SILENT_BY_SECONDS * 1000 + 100);
    } else {
      // The natural end: the last boom's hall tail still rings, then the nodes go. Leaving the room, Sound
      // Off, a hidden tab or simple mode during the tail fades it like any other stop.
      fadeTail();
      tail = v;
      tailRelease = later(() => {
        if (tail === v) tail = null;
        v.dispose();
      }, 5000);
    }
  }

  return {
    prepare(ctx) {
      prepareWalkBuffers(ctx);
    },
    beat(ctx, out, name, skipped, play) {
      if (skipped || name === 'interrupted' || !play) {
        end(true);
        return;
      }
      if (name === 'end') {
        end(false);
        return;
      }
      // A second 'turn' straight after the first is the same event; a later one is a new walk-in.
      // The Retirement has no turn: its first beat, `dim`, starts the walk; the Shoot Around's is `alone`.
      const first = name === 'turn' || name === 'dim' || name === 'alone';
      if (first && voice !== null) {
        if (ctx.currentTime - voice.createdAt < 0.5) return;
        end(true);
      }
      if (first) fadeTail();
      if (voice === null || ctxOf !== ctx) {
        voice = make(ctx, out, opts);
        ctxOf = ctx;
      }
      voice.beat(name, ctx.currentTime + 0.02);
    },
    active: () => voice !== null || tail !== null,
    stop() {
      end(true);
    },
    dispose() {
      for (const id of pending) clearTimeout(id);
      pending.clear();
      voice?.dispose();
      tail?.dispose();
      voice = null;
      tail = null;
    },
  };
}

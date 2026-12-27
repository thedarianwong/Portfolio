// The Locker room's and the Film room's walk-ins as sound (M5). Made in code with Web Audio, like the Walk of Fame's
// (walkSounds.ts): no files, no libraries, $0, and the same rules. They share its mix, limiter, hall, skip fade and
// "each beat once". The shared beats (turn, pull, tunnel, hold: the crowd falling away and the rumble) are the base
// class's, read from each room's own tuning. Every cue time here is an offset inside a beat, taken from WALK_TUNING,
// so the sound follows any retiming. Reduced motion plays the beats in 2.4 s, so the offsets shrink with them.
//
// Locker room, "Got Traded":
//   buzz    two buzzes as the phone comes up, then footsteps slowing down the hallway
//   door    the last two steps, which stop at the door; a latch, then the hinge as it swings
//   locker  the plate slides in and lands with a solid click; a soft electric tick as its lamp comes on
// Film room, "The Layup":
//   drive   two dribbles and the runner's steps
//   layup   a breath, then the ball leaves the hand
//   score   the ball off the glass, the rim, the net's swish, a short crowd swell
//   freeze  the crowd is cut; a projector hum takes over
//   reveal  a whoosh for the pull-back; the hum is gone within 4 s of `end`
import { WALK_TUNING } from '../paths/tuning';
import { FLOOR, WalkVoice, createWalkSounds, curve, type Ctx, type VoiceFactory, type WalkOptions, type WalkSounds } from './walkSounds';

const W = WALK_TUNING.work;
const F = WALK_TUNING.research;

/** The projector hum is gone this long after `end` at the latest (the brief says within 4 s). */
export const HUM_AFTER_END = 2;

abstract class RoomVoice extends WalkVoice {
  protected override readonly hasBooms: boolean = false;

  /** An offset inside a beat; reduced motion shrinks it with the beats. */
  protected o(seconds: number): number {
    return this.opts.compact ? seconds * 0.25 : seconds;
  }

  /** A short filtered knock: a pitched thump with a click on top. */
  protected knock(at: number, level: number, hz: number, wet = 0.3): void {
    const g = this.gain(this.bus, wet);
    curve(g.gain, at, [[0, FLOOR], [0.003, level], [0.13, FLOOR]]);
    this.osc('sine', hz * 1.8, hz, at, 0.07, at + 0.16, g);
    const click = this.gain(this.bus, wet * 0.5);
    curve(click.gain, at, [[0, FLOOR], [0.002, level * 0.45], [0.03, FLOOR]]);
    this.noise(at, at + 0.05, this.filter('bandpass', 1500, 1, click));
  }

  /** A burst of filtered noise with a fast envelope. */
  protected burst(at: number, level: number, length: number, type: BiquadFilterType, hz: number, q = 1, wet = 0): void {
    const g = this.gain(this.bus, wet);
    curve(g.gain, at, [[0, FLOOR], [Math.min(0.004, length / 3), level], [length, FLOOR]]);
    this.noise(at, at + length + 0.03, this.filter(type, hz, q, g));
  }

  /** Noise swept through a band-pass, rising and falling over `length`. */
  protected sweep(at: number, level: number, length: number, points: ReadonlyArray<readonly [number, number]>, q: number, wet = 0.3): void {
    const g = this.gain(this.bus, wet);
    curve(g.gain, at, [[0, FLOOR], [length * 0.5, level], [length, FLOOR]]);
    const f = this.filter('bandpass', points[0]![1], q, g);
    f.frequency.setValueAtTime(points[0]![1], at);
    for (const [t, hz] of points.slice(1)) f.frequency.exponentialRampToValueAtTime(hz, at + t);
    this.noise(at, at + length + 0.05, f);
  }
}

class LockerVoice extends RoomVoice {
  constructor(ctx: Ctx, out: AudioNode, opts: WalkOptions) {
    super(ctx, out, opts, W);
  }

  protected override room(name: string, at: number): void {
    if (name === 'buzz') this.buzzBeat(at);
    else if (name === 'door') this.doorBeat(at);
    else if (name === 'locker') this.lockerBeat(at);
  }

  /** A phone on a table: a square tone and its octave, chopped fast, thin enough for a phone speaker. */
  private vibrate(at: number, length: number): void {
    const end = at + length + 0.05;
    const g = this.gain(this.bus, 0.2);
    curve(g.gain, at, [[0, FLOOR], [0.012, 0.5], [length - 0.03, 0.5], [length, FLOOR]]);
    const am = this.ctx.createGain();
    am.gain.value = 0.62;
    am.connect(g);
    const lfo = this.ctx.createGain();
    lfo.gain.value = 0.38;
    lfo.connect(am.gain);
    this.osc('sine', 42, 42, at, 0, end, lfo);
    const tone = this.filter('lowpass', 1100, 0.8, am);
    this.osc('square', 176, 176, at, 0, end, tone);
    this.osc('sawtooth', 88, 88, at, 0, end, tone);
  }

  /** The phone comes up, buzzes twice, and the walk slows to a stop. */
  private buzzBeat(at: number): void {
    const up = W.buzz.phone.at;
    const len = Math.max(0.12, this.o(0.28));
    this.vibrate(at + this.o(up + 0.1), len);
    this.vibrate(at + this.o(up + 0.5), len);
    // Each step later than the last: the pace runs out as the eyes settle on the phone.
    [[0.25, 0.26], [0.85, 0.22], [1.5, 0.18]].forEach(([t, level]) => this.step(at + this.o(t!), level!));
  }

  /** The last two steps stop at the door; the latch lifts and the hinge swings it open. */
  private doorBeat(at: number): void {
    const stepEnd = W.door.step.duration;
    this.step(at + this.o(stepEnd * 0.45), 0.2);
    this.step(at + this.o(stepEnd * 0.95), 0.26); // the last one, then nothing
    const swing = W.door.swing;
    // Latch: two small metal clicks, the second lighter.
    this.knock(at + this.o(swing.at - 0.12), 0.18, 380, 0.4);
    this.burst(at + this.o(swing.at - 0.06), 0.16, 0.04, 'highpass', 2600, 1, 0.3);
    // Hinge: a thin creak that rises and falls over the swing.
    const from = at + this.o(swing.at);
    const len = this.o(swing.duration);
    const creak = this.gain(this.bus, 0.35);
    curve(creak.gain, from, [[0, FLOOR], [len * 0.35, 0.1], [len, FLOOR]]);
    const band = this.filter('bandpass', 700, 7, creak);
    const saw = this.osc('sawtooth', 150, 215, from, len * 0.5, from + len + 0.05, band);
    saw.frequency.exponentialRampToValueAtTime(165, from + len);
    saw.detune.value = 9;
  }

  /** The plate slides in and lands with a solid click, then its lamp ticks on. */
  private lockerBeat(at: number): void {
    const plate = W.locker.plate;
    const land = at + this.o(plate.at + plate.duration);
    // It accelerates in (power2.in): a rising rush that stops dead.
    this.sweep(at + this.o(plate.at), 0.2, this.o(plate.duration), [[0, 260], [this.o(plate.duration), 2600]], 1.2, 0.2);
    this.knock(land, 0.55, 150, 0.35);
    this.burst(land, 0.3, 0.05, 'highpass', 1800, 0.8, 0.4);
    // The lamp: a soft electric tick and a thin rise as it warms.
    const lamp = at + this.o(W.locker.lampAndJersey.at) + 0.03;
    this.burst(lamp, 0.16, 0.025, 'highpass', 4200, 1);
    const glow = this.gain(this.bus, 0.3);
    curve(glow.gain, lamp, [[0, FLOOR], [0.02, 0.05], [0.4, FLOOR]]);
    this.osc('sine', 420, 1700, lamp, 0.25, lamp + 0.45, glow);
  }
}

class FilmVoice extends RoomVoice {
  private crowd: GainNode | null = null;

  constructor(ctx: Ctx, out: AudioNode, opts: WalkOptions) {
    super(ctx, out, opts, F);
  }

  protected override room(name: string, at: number): void {
    if (name === 'drive') this.driveBeat(at);
    else if (name === 'layup') this.layupBeat(at);
    else if (name === 'score') this.scoreBeat(at);
    else if (name === 'freeze') this.freezeBeat(at);
    else if (name === 'reveal') this.revealBeat(at);
  }

  /** A dribble: a hollow thump that drops in pitch. */
  private dribble(at: number, level: number): void {
    const g = this.gain(this.bus, 0.3);
    curve(g.gain, at, [[0, FLOOR], [0.004, level], [0.16, FLOOR]]);
    this.osc('sine', 150, 78, at, 0.09, at + 0.2, g);
    this.burst(at, level * 0.4, 0.03, 'lowpass', 1100, 0.8);
  }

  private driveBeat(at: number): void {
    const gather = F.drive.gather.at;
    [0.2, 0.8].forEach((t) => this.dribble(at + this.o(t), 0.5));
    // The runner's steps between the dribbles, the last at the gather before the jump.
    [[0.5, 0.2], [1.05, 0.24], [gather, 0.28]].forEach(([t, level]) => this.step(at + this.o(t!), level!));
  }

  private layupBeat(at: number): void {
    // A short breath in, then the ball leaves the hand.
    const b = this.gain(this.bus, 0.2);
    const from = at + this.o(0.05);
    curve(b.gain, from, [[0, FLOOR], [this.o(0.16), 0.12], [this.o(0.4), FLOOR]]);
    const band = this.filter('bandpass', 850, 0.7, b);
    band.frequency.setValueAtTime(850, from);
    band.frequency.exponentialRampToValueAtTime(1300, from + this.o(0.35));
    this.noise(from, from + this.o(0.45), band);
    this.burst(at + this.o(F.layup.lift.duration), 0.12, 0.09, 'lowpass', 2800, 0.7, 0.2);
  }

  private scoreBeat(at: number): void {
    // Off the glass: a hollow knock and a ring.
    this.knock(at + this.o(0.02), 0.5, 230, 0.5);
    const ring = this.gain(this.bus, 0.5);
    curve(ring.gain, at + this.o(0.02), [[0, FLOOR], [0.004, 0.12], [0.3, FLOOR]]);
    this.osc('triangle', 520, 470, at + this.o(0.02), 0.2, at + this.o(0.02) + 0.35, ring);
    // A tick on the rim, then the net.
    this.burst(at + this.o(0.16), 0.14, 0.03, 'highpass', 2400, 1, 0.3);
    this.burst(at + this.o(0.3), 0.3, 0.45, 'highpass', 3200, 0.7, 0.25);
    // The crowd swells, and is cut at the freeze.
    const swell = this.gain(this.bus, 0.4);
    const from = at + this.o(0.3);
    curve(swell.gain, from, [[0, FLOOR], [this.o(0.5), 0.2]], true);
    const band = this.filter('bandpass', 650, 0.5, swell);
    band.frequency.setValueAtTime(650, from);
    band.frequency.exponentialRampToValueAtTime(1100, from + this.o(0.5));
    this.noise(from, from + this.o(1.2), band);
    this.crowd = swell;
  }

  private freezeBeat(at: number): void {
    if (this.crowd !== null) {
      this.crowd.gain.cancelScheduledValues(at);
      this.crowd.gain.setValueAtTime(this.crowd.gain.value, at);
      this.crowd.gain.linearRampToValueAtTime(0, at + 0.05);
      this.crowd = null;
    }
    // The projector: a mains hum and its second harmonic, with the film's flutter, cut in at once and gone well within
    // 4 s of `end` (the end beat is freeze + reveal after this one starts).
    const toEnd = this.o(F.freeze.duration + F.reveal.duration);
    const gone = at + toEnd + HUM_AFTER_END;
    const hum = this.gain(this.bus, 0.15);
    curve(hum.gain, at, [[0, FLOOR], [0.03, 0.13], [toEnd * 0.4, 0.13]]);
    hum.gain.linearRampToValueAtTime(0.1, at + toEnd + 0.4);
    hum.gain.exponentialRampToValueAtTime(FLOOR, gone);
    // The flutter scales the hum (a gain in series), so it cannot keep it alive after the fade.
    const film = this.ctx.createGain();
    film.gain.value = 0.88;
    film.connect(hum);
    const flutter = this.ctx.createGain();
    flutter.gain.value = 0.12;
    flutter.connect(film.gain);
    const lp = this.filter('lowpass', 520, 0.7, film);
    const end = gone + 0.05;
    this.osc('sawtooth', 50, 50, at, 0, end, lp);
    this.osc('sine', 100, 100, at, 0, end, lp);
    this.osc('sine', 24, 24, at, 0, end, flutter);
  }

  private revealBeat(at: number): void {
    const len = this.o(F.reveal.back.duration);
    this.sweep(at + this.o(F.reveal.back.at), 0.34, len, [[0, 240], [len * 0.5, 2300], [len, 520]], 0.9, 0.4);
  }
}

const voice =
  (Make: new (ctx: Ctx, out: AudioNode, opts: WalkOptions) => WalkVoice): VoiceFactory =>
  (ctx, out, opts) =>
    new Make(ctx, out, opts);

/** The sound of the Locker room's walk-in. */
export function createLockerSounds(opts: WalkOptions = {}): WalkSounds {
  return createWalkSounds(opts, voice(LockerVoice));
}

/** The sound of the Film room's walk-in. */
export function createFilmSounds(opts: WalkOptions = {}): WalkSounds {
  return createWalkSounds(opts, voice(FilmVoice));
}

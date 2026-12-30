// The Locker room's and the Film room's walk-ins as sound (M5). Made in code with Web Audio, like the Hall of Fame's
// (walkSounds.ts): no files, no libraries, $0, and the same rules. They share its mix, limiter, hall, skip fade and
// "each beat once". The shared beats (turn, pull, tunnel, hold: the crowd falling away and the rumble) are the base
// class's, read from each room's own tuning. Every cue time here is an offset inside a beat, taken from WALK_TUNING,
// so the sound follows any retiming. Reduced motion plays the beats in 2.4 s, so the offsets shrink with them.
//
// Locker room, "Got Traded":
//   buzz    two buzzes as the phone comes up, then footsteps slowing down the hallway
//   door    the last two steps, which stop at the door; a latch, then the hinge as it swings
//   locker  the plate slides in and lands with a solid click; a soft electric tick as its lamp comes on
// The Retirement (education), docs/walkins/rafters/treatment.md:
//   dim      the murmur falls to a hush
//   sixteen  E3, a low note that keeps ringing
//   eighteen G#3, the next note up
//   rise     pulley clicks spaced by the lift's own curve; a slow clap that thickens
//   retired  B3 completes the chord, one deep hit, full applause; the applause is gone 2 s after `end`
// Press Conference, "Next Question" (docs/walkins/press-conference/treatment.md):
//   stairs    three steps up the side of the stage; a murmuring room comes up and stays until the question
//   flash     soft camera shutters at the flash times, a few voices calling
//   sit       a chair, then a tap on the mic with a short thump
//   question  the room goes quiet; nothing at `end`
// Shoot Around, "Step Back" (docs/walkins/shoot-around/treatment.md):
//   alone     the arena empties to silence; one bounce, with the echo of a big empty hall
//   dribble   two bounces with the same echo, a soft step
//   stepback  one shoe squeak
//   release   time slows down: everything drops low, and a low hum holds under the flight
//   flight    one soft note per interest, going up a scale, as the ball passes its sign
//   swish     real speed: a clean swish and one bounce; the hum is gone
// Film room, "The Layup":
//   drive   two dribbles and the runner's steps
//   layup   a breath, then the ball leaves the hand
//   score   the ball off the glass, the rim, the net's swish, a short crowd swell
//   freeze  the crowd is cut; a projector hum takes over
//   reveal  a whoosh for the pull-back; the hum is gone within 4 s of `end`
import { DROP_SECONDS, RIM_LEVEL, SLOW_SECONDS, passAt } from '../paths/roomSets';
import { WALK_TUNING } from '../paths/tuning';
import { FLOOR, WalkVoice, createWalkSounds, curve, type Ctx, type VoiceFactory, type WalkOptions, type WalkSounds } from './walkSounds';

const W = WALK_TUNING.work;
const F = WALK_TUNING.research;

/**
 * The cue times of the two new walk-ins, in seconds, as offsets inside each beat. Durations and moves come from
 * WALK_TUNING.press and .personal and the ball's numbers from roomSets.ts (camera-dev), so the sound follows any retiming.
 * The camera shutters are the one number here that is not theirs: they are in this one place, and scene-dev's flash
 * times must match them.
 */
const P = WALK_TUNING.press;
const S = WALK_TUNING.personal;
export const PRESS_CUES = {
  turn: P.turn,
  pull: P.pull,
  tunnel: P.tunnel,
  hold: P.hold,
  /** A foot on each of the three steps, a moment before the eyes lift for it. */
  stairs: { duration: P.stairs.duration, steps: [0, 1, 2].map((k) => P.stairs.step.at + k * P.stairs.step.every - 0.05) },
  /** Never two at once and at most three in any second, as the lights flash. The one place for them. */
  flash: { duration: P.flash.duration, shutters: [0.2, 0.62, 1.0, 1.4], calls: [0.35, 0.95, 1.3] },
  /** The chair as the visitor goes down; the tap once the dip has settled. */
  sit: { duration: P.sit.duration, chair: P.sit.down.at, tap: P.sit.down.at + P.sit.down.duration + P.sit.dip.duration * 0.8 },
  question: { duration: P.question.duration, hush: 0.6 },
} as const;

export const SHOOT_CUES = {
  /** One bounce as the ball is taken off the floor. */
  alone: { duration: S.alone.duration, bounce: S.alone.duration - S.alone.pickUp },
  /** The floor is hit at 1.5 s and 2.1 s of the moment (when the visitor already faces the hoop). */
  dribble: { duration: S.dribble.duration, bounces: [1.5 - S.alone.duration, 2.1 - S.alone.duration], step: 0.5 },
  stepback: { duration: S.stepback.duration, squeak: 0.25 },
  release: { duration: S.release.duration },
  /** The arc in slow motion: sign i of n is passed at signTime(i, n). */
  flight: { duration: S.flight.duration },
  /** The net at once; the floor after it is heard, not seen, so it stays soft: first hit, then two smaller ones. */
  swish: { duration: S.swish.duration, bounce: DROP_SECONDS - 0.7, later: [DROP_SECONDS - 0.2, DROP_SECONDS] },
  /** Darian's seven interests; main.ts passes the real count. */
  interests: 7,
} as const;

/** Semitones of the climbing scale (a pentatonic, so any two notes sit well), from G3. */
const SCALE = [0, 2, 4, 7, 9] as const;
const ROOT_HZ = 196;
/** The note for interest `i`: up the scale, an octave every five. */
export function interestHz(i: number): number {
  return ROOT_HZ * 2 ** ((SCALE[i % SCALE.length]! + 12 * Math.floor(i / SCALE.length)) / 12);
}
/** Seconds from the start of `flight` to the moment the ball passes sign `i` of `n`: passAt, over the slow arc. */
export function signTime(i: number, n: number): number {
  return (SLOW_SECONDS * passAt(i, n)) / RIM_LEVEL;
}

/** The projector hum is gone this long after `end` at the latest (the brief says within 4 s). */
export const HUM_AFTER_END = 2;

/**
 * The Retirement's cue times in seconds from `dim`, from the walk-in's own numbers (WALK_TUNING.education), so the
 * sound follows any retiming. The lift is the heave and the pull together.
 */
export interface RetirementCues {
  dim: { duration: number };
  sixteen: { at: number };
  eighteen: { at: number };
  rise: { at: number };
  /** The lift: SFU on its rope, `sine.inOut`. */
  lift: { at: number; duration: number };
  retired: { at: number };
  end: { at: number };
}
export function retirementCues(): RetirementCues {
  const E = WALK_TUNING.education;
  const sixteen = E.dim.duration;
  const eighteen = sixteen + E.sixteen.duration;
  const rise = eighteen + E.eighteen.duration;
  const retired = rise + E.rise.duration;
  const lift = rise + E.rise.weight.at;
  return {
    dim: { duration: sixteen },
    sixteen: { at: sixteen },
    eighteen: { at: eighteen },
    rise: { at: rise },
    lift: { at: lift, duration: retired - lift },
    retired: { at: retired },
    end: { at: retired + E.retired.duration },
  };
}

/** E3, G#3, B3 (Hz): the chord that completes as SFU settles. */
const RETIRE_NOTES = { sixteen: 164.81, eighteen: 207.65, retired: 246.94 } as const;
/** The applause is gone this long after `end`. */
export const APPLAUSE_AFTER_END = 2;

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

class RetirementVoice extends RoomVoice {
  private readonly cues = retirementCues();
  private seed = 20260;

  constructor(ctx: Ctx, out: AudioNode, opts: WalkOptions) {
    const c = retirementCues();
    super(ctx, out, opts, { turn: c.dim, pull: { duration: 0 }, hold: { duration: 0 } });
  }

  /** Repeatable chance, so a clap's pitch and timing vary but never differ between runs. */
  private rnd(): number {
    this.seed = (this.seed * 1664525 + 1013904223) >>> 0;
    return this.seed / 0xffffffff;
  }

  protected override room(name: string, at: number): void {
    if (name === 'dim') this.turn(at);
    else if (name === 'sixteen') this.note(at, RETIRE_NOTES.sixteen, 0.2, this.cues.sixteen.at);
    else if (name === 'eighteen') this.note(at, RETIRE_NOTES.eighteen, 0.2, this.cues.eighteen.at);
    else if (name === 'rise') this.riseBeat(at);
    else if (name === 'retired') this.retiredBeat(at);
  }

  /** Seconds from this beat to `end`, however far it is into the walk. */
  private toEnd(since: number): number {
    return this.o(this.cues.end.at - since);
  }

  /** A soft organ-like note that holds until just after `end` and fades with the applause. `since` is its beat's cue time. */
  private note(at: number, hz: number, level: number, since: number): void {
    const g = this.gain(this.bus, 0.55);
    const gone = at + this.toEnd(since) + APPLAUSE_AFTER_END - 0.4;
    curve(g.gain, at, [[0, FLOOR], [0.35, level]], true);
    g.gain.setValueAtTime(level, Math.max(at + 0.35, gone - 1.2));
    g.gain.exponentialRampToValueAtTime(FLOOR, gone);
    const lp = this.filter('lowpass', 900, 0.7, g);
    this.osc('triangle', hz, hz, at, 0, gone + 0.05, lp);
    this.osc('sine', hz * 2, hz * 2, at, 0, gone + 0.05, lp).detune.value = 4;
    this.osc('sine', hz / 2, hz / 2, at, 0, gone + 0.05, g);
  }

  /** One clap: a short band-passed burst, pitched a little differently each time. */
  private clap(at: number, level: number): void {
    const f = 900 + this.rnd() * 2400;
    const g = this.gain(this.bus, 0.25);
    curve(g.gain, at, [[0, FLOOR], [0.002, level], [0.012 + this.rnd() * 0.02, level * 0.4], [0.05, FLOOR]]);
    this.noise(at, at + 0.07, this.filter('bandpass', f, 0.7 + this.rnd() * 1.6, g));
  }

  private riseBeat(at: number): void {
    const c = this.cues;
    const from = this.o(c.lift.at - c.rise.at);
    const len = this.o(c.lift.duration);
    // Pulley clicks: equal steps of rope, so they bunch where the lift is quick (sine.inOut) and thin out at both ends.
    const clicks = this.opts.compact ? 6 : 16;
    for (let k = 1; k < clicks; k++) {
      const t = (Math.acos(1 - (2 * k) / clicks) / Math.PI) * len;
      const speed = Math.sin((Math.PI * t) / len);
      this.burst(at + from + t, 0.07 + 0.07 * speed, 0.02, 'bandpass', 2200 + 900 * speed, 3, 0.15);
      this.knock(at + from + t + 0.004, 0.05 + 0.05 * speed, 420, 0.1);
    }
    // A slow clap: each hit a little sooner than the last, with more hands each time.
    let t = this.o(0.5);
    const stop = from + len;
    for (let k = 0; t < stop; k++) {
      const hands = Math.min(7, 1 + Math.floor(k * 0.9));
      for (let h = 0; h < hands; h++) this.clap(at + t + this.rnd() * 0.05 * (1 + k * 0.2), (0.07 + 0.015 * k) * (0.6 + this.rnd() * 0.4));
      t += this.o(Math.max(0.5, 1 - k * 0.1));
    }
  }

  private retiredBeat(at: number): void {
    this.note(at, RETIRE_NOTES.retired, 0.2, this.cues.retired.at);
    // One deep hit: a falling sine with upper body a phone can play.
    const hit = this.gain(this.bus, 0.5);
    curve(hit.gain, at, [[0, FLOOR], [0.01, 0.6], [0.9, FLOOR]]);
    this.osc('sine', 90, 40, at, 0.3, at + 1, hit);
    const body = this.filter('lowpass', 420, 0.8, hit);
    this.osc('sawtooth', 90, 45, at, 0.3, at + 1, body);
    this.knock(at, 0.4, 110, 0.4);
    // Applause: many hands. Density climbs in 0.6 s, holds to `end`, then thins out until it is gone 2 s later.
    const toEnd = this.toEnd(this.cues.retired.at);
    const total = toEnd + APPLAUSE_AFTER_END;
    const rise = Math.min(0.6, toEnd / 2);
    const shape = (t: number): number => (t < rise ? 0.2 + (0.8 * t) / rise : t < toEnd ? 1 : Math.max(0, 1 - (t - toEnd) / APPLAUSE_AFTER_END));
    for (let t = 0.02; t < total - 0.05; ) {
      const s = shape(t);
      this.clap(at + t, 0.17 * s * (0.35 + this.rnd() * 0.65));
      t += (1 / (10 + 40 * s)) * (0.5 + this.rnd());
    }
    // The room's body under the hands, on the same shape.
    const bed = this.gain(this.bus, 0.3);
    curve(bed.gain, at, [[0, FLOOR], [rise, 0.05], [toEnd, 0.05], [total, FLOOR]]);
    const band = this.filter('bandpass', 1100, 0.45, bed);
    this.noise(at, at + total + 0.05, band);
  }
}

class PressVoice extends RoomVoice {
  private seed = 20281;

  constructor(ctx: Ctx, out: AudioNode, opts: WalkOptions) {
    super(ctx, out, opts, PRESS_CUES);
  }

  private rnd(): number {
    this.seed = (this.seed * 1664525 + 1013904223) >>> 0;
    return this.seed / 0xffffffff;
  }

  protected override room(name: string, at: number): void {
    if (name === 'stairs') this.stairsBeat(at);
    else if (name === 'flash') this.flashBeat(at);
    else if (name === 'sit') this.sitBeat(at);
    else if (name === 'question') this.questionBeat(at);
  }

  /** Three steps up, then the room's murmur, which lasts until the question and is gone `hush` seconds into it. */
  private stairsBeat(at: number): void {
    const C = PRESS_CUES;
    C.stairs.steps.forEach((t, i) => this.step(at + this.o(t), 0.24 + i * 0.04));
    const total = this.o(C.stairs.duration + C.flash.duration + C.sit.duration + C.question.hush);
    const from = at + this.o(0.3);
    const len = total - this.o(0.3);
    const env = this.gain(this.bus, 0.35);
    curve(env.gain, from, [[0, FLOOR], [this.o(0.8), 0.2], [len - this.o(C.question.hush) - this.o(0.2), 0.2], [len, FLOOR]], true);
    // Voices wobble the level slowly, so it breathes like people and not like static.
    const wobble = this.ctx.createGain();
    wobble.gain.value = 0.7;
    wobble.connect(env);
    const lfo = this.ctx.createGain();
    lfo.gain.value = 0.3;
    lfo.connect(wobble.gain);
    this.osc('sine', 0.7, 0.7, from, 0, from + len + 0.05, lfo);
    for (const [hz, q] of [[520, 0.6], [1050, 0.5]] as const) this.noise(from, from + len + 0.05, this.filter('bandpass', hz, q, wobble));
  }

  /** A short, soft shutter: two clicks a hair apart. */
  private shutter(at: number): void {
    this.burst(at, 0.15, 0.03, 'highpass', 3400, 1, 0.25);
    this.burst(at + 0.045, 0.09, 0.025, 'highpass', 2400, 1, 0.25);
  }

  /** A voice calling out: two formant bands over a falling saw, brief and quiet. */
  private call(at: number): void {
    const len = 0.22;
    const hz = 120 + this.rnd() * 60;
    const g = this.gain(this.bus, 0.3);
    curve(g.gain, at, [[0, FLOOR], [0.05, 0.035], [len, FLOOR]]);
    const saw = this.osc('sawtooth', hz * 1.1, hz, at, len, at + len + 0.03, this.filter('bandpass', 700, 4, g));
    saw.detune.value = 5;
    this.osc('sawtooth', hz * 1.1, hz, at, len, at + len + 0.03, this.filter('bandpass', 1250, 5, g));
  }

  private flashBeat(at: number): void {
    for (const t of PRESS_CUES.flash.shutters) this.shutter(at + this.o(t));
    for (const t of PRESS_CUES.flash.calls) this.call(at + this.o(t));
  }

  /** The chair scrapes and settles; then a tap on the mic and its short thump. */
  private sitBeat(at: number): void {
    const C = PRESS_CUES.sit;
    this.sweep(at + this.o(C.chair), 0.14, this.o(0.3), [[0, 320], [this.o(0.3), 900]], 1.1, 0.2);
    this.knock(at + this.o(C.chair + 0.3), 0.3, 110, 0.3);
    const tap = at + this.o(C.tap);
    this.burst(tap, 0.22, 0.03, 'bandpass', 2200, 1.2, 0.2);
    const thump = this.gain(this.bus, 0.2);
    curve(thump.gain, tap, [[0, FLOOR], [0.008, 0.4], [0.16, FLOOR]]);
    this.osc('sine', 95, 48, tap, 0.1, tap + 0.2, thump);
  }

  /** The murmur's own fade did the hush; one low settle, then quiet. */
  private questionBeat(at: number): void {
    this.knock(at + this.o(PRESS_CUES.question.hush), 0.08, 70, 0.4);
  }
}

class ShootVoice extends RoomVoice {
  private hum: GainNode | null = null;
  private readonly interests: number;

  constructor(ctx: Ctx, out: AudioNode, opts: ShootOptions) {
    super(ctx, out, opts, { turn: SHOOT_CUES.alone, pull: { duration: 0 }, hold: { duration: 0 } });
    this.interests = Math.max(1, Math.round(opts.interests ?? SHOOT_CUES.interests));
  }

  protected override room(name: string, at: number): void {
    if (name === 'alone') this.aloneBeat(at);
    else if (name === 'dribble') this.dribbleBeat(at);
    else if (name === 'stepback') this.stepbackBeat(at);
    else if (name === 'release') this.releaseBeat(at);
    else if (name === 'flight') this.flightBeat(at);
    else if (name === 'swish') this.swishBeat(at);
  }

  /** A bounce in a big empty hall: the thump, and three quieter, darker echoes after it. */
  private bounce(at: number, level: number, echoes = true): void {
    const hit = (t: number, l: number, hz: number): void => {
      const g = this.gain(this.bus, 0.9);
      curve(g.gain, t, [[0, FLOOR], [0.004, l], [0.2, FLOOR]]);
      this.osc('sine', hz * 1.9, hz, t, 0.09, t + 0.24, g);
      this.burst(t, l * 0.35, 0.03, 'lowpass', 1000, 0.8, 0.6);
    };
    hit(at, level, 150);
    if (echoes) [[0.27, 0.4, 120], [0.55, 0.22, 100], [0.9, 0.11, 85]].forEach(([d, k, hz]) => hit(at + d!, level * k!, hz!));
  }

  /** The crowd's murmur falls away (the base's turn), and one bounce rings in what is left. */
  private aloneBeat(at: number): void {
    this.turn(at);
    this.bounce(at + this.o(SHOOT_CUES.alone.bounce), 0.4);
  }

  private dribbleBeat(at: number): void {
    const C = SHOOT_CUES.dribble;
    C.bounces.forEach((t) => this.bounce(at + this.o(t), 0.5));
    this.step(at + this.o(C.step), 0.14);
  }

  /** A rubber squeak: a quick rising whistle with a band of noise under it. */
  private stepbackBeat(at: number): void {
    const from = at + this.o(SHOOT_CUES.stepback.squeak);
    const g = this.gain(this.bus, 0.3);
    curve(g.gain, from, [[0, FLOOR], [0.02, 0.07], [0.09, 0.05], [0.14, FLOOR]]);
    this.osc('sine', 1500, 2700, from, 0.12, from + 0.17, g);
    this.osc('sine', 2250, 4050, from, 0.12, from + 0.17, g);
    this.burst(from, 0.08, 0.12, 'bandpass', 3000, 3, 0.3);
    this.step(from + this.o(0.3), 0.18);
  }

  /** Time slows: a falling sweep, and a low hum that holds under the whole flight. */
  private releaseBeat(at: number): void {
    const len = this.o(SHOOT_CUES.release.duration);
    const drop = this.gain(this.bus, 0.5);
    curve(drop.gain, at, [[0, FLOOR], [0.03, 0.2], [len, FLOOR]]);
    this.osc('sine', 700, 70, at, len, at + len + 0.05, drop);
    this.sweep(at, 0.16, len, [[0, 3200], [len, 180]], 0.9, 0.4);
    // The hum: held until the swish takes it away.
    const total = this.o(SHOOT_CUES.release.duration + SHOOT_CUES.flight.duration);
    const hum = this.gain(this.bus, 0.3);
    curve(hum.gain, at, [[0, FLOOR], [len, 0.1], [total - 0.05, 0.1], [total, FLOOR]], true);
    this.osc('sine', 49, 49, at, 0, at + total + 0.05, hum);
    this.osc('sine', 98, 98, at, 0, at + total + 0.05, hum).detune.value = 6;
    this.hum = hum;
  }

  /** One soft note per interest, going up the scale as the ball passes its sign. */
  private flightBeat(at: number): void {
    for (let i = 0; i < this.interests; i++) {
      const t = at + this.o(signTime(i, this.interests));
      const hz = interestHz(i);
      const g = this.gain(this.bus, 0.7);
      curve(g.gain, t, [[0, FLOOR], [0.02, 0.15], [1.1, FLOOR]]);
      const lp = this.filter('lowpass', 1800, 0.7, g);
      this.osc('triangle', hz, hz, t, 0, t + 1.15, lp);
      this.osc('sine', hz * 2, hz * 2, t, 0, t + 1.15, lp).detune.value = 3;
    }
  }

  /** Real speed: the hum goes, a clean swish, then the ball on the floor, softly. */
  private swishBeat(at: number): void {
    if (this.hum !== null) {
      this.hum.gain.cancelScheduledValues(at);
      this.hum.gain.setValueAtTime(this.hum.gain.value, at);
      this.hum.gain.linearRampToValueAtTime(0, at + 0.05);
      this.hum = null;
    }
    this.burst(at + 0.02, 0.34, 0.4, 'highpass', 3400, 0.7, 0.3);
    // The floor is heard and not seen: soft, the first with its echo, then two smaller hits.
    this.bounce(at + this.o(SHOOT_CUES.swish.bounce), 0.22);
    SHOOT_CUES.swish.later.forEach((t, k) => this.bounce(at + this.o(t), 0.1 - k * 0.04, false));
  }
}

const voice =
  (Make: new (ctx: Ctx, out: AudioNode, opts: WalkOptions) => WalkVoice): VoiceFactory =>
  (ctx, out, opts) =>
    new Make(ctx, out, opts);

export interface ShootOptions extends WalkOptions {
  /** How many interests the arc carries (one note each). Defaults to Darian's seven. */
  interests?: number;
}

/** The sound of the Press Conference's walk-in. */
export function createPressSounds(opts: WalkOptions = {}): WalkSounds {
  return createWalkSounds(opts, voice(PressVoice));
}

/** The sound of the Shoot Around's walk-in. */
export function createShootAroundSounds(opts: ShootOptions = {}): WalkSounds {
  return createWalkSounds(opts, (ctx, out, o) => new ShootVoice(ctx, out, { ...o, interests: opts.interests }));
}

/** The sound of the Locker room's walk-in. */
export function createLockerSounds(opts: WalkOptions = {}): WalkSounds {
  return createWalkSounds(opts, voice(LockerVoice));
}

/** The sound of The Retirement's walk-in. */
export function createRetirementSounds(opts: WalkOptions = {}): WalkSounds {
  return createWalkSounds(opts, voice(RetirementVoice));
}

/** The sound of the Film room's walk-in. */
export function createFilmSounds(opts: WalkOptions = {}): WalkSounds {
  return createWalkSounds(opts, voice(FilmVoice));
}

// Synthesized shot sounds (FR-20): no samples, no files. Each sound is at most 600 ms, starts and
// ends with a short ramp so nothing clicks, and peaks well under 1 before the master gain.
import type { ShotResult } from '../types';

export const MAX_SOUND_SECONDS = 0.6;

const noiseCache = new WeakMap<BaseAudioContext, AudioBuffer>();

function noise(ctx: BaseAudioContext): AudioBuffer {
  let buffer = noiseCache.get(ctx);
  if (buffer === undefined) {
    buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * 0.5), ctx.sampleRate);
    const data = buffer.getChannelData(0);
    // Fixed seed: the same sound every time, and no Math.random in the hot path.
    let seed = 12345;
    for (let i = 0; i < data.length; i++) {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      data[i] = (seed / 0xffffffff) * 2 - 1;
    }
    noiseCache.set(ctx, buffer);
  }
  return buffer;
}

/** A gain envelope: ramp up in `attack`, then fall exponentially to near zero by `length`. */
function envelope(ctx: BaseAudioContext, out: AudioNode, at: number, peak: number, attack: number, length: number): GainNode {
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.linearRampToValueAtTime(peak, at + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
  gain.connect(out);
  return gain;
}

/** Filtered noise: the whoosh of the release and the swish of the net. */
function noiseBurst(
  ctx: BaseAudioContext,
  out: AudioNode,
  at: number,
  o: { type: BiquadFilterType; from: number; to: number; q: number; peak: number; attack: number; length: number },
): void {
  const source = ctx.createBufferSource();
  source.buffer = noise(ctx);
  const filter = ctx.createBiquadFilter();
  filter.type = o.type;
  filter.Q.value = o.q;
  filter.frequency.setValueAtTime(o.from, at);
  filter.frequency.exponentialRampToValueAtTime(o.to, at + o.length);
  source.connect(filter);
  filter.connect(envelope(ctx, out, at, o.peak, o.attack, o.length));
  source.start(at);
  source.stop(at + o.length + 0.02);
}

/** A struck tone: the rim clank and the bounce. */
function tone(
  ctx: BaseAudioContext,
  out: AudioNode,
  at: number,
  o: { type: OscillatorType; from: number; to: number; peak: number; length: number },
): void {
  const osc = ctx.createOscillator();
  osc.type = o.type;
  osc.frequency.setValueAtTime(o.from, at);
  osc.frequency.exponentialRampToValueAtTime(o.to, at + o.length);
  osc.connect(envelope(ctx, out, at, o.peak, 0.004, o.length));
  osc.start(at);
  osc.stop(at + o.length + 0.02);
}

/** Release: a short rising air whoosh. */
export function playWhoosh(ctx: BaseAudioContext, out: AudioNode, at = ctx.currentTime): void {
  noiseBurst(ctx, out, at, { type: 'bandpass', from: 500, to: 2400, q: 0.9, peak: 0.35, attack: 0.05, length: 0.3 });
}

function net(ctx: BaseAudioContext, out: AudioNode, at: number, peak: number): void {
  noiseBurst(ctx, out, at, { type: 'highpass', from: 5000, to: 1800, q: 0.5, peak, attack: 0.008, length: 0.38 });
}

function clank(ctx: BaseAudioContext, out: AudioNode, at: number): void {
  // Two inharmonic partials read as metal; short enough to stay a tick, not a ring.
  tone(ctx, out, at, { type: 'triangle', from: 1180, to: 1050, peak: 0.3, length: 0.28 });
  tone(ctx, out, at, { type: 'sine', from: 1870, to: 1700, peak: 0.16, length: 0.2 });
}

function bounce(ctx: BaseAudioContext, out: AudioNode, at: number): void {
  tone(ctx, out, at, { type: 'sine', from: 190, to: 70, peak: 0.45, length: 0.2 });
  tone(ctx, out, at + 0.24, { type: 'sine', from: 160, to: 70, peak: 0.2, length: 0.16 });
}

/** Contact: swish through the net, in off the rim, or a soft bounce on a miss. */
export function playLanded(ctx: BaseAudioContext, out: AudioNode, result: ShotResult, at = ctx.currentTime): void {
  if (result === 'swish') {
    net(ctx, out, at, 0.4);
  } else if (result === 'rim-in') {
    clank(ctx, out, at);
    net(ctx, out, at + 0.07, 0.25);
  } else {
    bounce(ctx, out, at);
  }
}

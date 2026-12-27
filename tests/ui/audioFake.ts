// A minimal fake AudioContext for the audio tests: it records the graph so tests can check levels and lengths.
export interface FakeParam {
  value: number;
  ramps: { to: number; at: number }[];
  setValueAtTime(v: number, t: number): void;
  linearRampToValueAtTime(v: number, t: number): void;
  exponentialRampToValueAtTime(v: number, t: number): void;
  cancelScheduledValues(t: number): void;
}

function param(initial = 0): FakeParam {
  const p: FakeParam = {
    value: initial,
    ramps: [],
    setValueAtTime(v) {
      p.value = v;
    },
    linearRampToValueAtTime(v, t) {
      p.ramps.push({ to: v, at: t });
    },
    exponentialRampToValueAtTime(v, t) {
      p.ramps.push({ to: v, at: t });
    },
    cancelScheduledValues() {
      p.ramps.length = 0;
    },
  };
  return p;
}

export interface FakeNode {
  kind: string;
  gain: FakeParam;
  frequency: FakeParam;
  Q: FakeParam;
  type: string;
  buffer: unknown;
  threshold: FakeParam;
  knee: FakeParam;
  ratio: FakeParam;
  attack: FakeParam;
  release: FakeParam;
  detune: FakeParam;
  loop: boolean;
  onended: (() => void) | null;
  disconnected: boolean;
  started: number | null;
  stopped: number | null;
  connect(n: unknown): unknown;
  disconnect(): void;
  start(t: number): void;
  stop(t: number): void;
}

export class FakeContext {
  static made: FakeContext[] = [];
  state: 'suspended' | 'running' | 'closed' = 'suspended';
  currentTime = 0;
  sampleRate = 8000;
  destination = { kind: 'destination' };
  nodes: FakeNode[] = [];
  resumes = 0;
  suspends = 0;

  constructor() {
    FakeContext.made.push(this);
  }
  private node(kind: string): FakeNode {
    const n: FakeNode = {
      kind,
      gain: param(1),
      frequency: param(440),
      Q: param(1),
      type: '',
      buffer: null,
      threshold: param(),
      knee: param(),
      ratio: param(),
      attack: param(),
      release: param(),
      detune: param(),
      loop: false,
      onended: null,
      disconnected: false,
      disconnect() {
        n.disconnected = true;
      },
      started: null,
      stopped: null,
      connect: (x) => x,
      start(t) {
        n.started = t;
      },
      stop(t) {
        n.stopped = t;
      },
    };
    this.nodes.push(n);
    return n;
  }
  createGain() {
    return this.node('gain');
  }
  createOscillator() {
    return this.node('osc');
  }
  createBufferSource() {
    return this.node('source');
  }
  createDynamicsCompressor() {
    return this.node('compressor');
  }
  createConvolver() {
    return this.node('convolver');
  }
  createBiquadFilter() {
    return this.node('filter');
  }
  createBuffer(_c: number, length: number) {
    return { length, getChannelData: () => new Float32Array(length) };
  }
  resume() {
    this.resumes++;
    this.state = 'running';
    return Promise.resolve();
  }
  suspend() {
    this.suspends++;
    this.state = 'suspended';
    return Promise.resolve();
  }
  close() {
    this.state = 'closed';
    return Promise.resolve();
  }
}

export const asContext = (c: FakeContext) => c as unknown as AudioContext;

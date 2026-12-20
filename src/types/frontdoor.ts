// The front door (src/shot/) is a 2D canvas module with no Three.js (CLAUDE.md).

export interface FrontDoorApi {
  mount(canvas: HTMLCanvasElement): void;
  /** Called once when a shot goes in; returns an unsubscribe function. */
  onMade(fn: (result: { tries: number }) => void): () => void;
  dispose(): void;
}

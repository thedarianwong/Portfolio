// `?fps=1` (debug and preview builds only, see hall.ts): frames per second, the worst frame in the last 2 s, the pixel
// ratio, the tier and the backend, as small text over the scene. Draws nothing in the canvas; it is a page element.
export interface FpsInfo {
  backend: string;
  tier: string;
  pixelRatio: number;
}

export function mountFpsOverlay(info: () => FpsInfo): () => void {
  const el = document.createElement('pre');
  el.setAttribute('aria-hidden', 'true');
  el.style.cssText = 'position:fixed;left:6px;bottom:6px;margin:0;padding:3px 5px;font:10px/1.3 ui-monospace,monospace;background:rgba(0,0,0,.55);color:#cfe1ff;pointer-events:none;z-index:99';
  document.body.appendChild(el);
  const frames: Array<[number, number]> = [];
  let last = performance.now();
  let raf = 0;
  let shown = 0;
  const loop = (now: number): void => {
    frames.push([now, now - last]);
    last = now;
    while (frames.length > 1 && now - (frames[0] as [number, number])[0] > 2000) frames.shift();
    if (now - shown > 250) {
      shown = now;
      const span = now - (frames[0] as [number, number])[0];
      const fps = span > 0 ? ((frames.length - 1) * 1000) / span : 0;
      const worst = Math.max(...frames.map((f) => f[1]));
      const i = info();
      el.textContent = `${fps.toFixed(0)} fps  worst ${worst.toFixed(0)} ms\ndpr ${i.pixelRatio}  ${i.tier}  ${i.backend}`;
    }
    raf = requestAnimationFrame(loop);
  };
  raf = requestAnimationFrame(loop);
  return () => {
    cancelAnimationFrame(raf);
    el.remove();
  };
}

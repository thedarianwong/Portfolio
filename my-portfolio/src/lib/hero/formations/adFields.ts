import { smoothstep } from '../buffers';
import { LAND_A, LAND_B, SEED, SHOT_SECONDS } from '../constants';
import { beatTimes, skillBars, workHistory } from '../content';
import { gaussian, mulberry32 } from '../rng';
import {
  OUT_A,
  OUT_B,
  OUT_G,
  OUT_R,
  OUT_X,
  OUT_Y,
  inkOf,
  type Formation,
  type Viewport,
} from '../types';

/*
 * The five canvas fields of the ad, kept together because they are small and
 * share the same helpers and colour rules. One file per formation would be
 * five files of thirty lines each with the same five imports.
 *
 * Shared rules, learned the hard way building the skyline:
 *  - Spend particles on EDGES, not on area fill, or the shape will not read.
 *  - Marks use vp.ink so they stay legible on paper and on a saturated field.
 *  - Positions are a pure function of (i, t) -- no clocks, no frame state.
 */

/** Working rect: on mobile the field sits above the caption block. */
function region(vp: Viewport) {
  if (vp.mobile) {
    return { x0: 18, x1: vp.w - 18, y0: vp.h * 0.52, y1: vp.h * 0.88 };
  }
  return { x0: vp.w * 0.08, x1: vp.w * 0.92, y0: vp.h * 0.2, y1: vp.h * 0.82 };
}

function write(
  out: Float32Array,
  x: number,
  y: number,
  vp: Viewport,
  alpha: number,
): void {
  const [r, g, b] = inkOf(vp);
  out[OUT_X] = x;
  out[OUT_Y] = y;
  out[OUT_R] = r;
  out[OUT_G] = g;
  out[OUT_B] = b;
  out[OUT_A] = alpha < 0 ? 0 : alpha > 1 ? 1 : alpha;
}

/* ------------------------------------------------------------------ DRIFT */
/** HOOK and CLOSE. Sparse ambient motion -- quiet, but never still. */
export function createDriftFormation(): Formation {
  let hx = new Float32Array(0);
  let hy = new Float32Array(0);

  return {
    id: 'drift',
    layout(vp, buf) {
      const rand = mulberry32(SEED ^ 0x0d11);
      hx = new Float32Array(buf.n);
      hy = new Float32Array(buf.n);
      for (let i = 0; i < buf.n; i++) {
        hx[i] = rand() * vp.w;
        hy[i] = rand() * vp.h;
      }
    },
    sample(i, t, vp, buf, out) {
      const ph = buf.ph[i] * 6.2832;
      // Slow lissajous wander. Amplitude scales with depth so the near layer
      // visibly outruns the far one.
      const amp = 16 + buf.z[i] * 26;
      const x = hx[i] + Math.sin(t * 0.33 + ph) * amp;
      const y = hy[i] + Math.cos(t * 0.27 + ph * 1.3) * amp * 0.7;
      write(out, x, y, vp, 0.12 + buf.r2[i] * 0.2);
    },
  };
}

/* ------------------------------------------------------------------ NOISE */
/** PROBLEM. A dense storm: unreadable on purpose. */
export function createNoiseFormation(): Formation {
  let hx = new Float32Array(0);
  let hy = new Float32Array(0);

  return {
    id: 'noise',
    layout(vp, buf) {
      const rand = mulberry32(SEED ^ 0x0a05);
      hx = new Float32Array(buf.n);
      hy = new Float32Array(buf.n);
      for (let i = 0; i < buf.n; i++) {
        hx[i] = Math.min(vp.w, Math.max(0, vp.w * 0.5 + gaussian(rand) * vp.w * 0.34));
        hy[i] = Math.min(vp.h, Math.max(0, vp.h * 0.5 + gaussian(rand) * vp.h * 0.36));
      }
    },
    sample(i, t, vp, buf, out) {
      const ph = buf.ph[i] * 6.2832;
      // Churns hardest through the middle of the beat, settling at the edges
      // so the cuts in and out are not violent.
      const heat = 0.35 + 0.65 * Math.sin((t / SHOT_SECONDS) * Math.PI);
      const amp = (34 + buf.r1[i] * 70) * heat;
      const x = hx[i] + Math.sin(t * 2.1 + ph * 3.1) * amp;
      const y = hy[i] + Math.cos(t * 1.7 + ph * 2.3) * amp;
      write(out, x, y, vp, (0.2 + buf.r2[i] * 0.3) * (0.6 + 0.4 * heat));
    },
  };
}

/* ------------------------------------------------------------------- LINE */
/** PRODUCT. The storm collapses into one readable series, then candles. */
export function createLineFormation(): Formation {
  const C = 44;
  const closes = new Float32Array(C);
  let lx = new Float32Array(0);
  let ly = new Float32Array(0);
  let candleX = new Float32Array(0);
  let candleY = new Float32Array(0);

  {
    const rand = mulberry32(SEED ^ 0x1c2e);
    let p = 0.5;
    for (let k = 0; k < C; k++) {
      p = Math.min(0.92, Math.max(0.08, p + gaussian(rand) * 0.07 + 0.006));
      closes[k] = p;
    }
  }

  return {
    id: 'line',
    layout(vp, buf) {
      const r = region(vp);
      lx = new Float32Array(buf.n);
      ly = new Float32Array(buf.n);
      candleX = new Float32Array(buf.n);
      candleY = new Float32Array(buf.n);
      const bandW = (r.x1 - r.x0) / C;

      for (let i = 0; i < buf.n; i++) {
        // Along-the-line position, so the series reads as one continuous mark.
        const u = i / (buf.n - 1);
        const f = u * (C - 1);
        const k0 = Math.floor(f);
        const k1 = Math.min(k0 + 1, C - 1);
        const fr = f - k0;
        lx[i] = r.x0 + u * (r.x1 - r.x0);
        const v = closes[k0] * (1 - fr) + closes[k1] * fr;
        ly[i] = r.y1 - v * (r.y1 - r.y0);

        const ck = i % C;
        candleX[i] = r.x0 + (ck + 0.5) * bandW + (buf.r2[i] - 0.5) * bandW * 0.55;
        const top = r.y1 - closes[ck] * (r.y1 - r.y0);
        candleY[i] = top + (buf.r3[i] - 0.5) * (r.y1 - r.y0) * 0.1;
      }
    },
    sample(i, t, vp, buf, out) {
      // Line first, candles after LAND_A -- the series resolves, then gains
      // structure, which is the whole "raw in, decisions out" idea.
      const toCandles = smoothstep(LAND_A, LAND_B, t);
      const x = lx[i] + (candleX[i] - lx[i]) * toCandles;
      const y = ly[i] + (candleY[i] - ly[i]) * toCandles;
      const shimmer = Math.sin(t * 1.6 + buf.ph[i] * 8) * 0.8;
      write(out, x, y + shimmer, vp, 0.5 + buf.r2[i] * 0.4);
    },
  };
}

/* ------------------------------------------------------------------- BARS */
/** SPECS. One bar per real skill category, stamped on derived beat times. */
export function createBarsFormation(): Formation {
  const bars = skillBars();
  const times = beatTimes(bars.length);
  let barX = new Float32Array(0);
  let barOf = new Int32Array(0);
  let topY = new Float32Array(0);
  let baseY = 0;

  return {
    id: 'bars',
    layout(vp, buf) {
      const r = region(vp);
      const n = bars.length || 1;
      const bandW = (r.x1 - r.x0) / n;
      const bodyW = bandW * 0.56;
      baseY = r.y1;
      barX = new Float32Array(buf.n);
      barOf = new Int32Array(buf.n);
      topY = new Float32Array(buf.n);

      for (let i = 0; i < buf.n; i++) {
        const k = i % n;
        barOf[i] = k;
        barX[i] = r.x0 + (k + 0.5) * bandW + (buf.r2[i] - 0.5) * bodyW;
        topY[i] = r.y1 - (bars[k]?.ratio ?? 0) * (r.y1 - r.y0);
      }
    },
    sample(i, t, vp, buf, out) {
      const k = barOf[i];
      const stamp = times[k] ?? LAND_B;
      // Each bar grows into its own stamp and then HOLDS -- blow past it at
      // speed and you still land on a complete chart.
      const grow = smoothstep(stamp - 0.55, stamp, t);
      const top = baseY + (topY[i] - baseY) * grow;

      // Edge band at the bar top, fill beneath it, dimmer.
      const isEdge = buf.r1[i] > 0.58;
      const y = isEdge
        ? top + (buf.r3[i] - 0.5) * 3
        : top + (baseY - top) * Math.pow(buf.r3[i], 0.7);
      write(out, barX[i], y, vp, (isEdge ? 0.85 : 0.3) * (0.25 + 0.75 * grow));
    },
  };
}

/* ---------------------------------------------------------------- NETWORK */
/** LEADERSHIP. Clusters around a few hubs -- teams, not a crowd. */
export function createNetworkFormation(): Formation {
  const HUBS = 3;
  let hubX = new Float32Array(0);
  let hubY = new Float32Array(0);
  let ofHub = new Int32Array(0);
  let orbit = new Float32Array(0);

  return {
    id: 'network',
    layout(vp, buf) {
      const r = region(vp);
      hubX = new Float32Array(HUBS);
      hubY = new Float32Array(HUBS);
      for (let k = 0; k < HUBS; k++) {
        hubX[k] = r.x0 + ((k + 0.5) / HUBS) * (r.x1 - r.x0);
        hubY[k] = (r.y0 + r.y1) / 2 + (k % 2 === 0 ? -1 : 1) * (r.y1 - r.y0) * 0.12;
      }
      ofHub = new Int32Array(buf.n);
      orbit = new Float32Array(buf.n);
      const rand = mulberry32(SEED ^ 0x0e77);
      for (let i = 0; i < buf.n; i++) {
        ofHub[i] = Math.floor(rand() * HUBS);
        // Radius biased inward so hubs read as dense cores with sparse halos.
        orbit[i] = Math.pow(rand(), 1.7) * Math.min(vp.w, vp.h) * 0.22;
      }
    },
    sample(i, t, vp, buf, out) {
      const k = ofHub[i];
      // Inner particles orbit faster, like a real force graph settling.
      const speed = 0.5 / (orbit[i] * 0.01 + 0.6);
      const ang = buf.ph[i] * 6.2832 + t * speed;
      const x = hubX[k] + Math.cos(ang) * orbit[i];
      const y = hubY[k] + Math.sin(ang) * orbit[i] * 0.52;
      write(out, x, y, vp, 0.2 + (1 - orbit[i] / (Math.min(vp.w, vp.h) * 0.22)) * 0.45);
    },
  };
}

/* ---------------------------------------------------------------- CANDLES */
/** PROJECTS. A watchlist: many small series side by side. */
export function createCandlesFormation(): Formation {
  const C = 30;
  const open = new Float32Array(C);
  const close = new Float32Array(C);
  let cx = new Float32Array(0);
  let cy = new Float32Array(0);
  let ofCandle = new Int32Array(0);

  {
    const rand = mulberry32(SEED ^ 0x0ca5);
    let p = 0.5;
    for (let k = 0; k < C; k++) {
      open[k] = p;
      p = Math.min(0.9, Math.max(0.1, p + gaussian(rand) * 0.09 + 0.008));
      close[k] = p;
    }
  }

  return {
    id: 'candles',
    layout(vp, buf) {
      const r = region(vp);
      const bandW = (r.x1 - r.x0) / C;
      cx = new Float32Array(buf.n);
      cy = new Float32Array(buf.n);
      ofCandle = new Int32Array(buf.n);
      for (let i = 0; i < buf.n; i++) {
        const k = i % C;
        ofCandle[i] = k;
        // A quarter of the particles form the wick, the rest the body.
        const isWick = buf.r1[i] < 0.26;
        const bodyW = bandW * 0.5;
        cx[i] = r.x0 + (k + 0.5) * bandW + (isWick ? 0 : (buf.r2[i] - 0.5) * bodyW);
        const hi = Math.max(open[k], close[k]) + 0.06;
        const lo = Math.min(open[k], close[k]) - 0.06;
        const v = isWick
          ? lo + (hi - lo) * buf.r3[i]
          : Math.min(open[k], close[k]) +
            Math.abs(close[k] - open[k]) * buf.r3[i];
        cy[i] = r.y1 - v * (r.y1 - r.y0);
      }
    },
    sample(i, t, vp, buf, out) {
      // Candles breathe rather than sit, so the field is never frozen.
      const k = ofCandle[i];
      const pulse = Math.sin(t * 1.1 + k * 0.4) * 1.6;
      const bull = close[k] >= open[k];
      write(out, cx[i], cy[i] + pulse, vp, bull ? 0.55 : 0.4);
    },
  };
}

/* --------------------------------------------------------------- PIPELINE */
/** PROOF. Flow through three nodes, with real employers arriving. */
export function createPipelineFormation(): Formation {
  const work = workHistory();
  const NODES = [0.18, 0.5, 0.82];

  return {
    id: 'pipeline',
    layout() {
      /* purely parametric -- nothing to precompute */
    },
    sample(i, t, vp, buf, out) {
      const r = region(vp);
      const mid = (r.y0 + r.y1) / 2;
      // Travel along the pipe, wrapping. Rate varies per particle so the
      // stream has texture rather than marching in lockstep.
      const rate = 0.1 + buf.r3[i] * 0.09;
      const u = (buf.r2[i] + t * rate) % 1;
      const x = r.x0 + u * (r.x1 - r.x0);

      // Bunch tight at each node, spray wide between them.
      let near = 1;
      for (const n of NODES) near = Math.min(near, Math.abs(u - n));
      const spread = (vp.mobile ? 0.05 : 0.1) * vp.h * smoothstep(0, 0.16, near) + 3;
      const y = mid + buf.lane[i] * spread + Math.sin(u * 16 + buf.ph[i] * 6) * 2.5;

      // Fade in and out at the mouths so particles do not pop at the edges.
      const edge = smoothstep(0, 0.05, u) * (1 - smoothstep(0.94, 1, u));
      write(out, x, y, vp, (0.35 + buf.r2[i] * 0.45) * edge);
    },
    furniture(uctx, weight, t, vp) {
      if (weight < 0.05) return;
      const r = region(vp);
      const mid = (r.y0 + r.y1) / 2;
      const times = beatTimes(work.length);
      const [ir, ig, ib] = inkOf(vp);
      const ink = (alpha: number) => `rgba(${ir},${ig},${ib},${alpha * weight})`;

      uctx.font = `500 ${vp.mobile ? 9 : 11}px var(--font-mono), ui-monospace, monospace`;
      uctx.textAlign = 'center';
      uctx.textBaseline = 'middle';

      // Node rings.
      uctx.lineWidth = 1.5;
      for (const n of NODES) {
        uctx.strokeStyle = ink(0.8);
        uctx.beginPath();
        uctx.arc(r.x0 + n * (r.x1 - r.x0), mid, vp.mobile ? 13 : 19, 0, 6.2832);
        uctx.stroke();
      }

      // Employer arrivals. The one still ongoing stays dashed and unfilled --
      // derived from the data, so it follows the resume rather than a literal.
      work.forEach((w, k) => {
        const at = times[k] ?? LAND_B;
        const on = smoothstep(at - 0.3, at, t);
        if (on <= 0.01) return;
        const u = work.length > 1 ? 0.12 + (k / (work.length - 1)) * 0.76 : 0.5;
        const x = r.x0 + u * (r.x1 - r.x0);
        const y = mid - (vp.mobile ? 30 : 44);

        const label = w.short.toUpperCase();
        const padX = 7;
        const tw = uctx.measureText(label).width;
        const bw = tw + padX * 2;
        const bh = vp.mobile ? 17 : 21;

        uctx.setLineDash(w.ongoing ? [3, 3] : []);
        uctx.strokeStyle = ink(0.9 * on);
        if (!w.ongoing) {
          uctx.fillStyle = ink(0.92 * on);
          uctx.fillRect(x - bw / 2, y - bh / 2, bw, bh);
        }
        uctx.strokeRect(x - bw / 2, y - bh / 2, bw, bh);
        uctx.setLineDash([]);

        // Filled chip gets knocked-out text; the dashed one keeps ink text.
        uctx.fillStyle = w.ongoing
          ? ink(0.9 * on)
          : `rgba(255,255,255,${0.95 * on * weight})`;
        uctx.fillText(label, x, y + 0.5);
      });
    },
  };
}

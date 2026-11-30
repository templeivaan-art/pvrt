// Mean-luminance measurement and normalisation of scene backgrounds (D24). Pure functions on RGBA
// pixel arrays; rasterisation happens in run/preload.ts. Luminance is relative CIE Y of the sRGB
// values (standard observer, assumed sRGB display), not photometric luminance on the lab monitor.
//
// Method: the context layer is converted to CIELAB and shifted by a constant ΔL* (clamped to
// 0–100, a* and b* kept), with ΔL* found by bisection so that the mean Y of the COMPOSITE image
// (context + untouched object layer) equals the background's Y. The object is never modified, so
// its isoluminant feature colours are preserved.

import { BACKGROUND_L } from './color';

const LIN = new Float32Array(256);
for (let i = 0; i < 256; i++) {
  const v = i / 255;
  LIN[i] = v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
}

const D65 = [0.95047, 1.0, 1.08883];

export function yFromL(L: number): number {
  const f = (L + 16) / 116;
  return f ** 3 > 0.008856 ? f ** 3 : (L / 903.3);
}

export const BACKGROUND_Y = yFromL(BACKGROUND_L);

/** Mean relative luminance Y of opaque RGBA pixels (alpha ignored). */
export function meanY(rgba: ArrayLike<number>): number {
  let s = 0;
  const n = rgba.length / 4;
  for (let i = 0; i < rgba.length; i += 4) s += 0.2126729 * LIN[rgba[i]] + 0.7151522 * LIN[rgba[i + 1]] + 0.072175 * LIN[rgba[i + 2]];
  return s / n;
}

const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
const finv = (t: number) => (t ** 3 > 0.008856 ? t ** 3 : (t - 16 / 116) / 7.787);
const gamma = (v: number) => {
  const c = v < 0 ? 0 : v > 1 ? 1 : v;
  return Math.round((c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055) * 255);
};

/** RGBA → interleaved L*a*b* (3 floats per pixel). */
export function rgbaToLab(rgba: ArrayLike<number>): Float32Array {
  const n = rgba.length / 4;
  const lab = new Float32Array(n * 3);
  for (let p = 0; p < n; p++) {
    const r = LIN[rgba[p * 4]], g = LIN[rgba[p * 4 + 1]], b = LIN[rgba[p * 4 + 2]];
    const X = (0.4124564 * r + 0.3575761 * g + 0.1804375 * b) / D65[0];
    const Y = (0.2126729 * r + 0.7151522 * g + 0.072175 * b) / D65[1];
    const Z = (0.0193339 * r + 0.119192 * g + 0.9503041 * b) / D65[2];
    const fx = f(X), fy = f(Y), fz = f(Z);
    lab[p * 3] = 116 * fy - 16;
    lab[p * 3 + 1] = 500 * (fx - fy);
    lab[p * 3 + 2] = 200 * (fy - fz);
  }
  return lab;
}

/** Writes opaque RGBA for the Lab image with L* shifted by `dL` (clamped to 0–100). */
export function labShiftToRgba(lab: Float32Array, dL: number, out: Uint8ClampedArray): Uint8ClampedArray {
  const n = lab.length / 3;
  for (let p = 0; p < n; p++) {
    const L = Math.min(100, Math.max(0, lab[p * 3] + dL));
    const fy = (L + 16) / 116;
    const X = D65[0] * finv(fy + lab[p * 3 + 1] / 500);
    const Y = D65[1] * finv(fy);
    const Z = D65[2] * finv(fy - lab[p * 3 + 2] / 200);
    out[p * 4] = gamma(3.2404542 * X - 1.5371385 * Y - 0.4985314 * Z);
    out[p * 4 + 1] = gamma(-0.969266 * X + 1.8760108 * Y + 0.041556 * Z);
    out[p * 4 + 2] = gamma(0.0556434 * X - 0.2040259 * Y + 1.0572252 * Z);
    out[p * 4 + 3] = 255;
  }
  return out;
}

/** Source-over composite of a (possibly transparent) foreground onto an opaque background, in place. */
export function compositeOver(bg: Uint8ClampedArray, fg: ArrayLike<number>): Uint8ClampedArray {
  for (let i = 0; i < bg.length; i += 4) {
    const a = fg[i + 3] / 255;
    if (a === 0) continue;
    bg[i] = fg[i] * a + bg[i] * (1 - a);
    bg[i + 1] = fg[i + 1] * a + bg[i + 1] * (1 - a);
    bg[i + 2] = fg[i + 2] * a + bg[i + 2] * (1 - a);
  }
  return bg;
}

export interface ShiftResult {
  dL: number;
  meanYBefore: number;
  meanYAfter: number;
}

/**
 * Finds the L* shift of the background layer that brings the composite's mean Y to `targetY`.
 * Monotonic in dL, so bisection is exact up to the clamping limits.
 */
export function findBackgroundShift(bgLab: Float32Array, fg: ArrayLike<number>, targetY = BACKGROUND_Y, iterations = 16): ShiftResult {
  const buf = new Uint8ClampedArray((bgLab.length / 3) * 4);
  const measure = (dL: number) => meanY(compositeOver(labShiftToRgba(bgLab, dL, buf), fg));
  const before = measure(0);
  let lo = -100;
  let hi = 100;
  for (let i = 0; i < iterations; i++) {
    const mid = (lo + hi) / 2;
    if (measure(mid) < targetY) lo = mid;
    else hi = mid;
  }
  const dL = (lo + hi) / 2;
  return { dL, meanYBefore: before, meanYAfter: measure(dL) };
}

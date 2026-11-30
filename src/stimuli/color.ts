// CIE LCh(ab) → sRGB (D65). Used to build isoluminant feature colours: red and blue share L* and C*
// and differ only in hue. Isoluminance here is colorimetric (CIELAB, standard observer, assumed sRGB
// display); it is NOT photometric isoluminance on the lab monitor, which must be calibrated.

export interface RGB {
  r: number;
  g: number;
  b: number;
  inGamut: boolean;
}

const D65 = { x: 0.95047, y: 1.0, z: 1.08883 };

export function lchToRgb(L: number, C: number, hDeg: number): RGB {
  const h = (hDeg * Math.PI) / 180;
  const a = C * Math.cos(h);
  const b = C * Math.sin(h);
  const fy = (L + 16) / 116;
  const fx = fy + a / 500;
  const fz = fy - b / 200;
  const finv = (t: number) => (t ** 3 > 0.008856 ? t ** 3 : (t - 16 / 116) / 7.787);
  const X = D65.x * finv(fx);
  const Y = D65.y * finv(fy);
  const Z = D65.z * finv(fz);
  const lin = [
    3.2404542 * X - 1.5371385 * Y - 0.4985314 * Z,
    -0.969266 * X + 1.8760108 * Y + 0.041556 * Z,
    0.0556434 * X - 0.2040259 * Y + 1.0572252 * Z,
  ];
  const inGamut = lin.every((v) => v >= -1e-4 && v <= 1 + 1e-4);
  const gamma = (v: number) => {
    const c = Math.min(1, Math.max(0, v));
    return c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055;
  };
  const [r, g, bl] = lin.map((v) => Math.round(gamma(v) * 255));
  return { r, g, b: bl, inGamut };
}

export function hex({ r, g, b }: { r: number; g: number; b: number }): string {
  return '#' + [r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('');
}

/** CIE L* of an sRGB colour (for verification). */
export function lightness(r: number, g: number, b: number): number {
  const lin = (c: number) => {
    const v = c / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  const Y = 0.2126729 * lin(r) + 0.7151522 * lin(g) + 0.072175 * lin(b);
  return Y > 0.008856 ? 116 * Math.cbrt(Y) - 16 : 903.3 * Y;
}

// Feature colour definitions (P1). Same L*/C*, hue differs.
// Blue hue 285 keeps C* = 46 inside the sRGB gamut over the whole shading range (L* 34–60).
export const FEATURE_HUE: Record<string, number> = { red: 32, blue: 285 };
export const FEATURE_L = 48;
export const FEATURE_C = 46;
export const BACKGROUND_L = 55;

export function featureColor(name: string, dL = 0): string {
  const hue = FEATURE_HUE[name];
  if (hue === undefined) throw new Error(`Unknown feature colour: ${name}`);
  return hex(lchToRgb(FEATURE_L + dL, FEATURE_C, hue));
}

export function gray(L: number): string {
  return hex(lchToRgb(L, 0, 0));
}

export const BACKGROUND = gray(BACKGROUND_L);

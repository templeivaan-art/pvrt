// Phase scrambling (E3 / P7): keeps each channel's Fourier amplitude spectrum (hence mean
// luminance and contrast energy) and replaces structure by adding the phase spectrum of white
// noise. The same noise phase is used for R, G and B. Pure functions, no DOM.

function fft1d(re: Float64Array, im: Float64Array, inverse: boolean): void {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      [re[i], re[j]] = [re[j], re[i]];
      [im[i], im[j]] = [im[j], im[i]];
    }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = ((inverse ? 2 : -2) * Math.PI) / len;
    const wr = Math.cos(ang);
    const wi = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let cr = 1;
      let ci = 0;
      for (let k = 0; k < len / 2; k++) {
        const a = i + k;
        const b = a + len / 2;
        const tr = re[b] * cr - im[b] * ci;
        const ti = re[b] * ci + im[b] * cr;
        re[b] = re[a] - tr;
        im[b] = im[a] - ti;
        re[a] += tr;
        im[a] += ti;
        const ncr = cr * wr - ci * wi;
        ci = cr * wi + ci * wr;
        cr = ncr;
      }
    }
  }
  if (inverse) for (let i = 0; i < n; i++) (re[i] /= n), (im[i] /= n);
}

export function fft2d(re: Float64Array, im: Float64Array, n: number, inverse: boolean): void {
  const rr = new Float64Array(n);
  const ri = new Float64Array(n);
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) (rr[x] = re[y * n + x]), (ri[x] = im[y * n + x]);
    fft1d(rr, ri, inverse);
    for (let x = 0; x < n; x++) (re[y * n + x] = rr[x]), (im[y * n + x] = ri[x]);
  }
  for (let x = 0; x < n; x++) {
    for (let y = 0; y < n; y++) (rr[y] = re[y * n + x]), (ri[y] = im[y * n + x]);
    fft1d(rr, ri, inverse);
    for (let y = 0; y < n; y++) (re[y * n + x] = rr[y]), (im[y * n + x] = ri[y]);
  }
}

/** Scramble an RGBA buffer of size n x n (n power of two). Returns a new RGBA buffer. */
export function phaseScramble(rgba: Uint8ClampedArray, n: number, random: () => number): Uint8ClampedArray {
  const N = n * n;
  // Noise phase (Hermitian-symmetric because the noise is real; DC phase 0 because noise mean > 0)
  const nr = new Float64Array(N);
  const ni = new Float64Array(N);
  for (let i = 0; i < N; i++) nr[i] = random();
  fft2d(nr, ni, n, false);
  const noisePhase = new Float64Array(N);
  for (let i = 0; i < N; i++) noisePhase[i] = Math.atan2(ni[i], nr[i]);

  const out = new Uint8ClampedArray(N * 4);
  for (let c = 0; c < 3; c++) {
    const re = new Float64Array(N);
    const im = new Float64Array(N);
    for (let i = 0; i < N; i++) re[i] = rgba[i * 4 + c];
    fft2d(re, im, n, false);
    for (let i = 0; i < N; i++) {
      const amp = Math.hypot(re[i], im[i]);
      const ph = Math.atan2(im[i], re[i]) + noisePhase[i];
      re[i] = amp * Math.cos(ph);
      im[i] = amp * Math.sin(ph);
    }
    fft2d(re, im, n, true);
    for (let i = 0; i < N; i++) out[i * 4 + c] = re[i];
  }
  for (let i = 0; i < N; i++) out[i * 4 + 3] = 255;
  return out;
}

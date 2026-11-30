import { describe, expect, it } from 'vitest';
import { BACKGROUND_Y, compositeOver, findBackgroundShift, labShiftToRgba, meanY, rgbaToLab } from '../src/stimuli/luminance';

function solid(n: number, rgb: [number, number, number], a = 255): Uint8ClampedArray {
  const px = new Uint8ClampedArray(n * 4);
  for (let i = 0; i < n; i++) px.set([...rgb, a], i * 4);
  return px;
}

describe('scene luminance normalisation (D24)', () => {
  it('Lab round trip is lossless within rounding', () => {
    const px = new Uint8ClampedArray([12, 40, 200, 255, 230, 30, 60, 255, 128, 128, 128, 255]);
    const back = labShiftToRgba(rgbaToLab(px), 0, new Uint8ClampedArray(px.length));
    for (let i = 0; i < px.length; i++) expect(Math.abs(back[i] - px[i])).toBeLessThanOrEqual(1);
  });

  it('brings a dark (night) context to the background mean luminance', () => {
    const n = 64 * 64;
    const bg = solid(n, [10, 14, 30]); // dark navy
    const fg = new Uint8ClampedArray(n * 4); // fully transparent object layer
    const r = findBackgroundShift(rgbaToLab(bg), fg);
    expect(r.meanYBefore).toBeLessThan(0.01);
    expect(Math.abs(r.meanYAfter - BACKGROUND_Y) / BACKGROUND_Y).toBeLessThan(0.01);
  });

  it('matches the COMPOSITE mean, leaving opaque object pixels untouched', () => {
    const n = 64 * 64;
    const bg = solid(n, [170, 205, 232]); // bright sky
    const fg = new Uint8ClampedArray(n * 4);
    for (let i = 0; i < n / 4; i++) fg.set([180, 60, 60, 255], i * 4); // opaque "object" on a quarter
    const r = findBackgroundShift(rgbaToLab(bg), fg);
    const out = compositeOver(labShiftToRgba(rgbaToLab(bg), r.dL, new Uint8ClampedArray(n * 4)), fg);
    expect(Math.abs(meanY(out) - BACKGROUND_Y) / BACKGROUND_Y).toBeLessThan(0.01);
    expect([...out.slice(0, 4)]).toEqual([180, 60, 60, 255]);
  });
});

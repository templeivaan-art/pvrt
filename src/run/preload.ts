// Preloads and decodes every image of the session, normalises the mean luminance of scene
// backgrounds (D24), and precomputes the phase-scrambled masks and control textures, before the
// first trial. Nothing is rendered or fetched during a trial.

import { mulberry32 } from '../core/rng';
import type { SessionDesign } from '../core/types';
import { allTrials, imagesUsed } from '../core/design';
import { trialPhases } from '../core/timeline';
import type { ExperimentConfig } from '../config/types';
import type { StimulusLuminance } from '../data/records';
import type { ManifestIndex } from '../stimuli/manifest';
import { BACKGROUND_Y, findBackgroundShift, labShiftToRgba, meanY, rgbaToLab } from '../stimuli/luminance';
import { renderProcedural, renderSceneLayers, svgDataUrl } from '../stimuli/render';
import { phaseScramble } from '../stimuli/scramble';
import type { ImageEntry } from '../stimuli/types';

const SCRAMBLE_N = 256;
/** Raster size of normalised scenes (displayed at ≤ 440 CSS px). */
const SCENE_N = 600;
/** Raster size used to search the luminance shift and to measure every image. */
const MEASURE_N = 128;

export interface StimulusCache {
  image(id: string): HTMLImageElement;
  scramble(source: string, seed: number, salt: number): HTMLImageElement;
  luminance: Record<string, StimulusLuminance>;
}

async function loadImage(src: string): Promise<HTMLImageElement> {
  const img = new Image();
  img.decoding = 'sync';
  img.src = src;
  await img.decode();
  return img;
}

function pixels(img: CanvasImageSource, n: number, opaqueBg?: string): Uint8ClampedArray {
  const c = document.createElement('canvas');
  c.width = c.height = n;
  const ctx = c.getContext('2d', { willReadFrequently: true })!;
  if (opaqueBg) {
    ctx.fillStyle = opaqueBg;
    ctx.fillRect(0, 0, n, n);
  }
  ctx.drawImage(img, 0, 0, n, n);
  return ctx.getImageData(0, 0, n, n).data;
}

/** Scene with its context layer shifted in L* so that the composite mean Y equals the background's. */
async function normalisedScene(entry: ImageEntry): Promise<{ el: HTMLImageElement; lum: StimulusLuminance }> {
  if (entry.asset.kind !== 'procedural') throw new Error('normalisedScene: procedural only');
  const layers = renderSceneLayers(entry.asset);
  const [bg, fg] = await Promise.all([loadImage(svgDataUrl(layers.background)), loadImage(svgDataUrl(layers.foreground))]);
  const search = findBackgroundShift(rgbaToLab(pixels(bg, MEASURE_N)), pixels(fg, MEASURE_N));

  const c = document.createElement('canvas');
  c.width = c.height = SCENE_N;
  const ctx = c.getContext('2d', { willReadFrequently: true })!;
  const lab = rgbaToLab(pixels(bg, SCENE_N));
  const data = ctx.createImageData(SCENE_N, SCENE_N);
  labShiftToRgba(lab, search.dL, data.data);
  ctx.putImageData(data, 0, 0);
  ctx.drawImage(fg, 0, 0, SCENE_N, SCENE_N);
  const after = meanY(ctx.getImageData(0, 0, SCENE_N, SCENE_N).data);
  return {
    el: await loadImage(c.toDataURL('image/png')),
    lum: { mean_y: after, mean_y_original: search.meanYBefore, target_y: BACKGROUND_Y, background_dl: search.dL, normalized: true },
  };
}

export const scrambleKey = (source: string, seed: number, salt: number) => `${source}|${seed}|${salt}`;

export async function preloadSession(
  design: SessionDesign,
  cfg: ExperimentConfig,
  idx: ManifestIndex,
  onProgress: (done: number, total: number) => void,
): Promise<StimulusCache> {
  const ids = imagesUsed(design);
  const needs: [string, number, number][] = [];
  for (const tr of allTrials(design)) {
    for (const p of trialPhases(tr, cfg)) if (p.screen.type === 'mask') needs.push([p.screen.source, tr.scrambleSeed, p.screen.salt]);
    // Control texture shown instead of the assistance image (salt 3), only if configured.
    if (tr.assist && cfg.display.controlScreen === 'scramble') needs.push([tr.assist, tr.scrambleSeed, 3]);
  }
  const total = ids.length + needs.length;
  let done = 0;
  const images = new Map<string, { el: HTMLImageElement; mirror: boolean }>();
  const luminance: Record<string, StimulusLuminance> = {};
  for (const id of ids) {
    const entry = idx.images.get(id);
    if (!entry) throw new Error(`Unknown image ${id}`);
    if (entry.tier === 'scene' && entry.asset.kind === 'procedural' && cfg.display.normalizeSceneLuminance) {
      const s = await normalisedScene(entry);
      images.set(id, { el: s.el, mirror: false });
      luminance[id] = s.lum;
    } else {
      // File assets are shown as provided: scenes from files must be normalised offline.
      const src = entry.asset.kind === 'procedural' ? svgDataUrl(renderProcedural(entry.asset)) : entry.asset.src;
      const mirror = entry.asset.kind === 'file' && !!entry.asset.mirror;
      const el = await loadImage(src);
      images.set(id, { el, mirror });
      const y = meanY(pixels(el, MEASURE_N, '#000'));
      luminance[id] = { mean_y: y, mean_y_original: y, target_y: BACKGROUND_Y, background_dl: 0, normalized: false };
    }
    onProgress(++done, total);
    await new Promise((r) => setTimeout(r, 0));
  }

  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SCRAMBLE_N;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  const scrambles = new Map<string, HTMLImageElement>();
  for (const [source, seed, salt] of needs) {
    const key = scrambleKey(source, seed, salt);
    if (scrambles.has(key)) {
      onProgress(++done, total);
      continue;
    }
    const src = images.get(source);
    if (!src) throw new Error(`Scramble source not loaded: ${source}`);
    ctx.save();
    ctx.clearRect(0, 0, SCRAMBLE_N, SCRAMBLE_N);
    if (src.mirror) ctx.setTransform(-1, 0, 0, 1, SCRAMBLE_N, 0);
    ctx.drawImage(src.el, 0, 0, SCRAMBLE_N, SCRAMBLE_N);
    ctx.restore();
    const data = ctx.getImageData(0, 0, SCRAMBLE_N, SCRAMBLE_N);
    const out = phaseScramble(data.data, SCRAMBLE_N, mulberry32(seed * 31 + salt));
    ctx.putImageData(new ImageData(out as Uint8ClampedArray<ArrayBuffer>, SCRAMBLE_N, SCRAMBLE_N), 0, 0);
    scrambles.set(key, await loadImage(canvas.toDataURL('image/png')));
    onProgress(++done, total);
    // Yield so the progress bar can repaint.
    await new Promise((r) => setTimeout(r, 0));
  }

  return {
    luminance,
    image(id) {
      const e = images.get(id);
      if (!e) throw new Error(`Image not preloaded: ${id}`);
      const el = e.el.cloneNode() as HTMLImageElement;
      if (e.mirror) el.style.transform = 'scaleX(-1)';
      return el;
    },
    scramble(source, seed, salt) {
      const e = scrambles.get(scrambleKey(source, seed, salt));
      if (!e) throw new Error(`Scramble not precomputed: ${source}`);
      return e.cloneNode() as HTMLImageElement;
    },
  };
}

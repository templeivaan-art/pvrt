// Builds a complete, reproducible session design from (config, manifest). Pure: no DOM, no clock.

import type { Condition, ExperimentConfig } from '../config/types';
import { CONDITIONS } from '../config/types';
import type { ManifestIndex } from '../stimuli/manifest';
import type { ExperimentalItem, ImageEntry } from '../stimuli/types';
import { hashString, mulberry32, rotate, shuffle, uniformInt } from './rng';
import type { AfcOption, BlockSpec, SessionDesign, TrialKind, TrialSpec } from './types';

const DIFF_ORDER = { low: 0, medium: 1, high: 2 } as const;

/**
 * Orders calibration images so that every consecutive group of 4 covers the four
 * colour x orientation combinations with both categories, whatever the trial count.
 */
export function balancedCalibrationSequence(images: ImageEntry[], n: number, rand: () => number): ImageEntry[] {
  const byCombo = new Map<string, ImageEntry[]>();
  for (const img of images) {
    const key = `${img.features.color}|${img.features.orientation}`;
    if (!byCombo.has(key)) byCombo.set(key, []);
    byCombo.get(key)!.push(img);
  }
  // Alternate categories inside each combo list so rotation mixes animals and vehicles.
  for (const [k, list] of byCombo) {
    const animals = list.filter((i) => i.features.category === 'animal');
    const vehicles = list.filter((i) => i.features.category !== 'animal');
    const merged: ImageEntry[] = [];
    for (let i = 0; i < Math.max(animals.length, vehicles.length); i++) {
      if (vehicles[i]) merged.push(vehicles[i]);
      if (animals[i]) merged.push(animals[i]);
    }
    byCombo.set(k, merged);
  }
  const combos = [...byCombo.keys()];
  const perCombo = Math.min(...[...byCombo.values()].map((l) => l.length));
  const out: ImageEntry[] = [];
  let round = 0;
  while (out.length < n) {
    const order = shuffle(combos, rand);
    for (let k = 0; k < perCombo && out.length < n; k++) {
      const quad = order.map((c, j) => byCombo.get(c)![(j + k + round) % perCombo]);
      out.push(...shuffle(quad, rand).slice(0, n - out.length));
    }
    round++;
  }
  return out;
}

function catchIndices(n: number, proportion: number, rand: () => number): Set<number> {
  const k = Math.round(n * proportion);
  return new Set(shuffle([...Array(n).keys()], rand).slice(0, k));
}

/** Probe for an attention ("catch") trial: same image, or one differing in colour or orientation. */
function catchProbe(img: ImageEntry, pool: ImageEntry[], rand: () => number): { image: string; same: boolean } {
  if (rand() < 0.5) return { image: img.id, same: true };
  const feature = rand() < 0.5 ? 'color' : 'orientation';
  const alt = pool.find(
    (p) => p.identity === img.identity && p.features[feature] !== img.features[feature] &&
      Object.entries(img.features).every(([k, v]) => k === feature || p.features[k] === v),
  );
  return alt ? { image: alt.id, same: false } : { image: img.id, same: true };
}

function afcOptions(item: ExperimentalItem, rand: () => number): AfcOption[] {
  return shuffle([{ image: item.target, kind: 'target' as const }, ...item.foils.map((f) => ({ image: f.image, kind: f.kind }))], rand);
}

/**
 * Williams square for n treatments: every treatment once per position, and every treatment
 * immediately preceded by every other exactly once (first-order carry-over balance). Even n: n
 * rows; odd n: 2n rows (each row and its reverse).
 */
export function williamsSquare(n: number): number[][] {
  if (n <= 1) return [[...Array(n).keys()]];
  const first: number[] = [];
  // 0, n-1, 1, n-2, …: successive differences are all distinct mod n (Williams generator).
  for (let i = 0, lo = 0, hi = n - 1; i < n; i++) first.push(i % 2 === 0 ? lo++ : hi--);
  const rows = [...Array(n).keys()].map((r) => first.map((x) => (x + r) % n));
  return n % 2 === 0 ? rows : [...rows, ...rows.map((row) => [...row].reverse())];
}

export function conditionOrder(cfg: ExperimentConfig): Condition[] {
  const enabled = CONDITIONS.filter((c) => cfg.m2.conditions[c]);
  if (cfg.m2.blockOrder === 'fixed') return cfg.m2.fixedOrder.filter((c) => enabled.includes(c));
  const sq = williamsSquare(enabled.length);
  return sq[cfg.counterbalance % sq.length].map((i) => enabled[i]);
}

/**
 * Identity set of each condition (D33). Rotation index q = (cb + floor(cb / rows)) mod nSets is
 * crossed with the Williams row (cb mod rows), so every 4 consecutive participants see each set in
 * each condition once, and 16 cover every (order, set rotation) pair.
 */
export function setAssignment(cfg: ExperimentConfig, sets: string[]): Partial<Record<Condition, string>> {
  const enabled = CONDITIONS.filter((c) => cfg.m2.conditions[c]);
  if (!sets.length) return {};
  const rows = williamsSquare(enabled.length).length || 1;
  const q = (cfg.counterbalance + Math.floor(cfg.counterbalance / rows)) % sets.length;
  return Object.fromEntries(enabled.map((c, j) => [c, sets[(j + q) % sets.length]]));
}

const CELL_ORDER = ['3|low', '4|high', '3|high', '4|low'];

/**
 * Orders a set's items so that any prefix is as balanced as possible: cells alternate between
 * levels, and consecutive items alternate category. The first 4 items cover the 4 level x
 * difficulty cells with 2 vehicles and 2 animals.
 */
export function itemsForBlock(items: ExperimentalItem[], idx: ManifestIndex): ExperimentalItem[] {
  const cat = (it: ExperimentalItem) => idx.images.get(it.target)?.features.category ?? '';
  const cats = [...new Set(items.map(cat))].sort().reverse(); // vehicle, animal
  const byCell = (c: string, k: string) => items.filter((it) => `${it.level}|${it.difficulty}` === c && cat(it) === k);
  const out: ExperimentalItem[] = [];
  for (let pass = 0; pass < 2; pass++)
    CELL_ORDER.forEach((c, j) => {
      const k = cats[(j + (j >> 1) + pass) % Math.max(1, cats.length)];
      out.push(...byCell(c, k));
    });
  // Anything not covered by the canonical cells (e.g. an extended manifest) goes last.
  for (const it of items) if (!out.includes(it)) out.push(it);
  return out;
}

/**
 * Exactly k = round(n·p) assisted trials, spread evenly over the items sorted by
 * (level, difficulty) — so each cell gets its share — with the order inside each cell shuffled.
 */
export function assignedFlags(items: ExperimentalItem[], p: number, rand: () => number): Map<string, boolean> {
  const k = Math.round(items.length * p);
  const strata = new Map<string, ExperimentalItem[]>();
  for (const it of items) {
    const key = `${it.level}|${DIFF_ORDER[it.difficulty]}`;
    if (!strata.has(key)) strata.set(key, []);
    strata.get(key)!.push(it);
  }
  const ordered = [...strata.keys()].sort().flatMap((key) => shuffle(strata.get(key)!, rand));
  const off = rand();
  const chosen = new Set<number>();
  for (let j = 0; j < k; j++) chosen.add(Math.floor(((j + off) * ordered.length) / k));
  return new Map(ordered.map((it, i) => [it.id, chosen.has(i)]));
}

export function buildDesign(cfg: ExperimentConfig, idx: ManifestIndex): SessionDesign {
  const effectiveSeed = (cfg.seed ^ hashString(cfg.participantId || 'anon')) >>> 0;
  const rand = mulberry32(effectiveSeed);
  const t = cfg.timings;
  const warnings: string[] = [];
  const blocks: BlockSpec[] = [];
  let index = 0;

  const jitter = () => ({
    fixation: uniformInt(t.fixation.min, t.fixation.max, rand),
    iti: uniformInt(t.iti.min, t.iti.max, rand),
  });
  const img = (id: string) => {
    const e = idx.images.get(id);
    if (!e) throw new Error(`Unknown image ${id}`);
    return e;
  };

  const base = (blockId: string, kind: TrialKind, n: number): Pick<TrialSpec, 'trialId' | 'blockId' | 'index' | 'kind' | 'jitter' | 'scrambleSeed'> => ({
    trialId: `${blockId}_T${String(n + 1).padStart(2, '0')}`,
    blockId,
    index: index++,
    kind,
    jitter: jitter(),
    scrambleSeed: Math.floor(rand() * 2 ** 31),
  });

  // ---- Module I
  const calib = idx.manifest.calibration.map(img);
  const m1Blocks: [boolean, 'M1_perception' | 'M1_reconstruction', number, TrialKind][] = [
    [cfg.modules.m1Perception, 'M1_perception', cfg.m1.perceptionTrials, 'perception'],
    [cfg.modules.m1Reconstruction, 'M1_reconstruction', cfg.m1.reconstructionTrials, 'reconstruction'],
  ];
  for (const [enabled, kind, n, trialKind] of m1Blocks) {
    if (!enabled || n <= 0) continue;
    const blockId = `B${blocks.length + 1}_${kind}`;
    const seq = balancedCalibrationSequence(calib, n, rand);
    const catches = trialKind === 'perception' ? catchIndices(n, cfg.m1.catchProportion, rand) : new Set<number>();
    const trials = seq.map((im, i): TrialSpec => ({
      ...base(blockId, trialKind, i),
      module: 'M1',
      level: trialKind === 'perception' ? 1 : 2,
      condition: null,
      itemId: im.id,
      stimulusId: im.id,
      original: trialKind === 'reconstruction' ? im.id : undefined,
      catchProbe: catches.has(i) ? catchProbe(im, calib, rand) : undefined,
      difficulty: null,
      aiAssigned: null,
    }));
    blocks.push({ blockId, kind, condition: null, tokens: 0, trials });
  }

  // ---- Module II
  const order = conditionOrder(cfg);
  const m2Targets: string[] = [];
  if (cfg.modules.m2) {
    const bridgeItems = rotate(idx.manifest.experimental.filter((i) => i.level === 2), cfg.counterbalance).slice(0, cfg.m2.bridgeTrials);
    if (bridgeItems.length) {
      const blockId = `B${blocks.length + 1}_M2_bridge`;
      const trials = bridgeItems.map((it, i): TrialSpec => ({
        ...base(blockId, 'reconstruction', i),
        module: 'M2',
        level: 2,
        condition: null,
        itemId: it.id,
        stimulusId: it.target,
        original: it.original,
        afc: afcOptions(it, rand),
        difficulty: it.difficulty,
        aiAssigned: null,
      }));
      blocks.push({ blockId, kind: 'M2_bridge', condition: null, tokens: 0, trials });
    }

    const inLevels = (i: ExperimentalItem) => (i.level === 3 && cfg.m2.levels[3]) || (i.level === 4 && cfg.m2.levels[4]);
    // One identity set per condition (D33); sets rotate across participants independently of the
    // Williams row, so set and block position are not confounded.
    const setOf = setAssignment(cfg, (idx.manifest.identity_sets ?? []).map((s) => s.id));

    for (const c of order) {
      const setId = setOf[c];
      const available = itemsForBlock(idx.manifest.experimental.filter((i) => i.set === setId && inLevels(i)), idx);
      const need = cfg.m2.trialsPerBlock[c];
      if (need > available.length)
        warnings.push(`Condición ${c}: se piden ${need} ensayos pero su conjunto de identidades (${setId ?? '—'}) solo tiene ${available.length} ítems.`);
      const items = shuffle(available.slice(0, need), rand);
      if (!items.length) continue;
      const blockId = `B${blocks.length + 1}_M2_${c}`;
      const dFlags = assignedFlags(items, cfg.m2.dAssignedProportion, rand);
      const trials = items.map((it, i): TrialSpec => {
        m2Targets.push(it.target);
        return {
          ...base(blockId, it.level === 4 ? 'generation' : 'transformation', i),
          module: 'M2',
          level: it.level,
          condition: c,
          itemId: it.id,
          stimulusId: it.target,
          original: it.original,
          assist: it.assist,
          afc: afcOptions(it, rand),
          difficulty: it.difficulty,
          aiAssigned: c === 'D' ? dFlags.get(it.id)! : null,
        };
      });
      const tokens = c === 'B' ? Math.round(trials.length * cfg.m2.tokensProportion) : 0;
      blocks.push({ blockId, kind: 'M2', condition: c, identitySet: setId ?? null, tokens, trials });
    }
  }

  // ---- Final perceptual localizer (after all imagery; D14)
  if (cfg.modules.localizer) {
    const source = m2Targets.length ? m2Targets : idx.manifest.localizer;
    const ids = shuffle([...new Set(source)], rand).slice(0, cfg.localizer.maxImages);
    if (ids.length) {
      const blockId = `B${blocks.length + 1}_localizer`;
      const all = idx.manifest.images;
      const catches = catchIndices(ids.length, cfg.localizer.catchProportion, rand);
      const trials = ids.map((id, i): TrialSpec => ({
        ...base(blockId, 'localizer', i),
        module: 'LOC',
        level: 1,
        condition: null,
        itemId: id,
        stimulusId: id,
        catchProbe: catches.has(i) ? catchProbe(img(id), all, rand) : undefined,
        difficulty: null,
        aiAssigned: null,
      }));
      blocks.push({ blockId, kind: 'localizer', condition: null, tokens: 0, trials });
    }
  }

  return { effectiveSeed, counterbalance: cfg.counterbalance, conditionOrder: order, blocks, warnings };
}

export function allTrials(d: SessionDesign): TrialSpec[] {
  return d.blocks.flatMap((b) => b.trials);
}

/** Every image id the session can display (for preloading). */
export function imagesUsed(d: SessionDesign): string[] {
  const s = new Set<string>();
  for (const tr of allTrials(d)) {
    [tr.stimulusId, tr.original, tr.assist, tr.catchProbe?.image, ...(tr.afc ?? []).map((o) => o.image)].forEach((id) => id && s.add(id));
  }
  return [...s];
}

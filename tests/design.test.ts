import { describe, expect, it } from 'vitest';
import type { Condition } from '../src/config/types';
import { allTrials, buildDesign, williamsSquare } from '../src/core/design';
import { cfg, idx, manifest } from './helpers';

const pilotAll = cfg('pilot', (c) => {
  c.m1.perceptionTrials = 16;
  c.m1.reconstructionTrials = 16;
});

describe('session design', () => {
  it('is reproducible from seed + participant', () => {
    expect(buildDesign(pilotAll, idx)).toEqual(buildDesign(structuredClone(pilotAll), idx));
    const other = structuredClone(pilotAll);
    other.participantId = 'P02';
    expect(buildDesign(other, idx)).not.toEqual(buildDesign(pilotAll, idx));
  });

  it('never repeats an experimental item within a participant', () => {
    const d = buildDesign(pilotAll, idx);
    const m2 = allTrials(d).filter((t) => t.module === 'M2');
    expect(new Set(m2.map((t) => t.itemId)).size).toBe(m2.length);
  });

  it('orders blocks M-I → M-II → localizer (localizer after all imagery, D14)', () => {
    const kinds = buildDesign(pilotAll, idx).blocks.map((b) => b.kind);
    expect(kinds[0]).toBe('M1_perception');
    expect(kinds[kinds.length - 1]).toBe('localizer');
    expect(kinds.lastIndexOf('M2')).toBeLessThan(kinds.indexOf('localizer'));
  });

  it('assigns exactly the configured proportion of assisted trials in D (D5)', () => {
    const c = cfg('pilot', (x) => (x.m2.trialsPerBlock = { A: 2, B: 2, C: 2, D: 4 }));
    const dTrials = allTrials(buildDesign(c, idx)).filter((t) => t.condition === 'D');
    expect(dTrials.length).toBe(4);
    expect(dTrials.filter((t) => t.aiAssigned).length).toBe(2);
    expect(allTrials(buildDesign(c, idx)).filter((t) => t.condition !== 'D').every((t) => t.aiAssigned === null)).toBe(true);
  });

  it('rotates block order and item→condition mapping across counterbalance rows', () => {
    const orders = new Set<string>();
    const itemConds = new Map<string, Set<Condition>>();
    for (let cb = 0; cb < 4; cb++) {
      const c = structuredClone(pilotAll);
      c.counterbalance = cb;
      const d = buildDesign(c, idx);
      orders.add(d.conditionOrder.join(''));
      for (const t of allTrials(d)) if (t.condition) {
        if (!itemConds.has(t.itemId)) itemConds.set(t.itemId, new Set());
        itemConds.get(t.itemId)!.add(t.condition);
      }
    }
    expect(orders.size).toBe(4);
    for (const conds of itemConds.values()) expect(conds.size).toBeGreaterThan(1);
  });

  it('balances calibration features within every group of 4 trials', () => {
    const d = buildDesign(pilotAll, idx);
    const perc = d.blocks.find((b) => b.kind === 'M1_perception')!.trials;
    for (let i = 0; i + 4 <= perc.length; i += 4) {
      const f = perc.slice(i, i + 4).map((t) => idx.images.get(t.stimulusId)!.features);
      expect(new Set(f.map((x) => `${x.color}|${x.orientation}`)).size).toBe(4);
      expect(f.filter((x) => x.category === 'animal').length).toBe(2);
    }
  });

  it('samples jitter inside the configured ranges', () => {
    const T = pilotAll.timings;
    for (const t of allTrials(buildDesign(pilotAll, idx))) {
      expect(t.jitter.fixation).toBeGreaterThanOrEqual(T.fixation.min);
      expect(t.jitter.fixation).toBeLessThanOrEqual(T.fixation.max);
      expect(t.jitter.iti).toBeGreaterThanOrEqual(T.iti.min);
      expect(t.jitter.iti).toBeLessThanOrEqual(T.iti.max);
    }
  });

  it('demo preset covers every trial type and condition', () => {
    const d = buildDesign(cfg('demo'), idx);
    const trials = allTrials(d);
    for (const kind of ['perception', 'reconstruction', 'transformation', 'generation', 'localizer'])
      expect(trials.some((t) => t.kind === kind)).toBe(true);
    for (const c of ['A', 'B', 'C', 'D']) expect(trials.some((t) => t.condition === c)).toBe(true);
    const dTrials = trials.filter((t) => t.condition === 'D');
    expect(dTrials.some((t) => t.aiAssigned) && dTrials.some((t) => !t.aiAssigned)).toBe(true);
  });

  it('warns instead of failing when more items are requested than a set has', () => {
    const c = cfg('pilot', (x) => (x.m2.trialsPerBlock = { A: 9, B: 9, C: 9, D: 9 }));
    const d = buildDesign(c, idx);
    expect(d.warnings.length).toBe(4);
    expect(new Set(allTrials(d).filter((t) => t.condition).map((t) => t.itemId)).size).toBe(32);
  });
});

describe('Williams order (D25, D26)', () => {
  it('is a Latin square balanced for first-order carry-over', () => {
    for (const n of [2, 3, 4, 5, 6]) {
      const sq = williamsSquare(n);
      expect(sq.length).toBe(n % 2 === 0 ? n : 2 * n);
      for (const row of sq) expect([...row].sort()).toEqual([...Array(n).keys()]);
      for (let pos = 0; pos < n; pos++) {
        const counts = new Map<number, number>();
        for (const row of sq) counts.set(row[pos], (counts.get(row[pos]) ?? 0) + 1);
        expect(new Set(counts.values()).size).toBe(1); // every treatment equally often in each position
      }
      const pairs = new Map<string, number>();
      for (const row of sq) for (let i = 0; i + 1 < n; i++) pairs.set(`${row[i]}>${row[i + 1]}`, (pairs.get(`${row[i]}>${row[i + 1]}`) ?? 0) + 1);
      expect(pairs.size).toBe(n * (n - 1));
      expect(new Set(pairs.values()).size).toBe(1);
    }
  });

  it('gives 4 distinct block orders over 4 participants, each condition once per position', () => {
    const orders = [0, 1, 2, 3].map((cb) => buildDesign(cfg('pilot', (x) => (x.counterbalance = cb)), idx).conditionOrder);
    expect(new Set(orders.map((o) => o.join(''))).size).toBe(4);
    for (let pos = 0; pos < 4; pos++) expect(new Set(orders.map((o) => o[pos])).size).toBe(4);
  });
});

describe('identity sets (D33) and level x difficulty (D31)', () => {
  const setOfBlock = (cb: number) => {
    const d = buildDesign(cfg('pilot', (x) => (x.counterbalance = cb)), idx);
    return new Map(d.blocks.filter((b) => b.kind === 'M2').map((b) => [b.condition!, b]));
  };

  it('each condition shows one set: one vehicle and one animal, no identity shared between conditions', () => {
    const blocks = setOfBlock(0);
    const seen = new Map<string, Condition>();
    for (const [c, b] of blocks) {
      const ids = new Set(b.trials.map((t) => idx.images.get(t.stimulusId)!.identity));
      expect(ids.size).toBe(2);
      const cats = b.trials.map((t) => idx.images.get(t.stimulusId)!.features.category);
      expect(cats.filter((x) => x === 'animal').length).toBe(b.trials.length / 2);
      for (const id of ids) {
        expect(seen.has(id)).toBe(false);
        seen.set(id, c);
      }
    }
    const bridge = buildDesign(cfg('pilot'), idx).blocks.find((b) => b.kind === 'M2_bridge')!;
    for (const t of bridge.trials) expect(seen.has(idx.images.get(t.stimulusId)!.identity)).toBe(false);
  });

  it('every set visits every condition once over 4 consecutive participants', () => {
    const byCond = new Map<Condition, Set<string>>();
    for (let cb = 0; cb < 4; cb++)
      for (const [c, b] of setOfBlock(cb)) {
        if (!byCond.has(c)) byCond.set(c, new Set());
        byCond.get(c)!.add(b.identitySet!);
      }
    for (const sets of byCond.values()) expect(sets.size).toBe(4);
  });

  it('16 participants cross every block order with every set rotation', () => {
    const combos = new Set<string>();
    for (let cb = 0; cb < 16; cb++) {
      const d = buildDesign(cfg('pilot', (x) => (x.counterbalance = cb)), idx);
      combos.add(d.conditionOrder.join('') + '|' + d.blocks.filter((b) => b.condition === 'A')[0].identitySet);
    }
    expect(combos.size).toBe(16);
  });

  it('each condition block crosses level x difficulty and balances the change pattern', () => {
    for (const b of setOfBlock(0).values()) {
      const items = b.trials.map((t) => manifest.experimental.find((i) => i.id === t.itemId)!);
      const cells = new Map<string, number>();
      for (const it of items) cells.set(`${it.level}|${it.difficulty}`, (cells.get(`${it.level}|${it.difficulty}`) ?? 0) + 1);
      expect([...cells.keys()].sort()).toEqual(['3|high', '3|low', '4|high', '4|low']);
      expect(new Set(cells.values())).toEqual(new Set([2]));
      expect(items.filter((i) => i.changes.color).length).toBe(4);
      expect(items.filter((i) => i.changes.orientation).length).toBe(4);
    }
  });

  it('a 4-trial prefix still covers the four cells with 2 vehicles and 2 animals', () => {
    const c = cfg('pilot', (x) => (x.m2.trialsPerBlock = { A: 4, B: 4, C: 4, D: 4 }));
    for (const b of buildDesign(c, idx).blocks.filter((x) => x.kind === 'M2')) {
      const items = b.trials.map((t) => manifest.experimental.find((i) => i.id === t.itemId)!);
      expect(new Set(items.map((i) => `${i.level}|${i.difficulty}`)).size).toBe(4);
      expect(b.trials.filter((t) => idx.images.get(t.stimulusId)!.features.category === 'animal').length).toBe(2);
    }
  });
});

describe('tokens (D28) and D assignment', () => {
  it('B gets tokens for half of its trials', () => {
    for (const n of [2, 4, 8]) {
      const c = cfg('pilot', (x) => (x.m2.trialsPerBlock = { A: n, B: n, C: n, D: n }));
      const b = buildDesign(c, idx).blocks.find((x) => x.condition === 'B')!;
      expect(b.tokens).toBe(n / 2);
    }
  });

  it('D assists exactly one trial per level x difficulty cell when the block has 8 trials', () => {
    for (let cb = 0; cb < 4; cb++) {
      const d = buildDesign(cfg('pilot', (x) => ((x.counterbalance = cb), (x.participantId = `P${cb}`))), idx);
      const dTrials = allTrials(d).filter((t) => t.condition === 'D');
      expect(dTrials.length).toBe(8);
      const assistedCells = dTrials.filter((t) => t.aiAssigned).map((t) => `${t.level}|${t.difficulty}`);
      expect(assistedCells.length).toBe(4);
      expect(new Set(assistedCells).size).toBe(4);
    }
  });
});

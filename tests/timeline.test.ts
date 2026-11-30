import { describe, expect, it } from 'vitest';
import { CONDITIONS } from '../src/config/types';
import { allTrials, buildDesign } from '../src/core/design';
import { fixedDuration, trialPhases } from '../src/core/timeline';
import { cfg, idx } from './helpers';

const c = cfg('pilot');
const trials = allTrials(buildDesign(c, idx));

describe('trial timeline', () => {
  it('timed phases are identical across conditions A–D for the same trial (D18)', () => {
    for (const kind of ['transformation', 'generation'] as const) {
      const base = trials.find((t) => t.kind === kind)!;
      const variants = CONDITIONS.map((cond) => trialPhases({ ...base, condition: cond, aiAssigned: cond === 'D' ? false : null }, c));
      const sig = (ps: typeof variants[number]) => ps.filter((p) => p.timed).map((p) => `${p.id}:${p.duration}`).join(',');
      for (const v of variants) expect(sig(v)).toBe(sig(variants[0]));
      expect(new Set(variants.map(fixedDuration)).size).toBe(1);
    }
  });

  it('every M-II L3/L4 trial has a fixed-duration decision window and an assistance window', () => {
    for (const t of trials.filter((x) => x.kind === 'transformation' || x.kind === 'generation')) {
      const ps = trialPhases(t, c);
      expect(ps.find((p) => p.id === 'decision')).toMatchObject({ timed: true, duration: c.timings.decision });
      expect(ps.find((p) => p.id === 'assist')).toMatchObject({ timed: true, duration: c.timings.assist });
    }
  });

  it('imagery windows show only a fixation cross and are timed', () => {
    for (const t of trials) {
      const im = trialPhases(t, c).find((p) => p.id === 'imagery');
      if (im) expect(im).toMatchObject({ timed: true, screen: { type: 'fixation' } });
    }
  });

  it('subjective ratings come before the visual alternatives (D19)', () => {
    const t = trials.find((x) => x.kind === 'transformation')!;
    const ids = trialPhases(t, c).map((p) => p.id);
    const afc = ids.indexOf('afc');
    expect(ids.indexOf('scale_vividness')).toBeLessThan(afc);
    expect(ids.indexOf('scale_effort')).toBeLessThan(afc);
    expect(ids.indexOf('scale_imagery_check')).toBeLessThan(afc);
    expect(ids.indexOf('imagery')).toBeLessThan(ids.indexOf('scale_imagery_check'));
  });

  it('imagery lasts the same in Module I and Module II (D34)', () => {
    const m1 = trials.find((x) => x.module === 'M1' && x.kind === 'reconstruction')!;
    const m2 = trials.find((x) => x.kind === 'transformation')!;
    const dur = (t: typeof m1) => trialPhases(t, c).find((p) => p.id === 'imagery')!.duration;
    expect(dur(m1)).toBe(dur(m2));
  });

  it('applies the time scale only in demo mode', () => {
    const t = trials.find((x) => x.kind === 'transformation')!;
    const demo = cfg('demo', (x) => (x.timeScale = 0.5));
    const pilot = cfg('pilot', (x) => (x.timeScale = 0.5));
    expect(trialPhases(t, demo).find((p) => p.id === 'imagery')!.duration).toBe(demo.timings.imagery / 2);
    expect(trialPhases(t, pilot).find((p) => p.id === 'imagery')!.duration).toBe(pilot.timings.imagery);
  });
});

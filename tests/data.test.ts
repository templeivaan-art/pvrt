import { describe, expect, it } from 'vitest';
import { mulberry32 } from '../src/core/rng';
import { buildDesign } from '../src/core/design';
import { toCsv } from '../src/data/export';
import { checkIntegrity } from '../src/data/integrity';
import type { EventRecord, SessionState } from '../src/data/records';
import { EV } from '../src/markers/codes';
import { fft2d, phaseScramble } from '../src/stimuli/scramble';
import { cfg, idx } from './helpers';

describe('CSV export', () => {
  it('escapes commas, quotes and newlines', () => {
    const csv = toCsv([{ a: 'x,y', b: 'say "hi"', c: 'l1\nl2', d: null }], ['a', 'b', 'c', 'd']);
    expect(csv).toBe('a,b,c,d\r\n"x,y","say ""hi""","l1\nl2",\r\n');
  });
});

describe('phase scrambling (P7)', () => {
  const n = 32;
  const img = new Uint8ClampedArray(n * n * 4);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const i = (y * n + x) * 4;
      const inside = (x - 16) ** 2 + (y - 16) ** 2 < 80;
      img[i] = inside ? 200 : 120;
      img[i + 1] = inside ? 60 : 120;
      img[i + 2] = inside ? 50 : 120;
      img[i + 3] = 255;
    }
  const out = phaseScramble(img, n, mulberry32(7));
  const chan = (buf: Uint8ClampedArray, c: number) => Float64Array.from({ length: n * n }, (_, i) => buf[i * 4 + c]);

  it('preserves per-channel mean luminance', () => {
    for (let c = 0; c < 3; c++) {
      const m = (a: Float64Array) => a.reduce((s, v) => s + v, 0) / a.length;
      expect(Math.abs(m(chan(out, c)) - m(chan(img, c)))).toBeLessThan(2);
    }
  });

  it('approximately preserves the amplitude spectrum and destroys structure', () => {
    const amp = (a: Float64Array) => {
      const re = Float64Array.from(a);
      const im = new Float64Array(a.length);
      fft2d(re, im, n, false);
      return re.map((r, i) => Math.hypot(r, im[i]));
    };
    const a0 = amp(chan(img, 0));
    const a1 = amp(chan(out, 0));
    let num = 0, den = 0;
    for (let i = 1; i < a0.length; i++) (num += Math.abs(a0[i] - a1[i])), (den += a0[i]);
    expect(num / den).toBeLessThan(0.35); // clipping to 0–255 introduces some error
    const diff = chan(img, 0).reduce((s, v, i) => s + Math.abs(v - chan(out, 0)[i]), 0) / (n * n);
    expect(diff).toBeGreaterThan(5);
  });
});

describe('integrity checks', () => {
  function stateWith(events: Partial<EventRecord>[]): SessionState {
    const c = cfg('demo');
    const design = buildDesign(c, idx);
    const tr = design.blocks[0].trials[0];
    return {
      schema: 'pvrt-session/1', appVersion: 't', createdAt: '2026-11-29T00:00:00Z', status: 'running', config: c, design,
      manifestHash: '', placeholderStimuli: true,
      env: { userAgent: '', screen: '', devicePixelRatio: 1, refreshHzEstimate: 60, frameMsEstimate: 16.7 },
      nextTrial: 1, blocksStarted: 1, tokens: {}, seq: events.length, blocks: [],
      events: events.map((e, i) => ({ seq: i, trial_id: tr.trialId, event_timestamp: i, ...e }) as EventRecord),
      trials: [{ trial_id: tr.trialId, status: 'complete', module: 'M1', experimental_condition: '', imagery_duration: null, imagery_duration_planned: null } as never],
    };
  }

  it('flags an onset without its offset', () => {
    const s = stateWith([{ event_code: EV.TRIAL_START }, { event_code: EV.PERCEPTION_ON }, { event_code: EV.TRIAL_END }]);
    const r = checkIntegrity(s);
    expect(r.ok).toBe(false);
    expect(r.issues.join(' ')).toContain(String(EV.PERCEPTION_ON));
  });

  it('accepts a well-formed trial', () => {
    const s = stateWith([{ event_code: EV.TRIAL_START }, { event_code: EV.PERCEPTION_ON }, { event_code: EV.PERCEPTION_OFF }, { event_code: EV.TRIAL_END }]);
    expect(checkIntegrity(s).ok).toBe(true);
  });
});

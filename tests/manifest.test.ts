import { describe, expect, it } from 'vitest';
import { buildInstruction } from '../src/core/instructions';
import { I18N_KEYS } from '../src/i18n';
import { FEATURE_C, FEATURE_HUE, FEATURE_L, lchToRgb, lightness } from '../src/stimuli/color';
import { validateManifest } from '../src/stimuli/manifest';
import { renderProcedural } from '../src/stimuli/render';
import { idx, manifest } from './helpers';

describe('stimulus manifest', () => {
  it('passes structural and label-consistency validation', () => {
    expect(validateManifest(manifest)).toEqual([]);
  });

  it('balances target values and change patterns inside every identity set (P4, D33)', () => {
    for (const set of manifest.identity_sets) {
      const items = manifest.experimental.filter((i) => i.set === set.id);
      const target = (i: (typeof items)[number]) => idx.images.get(i.target)!.features;
      expect(items.length).toBe(8);
      expect(items.filter((i) => target(i).color === 'blue').length).toBe(4);
      expect(items.filter((i) => target(i).orientation === 'left').length).toBe(4);
      expect(items.filter((i) => target(i).category === 'animal').length).toBe(4);
      const patterns = new Map<string, number>();
      for (const i of items) {
        const k = `${i.changes.color}|${i.changes.orientation}`;
        patterns.set(k, (patterns.get(k) ?? 0) + 1);
      }
      expect([...patterns.values()]).toEqual([2, 2, 2, 2]);
    }
  });

  it('crosses difficulty with the change pattern: each pattern appears in every level x difficulty cell (D31)', () => {
    const items = manifest.experimental.filter((i) => i.level >= 3);
    const cells = new Map<string, Set<string>>();
    for (const i of items) {
      const cell = `${i.level}|${i.difficulty}`;
      if (!cells.has(cell)) cells.set(cell, new Set());
      cells.get(cell)!.add(`${i.changes.color}|${i.changes.orientation}`);
    }
    expect(cells.size).toBe(4);
    for (const patterns of cells.values()) expect(patterns.size).toBe(4);
  });

  it('high difficulty adds exactly the non-diagnostic transformations, never perspective (D30, D31)', () => {
    for (const i of manifest.experimental.filter((x) => x.level >= 3)) {
      const extra = i.transformations.filter((t) => t.feature !== 'color' && t.feature !== 'orientation').map((t) => t.feature).sort();
      const EXTRAS: Record<string, number> = { '3|low': 1, '3|high': 2, '4|low': 2, '4|high': 4 };
      const expected = EXTRAS[`${i.level}|${i.difficulty}`];
      expect(extra.length).toBe(expected);
      expect(i.transformations.some((t) => t.feature === 'perspective')).toBe(false);
    }
  });

  it('rejects an item with a perspective change', () => {
    const bad = structuredClone(manifest);
    bad.experimental[0].transformations.push({ feature: 'perspective', from: 'side', to: 'top', type: 'spatial' });
    expect(validateManifest(bad).some((e) => e.includes('perspective'))).toBe(true);
  });

  it('uses new identities in Module II (none shared with calibration)', () => {
    const calib = new Set(manifest.calibration.map((id) => idx.images.get(id)!.identity));
    for (const it of manifest.experimental) expect(calib.has(it.identity)).toBe(false);
  });

  it('covers the three visual complexity tiers', () => {
    const tiers = new Set(manifest.images.map((i) => i.tier));
    expect([...tiers].sort()).toEqual(['controlled', 'object', 'scene']);
  });

  it('renders every procedural image without throwing', () => {
    for (const img of manifest.images) if (img.asset.kind === 'procedural') expect(renderProcedural(img.asset)).toContain('<svg');
  });
});

describe('feature colours', () => {
  it('red and blue are in gamut and colorimetrically isoluminant (same L*)', () => {
    for (const hue of Object.values(FEATURE_HUE))
      for (const dL of [-14, 0, 12]) {
        const c = lchToRgb(FEATURE_L + dL, FEATURE_C, hue);
        expect(c.inGamut).toBe(true);
        expect(Math.abs(lightness(c.r, c.g, c.b) - (FEATURE_L + dL))).toBeLessThan(0.6);
      }
  });
});

describe('instructions (P3)', () => {
  it('always names target colour and orientation, in both languages', () => {
    for (const it of manifest.experimental.filter((i) => i.level >= 3)) {
      const tg = idx.images.get(it.target)!.features;
      const es = buildInstruction(it, idx, 'es');
      const en = buildInstruction(it, idx, 'en');
      expect(es.lines[0]).toContain(tg.color === 'red' ? 'ROJO' : 'AZUL');
      expect(es.lines[1]).toContain(tg.orientation === 'left' ? 'IZQUIERDA' : 'DERECHA');
      expect(en.lines[0]).toContain(tg.color.toUpperCase());
      expect(en.lines[1]).toContain(tg.orientation.toUpperCase());
      expect(es.lines.length).toBe(2 + it.transformations.filter((t) => t.feature !== 'color' && t.feature !== 'orientation').length);
    }
  });

  it('Spanish and English dictionaries have the same keys (D12)', () => {
    expect([...I18N_KEYS.en].sort()).toEqual([...I18N_KEYS.es].sort());
  });
});

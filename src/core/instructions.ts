// Instruction template (P3, pending approval): always names the TARGET colour and orientation,
// whether or not they change, followed by the non-decoded transformations. Note (EXPERIMENT §5.3):
// an identical verbal stimulus does not guarantee equivalent verbal processing.

import type { Lang } from '../config/types';
import { t } from '../i18n';
import type { ManifestIndex } from '../stimuli/manifest';
import type { ExperimentalItem } from '../stimuli/types';

export interface InstructionText {
  lead: string;
  lines: string[];
}

export function buildInstruction(item: ExperimentalItem, idx: ManifestIndex, lang: Lang): InstructionText {
  const override = item.instruction?.[lang];
  if (override) {
    const [lead, ...lines] = override.split('\n');
    return { lead, lines };
  }
  const target = idx.images.get(item.target);
  if (!target) throw new Error(`Unknown target ${item.target}`);
  const lines = [
    t(lang, 'ins.color', { value: t(lang, `val.${target.features.color}`) }),
    t(lang, 'ins.orientation', { value: t(lang, `val.${target.features.orientation}`) }),
  ];
  for (const tr of item.transformations) {
    if (tr.feature === 'color' || tr.feature === 'orientation') continue;
    lines.push(t(lang, `ins.${tr.feature}.${tr.to}`));
  }
  return { lead: t(lang, 'ins.lead', { thing: t(lang, `thing.${item.identity}`) }), lines };
}

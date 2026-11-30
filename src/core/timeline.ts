// Single definition of the phase sequence of every trial type. Used both by the runner and by the
// researcher's timeline preview, so the preview is exactly what will run.

import type { ExperimentConfig, ScaleId } from '../config/types';
import { EV } from '../markers/codes';
import type { TrialSpec } from './types';

export type PhaseGroup = 'fixation' | 'cue' | 'stimulus' | 'mask' | 'instruction' | 'planning' | 'decision' | 'assist' | 'imagery' | 'response' | 'iti';

export type ScreenSpec =
  | { type: 'fixation' }
  | { type: 'cue' }
  | { type: 'image'; image: string }
  | { type: 'mask'; source: string; salt: number }
  | { type: 'instruction' }
  | { type: 'decision' }
  | { type: 'assist' }
  | { type: 'scale'; scale: ScaleId }
  | { type: 'afc' }
  | { type: 'catch' };

export interface PhaseSpec {
  id: string;
  group: PhaseGroup;
  /** Timed phases have a fixed duration (ms, after timeScale). Response phases wait for input. */
  timed: boolean;
  duration: number;
  screen: ScreenSpec;
  onCode?: number;
  offCode?: number;
}

function trialScales(cfg: ExperimentConfig, module: 'M1' | 'M2', ids: ScaleId[]): ScaleId[] {
  return ids.filter((id) => cfg.scales.some((s) => s.id === id && s.enabled && s.when === 'trial' && s.appliesTo.includes(module)));
}

export function trialPhases(tr: TrialSpec, cfg: ExperimentConfig): PhaseSpec[] {
  const T = cfg.timings;
  const k = cfg.mode === 'demo' ? cfg.timeScale : 1;
  const d = (ms: number) => Math.round(ms * k);
  const P: PhaseSpec[] = [];
  const timed = (id: string, group: PhaseGroup, ms: number, screen: ScreenSpec, onCode?: number, offCode?: number) =>
    P.push({ id, group, timed: true, duration: d(ms), screen, onCode, offCode });
  const resp = (id: string, screen: ScreenSpec, onCode: number) => P.push({ id, group: 'response', timed: false, duration: 0, screen, onCode });
  const scales = (module: 'M1' | 'M2', ids: ScaleId[]) =>
    trialScales(cfg, module, ids).forEach((s) =>
      resp(`scale_${s}`, { type: 'scale', scale: s }, s === 'imagery_check' ? EV.CHECK_ON : EV.SCALE_ON),
    );

  timed('fixation', 'fixation', tr.jitter.fixation, { type: 'fixation' }, EV.FIXATION);

  switch (tr.kind) {
    case 'perception':
    case 'localizer': {
      const [on, off] = tr.kind === 'perception' ? [EV.PERCEPTION_ON, EV.PERCEPTION_OFF] : [EV.LOCALIZER_ON, EV.LOCALIZER_OFF];
      timed('stimulus', 'stimulus', tr.kind === 'perception' ? T.m1Perception : T.localizer, { type: 'image', image: tr.stimulusId }, on, off);
      if (tr.catchProbe) resp('catch', { type: 'catch' }, EV.CATCH_ON);
      break;
    }
    case 'reconstruction': {
      const m2 = tr.module === 'M2';
      if (m2) timed('cue', 'cue', T.conditionCue, { type: 'cue' }, EV.CONDITION_CUE);
      timed('original', 'stimulus', m2 ? T.original : T.m1Perception, { type: 'image', image: tr.original ?? tr.stimulusId }, EV.ORIGINAL_ON, EV.ORIGINAL_OFF);
      timed('mask', 'mask', T.mask, { type: 'mask', source: tr.original ?? tr.stimulusId, salt: 1 }, EV.MASK_ON);
      timed('isi', 'fixation', T.isi, { type: 'fixation' }, EV.ISI);
      // Same imagery window in M-I and M-II (D34), for cross-decoding.
      timed('imagery', 'imagery', T.imagery, { type: 'fixation' }, EV.IMAGERY_ON, EV.IMAGERY_OFF);
      if (m2) {
        scales('M2', ['imagery_check', 'vividness', 'effort']);
        resp('afc', { type: 'afc' }, EV.AFC_ON);
        scales('M2', ['confidence', 'fidelity']);
      } else scales('M1', ['vividness']);
      break;
    }
    case 'transformation':
    case 'generation': {
      const original = tr.original!;
      const target = tr.assist ?? tr.stimulusId;
      timed('cue', 'cue', T.conditionCue, { type: 'cue' }, EV.CONDITION_CUE);
      timed('original', 'stimulus', T.original, { type: 'image', image: original }, EV.ORIGINAL_ON, EV.ORIGINAL_OFF);
      timed('mask1', 'mask', T.mask, { type: 'mask', source: original, salt: 1 }, EV.MASK_ON);
      timed('instruction', 'instruction', tr.level === 4 ? T.instructionL4 : T.instruction, { type: 'instruction' }, EV.INSTRUCTION_ON, EV.INSTRUCTION_OFF);
      timed('planning', 'planning', T.planning, { type: 'fixation' }, EV.PLANNING_ON);
      // Decision window: fixed duration in every condition; a key press is required in all (D18).
      timed('decision', 'decision', T.decision, { type: 'decision' });
      // Assistance image or spectrum-matched control texture; same duration in all conditions.
      timed('assist', 'assist', T.assist, { type: 'assist' }, undefined, EV.ASSIST_OFF);
      timed('mask2', 'mask', T.mask, { type: 'mask', source: target, salt: 2 }, EV.MASK_ON);
      timed('isi', 'fixation', T.isi, { type: 'fixation' }, EV.ISI);
      timed('imagery', 'imagery', T.imagery, { type: 'fixation' }, EV.IMAGERY_ON, EV.IMAGERY_OFF);
      scales('M2', ['imagery_check', 'vividness', 'effort']);
      resp('afc', { type: 'afc' }, EV.AFC_ON);
      scales('M2', ['confidence', 'fidelity']);
      break;
    }
  }
  timed('iti', 'iti', tr.jitter.iti, { type: 'fixation' });
  return P;
}

/** Sum of fixed (timed) durations, excluding jittered fixation/ITI. Used for equality checks. */
export function fixedDuration(phases: PhaseSpec[]): number {
  return phases.filter((p) => p.timed && p.id !== 'fixation' && p.id !== 'iti').reduce((s, p) => s + p.duration, 0);
}

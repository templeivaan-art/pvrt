import type { ExperimentConfig, Mode, PhaseTimings, Profile, ScaleDef } from './types';

// Provisional values from EEG_PROTOCOL.md §3. None of these are final; all are editable in the
// researcher panel and are written into every export.
export const TIMING_PROFILES: Record<Profile, PhaseTimings> = {
  eeg: {
    fixation: { min: 1000, max: 1500 },
    conditionCue: 1500,
    original: 2500,
    mask: 500,
    instruction: 4000,
    instructionL4: 5000,
    planning: 3000,
    decision: 3000,
    assist: 3000,
    isi: 1000,
    imagery: 8000,
    iti: { min: 1500, max: 2500 },
    m1Perception: 1500,
    localizer: 1500,
  },
  fnirs: {
    fixation: { min: 2000, max: 3000 },
    conditionCue: 1500,
    original: 3000,
    mask: 500,
    instruction: 5000,
    instructionL4: 5000,
    planning: 3000,
    decision: 3000,
    assist: 3000,
    isi: 1000,
    imagery: 15000,
    iti: { min: 15000, max: 20000 },
    m1Perception: 3000,
    localizer: 3000,
  },
  behavioral: {
    fixation: { min: 800, max: 1200 },
    conditionCue: 1500,
    original: 2500,
    mask: 500,
    instruction: 4000,
    instructionL4: 5000,
    planning: 2000,
    decision: 3000,
    assist: 3000,
    isi: 1000,
    imagery: 6000,
    iti: { min: 1000, max: 1500 },
    m1Perception: 1500,
    localizer: 1500,
  },
};

// P8/P9 (pending approval): imagery check + vividness + effort before alternatives, confidence
// after; perceived difficulty and AI usefulness at block level. `when` is configurable.
export const DEFAULT_SCALES: ScaleDef[] = [
  { id: 'imagery_check', enabled: true, when: 'trial', min: 1, max: 3, appliesTo: ['M2'] },
  { id: 'vividness', enabled: true, when: 'trial', min: 1, max: 5, appliesTo: ['M1', 'M2'] },
  { id: 'effort', enabled: true, when: 'trial', min: 1, max: 7, appliesTo: ['M2'] },
  { id: 'confidence', enabled: true, when: 'trial', min: 1, max: 5, appliesTo: ['M2'] },
  { id: 'fidelity', enabled: false, when: 'trial', min: 1, max: 5, appliesTo: ['M2'] },
  { id: 'perceived_difficulty', enabled: true, when: 'block', min: 1, max: 7, appliesTo: ['M2'] },
  { id: 'ai_usefulness', enabled: true, when: 'block', min: 1, max: 7, appliesTo: ['M2'], conditions: ['B', 'C', 'D'] },
];

export function defaultConfig(mode: Mode = 'demo', profile: Profile = 'eeg'): ExperimentConfig {
  const demo = mode === 'demo';
  return {
    participantId: demo ? 'DEMO01' : '',
    sessionId: 'S1',
    mode,
    profile,
    lang: 'es',
    seed: 20261129,
    counterbalance: 0,
    timeScale: 1,
    modules: { m1Perception: true, m1Reconstruction: true, m2: true, localizer: true },
    m1: demo
      ? { perceptionTrials: 4, reconstructionTrials: 4, catchProportion: 0.25 }
      : { perceptionTrials: 64, reconstructionTrials: 64, catchProportion: 0.1 },
    m2: {
      conditions: { A: true, B: true, C: true, D: true },
      // 8 = every item of the condition's identity set (2 identities x 4 level/difficulty cells).
      trialsPerBlock: demo ? { A: 1, B: 2, C: 1, D: 2 } : { A: 8, B: 8, C: 8, D: 8 },
      bridgeTrials: demo ? 1 : 2,
      levels: { 3: true, 4: true },
      blockOrder: 'williams',
      fixedOrder: ['A', 'B', 'C', 'D'],
      tokensProportion: 0.5,
      dAssignedProportion: 0.5,
      dReveal: 'cue',
    },
    localizer: { maxImages: demo ? 4 : 16, catchProportion: demo ? 0 : 0.1 },
    timings: structuredClone(TIMING_PROFILES[profile]),
    scales: structuredClone(DEFAULT_SCALES),
    // D29: "continue" and "see assistance" on the same (right) hand, index and middle finger.
    keys: { assist: 'k', proceed: 'j', yes: 'f', no: 'j' },
    pauseBetweenBlocks: true,
    display: { imageSizePx: 440, normalizeSceneLuminance: true, controlScreen: 'none' },
  };
}

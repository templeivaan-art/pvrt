export type Lang = 'es' | 'en';
export type Mode = 'demo' | 'pilot' | 'experimental';
export type Profile = 'eeg' | 'fnirs' | 'behavioral';
export type Condition = 'A' | 'B' | 'C' | 'D';
export const CONDITIONS: Condition[] = ['A', 'B', 'C', 'D'];

export interface Range {
  min: number;
  max: number;
}

/** All durations in ms. Ranges are uniformly jittered and pre-sampled at design time. */
export interface PhaseTimings {
  fixation: Range;
  conditionCue: number;
  original: number;
  mask: number;
  instruction: number;
  instructionL4: number;
  planning: number;
  decision: number;
  assist: number;
  isi: number;
  /** Imagery window, identical in Module I and Module II (D34). */
  imagery: number;
  iti: Range;
  m1Perception: number;
  localizer: number;
}

export type ScaleId =
  | 'imagery_check'
  | 'vividness'
  | 'effort'
  | 'confidence'
  | 'fidelity'
  | 'perceived_difficulty'
  | 'ai_usefulness';

export interface ScaleDef {
  id: ScaleId;
  enabled: boolean;
  when: 'trial' | 'block';
  /** Categorical scales (imagery_check) use min=1,max=3 with labelled options. */
  min: number;
  max: number;
  appliesTo: ('M1' | 'M2')[];
  /** Restrict to some M2 conditions (block scales such as ai_usefulness). */
  conditions?: Condition[];
}

export interface ExperimentConfig {
  participantId: string;
  sessionId: string;
  mode: Mode;
  profile: Profile;
  lang: Lang;
  seed: number;
  /**
   * Counterbalancing index. Row of the Williams square = cb mod 4; identity-set rotation =
   * (cb + floor(cb / 4)) mod 4. Full crossing of both needs multiples of 16 participants.
   */
  counterbalance: number;
  /** Demo-only time compression (1 = real durations). Always 1 outside demo mode. */
  timeScale: number;
  modules: { m1Perception: boolean; m1Reconstruction: boolean; m2: boolean; localizer: boolean };
  m1: { perceptionTrials: number; reconstructionTrials: number; catchProportion: number };
  m2: {
    conditions: Record<Condition, boolean>;
    trialsPerBlock: Record<Condition, number>;
    bridgeTrials: number;
    levels: { 3: boolean; 4: boolean };
    /** 'williams': Williams square, balanced for first-order carry-over (D25). */
    blockOrder: 'williams' | 'fixed';
    fixedOrder: Condition[];
    /** Tokens in a B block = round(trials in that block × proportion) (D28). */
    tokensProportion: number;
    /** Proportion of assisted trials in condition D (D5: 0.5, balanced). */
    dAssignedProportion: number;
    /** When the participant learns whether a D trial is assisted (OPEN_QUESTIONS O17). */
    dReveal: 'assist' | 'cue';
  };
  localizer: { maxImages: number; catchProportion: number };
  timings: PhaseTimings;
  scales: ScaleDef[];
  /** assist and proceed are on the same hand (D29). */
  keys: { assist: string; proceed: string; yes: string; no: string };
  pauseBetweenBlocks: boolean;
  display: {
    imageSizePx: number;
    normalizeSceneLuminance: boolean;
    /** Assistance window when no image is shown: 'none' = background + cross (D43), 'scramble' = phase-scrambled texture. */
    controlScreen: 'none' | 'scramble';
  };
}

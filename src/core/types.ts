import type { Condition } from '../config/types';
import type { FoilKind } from '../stimuli/types';

export type BlockKind = 'M1_perception' | 'M1_reconstruction' | 'M2_bridge' | 'M2' | 'localizer';
export type TrialKind = 'perception' | 'reconstruction' | 'transformation' | 'generation' | 'localizer';
export type ModuleTag = 'M1' | 'M2' | 'LOC';

export interface AfcOption {
  image: string;
  kind: 'target' | FoilKind;
}

export interface TrialSpec {
  trialId: string;
  blockId: string;
  /** Position in the whole session (0-based). */
  index: number;
  module: ModuleTag;
  kind: TrialKind;
  level: 1 | 2 | 3 | 4;
  condition: Condition | null;
  /** Experimental item id (M2) or image id (M1, localizer). */
  itemId: string;
  /** Main stimulus: perceived image (M1/LOC) or target image (M2). */
  stimulusId: string;
  original?: string;
  assist?: string;
  afc?: AfcOption[];
  catchProbe?: { image: string; same: boolean };
  difficulty: 'low' | 'medium' | 'high' | null;
  /** D only: assistance assigned on this trial. */
  aiAssigned: boolean | null;
  jitter: { fixation: number; iti: number };
  scrambleSeed: number;
}

export interface BlockSpec {
  blockId: string;
  kind: BlockKind;
  condition: Condition | null;
  /** M-II condition blocks: identity set shown in this condition (D33). */
  identitySet?: string | null;
  tokens: number;
  trials: TrialSpec[];
}

export interface SessionDesign {
  effectiveSeed: number;
  counterbalance: number;
  conditionOrder: Condition[];
  blocks: BlockSpec[];
  warnings: string[];
}

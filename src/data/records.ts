import type { ExperimentConfig } from '../config/types';
import type { SessionDesign } from '../core/types';

export interface EventRecord {
  seq: number;
  event_code: number;
  event_label: string;
  /** performance.now() in ms (rAF frame timestamp for display events). */
  event_timestamp: number;
  frame_index: number | null;
  wall_clock_iso: string;
  participant_id: string;
  session_id: string;
  block_id: string;
  trial_id: string;
  module: string;
  stimulus_id: string;
  processing_level: number | null;
  difficulty_level: string;
  experimental_condition: string;
  ai_available: boolean | null;
  ai_used: boolean | null;
  ai_tokens_remaining: number | null;
  profile: string;
  extra: string;
}

export interface TrialRecord {
  participant_id: string;
  session_id: string;
  block_id: string;
  trial_id: string;
  trial_index: number;
  status: 'complete' | 'interrupted';
  module: string;
  trial_kind: string;
  stimulus_id: string;
  item_id: string;
  original_id: string;
  visual_tier: string;
  processing_level: number;
  difficulty_level: string;
  experimental_condition: string;
  ai_available: boolean;
  ai_used: boolean;
  ai_assigned: boolean | null;
  assistance_shown: boolean;
  preview_shown: boolean;
  ai_tokens_remaining: number | null;
  decision_key: string;
  decision_rt: number | null;
  imagery_onset_timestamp: number | null;
  imagery_duration: number | null;
  imagery_duration_planned: number | null;
  afc_choice_image: string;
  afc_choice_kind: string;
  accuracy: number | null;
  response_rt: number | null;
  imagery_formed: string;
  perceived_effort: number | null;
  imagery_vividness: number | null;
  confidence: number | null;
  fidelity: number | null;
  perceived_difficulty: number | null;
  ai_usefulness: number | null;
  catch_trial: boolean;
  catch_correct: number | null;
  target_category: string;
  target_color: string;
  target_orientation: string;
  original_color: string;
  original_orientation: string;
  change_color: boolean | null;
  change_orientation: boolean | null;
  n_transformations: number | null;
  transformation_types: string;
  fixation_ms: number;
  iti_ms: number;
  dropped_frames: number;
  profile: string;
  mode: string;
  time_scale: number;
}

export interface BlockRecord {
  participant_id: string;
  session_id: string;
  block_id: string;
  block_kind: string;
  experimental_condition: string;
  n_trials: number;
  tokens_start: number;
  tokens_end: number;
  perceived_difficulty: number | null;
  ai_usefulness: number | null;
}

export interface SessionEnv {
  userAgent: string;
  screen: string;
  devicePixelRatio: number;
  refreshHzEstimate: number | null;
  frameMsEstimate: number | null;
}

/** Mean relative luminance (CIE Y, sRGB assumption) of each displayed image, measured at preload. */
export interface StimulusLuminance {
  mean_y: number;
  /** Before normalisation (equal to mean_y when not normalised). */
  mean_y_original: number;
  target_y: number;
  /** L* shift applied to the scene's context layer (0 if not normalised). */
  background_dl: number;
  normalized: boolean;
}

export interface SessionState {
  schema: 'pvrt-session/1';
  appVersion: string;
  createdAt: string;
  status: 'running' | 'completed' | 'aborted';
  config: ExperimentConfig;
  design: SessionDesign;
  manifestHash: string;
  placeholderStimuli: boolean;
  env: SessionEnv;
  /** Filled at preload (D24). */
  stimulusLuminance?: Record<string, StimulusLuminance>;
  /** Index of the next trial to run, in session order. */
  nextTrial: number;
  /** Index of the next block whose start screen must be shown. */
  blocksStarted: number;
  tokens: Record<string, number>;
  events: EventRecord[];
  trials: TrialRecord[];
  blocks: BlockRecord[];
  seq: number;
}

export const TRIAL_COLUMNS: (keyof TrialRecord)[] = [
  'participant_id', 'session_id', 'block_id', 'trial_id', 'trial_index', 'status', 'module', 'trial_kind',
  'stimulus_id', 'item_id', 'original_id', 'visual_tier', 'processing_level', 'difficulty_level',
  'experimental_condition', 'ai_available', 'ai_used', 'ai_assigned', 'assistance_shown', 'preview_shown',
  'ai_tokens_remaining', 'decision_key', 'decision_rt', 'imagery_onset_timestamp', 'imagery_duration',
  'imagery_duration_planned', 'afc_choice_image', 'afc_choice_kind', 'accuracy', 'response_rt', 'imagery_formed',
  'perceived_effort', 'imagery_vividness', 'confidence', 'fidelity', 'perceived_difficulty', 'ai_usefulness',
  'catch_trial', 'catch_correct', 'target_category', 'target_color', 'target_orientation', 'original_color',
  'original_orientation', 'change_color', 'change_orientation', 'n_transformations', 'transformation_types',
  'fixation_ms', 'iti_ms', 'dropped_frames', 'profile', 'mode', 'time_scale',
];

export const EVENT_COLUMNS: (keyof EventRecord)[] = [
  'seq', 'event_code', 'event_label', 'event_timestamp', 'frame_index', 'wall_clock_iso', 'participant_id',
  'session_id', 'block_id', 'trial_id', 'module', 'stimulus_id', 'processing_level', 'difficulty_level',
  'experimental_condition', 'ai_available', 'ai_used', 'ai_tokens_remaining', 'profile', 'extra',
];

export const BLOCK_COLUMNS: (keyof BlockRecord)[] = [
  'participant_id', 'session_id', 'block_id', 'block_kind', 'experimental_condition', 'n_trials',
  'tokens_start', 'tokens_end', 'perceived_difficulty', 'ai_usefulness',
];

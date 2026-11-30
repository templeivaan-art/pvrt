// Event codes (8-bit compatible for future TTL). Full context of each event lives in the event log
// and is joined by trial_id. Table mirrored in 04_Diseno_Experimental/EEG_PROTOCOL.md §2.

export const EV = {
  SESSION_START: 1,
  SESSION_END: 2,
  SESSION_RESUMED: 3,
  SESSION_ABORTED: 4,
  BLOCK_START: 10,
  BLOCK_END: 11,
  TRIAL_START: 20,
  TRIAL_END: 21,
  FIXATION: 30,
  CONDITION_CUE: 31,
  ISI: 32,
  ORIGINAL_ON: 40,
  ORIGINAL_OFF: 41,
  MASK_ON: 42,
  PERCEPTION_ON: 43,
  PERCEPTION_OFF: 44,
  INSTRUCTION_ON: 50,
  INSTRUCTION_OFF: 51,
  PLANNING_ON: 60,
  DECISION_AVAILABLE: 70,
  DECISION_NO_OPTION: 71,
  ASSIST_REQUESTED: 72,
  ASSIST_DECLINED: 73,
  DECISION_TIMEOUT: 74,
  PROCEED_PRESS: 75,
  ASSIST_B_ON: 80,
  PREVIEW_C_ON: 81,
  ASSIST_D_ON: 82,
  CONTROL_ON: 83,
  ASSIST_OFF: 84,
  IMAGERY_ON: 90,
  IMAGERY_OFF: 91,
  SCALE_ON: 100,
  SCALE_RESPONSE: 101,
  AFC_ON: 110,
  AFC_RESPONSE: 111,
  CHECK_ON: 112,
  CHECK_RESPONSE: 113,
  LOCALIZER_ON: 120,
  LOCALIZER_OFF: 121,
  PAUSE_START: 130,
  PAUSE_END: 131,
  CATCH_ON: 140,
  CATCH_RESPONSE: 141,
  INSTRUCTIONS_SCREEN_ON: 150,
  INSTRUCTIONS_SCREEN_OFF: 151,
  /** Any key press during a timed phase that does not expect one (e.g. during imagery). */
  UNEXPECTED_KEY: 160,
  PAGE_HIDDEN: 161,
  PAGE_VISIBLE: 162,
} as const;

export type EventCode = (typeof EV)[keyof typeof EV];

export const EV_LABEL: Record<number, string> = Object.fromEntries(
  Object.entries(EV).map(([k, v]) => [v, k]),
);

/** ON/OFF pairs that must both be present in a completed trial (integrity check). */
export const PAIRS: [number, number][] = [
  [EV.TRIAL_START, EV.TRIAL_END],
  [EV.ORIGINAL_ON, EV.ORIGINAL_OFF],
  [EV.PERCEPTION_ON, EV.PERCEPTION_OFF],
  [EV.INSTRUCTION_ON, EV.INSTRUCTION_OFF],
  [EV.IMAGERY_ON, EV.IMAGERY_OFF],
  [EV.LOCALIZER_ON, EV.LOCALIZER_OFF],
];
export const ASSIST_ONSETS: number[] = [EV.ASSIST_B_ON, EV.PREVIEW_C_ON, EV.ASSIST_D_ON, EV.CONTROL_ON];

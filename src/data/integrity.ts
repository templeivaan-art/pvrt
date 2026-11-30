import { allTrials } from '../core/design';
import { ASSIST_ONSETS, EV, PAIRS } from '../markers/codes';
import type { SessionState } from './records';

export interface IntegrityReport {
  ok: boolean;
  expectedTrials: number;
  completedTrials: number;
  interruptedTrials: number;
  issues: string[];
}

/** Consistency checks on the recorded data. These do NOT validate timing against hardware. */
export function checkIntegrity(s: SessionState): IntegrityReport {
  const issues: string[] = [];
  const expected = allTrials(s.design);
  const complete = s.trials.filter((t) => t.status === 'complete');

  for (let i = 1; i < s.events.length; i++) {
    if (s.events[i].seq <= s.events[i - 1].seq) issues.push(`Secuencia de eventos no creciente en seq ${s.events[i].seq}`);
  }

  const byTrial = new Map<string, number[]>();
  for (const e of s.events) {
    if (!e.trial_id) continue;
    if (!byTrial.has(e.trial_id)) byTrial.set(e.trial_id, []);
    byTrial.get(e.trial_id)!.push(e.event_code);
  }

  for (const tr of complete) {
    const codes = byTrial.get(tr.trial_id) ?? [];
    for (const [on, off] of PAIRS) {
      const nOn = codes.filter((c) => c === on).length;
      const nOff = codes.filter((c) => c === off).length;
      if (nOn !== nOff) issues.push(`${tr.trial_id}: ${nOn} × ${on} frente a ${nOff} × ${off}`);
    }
    if (!codes.includes(EV.TRIAL_START) || !codes.includes(EV.TRIAL_END)) issues.push(`${tr.trial_id}: falta inicio o fin de ensayo`);
    if (tr.module === 'M2' && tr.experimental_condition) {
      const nAssist = codes.filter((c) => ASSIST_ONSETS.includes(c)).length;
      if (nAssist !== 1) issues.push(`${tr.trial_id}: ${nAssist} eventos de asistencia/control (esperado 1)`);
    }
    if (tr.imagery_duration !== null && tr.imagery_duration_planned !== null && s.env.frameMsEstimate) {
      const err = Math.abs(tr.imagery_duration - tr.imagery_duration_planned);
      if (err > 1.5 * s.env.frameMsEstimate)
        issues.push(`${tr.trial_id}: imaginación ${tr.imagery_duration.toFixed(1)} ms frente a ${tr.imagery_duration_planned} ms planificados`);
    }
  }

  const ids = new Set(complete.map((t) => t.trial_id));
  if (s.status === 'completed') for (const t of expected) if (!ids.has(t.trialId)) issues.push(`Ensayo no registrado: ${t.trialId}`);

  return {
    ok: issues.length === 0,
    expectedTrials: expected.length,
    completedTrials: complete.length,
    interruptedTrials: s.trials.filter((t) => t.status === 'interrupted').length,
    issues,
  };
}

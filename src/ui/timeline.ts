// Researcher timeline preview. Built from core/timeline.trialPhases — the same function the runner
// executes — so the preview cannot drift from what participants see.

import type { Condition, ExperimentConfig } from '../config/types';
import { CONDITIONS } from '../config/types';
import { allTrials } from '../core/design';
import type { PhaseSpec } from '../core/timeline';
import { trialPhases } from '../core/timeline';
import type { SessionDesign, TrialKind, TrialSpec } from '../core/types';
import { EV_LABEL } from '../markers/codes';

const RESPONSE_NOMINAL_MS = 2000;

const PHASE_NAME: Record<string, string> = {
  fixation: 'Fijación',
  cue: 'Condición',
  original: 'Original',
  stimulus: 'Imagen',
  mask: 'Máscara',
  mask1: 'Máscara',
  mask2: 'Máscara',
  instruction: 'Instrucción',
  planning: 'Planificación',
  decision: 'Decisión',
  assist: 'Asistencia / control',
  isi: 'ISI',
  imagery: 'IMAGINACIÓN',
  afc: '4-AFC',
  catch: 'Atención',
  iti: 'ITI',
};

function phaseName(p: PhaseSpec): string {
  if (p.id.startsWith('scale_')) return p.id.replace('scale_', '');
  return PHASE_NAME[p.id] ?? p.id;
}

function assistNote(c: Condition | null, cfg: ExperimentConfig): string {
  const none = cfg.display.controlScreen === 'scramble' ? 'textura de control' : 'fondo + cruz ("Sin imagen de ayuda")';
  switch (c) {
    case 'A': return none[0].toUpperCase() + none.slice(1);
    case 'B': return `Imagen de ayuda si se solicita y quedan comodines; si no, ${none}`;
    case 'C': return 'Imagen de referencia (siempre)';
    case 'D': return `Imagen de ayuda en el ${Math.round(cfg.m2.dAssignedProportion * 100)} % de los ensayos (al azar); si no, ${none}`;
    default: return '';
  }
}

function decisionNote(c: Condition | null, cfg: ExperimentConfig): string {
  const K = cfg.keys;
  return c === 'B'
    ? `${K.assist.toUpperCase()} = ver ayuda · ${K.proceed.toUpperCase()} = continuar sin ayuda (misma mano, duración fija)`
    : `${K.proceed.toUpperCase()} = continuar (pulsación obligatoria, duración fija)`;
}

export const TRIAL_TYPES: { key: string; label: string; kind: TrialKind; level: number; module: string }[] = [
  { key: 'perception', label: 'M-I · Percepción (N1)', kind: 'perception', level: 1, module: 'M1' },
  { key: 'm1recon', label: 'M-I · Reconstrucción (N2)', kind: 'reconstruction', level: 2, module: 'M1' },
  { key: 'bridge', label: 'M-II · Reconstrucción puente (N2)', kind: 'reconstruction', level: 2, module: 'M2' },
  { key: 'transformation', label: 'M-II · Transformación (N3)', kind: 'transformation', level: 3, module: 'M2' },
  { key: 'generation', label: 'M-II · Generación (N4)', kind: 'generation', level: 4, module: 'M2' },
  { key: 'localizer', label: 'Localizador final', kind: 'localizer', level: 1, module: 'LOC' },
];

function sampleTrial(design: SessionDesign, key: string): TrialSpec | null {
  const tt = TRIAL_TYPES.find((x) => x.key === key)!;
  return allTrials(design).find((tr) => tr.kind === tt.kind && tr.module === tt.module) ?? null;
}

export function renderTimeline(host: HTMLElement, cfg: ExperimentConfig, design: SessionDesign, key: string): void {
  host.replaceChildren();
  const base = sampleTrial(design, key);
  if (!base) {
    host.innerHTML = '<p class="muted">Este tipo de ensayo no está incluido en la sesión configurada.</p>';
    return;
  }
  const isM2 = base.kind === 'transformation' || base.kind === 'generation';
  const rows: { label: string; trial: TrialSpec }[] = isM2
    ? CONDITIONS.filter((c) => cfg.m2.conditions[c]).map((c) => ({
        label: c,
        trial: { ...base, condition: c, aiAssigned: c === 'D' ? true : null, jitter: meanJitter(cfg) },
      }))
    : [{ label: '—', trial: { ...base, jitter: meanJitter(cfg) } }];

  const phasesByRow = rows.map((r) => trialPhases(r.trial, cfg));
  const totals = phasesByRow.map((ps) => ps.reduce((s, p) => s + (p.timed ? p.duration : RESPONSE_NOMINAL_MS), 0));
  const max = Math.max(...totals);

  const wrap = document.createElement('div');
  wrap.className = 'tl';
  rows.forEach((r, i) => {
    const row = document.createElement('div');
    row.className = 'tl-row';
    const lab = document.createElement('div');
    lab.className = 'tl-label';
    lab.textContent = r.label;
    const track = document.createElement('div');
    track.className = 'tl-track';
    track.style.width = `${(totals[i] / max) * 100}%`;
    for (const p of phasesByRow[i]) {
      const seg = document.createElement('div');
      const ms = p.timed ? p.duration : RESPONSE_NOMINAL_MS;
      seg.className = `tl-seg g-${p.group}${p.timed ? '' : ' tl-resp'}`;
      seg.style.flexGrow = String(ms);
      const codes = [p.onCode, p.offCode].filter((c) => c !== undefined).map((c) => `${c} ${EV_LABEL[c!]}`).join(' / ');
      const notes = [p.id === 'assist' ? assistNote(r.trial.condition, cfg) : '', p.id === 'decision' ? decisionNote(r.trial.condition, cfg) : '']
        .filter(Boolean)
        .join('\n');
      seg.title = `${phaseName(p)} — ${p.timed ? `${p.duration} ms` : 'respuesta (sin límite)'}${codes ? `\nMarcadores: ${codes}` : ''}${notes ? `\n${notes}` : ''}`;
      seg.innerHTML = `<span class="tl-name">${phaseName(p)}</span><span class="tl-ms">${p.timed ? (p.duration / 1000).toFixed(p.duration % 1000 ? 2 : 1) + ' s' : 'resp.'}</span>`;
      track.append(seg);
    }
    row.append(lab, track);
    wrap.append(row);
  });
  host.append(wrap);

  if (isM2) {
    const note = document.createElement('p');
    note.className = 'muted small';
    note.textContent =
      'Las fases temporizadas son idénticas entre condiciones (D18). Solo cambian el texto de la señal, las opciones de la decisión y el contenido de la ventana de asistencia (imagen o pantalla sin imagen). Pasa el cursor por cada fase para ver los marcadores.';
    host.append(note);
  }
  const legend = document.createElement('div');
  legend.className = 'tl-legend';
  legend.innerHTML = ['fixation', 'cue', 'stimulus', 'mask', 'instruction', 'planning', 'decision', 'assist', 'imagery', 'response', 'iti']
    .map((g) => `<span><i class="g-${g}"></i>${g}</span>`)
    .join('');
  host.append(legend);
}

function meanJitter(cfg: ExperimentConfig) {
  const T = cfg.timings;
  return { fixation: Math.round((T.fixation.min + T.fixation.max) / 2), iti: Math.round((T.iti.min + T.iti.max) / 2) };
}

/** Rough session duration: timed phases + nominal response time + block instruction screens. */
export function estimateMinutes(cfg: ExperimentConfig, design: SessionDesign): number {
  let ms = 30_000;
  for (const b of design.blocks) {
    ms += 15_000;
    for (const tr of b.trials) ms += trialPhases(tr, cfg).reduce((s, p) => s + (p.timed ? p.duration : RESPONSE_NOMINAL_MS), 0);
    if (b.kind === 'M2') ms += 2 * RESPONSE_NOMINAL_MS;
  }
  return ms / 60_000;
}

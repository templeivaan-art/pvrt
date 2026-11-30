import { BLOCK_COLUMNS, EVENT_COLUMNS, TRIAL_COLUMNS } from './records';
import type { SessionState } from './records';
import { checkIntegrity } from './integrity';

function cell(v: unknown): string {
  if (v === null || v === undefined) return '';
  const s = typeof v === 'number' ? (Number.isInteger(v) ? String(v) : v.toFixed(3)) : String(v);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toCsv<T extends object>(rows: T[], columns: (keyof T)[]): string {
  const lines = [columns.join(',')];
  for (const r of rows) lines.push(columns.map((c) => cell(r[c])).join(','));
  return lines.join('\r\n') + '\r\n';
}

export async function sha256(text: string): Promise<string> {
  try {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
    return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
  } catch {
    return 'unavailable';
  }
}

export interface ExportBundle {
  base: string;
  files: { name: string; content: string; mime: string; sha256: string }[];
}

export async function buildExport(s: SessionState): Promise<ExportBundle> {
  const date = s.createdAt.slice(0, 10);
  const base = `PVRT_${s.config.participantId}_${s.config.sessionId}_${date}`;
  const events = toCsv(s.events, EVENT_COLUMNS);
  const trials = toCsv(s.trials, TRIAL_COLUMNS);
  const blocks = toCsv(s.blocks, BLOCK_COLUMNS);
  const integrity = checkIntegrity(s);
  const [hE, hT, hB] = await Promise.all([sha256(events), sha256(trials), sha256(blocks)]);
  const json = JSON.stringify(
    {
      schema: s.schema,
      app_version: s.appVersion,
      created_at: s.createdAt,
      exported_at: new Date().toISOString(),
      status: s.status,
      // Explicit statements so that no reader mistakes this file for validated physiological data.
      disclaimers: {
        timing_validated_with_hardware: false,
        neurophysiological_signals_recorded: false,
        synthetic_signals_included: false,
        placeholder_stimuli: s.placeholderStimuli,
        demo_time_scale: s.config.mode === 'demo' ? s.config.timeScale : 1,
      },
      manifest_sha256: s.manifestHash,
      environment: s.env,
      config: s.config,
      design: s.design,
      stimulus_luminance: s.stimulusLuminance ?? null,
      integrity,
      checksums: { events_csv: hE, trials_csv: hT, blocks_csv: hB },
      blocks: s.blocks,
      trials: s.trials,
      events: s.events,
    },
    null,
    2,
  );
  const hJ = await sha256(json);
  const files = [
    { name: `${base}_events.csv`, content: events, mime: 'text/csv', sha256: hE },
    { name: `${base}_trials.csv`, content: trials, mime: 'text/csv', sha256: hT },
    { name: `${base}_blocks.csv`, content: blocks, mime: 'text/csv', sha256: hB },
    { name: `${base}_session.json`, content: json, mime: 'application/json', sha256: hJ },
  ];
  const sums = files.map((f) => `${f.sha256}  ${f.name}`).join('\n') + '\n';
  files.push({ name: `${base}_SHA256SUMS.txt`, content: sums, mime: 'text/plain', sha256: await sha256(sums) });
  return { base, files };
}

export function download(name: string, content: string, mime: string): void {
  const url = URL.createObjectURL(new Blob([content], { type: `${mime};charset=utf-8` }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

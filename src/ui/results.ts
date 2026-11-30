import { app, go } from '../app';
import { buildExport, download } from '../data/export';
import { checkIntegrity } from '../data/integrity';
import type { SessionState, TrialRecord } from '../data/records';
import { clearActiveSession, loadActiveSession } from '../data/storage';

function h<K extends keyof HTMLElementTagNameMap>(tag: K, attrs: Record<string, string> = {}, ...kids: (Node | string)[]) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  e.append(...kids);
  return e;
}

const mean = (xs: (number | null)[]) => {
  const v = xs.filter((x): x is number => x !== null);
  return v.length ? (v.reduce((a, b) => a + b, 0) / v.length).toFixed(2) : '—';
};

function summaryRows(trials: TrialRecord[]) {
  const groups = new Map<string, TrialRecord[]>();
  for (const t of trials) {
    if (t.status !== 'complete') continue;
    const key = t.module === 'M2' ? `M-II ${t.experimental_condition || 'puente'}` : t.module === 'M1' ? `M-I ${t.trial_kind}` : 'Localizador';
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(t);
  }
  return [...groups.entries()].map(([k, ts]) => ({
    k,
    n: ts.length,
    shown: ts.filter((t) => t.assistance_shown).length,
    acc: mean(ts.map((t) => t.accuracy)),
    viv: mean(ts.map((t) => t.imagery_vividness)),
    eff: mean(ts.map((t) => t.perceived_effort)),
    conf: mean(ts.map((t) => t.confidence)),
    drt: mean(ts.map((t) => t.decision_rt)),
  }));
}

export function renderResults(root: HTMLElement): void {
  const s: SessionState | null = app.session ?? loadActiveSession();
  root.replaceChildren();
  root.className = 'researcher';
  const header = h(
    'header',
    { class: 'topbar' },
    h('div', { class: 'brand' }, h('strong', {}, 'PVRT'), h('span', {}, 'Resultados de la sesión')),
    h('div', { class: 'topbar-right' }),
  );
  root.append(header);
  const main = h('main', { class: 'single' });
  root.append(main);
  if (!s) {
    main.append(h('p', {}, 'No hay ninguna sesión en memoria.'));
    const b = h('button', { class: 'btn' }, 'Volver al panel');
    b.onclick = () => go('');
    main.append(b);
    return;
  }
  const card = (title: string, ...kids: Node[]) => h('section', { class: 'card' }, h('h2', {}, title), ...kids);
  (header.lastChild as HTMLElement).append(h('span', { class: `mode-badge mode-${s.config.mode}` }, s.config.mode.toUpperCase()));

  const integ = checkIntegrity(s);
  const statusTxt = { running: 'en curso / interrumpida', completed: 'completada', aborted: 'abortada por el investigador' }[s.status];
  main.append(
    card(
      'Sesión',
      h('p', {}, `${s.config.participantId} · ${s.config.sessionId} · ${statusTxt} · perfil ${s.config.profile.toUpperCase()} · idioma ${s.config.lang} · creada ${s.createdAt}`),
      h('p', {}, `Refresco medido: ${s.env.refreshHzEstimate ?? '—'} Hz (${s.env.frameMsEstimate?.toFixed(2) ?? '—'} ms/frame) · ${s.events.length} eventos · ${integ.completedTrials}/${integ.expectedTrials} ensayos completos · ${integ.interruptedTrials} interrumpidos · frames perdidos: ${s.trials.reduce((a, t) => a + t.dropped_frames, 0)}`),
      h('p', { class: 'warnbar' }, 'Datos conductuales reales de esta sesión (un participante, sin valor inferencial). No se ha registrado ninguna señal neurofisiológica. La temporización no está validada con hardware.'),
    ),
  );

  const intBox = h('div');
  intBox.append(h('p', { class: integ.ok ? 'ok' : 'warn' }, integ.ok ? '✓ Sin incidencias en las comprobaciones de integridad.' : `${integ.issues.length} incidencias:`));
  if (!integ.ok) {
    const ul = h('ul', { class: 'small' });
    integ.issues.slice(0, 40).forEach((i) => ul.append(h('li', {}, i)));
    intBox.append(ul);
  }
  main.append(card('Integridad de los datos', intBox));

  const tbl = h('table', { class: 'tbl' });
  tbl.append(h('tr', {}, ...['Grupo', 'n', 'Con imagen de ayuda', 'Precisión 4-AFC', 'Vividez', 'Esfuerzo', 'Confianza', 'TR decisión (ms)'].map((x) => h('th', {}, x))));
  for (const r of summaryRows(s.trials))
    tbl.append(h('tr', {}, ...[r.k, String(r.n), String(r.shown), r.acc, r.viv, r.eff, r.conf, r.drt].map((x) => h('td', {}, x))));
  main.append(card('Resumen descriptivo', tbl));

  // Export
  const exp = h('div', { class: 'row' });
  const bAll = h('button', { class: 'btn btn-primary' }, 'Exportar todo (CSV + JSON + SHA256SUMS)');
  const sums = h('pre', { class: 'small mono' });
  bAll.onclick = async () => {
    const bundle = await buildExport(s);
    for (const f of bundle.files) download(f.name, f.content, f.mime);
    sums.textContent = bundle.files.map((f) => `${f.sha256}  ${f.name}`).join('\n');
  };
  exp.append(bAll);
  const bNew = h('button', { class: 'btn btn-ghost' }, 'Nueva sesión');
  bNew.onclick = () => {
    if (confirm('¿Has exportado los datos? La sesión se eliminará de la memoria local.')) {
      clearActiveSession();
      app.session = null;
      go('');
    }
  };
  const bBack = h('button', { class: 'btn btn-ghost' }, 'Panel del investigador');
  bBack.onclick = () => go('');
  exp.append(bNew, bBack);
  main.append(card('Exportación', exp, sums));

  // Event table with trial filter
  const filter = h('select') as HTMLSelectElement;
  filter.append(h('option', { value: '' }, 'Todos los eventos'));
  for (const id of [...new Set(s.events.map((e) => e.trial_id).filter(Boolean))]) filter.append(h('option', { value: id }, id));
  const evHost = h('div', { class: 'scroll' });
  const drawEvents = () => {
    const rows = s.events.filter((e) => !filter.value || e.trial_id === filter.value);
    const t = h('table', { class: 'tbl tbl-compact mono' });
    t.append(h('tr', {}, ...['seq', 'código', 'evento', 't (ms)', 'Δ (ms)', 'frame', 'ensayo', 'cond.', 'IA disp.', 'IA usada', 'comod.', 'extra'].map((x) => h('th', {}, x))));
    let prev: number | null = null;
    for (const e of rows) {
      const dt = prev === null ? '' : (e.event_timestamp - prev).toFixed(1);
      prev = e.event_timestamp;
      t.append(
        h('tr', {}, ...[String(e.seq), String(e.event_code), e.event_label, e.event_timestamp.toFixed(2), dt, String(e.frame_index ?? ''), e.trial_id, e.experimental_condition, fmt(e.ai_available), fmt(e.ai_used), e.ai_tokens_remaining === null ? '' : String(e.ai_tokens_remaining), e.extra].map((x) => h('td', {}, x))),
      );
    }
    evHost.replaceChildren(t);
  };
  filter.onchange = drawEvents;
  drawEvents();
  main.append(card('Marcadores experimentales registrados', h('div', { class: 'row' }, filter), evHost));

  // Trial table
  const trHost = h('div', { class: 'scroll' });
  const cols: (keyof TrialRecord)[] = ['trial_id', 'status', 'trial_kind', 'processing_level', 'difficulty_level', 'experimental_condition', 'item_id', 'ai_available', 'ai_used', 'ai_assigned', 'assistance_shown', 'ai_tokens_remaining', 'decision_rt', 'imagery_duration', 'imagery_formed', 'imagery_vividness', 'perceived_effort', 'afc_choice_kind', 'accuracy', 'response_rt', 'confidence', 'catch_correct', 'dropped_frames'];
  const tt = h('table', { class: 'tbl tbl-compact mono' });
  tt.append(h('tr', {}, ...cols.map((c) => h('th', {}, c))));
  for (const r of s.trials) tt.append(h('tr', {}, ...cols.map((c) => h('td', {}, fmt(r[c])))));
  trHost.append(tt);
  main.append(card('Datos por ensayo', trHost));
}

function fmt(v: unknown): string {
  if (v === null || v === undefined) return '';
  if (typeof v === 'boolean') return v ? '1' : '0';
  if (typeof v === 'number') return Number.isInteger(v) ? String(v) : v.toFixed(1);
  return String(v);
}

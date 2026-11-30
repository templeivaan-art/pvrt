import { app, go, APP_VERSION } from '../app';
import { defaultConfig, TIMING_PROFILES } from '../config/defaults';
import { OPEN_IN_CONFIG, PENDING_PROPOSALS } from '../config/pending';
import type { Condition, ExperimentConfig, Mode, PhaseTimings, Profile } from '../config/types';
import { CONDITIONS } from '../config/types';
import { allTrials, buildDesign } from '../core/design';
import type { SessionDesign } from '../core/types';
import { loadActiveSession, clearActiveSession } from '../data/storage';
import { renderProcedural, svgDataUrl } from '../stimuli/render';
import { estimateMinutes, renderTimeline, TRIAL_TYPES } from './timeline';

// Versioned: a configuration saved by an older version may lack fields or carry superseded defaults.
const LAST_CONFIG = `pvrt:lastConfig:${APP_VERSION}`;

function h<K extends keyof HTMLElementTagNameMap>(tag: K, attrs: Record<string, string> = {}, ...kids: (Node | string)[]) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  e.append(...kids);
  return e;
}

function loadLastConfig(): ExperimentConfig | null {
  try {
    const raw = localStorage.getItem(LAST_CONFIG);
    return raw ? (JSON.parse(raw) as ExperimentConfig) : null;
  } catch {
    return null;
  }
}

function saveLastConfig(cfg: ExperimentConfig) {
  try {
    localStorage.setItem(LAST_CONFIG, JSON.stringify(cfg));
  } catch {
    /* ignore */
  }
}

const MODE_LABEL: Record<Mode, string> = { demo: 'DEMOSTRACIÓN', pilot: 'PILOTAJE', experimental: 'EXPERIMENTAL' };

const TIMING_LABEL: Record<keyof PhaseTimings, string> = {
  fixation: 'Fijación (jitter)',
  conditionCue: 'Señal de condición',
  original: 'Imagen original (M-II)',
  mask: 'Máscara',
  instruction: 'Instrucción N3',
  instructionL4: 'Instrucción N4',
  planning: 'Planificación',
  decision: 'Decisión (fija)',
  assist: 'Asistencia / control',
  isi: 'ISI',
  imagery: 'Imaginación (M-I y M-II)',
  iti: 'ITI (jitter)',
  m1Perception: 'Imagen M-I',
  localizer: 'Imagen localizador',
};

const SCALE_LABEL: Record<string, string> = {
  imagery_check: '¿Imagen formada? (sí/parcial/no)',
  vividness: 'Vividez',
  effort: 'Esfuerzo mental',
  confidence: 'Confianza',
  fidelity: 'Fidelidad',
  perceived_difficulty: 'Dificultad percibida',
  ai_usefulness: 'Utilidad percibida de la ayuda',
};

export function renderResearcher(root: HTMLElement): void {
  if (!app.config) app.config = loadLastConfig() ?? defaultConfig('demo');
  const cfg = app.config;
  let timelineKey = 'transformation';

  root.replaceChildren();
  root.className = 'researcher';

  // ---------------------------------------------------------------- header
  const badge = h('span', { class: `mode-badge mode-${cfg.mode}` }, MODE_LABEL[cfg.mode]);
  const header = h(
    'header',
    { class: 'topbar' },
    h('div', { class: 'brand' }, h('strong', {}, 'PVRT'), h('span', {}, 'Progressive Visual Reconstruction Task · Panel del investigador')),
    h('div', { class: 'topbar-right' }, badge, h('span', { class: 'muted small' }, `v${APP_VERSION}`)),
  );
  const warnBar = h('div', { class: 'warnbar' });
  warnBar.innerHTML =
    '<b>Prototipo.</b> Sin adquisición neurofisiológica conectada, sin señales simuladas y con precisión temporal <b>no validada con hardware</b>. Los estímulos son provisionales.';

  const resume = loadActiveSession();
  const resumeBar = h('div', { class: 'resumebar' });
  if (resume && resume.status === 'running') {
    resumeBar.append(
      h('span', {}, `Sesión interrumpida: ${resume.config.participantId} / ${resume.config.sessionId} — ensayo ${resume.nextTrial + 1} de ${allTrials(resume.design).length}.`),
    );
    const sameVersion = resume.appVersion === APP_VERSION;
    const bResume = h('button', { class: 'btn' }, 'Reanudar');
    bResume.onclick = () => {
      app.session = resume;
      app.config = resume.config;
      go('run');
    };
    if (!sameVersion) {
      bResume.setAttribute('disabled', '');
      resumeBar.append(h('span', { class: 'muted small' }, ` Creada con la versión ${resume.appVersion}: no se puede reanudar con la ${APP_VERSION}. Exporta los datos.`));
    }
    const bResults = h('button', { class: 'btn btn-ghost' }, 'Ver datos / exportar');
    bResults.onclick = () => {
      app.session = resume;
      go('results');
    };
    const bDiscard = h('button', { class: 'btn btn-ghost' }, 'Descartar');
    bDiscard.onclick = () => {
      if (confirm('¿Descartar la sesión interrumpida? Exporta antes los datos si los necesitas.')) {
        clearActiveSession();
        renderResearcher(root);
      }
    };
    resumeBar.append(bResume, bResults, bDiscard);
  }

  // ---------------------------------------------------------------- layout
  const left = h('div', { class: 'col col-left' });
  const right = h('div', { class: 'col col-right' });
  const main = h('main', { class: 'grid' }, left, right);
  root.append(header, warnBar);
  if (resumeBar.childNodes.length) root.append(resumeBar);
  root.append(main);

  const card = (title: string, ...kids: Node[]) => h('section', { class: 'card' }, h('h2', {}, title), ...kids);

  const refresh = () => {
    saveLastConfig(cfg);
    updatePreview();
  };

  const field = (label: string, input: HTMLElement, hint?: string) =>
    h('label', { class: 'field' }, h('span', {}, label), input, ...(hint ? [h('small', { class: 'muted' }, hint)] : []));

  const text = (get: () => string, set: (v: string) => void) => {
    const i = h('input', { type: 'text', value: get() }) as HTMLInputElement;
    i.oninput = () => {
      set(i.value.trim());
      refresh();
    };
    return i;
  };
  const num = (get: () => number, set: (v: number) => void, attrs: Record<string, string> = {}) => {
    const i = h('input', { type: 'number', value: String(get()), ...attrs }) as HTMLInputElement;
    i.oninput = () => {
      const v = Number(i.value);
      if (Number.isFinite(v)) {
        set(v);
        refresh();
      }
    };
    return i;
  };
  const check = (get: () => boolean, set: (v: boolean) => void, label: string) => {
    const i = h('input', { type: 'checkbox' }) as HTMLInputElement;
    i.checked = get();
    i.onchange = () => {
      set(i.checked);
      refresh();
    };
    return h('label', { class: 'check' }, i, h('span', {}, label));
  };
  const select = <T extends string>(get: () => T, set: (v: T) => void, options: [T, string][], rerender = false) => {
    const s = h('select') as HTMLSelectElement;
    for (const [v, l] of options) s.append(h('option', { value: v }, l));
    s.value = get();
    s.onchange = () => {
      set(s.value as T);
      if (rerender) {
        saveLastConfig(cfg);
        renderResearcher(root);
      } else refresh();
    };
    return s;
  };

  // ---------------------------------------------------------------- session card
  left.append(
    card(
      'Sesión',
      h(
        'div',
        { class: 'fields' },
        field('Participante', text(() => cfg.participantId, (v) => (cfg.participantId = v))),
        field('Sesión', text(() => cfg.sessionId, (v) => (cfg.sessionId = v))),
        field(
          'Modo',
          select<Mode>(() => cfg.mode, (v) => {
            const keep = { participantId: cfg.participantId, sessionId: cfg.sessionId, lang: cfg.lang, profile: cfg.profile };
            Object.assign(cfg, defaultConfig(v, keep.profile), keep);
          }, [['demo', 'Demostración'], ['pilot', 'Pilotaje'], ['experimental', 'Experimental']], true),
          'Cambiar de modo restablece los recuentos de ensayos de ese modo.',
        ),
        field(
          'Perfil de adquisición',
          select<Profile>(() => cfg.profile, (v) => {
            cfg.profile = v;
            cfg.timings = structuredClone(TIMING_PROFILES[v]);
          }, [['eeg', 'EEG'], ['fnirs', 'fNIRS'], ['behavioral', 'Solo conductual']], true),
          'Carga los tiempos por defecto del perfil (EEG_PROTOCOL §3).',
        ),
        field('Idioma del participante', select(() => cfg.lang, (v) => (cfg.lang = v), [['es', 'Español'], ['en', 'English']])),
        field('Semilla', num(() => cfg.seed, (v) => (cfg.seed = Math.floor(v)))),
        field('Contrabalanceo', num(() => cfg.counterbalance, (v) => (cfg.counterbalance = Math.max(0, Math.floor(v))), { min: '0' }), 'Fila de Williams = n mod 4; rotación de conjuntos de identidades = (n + ⌊n/4⌋) mod 4. Ciclo completo: 16.'),
        ...(cfg.mode === 'demo'
          ? [field('Escala temporal (solo demo)', num(() => cfg.timeScale, (v) => (cfg.timeScale = Math.min(1, Math.max(0.2, v))), { step: '0.1', min: '0.2', max: '1' }), '1 = duraciones reales. Se registra en los datos.')]
          : []),
      ),
    ),
  );

  // ---------------------------------------------------------------- modules & conditions
  left.append(
    card(
      'Módulos',
      h(
        'div',
        { class: 'checks' },
        check(() => cfg.modules.m1Perception, (v) => (cfg.modules.m1Perception = v), 'M-I · Percepción (calibración)'),
        check(() => cfg.modules.m1Reconstruction, (v) => (cfg.modules.m1Reconstruction = v), 'M-I · Reconstrucción (calibración)'),
        check(() => cfg.modules.m2, (v) => (cfg.modules.m2 = v), 'M-II · Reconstrucción progresiva + IA'),
        check(() => cfg.modules.localizer, (v) => (cfg.modules.localizer = v), 'Localizador perceptivo final'),
      ),
      h(
        'div',
        { class: 'fields' },
        field('Ensayos percepción M-I', num(() => cfg.m1.perceptionTrials, (v) => (cfg.m1.perceptionTrials = Math.max(0, Math.floor(v))), { min: '0' })),
        field('Ensayos reconstrucción M-I', num(() => cfg.m1.reconstructionTrials, (v) => (cfg.m1.reconstructionTrials = Math.max(0, Math.floor(v))), { min: '0' })),
        field('Proporción de ensayos de atención', num(() => cfg.m1.catchProportion, (v) => (cfg.m1.catchProportion = Math.min(1, Math.max(0, v))), { step: '0.05', min: '0', max: '1' })),
        field('Ensayos puente M-II (N2)', num(() => cfg.m2.bridgeTrials, (v) => (cfg.m2.bridgeTrials = Math.max(0, Math.floor(v))), { min: '0' })),
        field('Imágenes del localizador', num(() => cfg.localizer.maxImages, (v) => (cfg.localizer.maxImages = Math.max(0, Math.floor(v))), { min: '0' })),
      ),
    ),
  );

  const condTable = h('table', { class: 'tbl' });
  condTable.append(h('tr', {}, h('th', {}, 'Condición'), h('th', {}, 'Activa'), h('th', {}, 'Ensayos / bloque')));
  const COND_NAME: Record<Condition, string> = { A: 'A · Autónoma', B: 'B · IA opcional', C: 'C · Vista previa', D: 'D · IA asignada' };
  for (const c of CONDITIONS) {
    const cb = h('input', { type: 'checkbox' }) as HTMLInputElement;
    cb.checked = cfg.m2.conditions[c];
    cb.onchange = () => {
      cfg.m2.conditions[c] = cb.checked;
      refresh();
    };
    condTable.append(h('tr', {}, h('td', {}, COND_NAME[c]), h('td', {}, cb), h('td', {}, num(() => cfg.m2.trialsPerBlock[c], (v) => (cfg.m2.trialsPerBlock[c] = Math.max(0, Math.floor(v))), { min: '0' }))));
  }
  left.append(
    card(
      'Condiciones M-II',
      condTable,
      h(
        'div',
        { class: 'checks' },
        check(() => cfg.m2.levels[3], (v) => (cfg.m2.levels[3] = v), 'Nivel 3 · Transformación'),
        check(() => cfg.m2.levels[4], (v) => (cfg.m2.levels[4] = v), 'Nivel 4 · Generación'),
      ),
      h(
        'div',
        { class: 'fields' },
        field('Comodines en B (proporción de ensayos)', num(() => cfg.m2.tokensProportion, (v) => (cfg.m2.tokensProportion = Math.min(1, Math.max(0, v))), { step: '0.05', min: '0', max: '1' }), 'D28: 0,5 = la mitad de los ensayos del bloque'),
        field('Proporción asistida en D', num(() => cfg.m2.dAssignedProportion, (v) => (cfg.m2.dAssignedProportion = Math.min(1, Math.max(0, v))), { step: '0.05', min: '0', max: '1' }), 'D5: 0,5, repartida por nivel × dificultad'),
        field('Revelar asignación en D', select(() => cfg.m2.dReveal, (v) => (cfg.m2.dReveal = v), [['cue', 'En la señal de condición'], ['assist', 'En la ventana de asistencia']]), 'D27: señal de condición'),
        field('Orden de bloques', select(() => cfg.m2.blockOrder, (v) => (cfg.m2.blockOrder = v), [['williams', 'Cuadrado de Williams (por fila)'], ['fixed', 'Fijo (A→B→C→D)']]), 'D25'),
      ),
      check(() => cfg.pauseBetweenBlocks, (v) => (cfg.pauseBetweenBlocks = v), 'Pausa entre bloques'),
      h('div', { class: 'fields' },
        field('Ventana de asistencia sin imagen', select(() => cfg.display.controlScreen, (v) => (cfg.display.controlScreen = v), [['none', 'Fondo + cruz (sin textura)'], ['scramble', 'Textura de control (fase aleatorizada)']]), 'D43: sin textura'),
      ),
      check(() => cfg.display.normalizeSceneLuminance, (v) => (cfg.display.normalizeSceneLuminance = v), 'Normalizar la luminancia de las escenas con el fondo (D24)'),
    ),
  );

  // ---------------------------------------------------------------- timings
  const tTable = h('table', { class: 'tbl tbl-compact' });
  tTable.append(h('tr', {}, h('th', {}, 'Fase'), h('th', {}, 'ms'), h('th', {}, 'máx. (jitter)')));
  for (const k of Object.keys(TIMING_LABEL) as (keyof PhaseTimings)[]) {
    const v = cfg.timings[k];
    if (typeof v === 'number') {
      tTable.append(h('tr', {}, h('td', {}, TIMING_LABEL[k]), h('td', {}, num(() => cfg.timings[k] as number, (x) => ((cfg.timings[k] as number) = Math.max(0, x)), { min: '0', step: '50' })), h('td')));
    } else {
      const r = v;
      tTable.append(
        h('tr', {}, h('td', {}, TIMING_LABEL[k]), h('td', {}, num(() => r.min, (x) => (r.min = Math.max(0, x)), { min: '0', step: '50' })), h('td', {}, num(() => r.max, (x) => (r.max = Math.max(r.min, x)), { min: '0', step: '50' }))),
      );
    }
  }
  left.append(card(`Tiempos · perfil ${cfg.profile.toUpperCase()}`, tTable, h('p', { class: 'muted small' }, 'Las duraciones se convierten a número entero de frames del monitor medido al iniciar.')));

  // ---------------------------------------------------------------- scales
  const sTable = h('table', { class: 'tbl tbl-compact' });
  sTable.append(h('tr', {}, h('th', {}, 'Escala'), h('th', {}, 'Activa'), h('th', {}, 'Momento'), h('th', {}, 'Rango')));
  for (const s of cfg.scales) {
    const cb = h('input', { type: 'checkbox' }) as HTMLInputElement;
    cb.checked = s.enabled;
    cb.onchange = () => {
      s.enabled = cb.checked;
      refresh();
    };
    const when =
      s.id === 'imagery_check' || s.id === 'confidence' || s.id === 'fidelity' || s.id === 'vividness' || s.id === 'effort'
        ? h('span', { class: 'muted' }, 'ensayo')
        : select(() => s.when, (v) => (s.when = v), [['block', 'bloque'], ['trial', 'ensayo']]);
    const range = s.id === 'imagery_check' ? h('span', { class: 'muted' }, '3 opciones') : num(() => s.max, (v) => (s.max = Math.min(9, Math.max(3, Math.floor(v)))), { min: '3', max: '9' });
    sTable.append(h('tr', {}, h('td', {}, SCALE_LABEL[s.id] ?? s.id), h('td', {}, cb), h('td', {}, when), h('td', {}, range)));
  }
  left.append(card('Escalas', sTable, h('p', { class: 'muted small' }, 'Orden por ensayo (D19): imagen formada → vividez → esfuerzo → 4-AFC → confianza → fidelidad. Las escalas de bloque se presentan al final de cada bloque M-II (D45).')));

  // ---------------------------------------------------------------- right column: timeline + design
  const tlHost = h('div');
  const tlSelect = h('select') as HTMLSelectElement;
  for (const tt of TRIAL_TYPES) tlSelect.append(h('option', { value: tt.key }, tt.label));
  tlSelect.value = timelineKey;
  tlSelect.onchange = () => {
    timelineKey = tlSelect.value;
    updatePreview();
  };
  right.append(card('Línea temporal del ensayo', h('div', { class: 'row' }, tlSelect), tlHost));

  const designHost = h('div');
  right.append(card('Diseño de la sesión', designHost));

  const stimHost = h('div');
  right.append(card('Estímulos', stimHost));

  const pend = h('div', { class: 'pending' });
  pend.append(h('p', { class: 'muted small' }, 'Cuestiones aún abiertas que afectan a la configuración: sus valores por defecto no son decisiones aprobadas. Consulta 06_Decisiones/OPEN_QUESTIONS.md.'));
  const pl = h('ul');
  for (const p of [...PENDING_PROPOSALS, ...OPEN_IN_CONFIG]) pl.append(h('li', {}, h('b', {}, p.id), ` ${p.text} `, h('code', {}, p.where)));
  pend.append(pl);
  right.append(card('Cuestiones abiertas reflejadas en la configuración', pend));

  // ---------------------------------------------------------------- start
  const startBtn = h('button', { class: 'btn btn-primary btn-lg' }, 'Iniciar sesión');
  const monitorBtn = h('button', { class: 'btn btn-ghost' }, 'Abrir monitor de eventos');
  monitorBtn.onclick = () => window.open('#/monitor', 'pvrt-monitor', 'width=720,height=800');
  const startMsg = h('p', { class: 'muted small' });
  right.append(card('Ejecutar', h('div', { class: 'row' }, startBtn, monitorBtn), startMsg));

  let design: SessionDesign | null = null;

  function updatePreview() {
    if (!app.idx) return;
    try {
      design = buildDesign(cfg, app.idx);
    } catch (err) {
      designHost.textContent = `Error al construir el diseño: ${(err as Error).message}`;
      return;
    }
    renderTimeline(tlHost, cfg, design, timelineKey);

    designHost.replaceChildren();
    const t = h('table', { class: 'tbl' });
    t.append(h('tr', {}, h('th', {}, 'Bloque'), h('th', {}, 'Condición'), h('th', {}, 'Ensayos'), h('th', {}, 'Contenido')));
    for (const b of design.blocks) {
      const content = b.trials
        .map((tr) => `${tr.itemId.replace(/^M2_|^C_|^O_|^S_/, '')}${tr.aiAssigned === true ? ' [asist.]' : tr.aiAssigned === false ? ' [no asist.]' : ''}${tr.catchProbe ? ' [atención]' : ''}`)
        .join(', ');
      const set = app.idx.manifest.identity_sets?.find((s) => s.id === b.identitySet);
      const condLabel = (b.condition ?? '—') + (set ? ` · ${set.id} (${set.identities.join(', ')})` : '') + (b.condition === 'B' ? ` · ${b.tokens} comodines` : '');
      t.append(h('tr', {}, h('td', {}, b.blockId), h('td', {}, condLabel), h('td', {}, String(b.trials.length)), h('td', { class: 'small' }, content)));
    }
    designHost.append(
      h('p', {}, `Orden de condiciones: ${design.conditionOrder.join(' → ') || '—'} · semilla efectiva ${design.effectiveSeed} · `, h('b', {}, `≈ ${estimateMinutes(cfg, design).toFixed(1)} min`)),
      t,
    );
    for (const w of design.warnings) designHost.append(h('p', { class: 'warn' }, w));

    const problems: string[] = [];
    if (!cfg.participantId) problems.push('Falta el identificador de participante.');
    if (cfg.mode === 'experimental') problems.push('Modo experimental: la precisión temporal no está validada. No usar para recoger datos científicos.');
    if (app.manifestErrors.length) problems.push(`El manifiesto tiene ${app.manifestErrors.length} errores.`);
    startMsg.textContent = problems.join(' ');
    startBtn.toggleAttribute('disabled', !cfg.participantId || allTrials(design).length === 0 || app.manifestErrors.length > 0);
  }

  startBtn.onclick = () => {
    if (!design) return;
    const existing = loadActiveSession();
    if (existing && existing.status === 'running' && !confirm('Hay una sesión interrumpida sin terminar. ¿Iniciar una nueva igualmente? (La anterior se sobrescribirá en la memoria local.)')) return;
    app.session = null;
    go('run');
  };

  // Stimulus overview
  function renderStimuli() {
    if (!app.idx) return;
    stimHost.replaceChildren();
    const m = app.idx.manifest;
    const tiers = ['controlled', 'object', 'scene'] as const;
    const counts = tiers.map((tr) => `${tr}: ${m.images.filter((i) => i.tier === tr).length}`).join(' · ');
    const ph = m.images.filter((i) => i.placeholder).length;
    stimHost.append(
      h('p', {}, `Manifiesto v${m.schema_version} · ${m.images.length} imágenes (${counts}) · ${m.experimental.length} ítems M-II · `, h('b', {}, `${ph} provisionales`)),
      h('p', { class: 'muted small' }, `SHA-256 ${app.manifestHash.slice(0, 16)}… · Características activas: ${m.feature_space.filter((f) => f.status === 'active').map((f) => f.id).join(', ')} · reservadas: ${m.feature_space.filter((f) => f.status === 'reserved').map((f) => f.id).join(', ')}`),
    );
    for (const e of app.manifestErrors) stimHost.append(h('p', { class: 'warn' }, e));
    const gallery = h('div', { class: 'gallery' });
    // Per set: an L3-high item of the vehicle and an L4-low item of the animal; plus one per bridge identity.
    const picked = [
      ...(m.identity_sets ?? []).flatMap((s) => [
        m.experimental.find((i) => i.identity === s.identities[0] && i.level === 3 && i.difficulty === 'high'),
        m.experimental.find((i) => i.identity === s.identities[1] && i.level === 4 && i.difficulty === 'low'),
      ]),
      ...(m.bridge_identities ?? []).map((id) => m.experimental.find((i) => i.identity === id)),
    ].filter((i): i is NonNullable<typeof i> => !!i);
    const pick = [m.calibration[0], m.calibration[5], m.calibration[10], m.calibration[15], ...picked.flatMap((i) => (i.level === 2 ? [i.target] : [i.original, i.target]))];
    for (const id of [...new Set(pick)].slice(0, 24)) {
      const img = app.idx.images.get(id);
      if (!img) continue;
      const src = img.asset.kind === 'procedural' ? svgDataUrl(renderProcedural(img.asset)) : img.asset.src;
      const note = img.tier === 'scene' ? ' · sin normalizar (se normaliza al precargar)' : '';
      gallery.append(h('figure', {}, h('img', { src, alt: id }), h('figcaption', {}, `${img.tier} · ${id}${note}`)));
    }
    stimHost.append(gallery);
  }

  renderStimuli();
  updatePreview();
}

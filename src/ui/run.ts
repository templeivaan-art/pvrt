import { app, go, APP_VERSION } from '../app';
import { buildDesign, imagesUsed } from '../core/design';
import type { SessionState } from '../data/records';
import { saveSession } from '../data/storage';
import { ConsoleSink, MonitorSink } from '../markers/sinks';
import { FrameClock } from '../run/clock';
import { preloadSession } from '../run/preload';
import { SessionRunner } from '../run/runner';
import * as S from '../run/screens';
import { BACKGROUND } from '../stimuli/color';

function newSession(): SessionState {
  const cfg = structuredClone(app.config!);
  if (cfg.mode !== 'demo') cfg.timeScale = 1;
  const design = buildDesign(cfg, app.idx!);
  const placeholder = imagesUsed(design).some((id) => app.idx!.images.get(id)?.placeholder);
  return {
    schema: 'pvrt-session/1',
    appVersion: APP_VERSION,
    createdAt: new Date().toISOString(),
    status: 'running',
    config: cfg,
    design,
    manifestHash: app.manifestHash,
    placeholderStimuli: placeholder,
    env: {
      userAgent: navigator.userAgent,
      screen: `${screen.width}x${screen.height}`,
      devicePixelRatio: devicePixelRatio,
      refreshHzEstimate: null,
      frameMsEstimate: null,
    },
    nextTrial: 0,
    blocksStarted: 0,
    tokens: {},
    events: [],
    trials: [],
    blocks: [],
    seq: 0,
  };
}

export async function renderRun(root: HTMLElement): Promise<void> {
  if (!app.idx || !app.config) return go('');
  const state = app.session ?? newSession();
  app.session = state;

  root.replaceChildren();
  root.className = 'participant';
  const stage = document.createElement('div');
  stage.className = 'stage';
  stage.style.background = BACKGROUND;
  root.append(stage);

  // Preload everything before the first trial.
  const prog = S.progress(state.config.lang === 'en' ? 'Loading stimuli…' : 'Cargando estímulos…');
  stage.replaceChildren(prog.node);
  const cache = await preloadSession(state.design, state.config, app.idx, (d, t) => prog.set(d / t));
  state.stimulusLuminance = cache.luminance;

  // Explicit start gesture: enables fullscreen and keyboard focus.
  const startBtn = document.createElement('button');
  startBtn.className = 'start-btn';
  startBtn.textContent = state.config.lang === 'en' ? 'Start (full screen)' : 'Comenzar (pantalla completa)';
  const startWrap = S.text([]);
  startWrap.append(startBtn);
  stage.replaceChildren(startWrap);
  await new Promise<void>((resolve) => {
    startBtn.onclick = async () => {
      try {
        await document.documentElement.requestFullscreen();
      } catch {
        /* fullscreen may be refused; continue windowed */
      }
      resolve();
    };
  });
  stage.replaceChildren(S.fixation());

  const clock = new FrameClock();
  const frameMs = await clock.estimate(90);
  state.env.frameMsEstimate = frameMs;
  state.env.refreshHzEstimate = Math.round(1000 / frameMs);
  saveSession(state);

  const monitor = new MonitorSink();
  const runner = new SessionRunner({ state, idx: app.idx, cache, stage, sinks: [new ConsoleSink(), monitor], clock });
  await runner.run();
  monitor.close();
  if (document.fullscreenElement) await document.exitFullscreen().catch(() => undefined);
  go('results');
}

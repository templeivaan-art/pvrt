// Executes a session on the participant screen. Experimental logic (what to show) comes from
// core/timeline; this file only handles presentation, input, event logging and persistence.

import type { Condition, ExperimentConfig, ScaleId } from '../config/types';
import { allTrials } from '../core/design';
import { buildInstruction } from '../core/instructions';
import type { PhaseSpec } from '../core/timeline';
import { trialPhases } from '../core/timeline';
import type { BlockSpec, TrialSpec } from '../core/types';
import type { BlockRecord, EventRecord, SessionState, TrialRecord } from '../data/records';
import { saveSession } from '../data/storage';
import { t } from '../i18n';
import { EV, EV_LABEL } from '../markers/codes';
import type { MarkerSink } from '../markers/sinks';
import type { ManifestIndex } from '../stimuli/manifest';
import type { ExperimentalItem } from '../stimuli/types';
import type { FrameClock } from './clock';
import type { StimulusCache } from './preload';
import * as S from './screens';

class AbortSession extends Error {}

interface Ctx {
  block: BlockSpec | null;
  trial: TrialSpec | null;
  rec: TrialRecord | null;
}

interface Input {
  value: string;
  ts: number;
}

export interface RunnerDeps {
  state: SessionState;
  idx: ManifestIndex;
  cache: StimulusCache;
  stage: HTMLElement;
  sinks: MarkerSink[];
  clock: FrameClock;
}

const normKey = (e: KeyboardEvent) => (e.key === ' ' ? ' ' : e.key.toLowerCase());

export class SessionRunner {
  private readonly s: SessionState;
  private readonly cfg: ExperimentConfig;
  private inFrame: number | null = null;
  private aborted = false;
  private expectingKeys = false;
  private ctx: Ctx = { block: null, trial: null, rec: null };
  private readonly items: Map<string, ExperimentalItem>;
  private readonly onGlobalKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape' && e.shiftKey) {
      this.aborted = true;
      return;
    }
    if (!this.expectingKeys && !e.repeat) this.emit(EV.UNEXPECTED_KEY, e.timeStamp, { key: normKey(e) });
  };
  // Hidden pages stop receiving frames: any trial overlapping this must be flagged in analysis.
  private readonly onVisibility = () => this.emit(document.hidden ? EV.PAGE_HIDDEN : EV.PAGE_VISIBLE);

  constructor(private readonly d: RunnerDeps) {
    this.s = d.state;
    this.cfg = d.state.config;
    this.items = new Map(d.idx.manifest.experimental.map((i) => [i.id, i]));
  }

  // ------------------------------------------------------------------ events
  emit(code: number, ts = performance.now(), extra?: Record<string, unknown>): void {
    const { block, trial, rec } = this.ctx;
    const e: EventRecord = {
      seq: this.s.seq++,
      event_code: code,
      event_label: EV_LABEL[code] ?? String(code),
      event_timestamp: ts,
      frame_index: this.d.clock.frame,
      wall_clock_iso: new Date(performance.timeOrigin + ts).toISOString(),
      participant_id: this.cfg.participantId,
      session_id: this.cfg.sessionId,
      block_id: block?.blockId ?? '',
      trial_id: trial?.trialId ?? '',
      module: trial?.module ?? '',
      stimulus_id: trial?.stimulusId ?? '',
      processing_level: trial?.level ?? null,
      difficulty_level: trial?.difficulty ?? '',
      experimental_condition: trial?.condition ?? block?.condition ?? '',
      ai_available: rec ? rec.ai_available : null,
      ai_used: rec ? rec.ai_used : null,
      ai_tokens_remaining: block?.condition === 'B' ? this.s.tokens[block.blockId] ?? null : null,
      profile: this.cfg.profile,
      extra: extra ? JSON.stringify(extra) : '',
    };
    this.s.events.push(e);
    for (const sink of this.d.sinks) {
      try {
        sink.send(e);
      } catch (err) {
        console.error(`[PVRT] sink ${sink.name} failed`, err);
      }
    }
  }

  // ------------------------------------------------------------------ presentation primitives
  private checkAbort() {
    if (this.aborted) throw new AbortSession();
  }

  /** Attach `node` at a frame boundary and hold it for `ms` (counted in frames). */
  private async showTimed(node: HTMLElement, ms: number, onOnset: (ts: number) => void) {
    const onset = this.inFrame ?? (await this.d.clock.next());
    this.inFrame = null;
    this.d.stage.replaceChildren(node);
    this.d.stage.classList.add('nocursor');
    onOnset(onset);
    // End on the first frame whose time reaches the target (minus half a frame). Without drops this
    // equals counting round(ms / frame) frames; if frames are dropped the duration stays correct in
    // time instead of stretching, and the drops are counted for the data-quality report.
    const fm = this.d.clock.frameMs;
    const target = this.d.clock.framesFor(ms) * fm - fm / 2;
    let prev = onset;
    let dropped = 0;
    while (prev - onset < target) {
      const ts = await this.d.clock.next();
      if (ts - prev > 1.5 * fm) dropped += Math.round((ts - prev) / fm) - 1;
      prev = ts;
      if (this.aborted) break;
    }
    // Still inside the frame callback: the next phase is attached in this same frame.
    this.inFrame = prev;
    return { onset, offset: prev, dropped };
  }

  private async showResponse(node: HTMLElement): Promise<number> {
    const onset = this.inFrame ?? (await this.d.clock.next());
    this.inFrame = null;
    this.d.stage.replaceChildren(node);
    this.d.stage.classList.remove('nocursor');
    return onset;
  }

  private waitInput(keys: string[], buttons: HTMLButtonElement[] = []): Promise<Input> {
    this.expectingKeys = true;
    return new Promise((resolve, reject) => {
      const done = (value: string, ts: number) => {
        window.removeEventListener('keydown', onKey);
        buttons.forEach((b) => b.removeEventListener('click', onClick));
        clearInterval(poll);
        this.expectingKeys = false;
        resolve({ value, ts });
      };
      const onKey = (e: KeyboardEvent) => {
        const k = normKey(e);
        if (!e.repeat && keys.includes(k)) {
          e.preventDefault();
          done(k, e.timeStamp);
        }
      };
      const onClick = (e: MouseEvent) => done((e.currentTarget as HTMLButtonElement).dataset.value ?? '', e.timeStamp);
      const poll = setInterval(() => {
        if (this.aborted) {
          window.removeEventListener('keydown', onKey);
          clearInterval(poll);
          this.expectingKeys = false;
          reject(new AbortSession());
        }
      }, 100);
      window.addEventListener('keydown', onKey);
      buttons.forEach((b) => b.addEventListener('click', onClick));
    });
  }

  private async infoScreen(title: string, body: string, note?: string, onCode: number = EV.INSTRUCTIONS_SCREEN_ON, offCode: number = EV.INSTRUCTIONS_SCREEN_OFF, extra?: Record<string, unknown>) {
    const ts = await this.showResponse(S.info(title, body, t(this.cfg.lang, 'p.pressSpace'), note));
    this.emit(onCode, ts, extra);
    const r = await this.waitInput([' ']);
    this.emit(offCode, r.ts, extra);
  }

  // ------------------------------------------------------------------ main loop
  async run(): Promise<SessionState> {
    window.addEventListener('keydown', this.onGlobalKey);
    document.addEventListener('visibilitychange', this.onVisibility);
    const L = this.cfg.lang;
    const flat = this.s.design.blocks.flatMap((b) => b.trials.map((tr) => ({ block: b, tr })));
    try {
      const resuming = this.s.nextTrial > 0 || this.s.events.length > 0;
      if (resuming) {
        this.markInterrupted(flat.map((f) => f.tr));
        this.emit(EV.SESSION_RESUMED, performance.now(), { next_trial: this.s.nextTrial });
        await this.infoScreen(t(L, 'p.resume'), t(L, 'p.welcome.body'));
      } else {
        this.emit(EV.SESSION_START, performance.now(), { refresh_ms: this.d.clock.frameMs });
        await this.infoScreen(t(L, 'p.welcome.title'), t(L, 'p.welcome.body'), this.s.placeholderStimuli ? t(L, 'p.placeholderNotice') : undefined);
      }
      let resumedBlock = resuming;
      for (let i = this.s.nextTrial; i < flat.length; i++) {
        const { block, tr } = flat[i];
        const firstOfBlock = block.trials[0] === tr;
        if (firstOfBlock || resumedBlock) await this.startBlock(block, firstOfBlock && block !== this.s.design.blocks[0], !firstOfBlock);
        resumedBlock = false;
        await this.runTrial(block, tr);
        if (block.trials[block.trials.length - 1] === tr) await this.endBlock(block);
      }
      this.ctx = { block: null, trial: null, rec: null };
      this.emit(EV.SESSION_END);
      this.s.status = 'completed';
      saveSession(this.s);
      await this.infoScreen(t(L, 'p.end.title'), t(L, 'p.end.body'));
    } catch (err) {
      if (!(err instanceof AbortSession)) throw err;
      this.ctx = { block: null, trial: null, rec: null };
      this.emit(EV.SESSION_ABORTED);
      this.s.status = 'aborted';
      saveSession(this.s);
    } finally {
      window.removeEventListener('keydown', this.onGlobalKey);
      document.removeEventListener('visibilitychange', this.onVisibility);
    }
    return this.s;
  }

  /** A trial that had started but not finished before a crash is logged and never re-run. */
  private markInterrupted(trials: TrialSpec[]) {
    const tr = trials[this.s.nextTrial];
    if (!tr) return;
    const started = this.s.events.some((e) => e.trial_id === tr.trialId);
    const recorded = this.s.trials.some((r) => r.trial_id === tr.trialId);
    if (started && !recorded) {
      const block = this.s.design.blocks.find((b) => b.blockId === tr.blockId) ?? null;
      const rec = this.initRecord(tr);
      rec.status = 'interrupted';
      this.ctx = { block, trial: tr, rec };
      this.s.trials.push(rec);
      this.s.nextTrial++;
    }
  }

  private async startBlock(block: BlockSpec, pause: boolean, resumed: boolean) {
    const L = this.cfg.lang;
    this.ctx = { block, trial: null, rec: null };
    if (this.s.tokens[block.blockId] === undefined) this.s.tokens[block.blockId] = block.tokens;
    if (pause && this.cfg.pauseBetweenBlocks) await this.infoScreen(t(L, 'p.pause.title'), t(L, 'p.pause.body'), undefined, EV.PAUSE_START, EV.PAUSE_END);
    const dSuffix = block.condition === 'D' && this.cfg.m2.dReveal === 'assist' ? '_assist' : '';
    const key = block.kind === 'M2' ? `b.M2_${block.condition}${dSuffix}` : `b.${block.kind}`;
    await this.infoScreen(t(L, `${key}.title`), t(L, `${key}.body`, { tokens: this.s.tokens[block.blockId] }));
    this.emit(EV.BLOCK_START, performance.now(), resumed ? { resumed: true } : undefined);
    this.s.blocksStarted++;
  }

  private async endBlock(block: BlockSpec) {
    this.ctx = { block, trial: null, rec: null };
    const rec: BlockRecord = {
      participant_id: this.cfg.participantId,
      session_id: this.cfg.sessionId,
      block_id: block.blockId,
      block_kind: block.kind,
      experimental_condition: block.condition ?? '',
      n_trials: block.trials.length,
      tokens_start: block.tokens,
      tokens_end: this.s.tokens[block.blockId] ?? 0,
      perceived_difficulty: null,
      ai_usefulness: null,
    };
    if (block.kind === 'M2') {
      for (const def of this.cfg.scales) {
        if (!def.enabled || def.when !== 'block' || !def.appliesTo.includes('M2')) continue;
        if (def.conditions && block.condition && !def.conditions.includes(block.condition)) continue;
        const v = await this.askScale(def.id);
        if (def.id === 'perceived_difficulty') rec.perceived_difficulty = v;
        if (def.id === 'ai_usefulness') rec.ai_usefulness = v;
      }
      for (const tr of this.s.trials)
        if (tr.block_id === block.blockId) {
          tr.perceived_difficulty = rec.perceived_difficulty;
          tr.ai_usefulness = rec.ai_usefulness;
        }
    }
    this.emit(EV.BLOCK_END);
    this.s.blocks.push(rec);
    saveSession(this.s);
  }

  // ------------------------------------------------------------------ trial
  private initRecord(tr: TrialSpec): TrialRecord {
    const target = this.d.idx.images.get(tr.stimulusId);
    const original = tr.original ? this.d.idx.images.get(tr.original) : undefined;
    const item = this.items.get(tr.itemId);
    return {
      participant_id: this.cfg.participantId,
      session_id: this.cfg.sessionId,
      block_id: tr.blockId,
      trial_id: tr.trialId,
      trial_index: tr.index,
      status: 'complete',
      module: tr.module,
      trial_kind: tr.kind,
      stimulus_id: tr.stimulusId,
      item_id: tr.itemId,
      original_id: tr.original ?? '',
      visual_tier: target?.tier ?? '',
      processing_level: tr.level,
      difficulty_level: tr.difficulty ?? '',
      experimental_condition: tr.condition ?? '',
      ai_available: false,
      ai_used: false,
      ai_assigned: tr.aiAssigned,
      assistance_shown: false,
      preview_shown: false,
      ai_tokens_remaining: tr.condition === 'B' ? this.s.tokens[tr.blockId] ?? null : null,
      decision_key: '',
      decision_rt: null,
      imagery_onset_timestamp: null,
      imagery_duration: null,
      imagery_duration_planned: null,
      afc_choice_image: '',
      afc_choice_kind: '',
      accuracy: null,
      response_rt: null,
      imagery_formed: '',
      perceived_effort: null,
      imagery_vividness: null,
      confidence: null,
      fidelity: null,
      perceived_difficulty: null,
      ai_usefulness: null,
      catch_trial: !!tr.catchProbe,
      catch_correct: null,
      target_category: target?.features.category ?? '',
      target_color: target?.features.color ?? '',
      target_orientation: target?.features.orientation ?? '',
      original_color: original?.features.color ?? '',
      original_orientation: original?.features.orientation ?? '',
      change_color: item ? item.changes.color : null,
      change_orientation: item ? item.changes.orientation : null,
      n_transformations: item ? item.transformations.length : null,
      transformation_types: item ? item.transformations.map((x) => x.feature).join('|') : '',
      fixation_ms: tr.jitter.fixation,
      iti_ms: tr.jitter.iti,
      dropped_frames: 0,
      profile: this.cfg.profile,
      mode: this.cfg.mode,
      time_scale: this.cfg.mode === 'demo' ? this.cfg.timeScale : 1,
    };
  }

  private async runTrial(block: BlockSpec, tr: TrialSpec) {
    const rec = this.initRecord(tr);
    this.ctx = { block, trial: tr, rec };
    const size = this.cfg.display.imageSizePx;
    let choice: 'assist' | 'decline' | 'proceed' | null = null;

    for (const ph of trialPhases(tr, this.cfg)) {
      this.checkAbort();
      const sc = ph.screen;
      switch (sc.type) {
        case 'fixation': {
          const r = await this.showTimed(S.fixation(), ph.duration, (ts) => {
            if (ph.id === 'fixation') this.emit(EV.TRIAL_START, ts);
            if (ph.id === 'iti') this.finishTrial(rec, ts);
            if (ph.onCode) this.emit(ph.onCode, ts);
          });
          if (ph.offCode) this.emit(ph.offCode, r.offset);
          if (ph.id === 'imagery') {
            rec.imagery_onset_timestamp = r.onset;
            rec.imagery_duration = r.offset - r.onset;
            rec.imagery_duration_planned = ph.duration;
          }
          rec.dropped_frames += r.dropped;
          break;
        }
        case 'image':
        case 'mask': {
          const img = sc.type === 'image' ? this.d.cache.image(sc.image) : this.d.cache.scramble(sc.source, tr.scrambleSeed, sc.salt);
          const r = await this.showTimed(S.image(img, size), ph.duration, (ts) => ph.onCode && this.emit(ph.onCode, ts));
          if (ph.offCode) this.emit(ph.offCode, r.offset);
          rec.dropped_frames += r.dropped;
          break;
        }
        case 'cue': {
          const r = await this.showTimed(S.text([this.cueText(block, tr)], 'scr-cue'), ph.duration, (ts) => this.emit(EV.CONDITION_CUE, ts));
          rec.dropped_frames += r.dropped;
          break;
        }
        case 'instruction': {
          const item = this.items.get(tr.itemId)!;
          const ins = buildInstruction(item, this.d.idx, this.cfg.lang);
          const r = await this.showTimed(S.instruction(ins.lead, ins.lines), ph.duration, (ts) => this.emit(EV.INSTRUCTION_ON, ts, { text: [ins.lead, ...ins.lines].join(' / ') }));
          this.emit(EV.INSTRUCTION_OFF, r.offset);
          rec.dropped_frames += r.dropped;
          break;
        }
        case 'decision':
          choice = await this.decisionPhase(block, tr, rec, ph);
          break;
        case 'assist':
          await this.assistPhase(block, tr, rec, ph, choice);
          break;
        case 'scale': {
          const v = await this.askScale(sc.scale);
          if (sc.scale === 'imagery_check') rec.imagery_formed = ['', 'yes', 'partial', 'no'][v] ?? '';
          if (sc.scale === 'vividness') rec.imagery_vividness = v;
          if (sc.scale === 'effort') rec.perceived_effort = v;
          if (sc.scale === 'confidence') rec.confidence = v;
          if (sc.scale === 'fidelity') rec.fidelity = v;
          break;
        }
        case 'afc':
          await this.afcPhase(tr, rec);
          break;
        case 'catch':
          await this.catchPhase(tr, rec);
          break;
      }
    }
  }

  /** Called at ITI onset: the trial proper has ended; persist outside the frame callback. */
  private finishTrial(rec: TrialRecord, ts: number) {
    this.emit(EV.TRIAL_END, ts);
    this.s.trials.push(rec);
    this.s.nextTrial++;
    setTimeout(() => saveSession(this.s), 0);
  }

  private cueText(block: BlockSpec, tr: TrialSpec): string {
    const L = this.cfg.lang;
    const c = tr.condition;
    if (!c) return t(L, 'cue.bridge');
    if (c === 'B') return t(L, 'cue.B', { tokens: this.s.tokens[block.blockId] ?? 0 });
    if (c === 'D' && this.cfg.m2.dReveal === 'cue') return t(L, tr.aiAssigned ? 'cue.D.assisted' : 'cue.D.unassisted');
    return t(L, `cue.${c}`);
  }

  private async decisionPhase(block: BlockSpec, tr: TrialSpec, rec: TrialRecord, ph: PhaseSpec) {
    const L = this.cfg.lang;
    const K = this.cfg.keys;
    const tokens = this.s.tokens[block.blockId] ?? 0;
    const offer = tr.condition === 'B' && tokens > 0;
    rec.ai_available = offer;
    const opts = offer
      ? [t(L, 'dec.assist', { key: K.assist.toUpperCase(), tokens }), t(L, 'dec.noAssist', { key: K.proceed.toUpperCase() })]
      : tr.condition === 'B'
        ? [t(L, 'dec.noTokens'), t(L, 'dec.continue', { key: K.proceed.toUpperCase() })]
        : [t(L, 'dec.continue', { key: K.proceed.toUpperCase() })];
    const view = S.decision(opts);
    const allowed = offer ? [K.assist, K.proceed] : [K.proceed];
    let choice: 'assist' | 'decline' | 'proceed' | null = null;
    let onset = 0;
    const onKey = (e: KeyboardEvent) => {
      const k = normKey(e);
      if (choice || e.repeat || !onset || !allowed.includes(k)) return;
      choice = !offer ? 'proceed' : k === K.assist ? 'assist' : 'decline';
      rec.decision_key = k;
      rec.decision_rt = e.timeStamp - onset;
      view.mark(offer ? (choice === 'assist' ? 0 : 1) : opts.length - 1);
      this.emit(choice === 'assist' ? EV.ASSIST_REQUESTED : choice === 'decline' ? EV.ASSIST_DECLINED : EV.PROCEED_PRESS, e.timeStamp, { rt: rec.decision_rt });
    };
    this.expectingKeys = true;
    window.addEventListener('keydown', onKey);
    const r = await this.showTimed(view.node, ph.duration, (ts) => {
      onset = ts;
      this.emit(offer ? EV.DECISION_AVAILABLE : EV.DECISION_NO_OPTION, ts);
    });
    window.removeEventListener('keydown', onKey);
    this.expectingKeys = false;
    if (!choice) this.emit(EV.DECISION_TIMEOUT, r.offset);
    rec.dropped_frames += r.dropped;
    return choice;
  }

  private async assistPhase(block: BlockSpec, tr: TrialSpec, rec: TrialRecord, ph: PhaseSpec, choice: string | null) {
    const L = this.cfg.lang;
    const c = tr.condition as Condition;
    const assistId = tr.assist!;
    let show = false;
    let code: number = EV.CONTROL_ON;
    if (c === 'B' && choice === 'assist' && (this.s.tokens[block.blockId] ?? 0) > 0) {
      show = true;
      code = EV.ASSIST_B_ON;
      this.s.tokens[block.blockId]--;
      rec.ai_used = true;
    } else if (c === 'C') {
      show = true;
      code = EV.PREVIEW_C_ON;
      rec.preview_shown = true;
    } else if (c === 'D' && tr.aiAssigned) {
      show = true;
      code = EV.ASSIST_D_ON;
      rec.ai_used = true;
    }
    rec.assistance_shown = show;
    if (c === 'B') rec.ai_tokens_remaining = this.s.tokens[block.blockId] ?? 0;
    const entry = this.d.idx.images.get(assistId);
    const provenance = entry?.provenance === 'ai-pregenerated' ? '' : ` · ${t(L, 'assist.label.placeholder')}`;
    const size = this.cfg.display.imageSizePx;
    let node: HTMLElement;
    let shown: string;
    if (show) {
      node = S.image(this.d.cache.image(assistId), size, t(L, c === 'C' ? 'assist.label.ref' : 'assist.label.ai') + provenance);
      shown = assistId;
    } else if (this.cfg.display.controlScreen === 'scramble') {
      node = S.image(this.d.cache.scramble(assistId, tr.scrambleSeed, 3), size, t(L, 'assist.none'));
      shown = 'control_texture';
    } else {
      // P7 (approved 2026-11-30): no control texture; same window duration, background + cross.
      node = S.noImage(size, t(L, 'assist.none'));
      shown = 'none';
    }
    const r = await this.showTimed(node, ph.duration, (ts) => this.emit(code, ts, { image: shown }));
    this.emit(EV.ASSIST_OFF, r.offset);
    rec.dropped_frames += r.dropped;
  }

  private async askScale(id: ScaleId): Promise<number> {
    const L = this.cfg.lang;
    const def = this.cfg.scales.find((s) => s.id === id)!;
    let view: S.ChoiceView;
    if (id === 'imagery_check')
      view = S.categorical(t(L, 'scale.imagery_check.q'), [1, 2, 3].map((i) => t(L, `scale.imagery_check.${i}`)), t(L, 'scale.hint'));
    else view = S.scale(t(L, `scale.${id}.q`), def.min, def.max, t(L, `scale.${id}.lo`), t(L, `scale.${id}.hi`), t(L, 'scale.hint'));
    const isCheck = id === 'imagery_check';
    const ts = await this.showResponse(view.node);
    this.emit(isCheck ? EV.CHECK_ON : EV.SCALE_ON, ts, { scale: id });
    const keys = [...Array(def.max - def.min + 1).keys()].map((i) => String(def.min + i));
    const r = await this.waitInput(keys, view.buttons);
    const v = Number(r.value);
    this.emit(isCheck ? EV.CHECK_RESPONSE : EV.SCALE_RESPONSE, r.ts, { scale: id, value: v, rt: r.ts - ts });
    return v;
  }

  private async afcPhase(tr: TrialSpec, rec: TrialRecord) {
    const L = this.cfg.lang;
    const opts = tr.afc!;
    const imgs = opts.map((o) => this.d.cache.image(o.image));
    const size = Math.round(Math.min(this.cfg.display.imageSizePx * 0.62, (window.innerHeight - 220) / 2));
    const view = S.afc(t(L, 'afc.q'), imgs, size, t(L, 'afc.hint'));
    const ts = await this.showResponse(view.node);
    this.emit(EV.AFC_ON, ts, { options: opts.map((o) => `${o.kind}:${o.image}`) });
    const r = await this.waitInput(['1', '2', '3', '4'], view.buttons);
    const chosen = opts[Number(r.value) - 1];
    rec.afc_choice_image = chosen.image;
    rec.afc_choice_kind = chosen.kind;
    rec.accuracy = chosen.kind === 'target' ? 1 : 0;
    rec.response_rt = r.ts - ts;
    this.emit(EV.AFC_RESPONSE, r.ts, { choice: chosen.kind, image: chosen.image, rt: rec.response_rt });
  }

  private async catchPhase(tr: TrialSpec, rec: TrialRecord) {
    const L = this.cfg.lang;
    const K = this.cfg.keys;
    const probe = tr.catchProbe!;
    const node = S.image(this.d.cache.image(probe.image), this.cfg.display.imageSizePx, `${t(L, 'catch.q')}   ${t(L, 'catch.yes', { key: K.yes.toUpperCase() })} · ${t(L, 'catch.no', { key: K.no.toUpperCase() })}`);
    const ts = await this.showResponse(node);
    this.emit(EV.CATCH_ON, ts, { probe: probe.image, same: probe.same });
    const r = await this.waitInput([K.yes, K.no]);
    const saidSame = r.value === K.yes;
    rec.catch_correct = saidSame === probe.same ? 1 : 0;
    this.emit(EV.CATCH_RESPONSE, r.ts, { answer: saidSame ? 'same' : 'different', correct: rec.catch_correct, rt: r.ts - ts });
  }
}

export function totalTrials(s: SessionState): number {
  return allTrials(s.design).length;
}

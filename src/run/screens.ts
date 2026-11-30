// DOM builders for participant screens. Builders only create nodes; the runner decides when they
// are attached (inside a frame callback). No animations, no transitions.

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}

export function fixation(): HTMLElement {
  const wrap = el('div', 'scr scr-center');
  wrap.innerHTML = '<svg class="fix" viewBox="0 0 40 40" aria-hidden="true"><path d="M20 6v28M6 20h28" stroke="currentColor" stroke-width="3"/></svg>';
  return wrap;
}

export function image(img: HTMLImageElement, sizePx: number, caption?: string): HTMLElement {
  const wrap = el('div', 'scr scr-center scr-col');
  img.className = 'stim';
  img.style.width = img.style.height = `${sizePx}px`;
  img.draggable = false;
  wrap.append(img);
  // Caption row is always present (empty when unused) so the image never shifts position.
  wrap.append(el('div', 'stim-caption', caption ?? ''));
  return wrap;
}

/** Assistance window without an image (P7 approved without control texture): background, fixation
 * cross and a caption in the same place as the image caption. */
export function noImage(sizePx: number, caption: string): HTMLElement {
  const wrap = el('div', 'scr scr-center scr-col');
  const box = el('div', 'stim-empty');
  box.style.width = box.style.height = `${sizePx}px`;
  box.innerHTML = '<svg class="fix" viewBox="0 0 40 40" aria-hidden="true"><path d="M20 6v28M6 20h28" stroke="currentColor" stroke-width="3"/></svg>';
  wrap.append(box, el('div', 'stim-caption', caption));
  return wrap;
}

export function text(lines: string[], cls = 'scr-text'): HTMLElement {
  const wrap = el('div', 'scr scr-center');
  const box = el('div', cls);
  for (const l of lines) box.append(el('p', '', l));
  wrap.append(box);
  return wrap;
}

export function info(title: string, body: string, footer: string, note?: string): HTMLElement {
  const wrap = el('div', 'scr scr-center');
  const box = el('div', 'scr-info');
  box.append(el('h1', '', title));
  for (const para of body.split('\n\n')) box.append(el('p', '', para));
  if (note) box.append(el('p', 'scr-note', note));
  box.append(el('p', 'scr-footer', footer));
  wrap.append(box);
  return wrap;
}

export function instruction(lead: string, lines: string[]): HTMLElement {
  const wrap = el('div', 'scr scr-center');
  const box = el('div', 'scr-instruction');
  box.append(el('p', 'ins-lead', lead));
  const ul = el('ul');
  for (const l of lines) ul.append(el('li', '', l));
  box.append(ul);
  wrap.append(box);
  return wrap;
}

export interface DecisionView {
  node: HTMLElement;
  mark(index: number): void;
}

export function decision(options: string[]): DecisionView {
  const wrap = el('div', 'scr scr-center');
  const box = el('div', 'scr-decision');
  const rows = options.map((o) => el('div', 'dec-opt', o));
  box.append(...rows);
  wrap.append(box);
  return {
    node: wrap,
    mark(i) {
      rows.forEach((r, j) => r.classList.toggle('dec-chosen', i === j));
    },
  };
}

export interface ChoiceView {
  node: HTMLElement;
  buttons: HTMLButtonElement[];
}

export function scale(question: string, min: number, max: number, lo: string, hi: string, hint: string): ChoiceView {
  const wrap = el('div', 'scr scr-center');
  const box = el('div', 'scr-scale');
  box.append(el('p', 'q', question));
  const row = el('div', 'scale-row');
  const buttons: HTMLButtonElement[] = [];
  for (let v = min; v <= max; v++) {
    const b = el('button', 'scale-btn', String(v));
    b.type = 'button';
    b.dataset.value = String(v);
    buttons.push(b);
    row.append(b);
  }
  const anchors = el('div', 'scale-anchors');
  anchors.append(el('span', '', lo), el('span', '', hi));
  box.append(row, anchors, el('p', 'hint', hint));
  wrap.append(box);
  return { node: wrap, buttons };
}

export function categorical(question: string, labels: string[], hint: string): ChoiceView {
  const wrap = el('div', 'scr scr-center');
  const box = el('div', 'scr-scale');
  box.append(el('p', 'q', question));
  const row = el('div', 'scale-row');
  const buttons = labels.map((l, i) => {
    const b = el('button', 'scale-btn scale-btn-wide', `${i + 1} · ${l}`);
    b.type = 'button';
    b.dataset.value = String(i + 1);
    row.append(b);
    return b;
  });
  box.append(row, el('p', 'hint', hint));
  wrap.append(box);
  return { node: wrap, buttons };
}

export function afc(question: string, imgs: HTMLImageElement[], sizePx: number, hint: string): ChoiceView {
  const wrap = el('div', 'scr scr-center scr-col');
  wrap.append(el('p', 'q', question));
  const grid = el('div', 'afc-grid');
  const buttons = imgs.map((img, i) => {
    const b = el('button', 'afc-opt');
    b.type = 'button';
    b.dataset.value = String(i + 1);
    img.className = 'afc-img';
    img.style.width = img.style.height = `${sizePx}px`;
    img.draggable = false;
    b.append(img, el('span', 'afc-num', String(i + 1)));
    grid.append(b);
    return b;
  });
  wrap.append(grid, el('p', 'hint', hint));
  return { node: wrap, buttons };
}

export function progress(label: string): { node: HTMLElement; set(f: number): void } {
  const wrap = el('div', 'scr scr-center scr-col');
  wrap.append(el('p', 'scr-text', label));
  const bar = el('div', 'progress');
  const fill = el('div', 'progress-fill');
  bar.append(fill);
  wrap.append(bar);
  return { node: wrap, set: (f) => (fill.style.width = `${Math.round(f * 100)}%`) };
}

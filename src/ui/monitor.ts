// Researcher-side live event monitor (separate window). Receives events over BroadcastChannel from
// the participant window; it never appears on the participant screen.

import type { EventRecord } from '../data/records';

export function renderMonitor(root: HTMLElement): void {
  root.replaceChildren();
  root.className = 'researcher monitor';
  root.innerHTML = `
    <header class="topbar"><div class="brand"><strong>PVRT</strong><span>Monitor de eventos (en vivo)</span></div>
    <div class="topbar-right"><span class="muted small">Salida local · sin hardware conectado</span></div></header>
    <main class="single">
      <section class="card now"><div class="now-label">Último evento</div><div class="now-ev" id="now">— esperando eventos —</div><div class="now-ctx" id="ctx"></div></section>
      <section class="card"><h2>Eventos</h2><div class="scroll tall"><table class="tbl tbl-compact mono" id="tbl">
      <tr><th>seq</th><th>código</th><th>evento</th><th>t (ms)</th><th>Δ</th><th>ensayo</th><th>cond.</th><th>nivel</th><th>extra</th></tr></table></div></section>
    </main>`;
  const tbl = root.querySelector('#tbl') as HTMLTableElement;
  const now = root.querySelector('#now') as HTMLElement;
  const ctx = root.querySelector('#ctx') as HTMLElement;
  let prev: number | null = null;
  let ch: BroadcastChannel;
  try {
    ch = new BroadcastChannel('pvrt-events');
  } catch {
    now.textContent = 'BroadcastChannel no disponible en este navegador.';
    return;
  }
  ch.onmessage = (m: MessageEvent<EventRecord>) => {
    const e = m.data;
    const dt = prev === null ? '' : (e.event_timestamp - prev).toFixed(1);
    prev = e.event_timestamp;
    now.textContent = `${e.event_code} · ${e.event_label}`;
    ctx.textContent = `${e.trial_id || e.block_id || 'sesión'} · condición ${e.experimental_condition || '—'} · nivel ${e.processing_level ?? '—'} · IA disponible ${e.ai_available ?? '—'} · IA usada ${e.ai_used ?? '—'}`;
    const tr = document.createElement('tr');
    for (const v of [e.seq, e.event_code, e.event_label, e.event_timestamp.toFixed(2), dt, e.trial_id, e.experimental_condition, e.processing_level ?? '', e.extra]) {
      const td = document.createElement('td');
      td.textContent = String(v);
      tr.append(td);
    }
    tbl.insertBefore(tr, tbl.rows[1] ?? null);
    while (tbl.rows.length > 500) tbl.deleteRow(tbl.rows.length - 1);
  };
}

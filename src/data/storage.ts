// Crash recovery: the full session state is written to localStorage after every trial and block.
// localStorage is per-browser and can be cleared; it is a recovery aid, not the data archive.
// Always export at the end of a session. (A long experimental session may need IndexedDB.)

import type { SessionState } from './records';

const ACTIVE = 'pvrt:active';
const key = (id: string) => `pvrt:session:${id}`;

export function sessionKey(s: Pick<SessionState, 'config'>): string {
  return `${s.config.participantId}_${s.config.sessionId}`;
}

export function saveSession(s: SessionState): boolean {
  try {
    const id = sessionKey(s);
    localStorage.setItem(key(id), JSON.stringify(s));
    localStorage.setItem(ACTIVE, id);
    return true;
  } catch (err) {
    console.error('[PVRT] autosave failed', err);
    return false;
  }
}

export function loadActiveSession(): SessionState | null {
  try {
    const id = localStorage.getItem(ACTIVE);
    if (!id) return null;
    const raw = localStorage.getItem(key(id));
    return raw ? (JSON.parse(raw) as SessionState) : null;
  } catch {
    return null;
  }
}

export function clearActiveSession(): void {
  try {
    const id = localStorage.getItem(ACTIVE);
    if (id) localStorage.removeItem(key(id));
    localStorage.removeItem(ACTIVE);
  } catch {
    /* storage unavailable */
  }
}

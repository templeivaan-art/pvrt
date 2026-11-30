// Shared in-memory application state across views.

import type { ExperimentConfig } from './config/types';
import type { SessionState } from './data/records';
import type { ManifestIndex } from './stimuli/manifest';

export const APP_VERSION = '0.2.0-mvp';

export const app: {
  idx: ManifestIndex | null;
  manifestHash: string;
  manifestErrors: string[];
  config: ExperimentConfig | null;
  session: SessionState | null;
} = { idx: null, manifestHash: '', manifestErrors: [], config: null, session: null };

export function go(route: '' | 'run' | 'results' | 'monitor'): void {
  location.hash = `#/${route}`;
}

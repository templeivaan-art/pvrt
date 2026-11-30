import manifestJson from '../public/stimuli/manifest.json';
import { defaultConfig } from '../src/config/defaults';
import type { ExperimentConfig, Mode } from '../src/config/types';
import { indexManifest } from '../src/stimuli/manifest';
import type { Manifest } from '../src/stimuli/types';

export const manifest = manifestJson as unknown as Manifest;
export const idx = indexManifest(manifest);

export function cfg(mode: Mode = 'demo', patch: (c: ExperimentConfig) => void = () => {}): ExperimentConfig {
  const c = defaultConfig(mode);
  c.participantId = 'P01';
  patch(c);
  return c;
}

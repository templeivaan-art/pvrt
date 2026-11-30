// Stimulus manifest schema (v1.0). See public/stimuli/manifest.json and scripts/generate-manifest.mjs.

export type VisualTier = 'controlled' | 'object' | 'scene';
export type Provenance = 'procedural-placeholder' | 'ai-pregenerated' | 'photograph' | 'other';

export interface FeatureDef {
  id: string;
  values: string[];
  decodable: boolean;
  transformable: boolean;
  status: 'active' | 'reserved';
}

export interface ProceduralAsset {
  kind: 'procedural';
  renderer: VisualTier;
  params: {
    identity: string;
    color: string;
    orientation: string;
    size?: string;
    texture?: string;
    variant?: number;
    context?: string;
    element?: string;
  };
}

export interface FileAsset {
  kind: 'file';
  /** Path relative to the app root, e.g. "stimuli/img/truck_blue_left.webp". */
  src: string;
  /** Render horizontally mirrored (exact orientation variant of the same file). */
  mirror?: boolean;
}

export interface ImageEntry {
  id: string;
  tier: VisualTier;
  identity: string;
  /** Feature labels. Keys must be declared in feature_space. */
  features: Record<string, string>;
  asset: ProceduralAsset | FileAsset;
  provenance: Provenance;
  placeholder: boolean;
}

export interface Transformation {
  feature: string;
  from?: string;
  to: string;
  type: 'property' | 'spatial' | 'composition' | 'context';
}

export type FoilKind = 'color' | 'orientation' | 'identity' | 'constraint';

export interface ExperimentalItem {
  id: string;
  identity: string;
  /** Identity set (one per condition, D33) or "bridge". */
  set: string;
  level: 2 | 3 | 4;
  difficulty: 'low' | 'medium' | 'high';
  original: string;
  target: string;
  assist: string;
  foils: { image: string; kind: FoilKind }[];
  transformations: Transformation[];
  changes: { color: boolean; orientation: boolean };
  /** Optional explicit instruction text overriding the generated template. */
  instruction?: Partial<Record<'es' | 'en', string>>;
}

export interface IdentitySet {
  id: string;
  identities: string[];
}

export interface Manifest {
  schema_version: string;
  generated?: string;
  note?: string;
  feature_space: FeatureDef[];
  /** Each set is assigned to exactly one condition per participant; sets rotate across participants. */
  identity_sets: IdentitySet[];
  /** Identities used only in the Level 2 bridge block. */
  bridge_identities: string[];
  images: ImageEntry[];
  calibration: string[];
  experimental: ExperimentalItem[];
  localizer: string[];
}

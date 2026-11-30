// Generates public/stimuli/manifest.json — the single source of truth for stimuli.
// Run: npm run manifest
// Every procedural asset is a provisional placeholder. To use realistic images, replace an
// image's `asset` with { "kind": "file", "src": "stimuli/img/....webp" } and set `provenance`.

import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const out = resolve(here, '../public/stimuli/manifest.json');

const featureSpace = [
  { id: 'category', values: ['animal', 'vehicle'], decodable: true, transformable: false, status: 'active' },
  { id: 'color', values: ['red', 'blue'], decodable: true, transformable: true, status: 'active' },
  { id: 'orientation', values: ['left', 'right', 'na'], decodable: true, transformable: true, status: 'active' },
  { id: 'size', values: ['normal', 'large'], decodable: false, transformable: true, status: 'active' },
  { id: 'texture', values: ['plain', 'spots'], decodable: false, transformable: true, status: 'active' },
  { id: 'element', values: ['none', 'wings', 'balloons'], decodable: false, transformable: true, status: 'active' },
  { id: 'context', values: ['neutral', 'night-city', 'leaf-night-rain', 'day-meadow'], decodable: false, transformable: true, status: 'active' },
  // Reserved: declared so stimuli can already be labelled; not manipulated in v1.
  // Perspective changes are excluded from Module II (D30): they leave orientation undefined.
  { id: 'shape', values: [], decodable: false, transformable: false, status: 'reserved' },
  { id: 'perspective', values: ['side', 'top', 'front'], decodable: false, transformable: false, status: 'reserved' },
  { id: 'position', values: [], decodable: false, transformable: false, status: 'reserved' },
  { id: 'spatial_relation', values: [], decodable: false, transformable: false, status: 'reserved' },
];

const CATEGORY = {
  car: 'vehicle', plane: 'vehicle', bird: 'animal', fish: 'animal', // Module I
  truck: 'vehicle', bus: 'vehicle', tractor: 'vehicle', van: 'vehicle', // Module II
  frog: 'animal', turtle: 'animal', rabbit: 'animal', elephant: 'animal',
  locomotive: 'vehicle', snail: 'animal', // Module II bridge only
};

// One identity set per condition (D33): a vehicle and an animal, so that category stays balanced
// inside every condition. Sets rotate across conditions between participants (core/design.ts).
const identitySets = [
  { id: 'S1', identities: ['truck', 'frog'] },
  { id: 'S2', identities: ['bus', 'turtle'] },
  { id: 'S3', identities: ['tractor', 'rabbit'] },
  { id: 'S4', identities: ['van', 'elephant'] },
];
const bridgeIdentities = ['locomotive', 'snail'];

const images = new Map();
function addImage(img) {
  if (!images.has(img.id)) images.set(img.id, img);
  return img.id;
}

function controlled(identity, color, orientation) {
  return addImage({
    id: `C_${identity}_${color}_${orientation}`,
    tier: 'controlled',
    identity,
    features: { category: CATEGORY[identity], color, orientation, size: 'normal', texture: 'plain', element: 'none', context: 'neutral', perspective: 'side' },
    asset: { kind: 'procedural', renderer: 'controlled', params: { identity, color, orientation } },
    provenance: 'procedural-placeholder',
    placeholder: true,
  });
}

function object(identity, color, orientation, size = 'normal', texture = 'plain', variant = 0) {
  return addImage({
    id: `O_${identity}_${color}_${orientation}_${size}_${texture}_v${variant}`,
    tier: 'object',
    identity,
    features: { category: CATEGORY[identity], color, orientation, size, texture, element: 'none', context: 'neutral', perspective: 'side', shape: `v${variant}` },
    asset: { kind: 'procedural', renderer: 'object', params: { identity, color, orientation, size, texture, variant } },
    provenance: 'procedural-placeholder',
    placeholder: true,
  });
}

function scene(identity, color, orientation, context, element, size = 'normal', texture = 'plain', variant = 0) {
  return addImage({
    id: `S_${identity}_${color}_${orientation}_${context}_${element}_${size}_${texture}_v${variant}`,
    tier: 'scene',
    identity,
    features: { category: CATEGORY[identity], color, orientation, size, texture, element, context, perspective: 'side', shape: `v${variant}` },
    asset: { kind: 'procedural', renderer: 'scene', params: { identity, color, orientation, size, texture, variant, context, element } },
    provenance: 'procedural-placeholder',
    placeholder: true,
  });
}

const other = { red: 'blue', blue: 'red', left: 'right', right: 'left' };

// ---- Module I: calibration (controlled tier), full 2 x 2 x 2 x identities
const calibration = [];
for (const identity of ['car', 'plane', 'bird', 'fish'])
  for (const color of ['red', 'blue'])
    for (const orientation of ['left', 'right']) calibration.push(controlled(identity, color, orientation));

// ---- Module II items: level x difficulty crossed within each level (D31)
// Every identity has one item per cell. Difficulty = number of NON-diagnostic transformations
// added on top of the diagnostic colour/orientation changes, so the change pattern (P4) is
// orthogonal to difficulty:
//   L3 low  : pattern + 1 of {size, texture}      L3 high : pattern + size + texture
//   L4 low  : pattern + element + context         L4 high : pattern + element + context + size + texture
const CELLS = [[3, 'low'], [3, 'high'], [4, 'low'], [4, 'high']];
// Ordered so that cells k and k+2 are complementary: within a set every cell has one colour change
// and one orientation change across its two identities.
const PATTERNS = [[false, false], [true, false], [true, true], [false, true]]; // [changeColor, changeOrient]
const COMBOS = [['red', 'left'], ['red', 'right'], ['blue', 'left'], ['blue', 'right']]; // target values
const ELEMENTS = ['wings', 'balloons'];
const CONTEXTS = ['night-city', 'leaf-night-rain', 'day-meadow'];

const experimental = [];
let l4Counter = 0;
identitySets.forEach((set, i) => {
  set.identities.forEach((identity, role) => {
    const r = (i + 2 * role) % 4; // pattern rotation: vehicle i, animal i+2
    const s = (r + i) % 4; // target-value rotation: varies the pattern/value pairing across sets
    CELLS.forEach(([level, difficulty], c) => {
      const [cColor, cOrient] = PATTERNS[(c + r) % 4];
      const [tColor, tOrient] = COMBOS[(c + s) % 4];
      const oColor = cColor ? other[tColor] : tColor;
      const oOrient = cOrient ? other[tOrient] : tOrient;
      const lowExtra = (r + role) % 2 === 0 ? 'size' : 'texture';
      const size = difficulty === 'high' || (level === 3 && lowExtra === 'size') ? 'large' : 'normal';
      const texture = difficulty === 'high' || (level === 3 && lowExtra === 'texture') ? 'spots' : 'plain';
      let element, context;
      if (level === 4) {
        element = ELEMENTS[l4Counter % 2];
        context = CONTEXTS[l4Counter % 3];
        l4Counter++;
      }

      const original = object(identity, oColor, oOrient, 'normal', 'plain', 0);
      const transformations = [];
      if (cColor) transformations.push({ feature: 'color', from: oColor, to: tColor, type: 'property' });
      if (cOrient) transformations.push({ feature: 'orientation', from: oOrient, to: tOrient, type: 'spatial' });
      if (size !== 'normal') transformations.push({ feature: 'size', from: 'normal', to: size, type: 'property' });
      if (texture !== 'plain') transformations.push({ feature: 'texture', from: 'plain', to: texture, type: 'property' });
      if (element) transformations.push({ feature: 'element', from: 'none', to: element, type: 'composition' });
      if (context) transformations.push({ feature: 'context', from: 'neutral', to: context, type: 'context' });

      let target, foils;
      if (level === 3) {
        target = object(identity, tColor, tOrient, size, texture, 0);
        foils = [
          { image: object(identity, other[tColor], tOrient, size, texture, 0), kind: 'color' },
          { image: object(identity, tColor, other[tOrient], size, texture, 0), kind: 'orientation' },
          { image: object(identity, tColor, tOrient, size, texture, 1), kind: 'identity' },
        ];
      } else {
        target = scene(identity, tColor, tOrient, context, element, size, texture, 0);
        foils = [
          { image: scene(identity, other[tColor], tOrient, context, element, size, texture, 0), kind: 'color' },
          { image: scene(identity, tColor, other[tOrient], context, element, size, texture, 0), kind: 'orientation' },
          { image: scene(identity, tColor, tOrient, context, 'none', size, texture, 0), kind: 'constraint' },
        ];
      }
      experimental.push({
        id: `M2_${identity}_L${level}_${difficulty}`,
        identity,
        set: set.id,
        level,
        difficulty,
        original,
        target,
        assist: target, // MVP: assistance image == rendered target (identical across B, C, D)
        foils,
        transformations,
        changes: { color: cColor, orientation: cOrient },
      });
    });
  });
});

// Bridge items (Level 2, identities used only here, no transformation)
for (const [identity, color, orientation, n] of [['locomotive', 'blue', 'right', 1], ['snail', 'red', 'left', 1], ['locomotive', 'red', 'left', 2], ['snail', 'blue', 'right', 2]]) {
  const target = object(identity, color, orientation, 'normal', 'plain', 0);
  experimental.push({
    id: `M2_${identity}_L2_${n}`,
    identity,
    set: 'bridge',
    level: 2,
    difficulty: 'low',
    original: target,
    target,
    assist: target,
    foils: [
      { image: object(identity, other[color], orientation, 'normal', 'plain', 0), kind: 'color' },
      { image: object(identity, color, other[orientation], 'normal', 'plain', 0), kind: 'orientation' },
      { image: object(identity, color, orientation, 'normal', 'plain', 1), kind: 'identity' },
    ],
    transformations: [],
    changes: { color: false, orientation: false },
  });
}

const manifest = {
  schema_version: '1.1',
  generated: new Date().toISOString().slice(0, 10),
  note: 'All procedural assets are provisional placeholders (not AI-generated). Replace assets via this file.',
  feature_space: featureSpace,
  identity_sets: identitySets,
  bridge_identities: bridgeIdentities,
  images: [...images.values()],
  calibration,
  experimental,
  localizer: experimental.filter((i) => i.level >= 3).map((i) => i.target),
};

mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, JSON.stringify(manifest, null, 2));

// Balance report, per identity set (= per condition)
console.log(`images=${manifest.images.length} calibration=${calibration.length} experimental=${experimental.length}`);
for (const set of identitySets) {
  const items = experimental.filter((i) => i.set === set.id);
  const count = (f) => items.filter(f).length;
  const tgt = (i) => images.get(i.target).features;
  console.log(
    `${set.id} ${set.identities.join('+')}: n=${items.length} blue=${count((i) => tgt(i).color === 'blue')} left=${count((i) => tgt(i).orientation === 'left')} ` +
      `chColor=${count((i) => i.changes.color)} chOrient=${count((i) => i.changes.orientation)} animal=${count((i) => tgt(i).category === 'animal')}`,
  );
}

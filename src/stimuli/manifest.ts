import type { ImageEntry, Manifest } from './types';

export interface ManifestIndex {
  manifest: Manifest;
  images: Map<string, ImageEntry>;
}

export function indexManifest(manifest: Manifest): ManifestIndex {
  return { manifest, images: new Map(manifest.images.map((i) => [i.id, i])) };
}

/** Structural and scientific integrity checks. Returns a list of problems (empty = valid). */
export function validateManifest(m: Manifest): string[] {
  const errors: string[] = [];
  const features = new Map(m.feature_space.map((f) => [f.id, f]));
  const ids = new Set<string>();
  for (const img of m.images) {
    if (ids.has(img.id)) errors.push(`Duplicate image id ${img.id}`);
    ids.add(img.id);
    for (const [k, v] of Object.entries(img.features)) {
      const def = features.get(k);
      if (!def) errors.push(`${img.id}: feature "${k}" not declared in feature_space`);
      else if (def.values.length && !def.values.includes(v)) errors.push(`${img.id}: ${k}="${v}" not an allowed value`);
    }
    for (const req of ['category', 'color', 'orientation'])
      if (!(req in img.features)) errors.push(`${img.id}: missing core feature "${req}"`);
  }
  const img = (id: string, where: string) => {
    if (!ids.has(id)) errors.push(`${where}: unknown image ${id}`);
  };
  m.calibration.forEach((id) => img(id, 'calibration'));
  m.localizer.forEach((id) => img(id, 'localizer'));

  const byId = new Map(m.images.map((i) => [i.id, i]));
  const itemIds = new Set<string>();
  for (const it of m.experimental) {
    if (itemIds.has(it.id)) errors.push(`Duplicate item id ${it.id}`);
    itemIds.add(it.id);
    [it.original, it.target, it.assist, ...it.foils.map((f) => f.image)].forEach((id) => img(id, it.id));
    const o = byId.get(it.original);
    const tg = byId.get(it.target);
    if (!o || !tg) continue;
    // Declared change flags must match the labelled features of original vs target.
    for (const f of ['color', 'orientation'] as const) {
      const changed = o.features[f] !== tg.features[f];
      if (changed !== it.changes[f]) errors.push(`${it.id}: changes.${f}=${it.changes[f]} but original/target labels say ${changed}`);
    }
    if (it.assist !== it.target) {
      const a = byId.get(it.assist);
      if (a && (a.features.color !== tg.features.color || a.features.orientation !== tg.features.orientation))
        errors.push(`${it.id}: assist image features differ from target`);
    }
    const targets = new Set(it.foils.map((f) => f.image));
    if (targets.has(it.target)) errors.push(`${it.id}: a foil equals the target`);
    if (it.level >= 3 && it.transformations.length === 0) errors.push(`${it.id}: level ${it.level} item without transformations`);
    // D30: perspective changes leave orientation undefined; excluded from Module II.
    if (it.transformations.some((x) => x.feature === 'perspective') || (o.features.perspective ?? '') !== (tg.features.perspective ?? ''))
      errors.push(`${it.id}: perspective changes are excluded from Module II`);
  }

  // D33: every identity belongs to exactly one set (= one condition), bridge identities to none.
  const setOf = new Map<string, string>();
  for (const s of m.identity_sets ?? [])
    for (const id of s.identities) {
      if (setOf.has(id)) errors.push(`identity ${id} is in more than one set`);
      setOf.set(id, s.id);
    }
  for (const id of m.bridge_identities ?? []) if (setOf.has(id)) errors.push(`bridge identity ${id} is also in set ${setOf.get(id)}`);
  for (const it of m.experimental) {
    const expected = it.level === 2 ? 'bridge' : setOf.get(it.identity);
    if (it.set !== expected) errors.push(`${it.id}: set "${it.set}" does not match identity ${it.identity} (expected "${expected}")`);
  }
  return errors;
}

export async function loadManifest(url = 'stimuli/manifest.json'): Promise<Manifest> {
  const res = await fetch(url, { cache: 'no-store' });
  if (!res.ok) throw new Error(`Cannot load manifest (${res.status})`);
  return (await res.json()) as Manifest;
}

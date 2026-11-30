// Procedural placeholder renderers. Every drawing faces RIGHT; "left" is an exact mirror of the
// object group, so both orientations share pixel statistics. Canvas: 400 x 400 SVG units.
// These are provisional stimuli for technical validation, not final experimental material.

import type { ProceduralAsset } from './types';
import { BACKGROUND, featureColor, gray } from './color';

const SIZE = 400;

function wrapSvg(inner: string, bg: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${SIZE} ${SIZE}" width="${SIZE}" height="${SIZE}">` +
    `<rect width="${SIZE}" height="${SIZE}" fill="${bg}"/>${inner}</svg>`;
}

function place(inner: string, opts: { mirror: boolean; scale: number; dx?: number; dy?: number }): string {
  const { mirror, scale, dx = 0, dy = 0 } = opts;
  const m = mirror ? `translate(${SIZE},0) scale(-1,1)` : '';
  return `<g transform="translate(${200 + dx},${200 + dy}) scale(${scale}) translate(-200,-200)"><g transform="${m}">${inner}</g></g>`;
}

// ---------------------------------------------------------------- controlled tier (flat silhouettes)
const SILHOUETTES: Record<string, string> = {
  car:
    '<path d="M50,250 L70,205 Q85,180 130,176 L170,140 Q185,128 215,128 L265,128 Q290,128 305,145 L330,176 Q360,180 360,205 L360,250 Z"/>' +
    '<circle cx="115" cy="255" r="30"/><circle cx="295" cy="255" r="30"/>',
  plane:
    '<path d="M50,205 Q50,186 82,182 L305,182 Q348,185 368,202 Q348,218 305,222 L82,222 Q50,218 50,205 Z"/>' +
    '<path d="M165,205 L245,205 L190,300 L155,300 Z"/><path d="M180,190 L238,190 L205,125 L185,125 Z"/>' +
    '<path d="M52,200 L98,185 L78,122 L55,122 Z"/>',
  bird:
    '<ellipse cx="190" cy="220" rx="95" ry="55"/><circle cx="282" cy="172" r="40"/>' +
    '<path d="M316,160 L362,176 L316,190 Z"/><path d="M104,206 L40,172 L52,240 Z"/>' +
    '<rect x="176" y="266" width="8" height="48"/><rect x="206" y="266" width="8" height="48"/>',
  fish:
    '<ellipse cx="212" cy="200" rx="122" ry="66"/><path d="M98,200 L36,146 L36,254 Z"/>' +
    '<path d="M170,142 Q212,92 258,140 Z"/><path d="M196,258 L228,300 L246,258 Z"/>',
};

function renderControlled(p: ProceduralAsset['params']): string {
  const shape = SILHOUETTES[p.identity];
  if (!shape) throw new Error(`No silhouette for ${p.identity}`);
  const g = `<g fill="${featureColor(p.color)}">${shape}</g>`;
  return wrapSvg(place(g, { mirror: p.orientation === 'left', scale: 0.85 }), BACKGROUND);
}

// ---------------------------------------------------------------- object tier (shaded illustrations)
function defs(color: string, id: string): string {
  return `<defs>
    <linearGradient id="body-${id}" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${featureColor(color, 12)}"/>
      <stop offset="0.55" stop-color="${featureColor(color, 0)}"/>
      <stop offset="1" stop-color="${featureColor(color, -14)}"/>
    </linearGradient>
    <linearGradient id="glass-${id}" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#dfe6ea"/><stop offset="1" stop-color="#8d9aa3"/>
    </linearGradient>
    <radialGradient id="tire-${id}"><stop offset="0.45" stop-color="#9b9b9b"/><stop offset="0.5" stop-color="#2a2a2a"/><stop offset="1" stop-color="#1c1c1c"/></radialGradient>
  </defs>`;
}

function wheel(cx: number, cy: number, r: number, id: string): string {
  return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="url(#tire-${id})"/><circle cx="${cx}" cy="${cy}" r="${r * 0.18}" fill="#5c5c5c"/>`;
}

function drawTruck(id: string, v: number): string {
  const box = v === 0 ? 205 : 175;
  const cabTop = v === 0 ? 152 : 128;
  return `
    <rect x="35" y="138" width="${box}" height="122" rx="6" fill="url(#body-${id})"/>
    <rect x="35" y="138" width="${box}" height="10" fill="#ffffff" opacity="0.18"/>
    <path d="M${box + 42},${cabTop + 22} L${box + 42},260 L372,260 L372,214 Q370,196 348,190 L322,${cabTop + 6} Q316,${cabTop} 302,${cabTop} L${box + 58},${cabTop} Q${box + 42},${cabTop} ${box + 42},${cabTop + 22} Z" fill="url(#body-${id})"/>
    <path d="M${box + 58},${cabTop + 12} L304,${cabTop + 12} L326,194 L${box + 58},194 Z" fill="url(#glass-${id})"/>
    <rect x="30" y="256" width="346" height="14" rx="3" fill="#333"/>
    <rect x="362" y="222" width="10" height="14" rx="2" fill="#f2e8c4"/>
    ${wheel(95, 276, 29, id)}${wheel(168, 276, 29, id)}${wheel(322, 276, 29, id)}`;
}

function drawBus(id: string, v: number): string {
  const top = v === 0 ? 112 : 132;
  const windows = [60, 115, 170, 225]
    .map((x) => `<rect x="${x}" y="${top + 20}" width="44" height="48" rx="5" fill="url(#glass-${id})"/>`)
    .join('');
  return `
    <rect x="32" y="${top}" width="336" height="${262 - top}" rx="20" fill="url(#body-${id})"/>
    ${windows}
    <path d="M285,${top + 20} L332,${top + 20} Q356,${top + 22} 358,${top + 60} L358,${top + 78} L285,${top + 78} Z" fill="url(#glass-${id})"/>
    <rect x="290" y="${top + 90}" width="34" height="${168 - top}" rx="3" fill="#000" opacity="0.18"/>
    <rect x="32" y="${top + 92}" width="250" height="6" fill="#fff" opacity="0.25"/>
    <rect x="356" y="226" width="10" height="16" rx="2" fill="#f2e8c4"/>
    ${wheel(104, 266, 30, id)}${wheel(296, 266, 30, id)}`;
}

function eye(cx: number, cy: number, r: number): string {
  return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="#eef0e6"/><circle cx="${cx + r * 0.25}" cy="${cy}" r="${r * 0.55}" fill="#151515"/><circle cx="${cx + r * 0.4}" cy="${cy - r * 0.25}" r="${r * 0.15}" fill="#fff"/>`;
}

function drawFrog(id: string, v: number): string {
  const ry = v === 0 ? 66 : 52;
  return `
    <path d="M120,262 Q52,300 112,318 L212,318 Q160,302 172,272 Z" fill="url(#body-${id})"/>
    <ellipse cx="198" cy="244" rx="112" ry="${ry}" fill="url(#body-${id})"/>
    <ellipse cx="206" cy="270" rx="78" ry="${ry * 0.45}" fill="#e7dfc8" opacity="0.55"/>
    <ellipse cx="292" cy="210" rx="62" ry="44" fill="url(#body-${id})"/>
    <path d="M262,248 L282,312 L262,318 L246,262 Z" fill="url(#body-${id})"/>
    <circle cx="160" cy="226" r="9" fill="#000" opacity="0.22"/><circle cx="200" cy="210" r="7" fill="#000" opacity="0.22"/><circle cx="138" cy="252" r="6" fill="#000" opacity="0.22"/>
    <path d="M300,232 Q330,236 350,222" stroke="#1a1a1a" stroke-width="3" fill="none"/>
    <circle cx="276" cy="170" r="24" fill="url(#body-${id})"/><circle cx="318" cy="174" r="21" fill="url(#body-${id})"/>
    ${eye(278, 168, 15)}${eye(320, 172, 13)}`;
}

function drawTurtle(id: string, v: number): string {
  const domeTop = v === 0 ? 118 : 146;
  const skin = gray(62);
  const hexes = [130, 185, 240, 295]
    .map((x) => `<path d="M${x - 22},205 L${x - 11},185 L${x + 11},185 L${x + 22},205 L${x + 11},225 L${x - 11},225 Z" fill="none" stroke="#000" stroke-opacity="0.28" stroke-width="3"/>`)
    .join('');
  return `
    <ellipse cx="128" cy="262" rx="30" ry="18" fill="${skin}"/><ellipse cx="284" cy="262" rx="30" ry="18" fill="${skin}"/>
    <path d="M318,232 Q340,196 372,212 Q386,228 368,242 Q344,252 318,246 Z" fill="${skin}"/>
    ${eye(360, 220, 6)}
    <path d="M78,244 Q92,${domeTop} 210,${domeTop - 4} Q326,${domeTop} 340,244 Z" fill="url(#body-${id})"/>
    ${hexes}
    <rect x="72" y="238" width="274" height="14" rx="7" fill="url(#body-${id})"/>
    <path d="M74,242 L52,252 L76,252 Z" fill="${skin}"/>`;
}

function drawTractor(id: string, v: number): string {
  const rear = v === 0 ? 58 : 46;
  const roof = v === 0 ? 'L70,110 Q70,100 80,100 L175,100 Q185,100 185,110' : 'L70,124 Q70,96 128,94 Q185,96 185,124';
  return `
    <rect x="150" y="186" width="202" height="62" rx="10" fill="url(#body-${id})"/>
    <path d="M70,250 ${roof} L185,250 Z" fill="url(#body-${id})"/>
    <rect x="88" y="${v === 0 ? 118 : 126}" width="80" height="58" rx="5" fill="url(#glass-${id})"/>
    ${v === 0 ? '<rect x="300" y="136" width="10" height="52" rx="2" fill="#333"/>' : ''}
    <rect x="338" y="198" width="12" height="44" fill="#000" opacity="0.22"/>
    <rect x="150" y="186" width="202" height="8" fill="#ffffff" opacity="0.18"/>
    ${wheel(122, 316 - rear, rear, id)}${wheel(314, 282, 34, id)}`;
}

function drawVan(id: string, v: number): string {
  const top = v === 0 ? 118 : 98;
  const xs = v === 0 ? [60, 125, 190] : [70, 160];
  const w = v === 0 ? 55 : 72;
  const windows = xs.map((x) => `<rect x="${x}" y="${top + 18}" width="${w}" height="44" rx="5" fill="url(#glass-${id})"/>`).join('');
  return `
    <path d="M40,252 L40,${top + 32} Q40,${top} 72,${top} L250,${top} Q280,${top} 300,${top + 22} L350,190 Q372,196 372,220 L372,252 Z" fill="url(#body-${id})"/>
    ${windows}
    <path d="M262,${top + 18} L296,${top + 24} L336,190 L262,190 Z" fill="url(#glass-${id})"/>
    <rect x="40" y="206" width="330" height="5" fill="#fff" opacity="0.22"/>
    <rect x="36" y="248" width="340" height="12" rx="3" fill="#333"/>
    <rect x="360" y="214" width="10" height="14" rx="2" fill="#f2e8c4"/>
    ${wheel(110, 262, 30, id)}${wheel(306, 262, 30, id)}`;
}

function drawLocomotive(id: string, v: number): string {
  const chimneyTop = v === 0 ? 104 : 130;
  return `
    <rect x="150" y="160" width="192" height="82" rx="40" fill="url(#body-${id})"/>
    <rect x="45" y="108" width="112" height="142" rx="6" fill="url(#body-${id})"/>
    <rect x="65" y="126" width="72" height="50" rx="4" fill="url(#glass-${id})"/>
    <path d="M302,164 L294,${chimneyTop} L330,${chimneyTop} L322,164 Z" fill="url(#body-${id})"/>
    <rect x="290" y="${chimneyTop - 8}" width="44" height="10" rx="3" fill="#2a2a2a"/>
    ${v === 0 ? `<ellipse cx="228" cy="162" rx="22" ry="16" fill="url(#body-${id})"/>` : ''}
    <path d="M342,250 L374,250 L342,212 Z" fill="#333"/>
    <rect x="40" y="244" width="304" height="12" rx="3" fill="#333"/>
    ${wheel(90, 272, 26, id)}${wheel(172, 272, 30, id)}${wheel(252, 272, 30, id)}${wheel(322, 278, 20, id)}
    <rect x="168" y="268" width="88" height="6" rx="3" fill="#8a8a8a"/>`;
}

function drawRabbit(id: string, v: number): string {
  const ears = v === 0
    ? `<ellipse cx="262" cy="112" rx="18" ry="62" transform="rotate(-12 262 112)" fill="url(#body-${id})"/>
       <ellipse cx="292" cy="106" rx="18" ry="62" transform="rotate(8 292 106)" fill="url(#body-${id})"/>
       <ellipse cx="292" cy="110" rx="8" ry="44" transform="rotate(8 292 110)" fill="#f0d8d0" opacity="0.6"/>`
    : `<ellipse cx="258" cy="222" rx="18" ry="58" transform="rotate(18 258 222)" fill="url(#body-${id})"/>`;
  return `
    <ellipse cx="180" cy="246" rx="104" ry="66" fill="url(#body-${id})"/>
    <ellipse cx="134" cy="262" rx="62" ry="50" fill="url(#body-${id})"/>
    <circle cx="72" cy="232" r="22" fill="#ece8dc"/>
    ${v === 0 ? ears : ''}
    <ellipse cx="292" cy="190" rx="56" ry="46" fill="url(#body-${id})"/>
    ${v === 1 ? ears : ''}
    <rect x="262" y="248" width="26" height="64" rx="12" fill="url(#body-${id})"/>
    <ellipse cx="160" cy="312" rx="58" ry="12" fill="url(#body-${id})"/>
    ${eye(306, 180, 10)}
    <circle cx="344" cy="198" r="6" fill="#2a1a1a"/>`;
}

function drawElephant(id: string, v: number): string {
  const ear = v === 0
    ? 'M262,128 Q222,140 232,210 Q262,226 288,196 Z'
    : 'M268,110 Q196,118 214,226 Q262,248 292,200 Z';
  return `
    <rect x="96" y="236" width="36" height="80" rx="10" fill="url(#body-${id})"/><rect x="96" y="236" width="36" height="80" rx="10" fill="#000" opacity="0.18"/>
    <rect x="236" y="236" width="36" height="80" rx="10" fill="url(#body-${id})"/><rect x="236" y="236" width="36" height="80" rx="10" fill="#000" opacity="0.18"/>
    <path d="M60,190 Q40,222 52,252" stroke="#333" stroke-width="5" fill="none"/>
    <ellipse cx="182" cy="200" rx="124" ry="82" fill="url(#body-${id})"/>
    <rect x="70" y="240" width="38" height="78" rx="10" fill="url(#body-${id})"/>
    <rect x="206" y="240" width="38" height="78" rx="10" fill="url(#body-${id})"/>
    <path d="M338,182 Q374,222 358,300 L338,298 Q350,232 320,202 Z" fill="url(#body-${id})"/>
    <ellipse cx="300" cy="170" rx="58" ry="56" fill="url(#body-${id})"/>
    <path d="${ear}" fill="url(#body-${id})"/><path d="${ear}" fill="#000" opacity="0.14"/>
    ${v === 0 ? '<path d="M330,214 Q352,234 374,226 Q358,242 330,228 Z" fill="#eee8d6"/>' : ''}
    ${eye(316, 152, 7)}`;
}

function drawSnail(id: string, v: number): string {
  const skin = gray(64);
  const shell = v === 0
    ? `<circle cx="188" cy="198" r="86" fill="url(#body-${id})"/>`
    : `<ellipse cx="188" cy="208" rx="98" ry="70" fill="url(#body-${id})"/>`;
  return `
    <path d="M52,300 Q52,276 104,272 L300,272 Q318,250 328,212 Q338,188 356,196 Q370,208 360,242 Q352,282 340,300 Z" fill="${skin}"/>
    <line x1="342" y1="200" x2="348" y2="146" stroke="${skin}" stroke-width="6" stroke-linecap="round"/>
    <line x1="356" y1="204" x2="380" y2="156" stroke="${skin}" stroke-width="6" stroke-linecap="round"/>
    <circle cx="348" cy="144" r="7" fill="#1c1c1c"/><circle cx="380" cy="154" r="7" fill="#1c1c1c"/>
    ${shell}
    <path d="M188,200 m-10,0 a10,10 0 1,1 20,0 a24,24 0 1,1 -46,0 a42,42 0 1,1 84,0 a60,60 0 1,1 -120,0" stroke="#000" stroke-opacity="0.28" stroke-width="4" fill="none"/>`;
}

const OBJECTS: Record<string, (id: string, v: number) => string> = {
  truck: drawTruck,
  bus: drawBus,
  frog: drawFrog,
  turtle: drawTurtle,
  tractor: drawTractor,
  van: drawVan,
  rabbit: drawRabbit,
  elephant: drawElephant,
  locomotive: drawLocomotive,
  snail: drawSnail,
};

// Light spots placed on the coloured body of each identity (texture = "spots"; non-diagnostic).
const SPOTS: Record<string, [number, number, number][]> = {
  truck: [[80, 180, 11], [130, 214, 12], [182, 170, 9], [212, 228, 8]],
  bus: [[70, 228, 9], [140, 238, 10], [210, 230, 9], [262, 242, 8]],
  frog: [[176, 262, 10], [236, 250, 9], [290, 212, 8], [114, 236, 7]],
  turtle: [[140, 172, 10], [200, 150, 12], [260, 172, 10], [302, 210, 8]],
  tractor: [[204, 216, 11], [262, 228, 9], [316, 210, 8], [112, 222, 9]],
  van: [[92, 226, 10], [162, 230, 11], [232, 226, 9], [300, 230, 8]],
  locomotive: [[192, 196, 10], [252, 214, 9], [304, 196, 8], [92, 214, 10]],
  rabbit: [[150, 236, 11], [210, 220, 10], [118, 282, 9], [292, 214, 7]],
  elephant: [[130, 190, 12], [190, 168, 11], [240, 214, 10], [100, 226, 9]],
  snail: [[150, 160, 10], [232, 182, 9], [176, 252, 10], [250, 242, 8]],
};

function spots(identity: string): string {
  return (SPOTS[identity] ?? []).map(([cx, cy, r]) => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="#ffffff" opacity="0.38"/>`).join('');
}

function objectGroup(p: ProceduralAsset['params'], uid: string): string {
  const draw = OBJECTS[p.identity];
  if (!draw) throw new Error(`No object renderer for ${p.identity}`);
  return defs(p.color, uid) + draw(uid, p.variant ?? 0) + (p.texture === 'spots' ? spots(p.identity) : '');
}

function renderObject(p: ProceduralAsset['params'], uid: string): string {
  const scale = p.size === 'large' ? 1.0 : 0.78;
  const ground = `<ellipse cx="200" cy="${200 + 112 * scale}" rx="${150 * scale}" ry="${10 * scale}" fill="#000" opacity="0.12"/>`;
  return wrapSvg(ground + place(objectGroup(p, uid), { mirror: p.orientation === 'left', scale }), BACKGROUND);
}

// ---------------------------------------------------------------- scene tier (complex scenes)
function rng(seed: number) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);
}

function context(name: string): { bg: string; back: string; front: string; dy: number; scale: number } {
  const r = rng(name.length * 7919);
  switch (name) {
    case 'night-city': {
      let back = '<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#070b18"/><stop offset="1" stop-color="#1e2b4a"/></linearGradient></defs><rect width="400" height="400" fill="url(#sky)"/>';
      back += '<circle cx="328" cy="64" r="26" fill="#e8e4cf"/><circle cx="318" cy="58" r="24" fill="#070b18" opacity="0.35"/>';
      for (let i = 0; i < 40; i++) back += `<circle cx="${(r() * 400).toFixed(0)}" cy="${(r() * 180).toFixed(0)}" r="${(r() * 1.4 + 0.4).toFixed(1)}" fill="#fff" opacity="${(r() * 0.6 + 0.3).toFixed(2)}"/>`;
      let x = 0;
      while (x < 400) {
        const w = 26 + r() * 34;
        const h = 90 + r() * 120;
        back += `<rect x="${x.toFixed(0)}" y="${(400 - h).toFixed(0)}" width="${w.toFixed(0)}" height="${h.toFixed(0)}" fill="#111a2e"/>`;
        if (r() > 0.6) back += `<path d="M${(x + w / 2).toFixed(0)},${(400 - h - 34).toFixed(0)} L${(x + w / 2 - 4).toFixed(0)},${(400 - h).toFixed(0)} L${(x + w / 2 + 4).toFixed(0)},${(400 - h).toFixed(0)} Z" fill="#111a2e"/>`;
        for (let wy = 400 - h + 10; wy < 392; wy += 14)
          for (let wx = x + 5; wx < x + w - 6; wx += 9)
            if (r() > 0.55) back += `<rect x="${wx.toFixed(0)}" y="${wy.toFixed(0)}" width="4" height="6" fill="#f4d27a" opacity="0.8"/>`;
        x += w + 4;
      }
      back += '<rect x="0" y="330" width="400" height="2" fill="#4fd1d9" opacity="0.6"/>';
      return { bg: '#070b18', back, front: '', dy: -60, scale: 0.62 };
    }
    case 'leaf-night-rain': {
      let back = '<rect width="400" height="400" fill="#0c1a14"/>';
      back += '<path d="M10,360 Q120,230 395,300 Q260,400 10,360 Z" fill="#2c5a34"/><path d="M20,356 Q200,300 390,302" stroke="#5f8f5e" stroke-width="3" fill="none"/>';
      let front = '';
      for (let i = 0; i < 70; i++) {
        const x0 = r() * 420;
        const y0 = r() * 400;
        front += `<line x1="${x0.toFixed(0)}" y1="${y0.toFixed(0)}" x2="${(x0 - 6).toFixed(0)}" y2="${(y0 + 22).toFixed(0)}" stroke="#c9d6dc" stroke-width="1.4" opacity="0.45"/>`;
      }
      return { bg: '#0c1a14', back, front, dy: 10, scale: 0.6 };
    }
    case 'day-meadow': {
      let back = '<rect width="400" height="400" fill="#a9cde8"/><circle cx="70" cy="70" r="32" fill="#f6e3a1"/>';
      back += '<ellipse cx="290" cy="80" rx="60" ry="18" fill="#fff" opacity="0.85"/><ellipse cx="320" cy="68" rx="34" ry="16" fill="#fff" opacity="0.85"/>';
      back += '<path d="M0,290 Q200,250 400,286 L400,400 L0,400 Z" fill="#6f9e55"/>';
      for (let i = 0; i < 26; i++) back += `<circle cx="${(r() * 400).toFixed(0)}" cy="${(310 + r() * 85).toFixed(0)}" r="3" fill="${r() > 0.5 ? '#f3f0e0' : '#e8d26a'}"/>`;
      return { bg: '#a9cde8', back, front: '', dy: 30, scale: 0.6 };
    }
    default:
      return { bg: BACKGROUND, back: '', front: '', dy: 0, scale: 0.78 };
  }
}

function element(name: string | undefined): string {
  // Drawn in the object's coordinate frame (object faces right), so it mirrors with the object.
  if (name === 'wings')
    return '<g opacity="0.9"><ellipse cx="170" cy="96" rx="92" ry="34" transform="rotate(-24 170 96)" fill="#eaf4ff" fill-opacity="0.32" stroke="#ffffff" stroke-opacity="0.8" stroke-width="2"/>' +
      '<ellipse cx="225" cy="88" rx="84" ry="30" transform="rotate(-38 225 88)" fill="#eaf4ff" fill-opacity="0.28" stroke="#ffffff" stroke-opacity="0.8" stroke-width="2"/></g>';
  if (name === 'balloons')
    return '<g><line x1="200" y1="140" x2="150" y2="40" stroke="#eee" stroke-width="1.5"/><line x1="200" y1="140" x2="205" y2="20" stroke="#eee" stroke-width="1.5"/><line x1="200" y1="140" x2="255" y2="45" stroke="#eee" stroke-width="1.5"/>' +
      '<ellipse cx="150" cy="30" rx="24" ry="30" fill="#e8d25a"/><ellipse cx="205" cy="10" rx="24" ry="30" fill="#7cc576"/><ellipse cx="255" cy="35" rx="24" ry="30" fill="#f2f2f2"/></g>';
  return '';
}

export interface SceneLayers {
  /** Context only, opaque. Its luminance may be normalised (D24). */
  background: string;
  /** Object + element + foreground context (e.g. rain), transparent. Never altered, so the feature
   * colours of the object keep their calibrated values. */
  foreground: string;
}

function sceneLayers(p: ProceduralAsset['params'], uid: string): SceneLayers {
  const ctx = context(p.context ?? 'neutral');
  const scale = ctx.scale * (p.size === 'large' ? 1.2 : 1);
  const obj = element(p.element) + objectGroup(p, uid);
  const fg = place(obj, { mirror: p.orientation === 'left', scale, dy: ctx.dy }) + ctx.front;
  return {
    background: wrapSvg(ctx.back, ctx.bg),
    foreground: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${SIZE} ${SIZE}" width="${SIZE}" height="${SIZE}">${fg}</svg>`,
  };
}

function renderScene(p: ProceduralAsset['params'], uid: string): string {
  const ctx = context(p.context ?? 'neutral');
  const scale = ctx.scale * (p.size === 'large' ? 1.2 : 1);
  const obj = element(p.element) + objectGroup(p, uid);
  return wrapSvg(ctx.back + place(obj, { mirror: p.orientation === 'left', scale, dy: ctx.dy }) + ctx.front, ctx.bg);
}

export function renderSceneLayers(asset: ProceduralAsset): SceneLayers {
  if (asset.renderer !== 'scene') throw new Error('renderSceneLayers: not a scene asset');
  return sceneLayers(asset.params, `s${uidCounter++}`);
}

let uidCounter = 0;

export function renderProcedural(asset: ProceduralAsset): string {
  const uid = `s${uidCounter++}`;
  switch (asset.renderer) {
    case 'controlled':
      return renderControlled(asset.params);
    case 'object':
      return renderObject(asset.params, uid);
    case 'scene':
      return renderScene(asset.params, uid);
  }
}

export function svgDataUrl(svg: string): string {
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
}

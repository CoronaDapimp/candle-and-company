/**
 * Layered 2D hero art in inline SVG. Each equipped item draws its own layer,
 * so the figure changes as gear changes. Race sets skin, hair, ears, and an emblem.
 */

import { getItem, RARITIES } from './gear.js';

const DEFAULT_LOOK = { skin: '#e0b48e', hair: '#4a3020', eyes: '#2a1a10', ears: 'round', emblem: 'star', emblemColor: '#e2b13c' };

function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  let r = (n >> 16) + amt;
  let g = ((n >> 8) & 0xff) + amt;
  let b = (n & 0xff) + amt;
  r = Math.max(0, Math.min(255, r));
  g = Math.max(0, Math.min(255, g));
  b = Math.max(0, Math.min(255, b));
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, '0')}`;
}

function itemIn(player, slot) {
  const uid = player?.equipment?.[slot];
  if (!uid) return null;
  const inst = (player.inventory || []).find((i) => i.uid === uid);
  return inst ? getItem(inst.id) : null;
}

export function emblemShape(kind, color, cx, cy, r) {
  const s = r;
  switch (kind) {
    case 'snowflake':
      return `<g stroke="${color}" stroke-width="${s * 0.16}" stroke-linecap="round">
        <line x1="${cx}" y1="${cy - s}" x2="${cx}" y2="${cy + s}"/>
        <line x1="${cx - s * 0.87}" y1="${cy - s / 2}" x2="${cx + s * 0.87}" y2="${cy + s / 2}"/>
        <line x1="${cx - s * 0.87}" y1="${cy + s / 2}" x2="${cx + s * 0.87}" y2="${cy - s / 2}"/></g>`;
    case 'coin':
      return `<circle cx="${cx}" cy="${cy}" r="${s * 0.85}" fill="${color}"/><circle cx="${cx}" cy="${cy}" r="${s * 0.55}" fill="none" stroke="#7a5a10" stroke-width="${s * 0.12}"/>`;
    case 'moon':
      return `<path d="M ${cx + s * 0.3} ${cy - s} A ${s} ${s} 0 1 0 ${cx + s * 0.3} ${cy + s} A ${s * 0.75} ${s * 0.75} 0 1 1 ${cx + s * 0.3} ${cy - s} Z" fill="${color}"/>`;
    case 'sun': {
      let rays = '';
      for (let i = 0; i < 8; i++) {
        const a = (Math.PI / 4) * i;
        rays += `<line x1="${cx + Math.cos(a) * s * 0.6}" y1="${cy + Math.sin(a) * s * 0.6}" x2="${cx + Math.cos(a) * s}" y2="${cy + Math.sin(a) * s}"/>`;
      }
      return `<g stroke="${color}" stroke-width="${s * 0.16}" stroke-linecap="round">${rays}</g><circle cx="${cx}" cy="${cy}" r="${s * 0.45}" fill="${color}"/>`;
    }
    case 'star': {
      let pts = '';
      for (let i = 0; i < 10; i++) {
        const a = -Math.PI / 2 + (Math.PI / 5) * i;
        const rr = i % 2 === 0 ? s : s * 0.42;
        pts += `${cx + Math.cos(a) * rr},${cy + Math.sin(a) * rr} `;
      }
      return `<polygon points="${pts.trim()}" fill="${color}"/>`;
    }
    case 'leaf':
      return `<path d="M ${cx} ${cy + s} C ${cx - s} ${cy}, ${cx - s * 0.4} ${cy - s}, ${cx} ${cy - s} C ${cx + s * 0.4} ${cy - s}, ${cx + s} ${cy}, ${cx} ${cy + s} Z" fill="${color}"/><line x1="${cx}" y1="${cy + s}" x2="${cx}" y2="${cy - s * 0.6}" stroke="#2f5a26" stroke-width="${s * 0.1}"/>`;
    case 'flame':
      return `<path d="M ${cx} ${cy - s} C ${cx + s * 0.9} ${cy - s * 0.1}, ${cx + s * 0.7} ${cy + s}, ${cx} ${cy + s} C ${cx - s * 0.7} ${cy + s}, ${cx - s * 0.9} ${cy}, ${cx - s * 0.2} ${cy - s * 0.3} C ${cx - s * 0.1} ${cy + s * 0.1}, ${cx + s * 0.2} ${cy}, ${cx} ${cy - s} Z" fill="${color}"/>`;
    case 'hammer':
      return `<rect x="${cx - s * 0.12}" y="${cy - s * 0.4}" width="${s * 0.24}" height="${s * 1.4}" fill="${color}"/><rect x="${cx - s * 0.75}" y="${cy - s}" width="${s * 1.5}" height="${s * 0.6}" rx="${s * 0.1}" fill="${color}"/>`;
    case 'paw':
      return `<ellipse cx="${cx}" cy="${cy + s * 0.35}" rx="${s * 0.5}" ry="${s * 0.42}" fill="${color}"/>
        <circle cx="${cx - s * 0.62}" cy="${cy - s * 0.2}" r="${s * 0.22}" fill="${color}"/>
        <circle cx="${cx - s * 0.22}" cy="${cy - s * 0.6}" r="${s * 0.22}" fill="${color}"/>
        <circle cx="${cx + s * 0.22}" cy="${cy - s * 0.6}" r="${s * 0.22}" fill="${color}"/>
        <circle cx="${cx + s * 0.62}" cy="${cy - s * 0.2}" r="${s * 0.22}" fill="${color}"/>`;
    case 'wave':
      return `<path d="M ${cx - s} ${cy} q ${s / 2} ${-s * 0.7} ${s} 0 t ${s} 0" fill="none" stroke="${color}" stroke-width="${s * 0.22}" stroke-linecap="round"/><path d="M ${cx - s} ${cy + s * 0.55} q ${s / 2} ${-s * 0.7} ${s} 0 t ${s} 0" fill="none" stroke="${color}" stroke-width="${s * 0.22}" stroke-linecap="round" opacity="0.7"/>`;
    default:
      return `<circle cx="${cx}" cy="${cy}" r="${s * 0.6}" fill="${color}"/>`;
  }
}

function weaponLayer(item) {
  if (!item) return '';
  const c = item.art.color;
  // Main hand is the hero's right hand, on the viewer's left, at about (46, 150).
  switch (item.art.kind) {
    case 'sword':
      return `<g class="layer-weapon">
        <polygon points="43,62 49,62 49,138 46,144 43,138" fill="${c}" stroke="${shade(c, -60)}" stroke-width="1"/>
        <line x1="46" y1="66" x2="46" y2="136" stroke="#ffffff" stroke-opacity="0.5" stroke-width="1"/>
        <rect x="35" y="138" width="22" height="5" rx="2" fill="#8a6a2a"/>
        <rect x="43.5" y="143" width="5" height="14" fill="#5a3a1e"/>
        <circle cx="46" cy="159" r="3.4" fill="#c9a24a"/></g>`;
    case 'dagger':
      return `<g class="layer-weapon">
        <polygon points="43,106 49,106 49,138 46,143 43,138" fill="${c}" stroke="${shade(c, -60)}" stroke-width="1"/>
        <rect x="37" y="138" width="18" height="4" rx="2" fill="#6a4a22"/>
        <rect x="43.5" y="142" width="5" height="12" fill="#3a2614"/>
        <circle cx="46" cy="156" r="3" fill="#a8822a"/></g>`;
    case 'staff':
      return `<g class="layer-weapon">
        <path d="M 46 40 C 43 90, 49 150, 45 222" stroke="${c}" stroke-width="5.5" fill="none" stroke-linecap="round"/>
        <path d="M 46 40 C 43 90, 49 150, 45 222" stroke="${shade(c, 40)}" stroke-width="1.5" fill="none" opacity="0.6"/>
        <circle cx="46" cy="38" r="7" fill="${shade(c, -20)}"/>
        <circle cx="46" cy="37" r="4" fill="#9fd3ff" opacity="0.9"/>
        <circle cx="46" cy="37" r="9" fill="#9fd3ff" opacity="0.18"/></g>`;
    case 'hammer':
      return `<g class="layer-weapon">
        <rect x="43.5" y="78" width="5" height="82" rx="2" fill="#6a4a2a"/>
        <rect x="30" y="66" width="32" height="18" rx="3" fill="${c}" stroke="${shade(c, -60)}" stroke-width="1.2"/>
        <rect x="30" y="66" width="32" height="5" rx="2" fill="#ffffff" opacity="0.25"/>
        <circle cx="46" cy="162" r="3.4" fill="#8a6a2a"/></g>`;
    case 'bellsword':
      return `<g class="layer-weapon">
        <polygon points="41,50 51,50 51,136 46,145 41,136" fill="${c}" stroke="#8a6a10" stroke-width="1.2"/>
        <line x1="46" y1="56" x2="46" y2="134" stroke="#fff6c8" stroke-width="1.5"/>
        <path d="M 30 136 Q 46 128 62 136 L 60 142 Q 46 136 32 142 Z" fill="#c9a24a" stroke="#7a5a10" stroke-width="1"/>
        <rect x="43.5" y="142" width="5" height="15" fill="#4a1a1a"/>
        <circle cx="46" cy="160" r="4" fill="#f2c94c"/>
        <circle cx="46" cy="96" r="22" fill="#f2c94c" opacity="0.12"/>
        <path d="M 58 70 q 6 4 0 8 M 62 66 q 10 8 0 16" stroke="#f2c94c" stroke-width="1.4" fill="none" opacity="0.8"/></g>`;
    default:
      return '';
  }
}

function offhandLayer(item) {
  if (!item) return '';
  const c = item.art.color;
  if (item.art.kind === 'shield') {
    const trim = item.art.trim || '#c9a24a';
    return `<g class="layer-off">
      <path d="M 100 118 L 136 118 L 136 146 C 136 162, 118 172, 118 172 C 118 172, 100 162, 100 146 Z" fill="${c}" stroke="${trim}" stroke-width="2.5"/>
      <line x1="106" y1="124" x2="106" y2="156" stroke="${shade(c, -30)}" stroke-width="1"/>
      <line x1="118" y1="122" x2="118" y2="166" stroke="${shade(c, -30)}" stroke-width="1"/>
      <line x1="130" y1="124" x2="130" y2="156" stroke="${shade(c, -30)}" stroke-width="1"/>
      <circle cx="118" cy="142" r="5" fill="${trim}"/>
      <rect x="102" y="128" width="32" height="3" fill="#3a2a1a" opacity="0.6"/></g>`;
  }
  if (item.art.kind === 'lantern') {
    return `<g class="layer-off">
      <circle cx="116" cy="172" r="22" fill="${c}" opacity="0.16"/>
      <line x1="114" y1="150" x2="116" y2="160" stroke="#3a2a1a" stroke-width="1.5"/>
      <rect x="108" y="160" width="16" height="22" rx="3" fill="#3a2a1a"/>
      <rect x="110.5" y="163" width="11" height="16" rx="2" fill="${c}"/>
      <ellipse cx="116" cy="171" rx="3" ry="5" fill="#fff6c8"/>
      <rect x="106" y="158" width="20" height="3" rx="1" fill="#5a4026"/></g>`;
  }
  return '';
}

function helmLayer(item, look) {
  if (!item) return '';
  const c = item.art.color;
  if (item.art.kind === 'kettle') {
    return `<g class="layer-head">
      <path d="M 61 54 C 61 30, 99 30, 99 54 Z" fill="${c}" stroke="${shade(c, -50)}" stroke-width="1.2"/>
      <ellipse cx="80" cy="54" rx="27" ry="5" fill="${shade(c, -15)}" stroke="${shade(c, -55)}" stroke-width="1.2"/>
      <path d="M 70 38 q 4 -3 8 0" stroke="#fff" stroke-opacity="0.5" stroke-width="1.5" fill="none"/>
      <path d="M 88 40 l 4 3" stroke="${shade(c, -60)}" stroke-width="1.5"/></g>`;
  }
  if (item.art.kind === 'hat') {
    return `<g class="layer-head">
      <ellipse cx="80" cy="50" rx="30" ry="6" fill="${shade(c, -20)}"/>
      <path d="M 64 50 C 66 30, 78 22, 92 6 C 96 16, 90 24, 96 50 Z" fill="${c}"/>
      <path d="M 92 6 q 10 4 8 14" stroke="${c}" stroke-width="5" fill="none" stroke-linecap="round"/>
      <rect x="64" y="44" width="32" height="5" fill="#c9a24a"/>
      ${emblemShape('star', '#f6e7a6', 80, 34, 4.5)}</g>`;
  }
  if (item.art.kind === 'crown') {
    return `<g class="layer-head"><polygon points="64,46 64,32 71,40 80,28 89,40 96,32 96,46" fill="${c}" stroke="#7a5a10" stroke-width="1.2"/><circle cx="80" cy="40" r="2.5" fill="#d1453b"/></g>`;
  }
  return '';
}

function chestLayer(item) {
  if (!item) return '';
  const c = item.art.color;
  const torso = 'M 60 86 Q 80 80 100 86 L 104 150 L 56 150 Z';
  switch (item.art.kind) {
    case 'gambeson':
      return `<g class="layer-chest">
        <path d="${torso}" fill="${c}" stroke="${shade(c, -45)}" stroke-width="1.2"/>
        ${[96, 106, 116, 126, 136].map((y) => `<line x1="58" y1="${y}" x2="102" y2="${y}" stroke="${shade(c, -30)}" stroke-width="1"/>`).join('')}
        ${[70, 80, 90].map((x) => `<line x1="${x}" y1="86" x2="${x}" y2="150" stroke="${shade(c, -30)}" stroke-width="0.8"/>`).join('')}</g>`;
    case 'leather':
      return `<g class="layer-chest">
        <path d="${torso}" fill="${c}" stroke="${shade(c, -40)}" stroke-width="1.2"/>
        ${[[68, 100], [80, 98], [92, 100], [66, 116], [80, 114], [94, 116], [68, 132], [80, 130], [92, 132]]
          .map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.8" fill="#d8c08a"/>`).join('')}
        <path d="M 72 86 L 80 98 L 88 86" stroke="${shade(c, -50)}" stroke-width="1.5" fill="none"/></g>`;
    case 'chain':
      return `<g class="layer-chest">
        <defs><pattern id="chainmail" width="5" height="5" patternUnits="userSpaceOnUse"><circle cx="2.5" cy="2.5" r="1.8" fill="none" stroke="${shade(c, -40)}" stroke-width="0.8"/></pattern></defs>
        <path d="${torso}" fill="${c}"/>
        <path d="${torso}" fill="url(#chainmail)" stroke="${shade(c, -50)}" stroke-width="1.2"/></g>`;
    case 'robe':
      return `<g class="layer-chest">
        <path d="M 60 86 Q 80 80 100 86 L 110 206 L 50 206 Z" fill="${c}" stroke="${shade(c, -45)}" stroke-width="1.2"/>
        <path d="M 80 86 L 80 206" stroke="${shade(c, 25)}" stroke-width="2"/>
        <rect x="64" y="160" width="10" height="9" rx="2" fill="${shade(c, -25)}"/>
        <rect x="86" y="172" width="10" height="9" rx="2" fill="${shade(c, -25)}"/>
        <rect x="66" y="120" width="8" height="7" rx="2" fill="${shade(c, -25)}"/></g>`;
    default:
      return '';
  }
}

function cloakLayer(item) {
  if (!item) return '';
  const c = item.art.color;
  const trim = item.art.trim || shade(c, 30);
  return `<g class="layer-cloak">
    <path d="M 58 86 Q 80 78 102 86 L 124 214 Q 80 226 36 214 Z" fill="${c}" stroke="${trim}" stroke-width="2"/>
    <path d="M 50 150 L 44 212 M 110 150 L 116 212" stroke="${shade(c, -30)}" stroke-width="1.2"/>
    ${item.id === 'patchwork-cloak' ? `<rect x="104" y="170" width="10" height="10" fill="#9a6a3a" transform="rotate(8 109 175)"/><rect x="42" y="186" width="9" height="9" fill="#6a7a4a" transform="rotate(-6 46 190)"/>` : ''}</g>`;
}

function glovesLayer(item) {
  if (!item) return '';
  const c = item.art.color;
  const metal = item.art.kind === 'gauntlets';
  const one = (x) => `<g><rect x="${x - 7}" y="138" width="14" height="10" rx="2" fill="${shade(c, -20)}" stroke="${shade(c, -60)}" stroke-width="0.8"/><circle cx="${x}" cy="151" r="6.5" fill="${c}" stroke="${shade(c, -60)}" stroke-width="1"/>${metal ? `<path d="M ${x - 4} 149 h 8" stroke="#fff" stroke-opacity="0.5"/>` : ''}</g>`;
  return `<g class="layer-hands">${one(46)}${one(114)}</g>`;
}

function bootsLayer(item) {
  if (!item) return '';
  const c = item.art.color;
  return `<g class="layer-feet">
    <path d="M 64 192 L 78 192 L 78 214 L 58 214 Q 58 206 64 204 Z" fill="${c}" stroke="${shade(c, -40)}" stroke-width="1"/>
    <path d="M 82 192 L 96 192 L 96 204 Q 102 206 102 214 L 82 214 Z" fill="${c}" stroke="${shade(c, -40)}" stroke-width="1"/>
    <rect x="64" y="192" width="14" height="4" fill="${shade(c, 25)}"/><rect x="82" y="192" width="14" height="4" fill="${shade(c, 25)}"/>
    ${item.id === 'mudlark-boots' ? '<circle cx="66" cy="210" r="2" fill="#8a6a3a"/><circle cx="96" cy="208" r="2.4" fill="#8a6a3a"/>' : ''}</g>`;
}

function amuletLayer(item) {
  if (!item) return '';
  const c = item.art.color;
  return `<g class="layer-amulet">
    <path d="M 70 86 Q 80 104 90 86" stroke="#d9c38a" stroke-width="1.2" fill="none"/>
    <circle cx="80" cy="100" r="5" fill="${c}" stroke="#7a5a10" stroke-width="1"/>
    <circle cx="78.5" cy="98.5" r="1.4" fill="#fff" opacity="0.7"/>
    ${item.rarity === 'epic' ? `<circle cx="80" cy="100" r="10" fill="${c}" opacity="0.25"/>` : ''}</g>`;
}

function ringLayer(item) {
  if (!item) return '';
  return `<g class="layer-ring"><circle cx="40" cy="150" r="2.8" fill="none" stroke="${item.art.color}" stroke-width="1.6"/><circle cx="40" cy="147.4" r="1.4" fill="${item.art.gem || '#fff'}"/>
    <path d="M 34 142 l 2 2 M 32 148 h 3" stroke="#fff6c8" stroke-width="1" opacity="0.9"/></g>`;
}

function headLayer(look) {
  const skin = look.skin;
  const dark = shade(skin, -35);
  let ears = '';
  if (look.ears === 'point') {
    ears = `<polygon points="61,58 50,46 63,66" fill="${skin}" stroke="${dark}" stroke-width="1"/><polygon points="99,58 110,46 97,66" fill="${skin}" stroke="${dark}" stroke-width="1"/>`;
  } else if (look.ears === 'round') {
    ears = `<ellipse cx="61" cy="62" rx="4" ry="6" fill="${skin}" stroke="${dark}" stroke-width="1"/><ellipse cx="99" cy="62" rx="4" ry="6" fill="${skin}" stroke="${dark}" stroke-width="1"/>`;
  } else if (look.ears === 'cat') {
    ears = `<polygon points="64,46 62,26 76,40" fill="${skin}" stroke="${dark}" stroke-width="1"/><polygon points="66,44 65,32 73,40" fill="#f2b8a0"/>
      <polygon points="96,46 98,26 84,40" fill="${skin}" stroke="${dark}" stroke-width="1"/><polygon points="94,44 95,32 87,40" fill="#f2b8a0"/>`;
  }
  const crest = look.crest
    ? `<path d="M 66 44 L 70 30 L 75 42 L 80 26 L 85 42 L 90 30 L 94 44 Z" fill="${look.hair}" stroke="${shade(look.hair, -30)}" stroke-width="1"/>`
    : '';
  const hair = look.ears === 'none' ? '' : `<path d="M 62 58 C 60 36, 100 36, 98 58 C 94 46, 66 46, 62 58 Z" fill="${look.hair}"/>`;
  const tusks = look.tusks
    ? `<polygon points="72,73 74,66 76,73" fill="#f6efe0"/><polygon points="84,73 86,66 88,73" fill="#f6efe0"/>`
    : '';
  const whiskers = look.whiskers
    ? `<g stroke="${shade(skin, -60)}" stroke-width="0.7"><line x1="68" y1="68" x2="56" y2="66"/><line x1="68" y1="70" x2="56" y2="72"/><line x1="92" y1="68" x2="104" y2="66"/><line x1="92" y1="70" x2="104" y2="72"/></g>`
    : '';
  const beard = look.beard
    ? `<path d="M 66 66 Q 80 92 94 66 Q 88 76 80 76 Q 72 76 66 66 Z" fill="${look.hair}"/><path d="M 76 82 l -2 8 M 84 82 l 2 8" stroke="${look.hair}" stroke-width="3" stroke-linecap="round"/>`
    : '';
  const scales = look.crest
    ? `<g fill="${shade(skin, -18)}" opacity="0.8"><circle cx="70" cy="58" r="1.6"/><circle cx="90" cy="58" r="1.6"/><circle cx="74" cy="72" r="1.4"/><circle cx="86" cy="72" r="1.4"/></g>`
    : '';
  return `<g class="layer-headbase">
    <rect x="74" y="74" width="12" height="10" fill="${dark}"/>
    ${ears}${crest}
    <ellipse cx="80" cy="60" rx="19" ry="20" fill="${skin}" stroke="${dark}" stroke-width="1.2"/>
    ${hair}${scales}
    <ellipse cx="73" cy="60" rx="2.6" ry="3" fill="#fff"/><ellipse cx="87" cy="60" rx="2.6" ry="3" fill="#fff"/>
    <circle cx="73.4" cy="60.6" r="1.7" fill="${look.eyes}"/><circle cx="87.4" cy="60.6" r="1.7" fill="${look.eyes}"/>
    <path d="M 69 54 l 7 -1 M 84 53 l 7 1" stroke="${shade(look.hair, -10)}" stroke-width="1.6" stroke-linecap="round"/>
    <path d="M 74 70 Q 80 75 86 70" stroke="${shade(skin, -70)}" stroke-width="1.4" fill="none" stroke-linecap="round"/>
    ${tusks}${whiskers}${beard}</g>`;
}

export function figureSvg(player, race) {
  const look = { ...DEFAULT_LOOK, ...(race?.look || {}) };
  const skin = look.skin;
  const dark = shade(skin, -35);
  const head = itemIn(player, 'head');
  const chest = itemIn(player, 'chest');
  const cloak = itemIn(player, 'cloak');
  const hands = itemIn(player, 'hands');
  const feet = itemIn(player, 'feet');
  const main = itemIn(player, 'main');
  const off = itemIn(player, 'off');
  const amulet = itemIn(player, 'amulet');
  const ring = itemIn(player, 'ring');
  const order = ['common', 'uncommon', 'rare', 'epic'];
  let best = -1;
  for (const it of [head, chest, cloak, hands, feet, main, off, amulet, ring]) {
    if (it) best = Math.max(best, order.indexOf(it.rarity));
  }
  const glow = best >= 0 ? RARITIES[order[best]].color : '#c9a24a';
  return `<svg class="hero-figure" viewBox="0 0 160 240" role="img" aria-label="${(player?.name || 'Hero').replace(/"/g, '')}, wearing their gear" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <radialGradient id="fig-glow" cx="50%" cy="45%" r="55%">
        <stop offset="0%" stop-color="${glow}" stop-opacity="0.38"/>
        <stop offset="60%" stop-color="${glow}" stop-opacity="0.08"/>
        <stop offset="100%" stop-color="${glow}" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <circle cx="80" cy="116" r="92" fill="url(#fig-glow)"/>
    <ellipse cx="80" cy="218" rx="46" ry="7" fill="#000" opacity="0.35"/>
    ${cloakLayer(cloak)}
    <g class="layer-body">
      <rect x="65" y="148" width="13" height="50" rx="4" fill="#4a3a2c"/>
      <rect x="82" y="148" width="13" height="50" rx="4" fill="#4a3a2c"/>
      ${feet ? '' : `<ellipse cx="70" cy="210" rx="8" ry="4.5" fill="${skin}" stroke="${dark}"/><ellipse cx="90" cy="210" rx="8" ry="4.5" fill="${skin}" stroke="${dark}"/>`}
      <path d="M 60 86 Q 80 80 100 86 L 104 150 L 56 150 Z" fill="#8c7a58" stroke="#5a4a32" stroke-width="1.2"/>
    </g>
    ${bootsLayer(feet)}
    ${chestLayer(chest)}
    <rect x="57" y="142" width="46" height="6" rx="2" fill="#3a2614"/><rect x="77" y="141" width="7" height="8" rx="1" fill="#c9a24a"/>
    <g class="layer-arms">
      <path d="M 60 88 Q 48 100 46 146" stroke="${chest && chest.art.kind !== 'robe' ? chest.art.color : '#8c7a58'}" stroke-width="12" fill="none" stroke-linecap="round"/>
      <path d="M 100 88 Q 112 100 114 146" stroke="${chest && chest.art.kind !== 'robe' ? chest.art.color : '#8c7a58'}" stroke-width="12" fill="none" stroke-linecap="round"/>
      ${chest?.art.kind === 'robe' ? `<path d="M 60 88 Q 48 100 46 146" stroke="${chest.art.color}" stroke-width="13" fill="none" stroke-linecap="round"/><path d="M 100 88 Q 112 100 114 146" stroke="${chest.art.color}" stroke-width="13" fill="none" stroke-linecap="round"/>` : ''}
    </g>
    ${weaponLayer(main)}
    <circle cx="46" cy="151" r="6" fill="${skin}" stroke="${dark}" stroke-width="1"/>
    <circle cx="114" cy="151" r="6" fill="${skin}" stroke="${dark}" stroke-width="1"/>
    ${glovesLayer(hands)}
    ${ringLayer(ring)}
    ${offhandLayer(off)}
    ${headLayer(look)}
    ${helmLayer(head, look)}
    ${amuletLayer(amulet)}
    <g class="race-emblem">
      <circle cx="20" cy="20" r="14" fill="#1a140f" stroke="${look.emblemColor}" stroke-width="1.6"/>
      ${emblemShape(look.emblem, look.emblemColor, 20, 20, 8)}
    </g>
  </svg>`;
}

/** Small item icons for slots, inventory, and the shop. */
export function itemIcon(item, size = 40) {
  if (!item) return '';
  const c = item.art.color;
  const d = shade(c, -55);
  let body = '';
  switch (item.art.kind) {
    case 'sword':
    case 'bellsword':
      body = `<g transform="rotate(45 20 20)"><polygon points="18,3 22,3 22,26 20,29 18,26" fill="${c}" stroke="${d}" stroke-width="0.8"/><rect x="13" y="26" width="14" height="3" rx="1" fill="#8a6a2a"/><rect x="18.5" y="29" width="3" height="7" fill="#4a2a14"/><circle cx="20" cy="37" r="2" fill="#c9a24a"/></g>`;
      break;
    case 'dagger':
      body = `<g transform="rotate(45 20 20)"><polygon points="18,9 22,9 22,25 20,28 18,25" fill="${c}" stroke="${d}" stroke-width="0.8"/><rect x="14" y="25" width="12" height="3" rx="1" fill="#6a4a22"/><rect x="18.5" y="28" width="3" height="6" fill="#3a2614"/></g>`;
      break;
    case 'staff':
      body = `<line x1="10" y1="34" x2="29" y2="8" stroke="${c}" stroke-width="3.5" stroke-linecap="round"/><circle cx="30" cy="7" r="4.5" fill="#9fd3ff"/><circle cx="30" cy="7" r="7" fill="#9fd3ff" opacity="0.25"/>`;
      break;
    case 'hammer':
      body = `<g transform="rotate(35 20 20)"><rect x="18.5" y="12" width="3" height="26" rx="1" fill="#6a4a2a"/><rect x="9" y="5" width="22" height="11" rx="2" fill="${c}" stroke="${d}"/></g>`;
      break;
    case 'shield':
      body = `<path d="M 9 8 L 31 8 L 31 22 C 31 31, 20 36, 20 36 C 20 36, 9 31, 9 22 Z" fill="${c}" stroke="${item.art.trim || '#c9a24a'}" stroke-width="2"/><circle cx="20" cy="20" r="3" fill="${item.art.trim || '#c9a24a'}"/>`;
      break;
    case 'lantern':
      body = `<circle cx="20" cy="22" r="14" fill="${c}" opacity="0.2"/><rect x="13" y="12" width="14" height="20" rx="3" fill="#3a2a1a"/><rect x="15.5" y="15" width="9" height="14" rx="2" fill="${c}"/><ellipse cx="20" cy="22" rx="2" ry="4" fill="#fff6c8"/><path d="M 16 12 Q 20 5 24 12" stroke="#3a2a1a" stroke-width="1.5" fill="none"/>`;
      break;
    case 'kettle':
      body = `<path d="M 9 24 C 9 8, 31 8, 31 24 Z" fill="${c}" stroke="${d}"/><ellipse cx="20" cy="24" rx="16" ry="4" fill="${shade(c, -15)}" stroke="${d}"/>`;
      break;
    case 'hat':
      body = `<ellipse cx="20" cy="30" rx="16" ry="4" fill="${shade(c, -20)}"/><path d="M 9 30 C 11 18, 18 13, 27 4 C 29 12, 26 18, 31 30 Z" fill="${c}"/><rect x="9" y="26" width="22" height="3" fill="#c9a24a"/>`;
      break;
    case 'crown':
      body = `<polygon points="7,30 7,14 14,22 20,10 26,22 33,14 33,30" fill="${c}" stroke="#7a5a10"/>`;
      break;
    case 'gambeson':
    case 'leather':
    case 'chain':
      body = `<path d="M 12 8 L 17 6 Q 20 9 23 6 L 28 8 L 34 14 L 30 19 L 28 17 L 28 34 L 12 34 L 12 17 L 10 19 L 6 14 Z" fill="${c}" stroke="${d}" stroke-width="1"/>
        ${item.art.kind === 'gambeson' ? '<g stroke="' + shade(c, -30) + '" stroke-width="0.8"><line x1="12" y1="20" x2="28" y2="20"/><line x1="12" y1="26" x2="28" y2="26"/><line x1="20" y1="9" x2="20" y2="34"/></g>' : ''}
        ${item.art.kind === 'leather' ? '<g fill="#d8c08a"><circle cx="16" cy="18" r="1.2"/><circle cx="24" cy="18" r="1.2"/><circle cx="16" cy="26" r="1.2"/><circle cx="24" cy="26" r="1.2"/></g>' : ''}
        ${item.art.kind === 'chain' ? '<g fill="none" stroke="' + d + '" stroke-width="0.6">' + [14, 18, 22, 26].map((y) => [15, 19, 23].map((x) => `<circle cx="${x}" cy="${y + 2}" r="1.4"/>`).join('')).join('') + '</g>' : ''}`;
      break;
    case 'robe':
      body = `<path d="M 13 6 L 27 6 L 34 36 L 6 36 Z" fill="${c}" stroke="${d}"/><line x1="20" y1="6" x2="20" y2="36" stroke="${shade(c, 30)}" stroke-width="1.4"/><rect x="11" y="24" width="5" height="5" rx="1" fill="${shade(c, -25)}"/><rect x="24" y="28" width="5" height="5" rx="1" fill="${shade(c, -25)}"/>`;
      break;
    case 'gloves':
    case 'gauntlets':
      body = `<path d="M 12 34 L 12 18 L 14 9 L 17 9 L 17 17 L 18 7 L 21 7 L 21 17 L 22 8 L 25 8 L 25 18 L 27 13 L 30 14 L 28 24 L 28 34 Z" fill="${c}" stroke="${d}" stroke-width="1"/><rect x="11" y="29" width="18" height="6" rx="1" fill="${shade(c, -20)}"/>`;
      break;
    case 'boots':
      body = `<path d="M 12 6 L 24 6 L 24 26 Q 34 27 34 34 L 12 34 Z" fill="${c}" stroke="${d}"/><rect x="12" y="6" width="12" height="4" fill="${shade(c, 25)}"/>`;
      break;
    case 'cloak':
      body = `<path d="M 13 6 Q 20 3 27 6 L 34 35 Q 20 39 6 35 Z" fill="${c}" stroke="${item.art.trim || shade(c, 30)}" stroke-width="1.5"/><circle cx="20" cy="8" r="2.4" fill="#c9a24a"/>`;
      break;
    case 'ring':
      body = `<circle cx="20" cy="23" r="9" fill="none" stroke="${c}" stroke-width="3.5"/><path d="M 16 13 L 20 8 L 24 13 L 20 16 Z" fill="${item.art.gem || '#fff'}" stroke="#7a1a10" stroke-width="0.6"/>`;
      break;
    case 'amulet':
      body = `<path d="M 9 6 Q 20 26 31 6" stroke="#d9c38a" stroke-width="1.5" fill="none"/><circle cx="20" cy="26" r="8" fill="${c}" stroke="#7a5a10" stroke-width="1.2"/><circle cx="17.5" cy="23.5" r="2" fill="#fff" opacity="0.6"/>${item.rarity === 'epic' ? `<circle cx="20" cy="26" r="13" fill="${c}" opacity="0.25"/>` : ''}`;
      break;
    default:
      body = `<circle cx="20" cy="20" r="10" fill="${c}"/>`;
  }
  return `<svg class="item-icon" viewBox="0 0 40 40" width="${size}" height="${size}" aria-hidden="true">${body}</svg>`;
}

/** Faint outline used for empty slots. */
export function slotGhost(slot) {
  const ghosts = {
    head: '<path d="M 10 24 C 10 9, 30 9, 30 24 Z" />',
    cloak: '<path d="M 13 7 Q 20 4 27 7 L 33 34 Q 20 38 7 34 Z" />',
    chest: '<path d="M 12 8 L 17 6 Q 20 9 23 6 L 28 8 L 34 14 L 30 19 L 28 17 L 28 34 L 12 34 L 12 17 L 10 19 L 6 14 Z" />',
    hands: '<path d="M 12 34 L 12 18 L 14 9 L 17 9 L 17 17 L 18 7 L 21 7 L 21 17 L 22 8 L 25 8 L 25 18 L 27 13 L 30 14 L 28 24 L 28 34 Z" />',
    feet: '<path d="M 12 6 L 24 6 L 24 26 Q 34 27 34 34 L 12 34 Z" />',
    amulet: '<path d="M 9 6 Q 20 26 31 6" fill="none"/><circle cx="20" cy="26" r="7" />',
    ring: '<circle cx="20" cy="22" r="9" fill="none" stroke-width="3"/>',
    main: '<g transform="rotate(45 20 20)"><polygon points="18,3 22,3 22,26 20,29 18,26" /><rect x="13" y="26" width="14" height="3"/><rect x="18.5" y="29" width="3" height="7"/></g>',
    off: '<path d="M 9 8 L 31 8 L 31 22 C 31 31, 20 36, 20 36 C 20 36, 9 31, 9 22 Z" />',
  };
  return `<svg class="item-icon ghost" viewBox="0 0 40 40" width="34" height="34" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round">${ghosts[slot] || ''}</g></svg>`;
}

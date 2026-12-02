/** Small inline-SVG portraits for foes and room pips. Original, simple, and readable on a phone. */

const FRAME = (inner, size, extra = '') =>
  `<svg class="foe-svg" viewBox="0 0 48 48" width="${size}" height="${size}" aria-hidden="true" ${extra}>${inner}</svg>`;

function skull(x, y, w, color = '#e9e2cf') {
  const r = w / 2;
  return `<path d="M ${x - r} ${y} C ${x - r} ${y - w * 0.95}, ${x + r} ${y - w * 0.95}, ${x + r} ${y} L ${x + r * 0.62} ${y + w * 0.46} L ${x + r * 0.62} ${y + w * 0.72} L ${x - r * 0.62} ${y + w * 0.72} L ${x - r * 0.62} ${y + w * 0.46} Z" fill="${color}" stroke="#3a3326" stroke-width="1"/>
    <ellipse cx="${x - r * 0.4}" cy="${y - 1}" rx="${r * 0.28}" ry="${r * 0.34}" fill="#14100c"/><ellipse cx="${x + r * 0.4}" cy="${y - 1}" rx="${r * 0.28}" ry="${r * 0.34}" fill="#14100c"/>
    <path d="M ${x - 1.4} ${y + w * 0.2} L ${x} ${y + w * 0.08} L ${x + 1.4} ${y + w * 0.2} Z" fill="#14100c"/>
    <path d="M ${x - r * 0.35} ${y + w * 0.5} V ${y + w * 0.72} M ${x} ${y + w * 0.5} V ${y + w * 0.72} M ${x + r * 0.35} ${y + w * 0.5} V ${y + w * 0.72}" stroke="#3a3326" stroke-width="0.8"/>`;
}

export function foeIcon(kind, size = 40) {
  switch (kind) {
    case 'rats':
      return FRAME(`
        <circle cx="16" cy="28" r="9" fill="#8b8379"/><circle cx="11" cy="21" r="4" fill="#a39a8e"/><circle cx="21" cy="21" r="4" fill="#a39a8e"/>
        <circle cx="13.5" cy="27" r="1.4" fill="#14100c"/><circle cx="19" cy="27" r="1.4" fill="#14100c"/><ellipse cx="16.3" cy="31" rx="1.6" ry="1.1" fill="#d98a96"/>
        <circle cx="33" cy="30" r="7" fill="#7a736a"/><circle cx="29" cy="24.5" r="3" fill="#948b7f"/><circle cx="37" cy="24.5" r="3" fill="#948b7f"/>
        <circle cx="31" cy="29" r="1.1" fill="#14100c"/><circle cx="35" cy="29" r="1.1" fill="#14100c"/>
        <path d="M 8 38 Q 3 40 5 44" stroke="#d98a96" stroke-width="1.5" fill="none"/>`, size);
    case 'goblin-scullion':
    case 'goblin-cutthroat': {
      const cook = kind === 'goblin-scullion';
      return FRAME(`
        <path d="M 6 24 L 14 20 L 14 28 Z" fill="#6aa04a"/><path d="M 42 24 L 34 20 L 34 28 Z" fill="#6aa04a"/>
        <ellipse cx="24" cy="26" rx="12" ry="13" fill="#79b158" stroke="#2f5a26" stroke-width="1.2"/>
        <circle cx="19" cy="24" r="2.6" fill="#f3e8a0"/><circle cx="29" cy="24" r="2.6" fill="#f3e8a0"/><circle cx="19.5" cy="24.4" r="1.2" fill="#14100c"/><circle cx="29.5" cy="24.4" r="1.2" fill="#14100c"/>
        <path d="M 17 32 Q 24 37 31 32" stroke="#2a1a10" stroke-width="1.5" fill="none"/><path d="M 19 32.4 l 1.5 2.4 l 1.5 -2.2 M 26 32.8 l 1.5 2.4 l 1.5 -2.4" fill="#f3efe0" stroke="#f3efe0" stroke-width="0.6"/>
        ${cook ? '<path d="M 13 15 Q 12 6 20 8 Q 24 3 28 8 Q 36 6 35 15 Z" fill="#f4f0e4" stroke="#bdb59f" stroke-width="1"/>' : '<path d="M 12 17 Q 24 8 36 17 L 36 21 Q 24 14 12 21 Z" fill="#a33b3b"/><path d="M 34 19 l 6 4 l -6 1 Z" fill="#a33b3b"/>'}`, size);
    }
    case 'skeleton-footman':
      return FRAME(`${skull(24, 22, 20)}
        <path d="M 11 21 Q 12 7 24 7 Q 36 7 37 21 L 33 21 Q 33 12 24 12 Q 15 12 15 21 Z" fill="#8a929a" stroke="#4a5058" stroke-width="1"/><rect x="22.5" y="7" width="3" height="9" fill="#6c747c"/>`, size);
    case 'skeleton-crossbow':
      return FRAME(`${skull(20, 22, 18)}
        <path d="M 30 14 L 44 30" stroke="#8a5a32" stroke-width="3" stroke-linecap="round"/><path d="M 30 32 Q 38 16 44 24" stroke="#c8b27a" stroke-width="1.4" fill="none"/><path d="M 28 23 L 44 23" stroke="#8a929a" stroke-width="1.6"/>`, size);
    case 'armor-haunt':
      return FRAME(`
        <path d="M 10 40 L 10 20 Q 10 6 24 6 Q 38 6 38 20 L 38 40 Z" fill="#9aa3ab" stroke="#4a5058" stroke-width="1.4"/>
        <rect x="14" y="20" width="20" height="5" rx="1.5" fill="#14100c"/><rect x="16" y="21.4" width="5" height="2.2" fill="#5fe3d6"/><rect x="27" y="21.4" width="5" height="2.2" fill="#5fe3d6"/>
        <path d="M 24 6 V 18" stroke="#6c747c" stroke-width="1.5"/><path d="M 16 30 H 32 M 16 34 H 32" stroke="#6c747c" stroke-width="1"/>
        <path d="M 22 4 Q 24 -1 26 4 Z" fill="#a33b3b"/>`, size);
    case 'candle-wight':
      return FRAME(`
        <path d="M 12 44 V 22 Q 12 17 24 17 Q 36 17 36 22 V 44 Z" fill="#efe3c2" stroke="#b9a97c" stroke-width="1.2"/>
        <path d="M 14 30 Q 16 36 15 40 M 33 28 Q 35 34 34 38" stroke="#efe3c2" stroke-width="3" fill="none" stroke-linecap="round"/>
        <circle cx="19" cy="28" r="2.4" fill="#14100c"/><circle cx="29" cy="28" r="2.4" fill="#14100c"/><ellipse cx="24" cy="35" rx="3" ry="2.2" fill="#14100c"/>
        <path d="M 24 4 C 31 10 30 16 24 17 C 18 16 17 10 24 4 Z" fill="#7fe0ff"/><path d="M 24 9 C 27 12 27 15 24 16 C 21 15 21 12 24 9 Z" fill="#e8fbff"/>`, size);
    case 'mimic':
      return FRAME(`
        <rect x="6" y="22" width="36" height="20" rx="3" fill="#8a5a32" stroke="#3a2512" stroke-width="1.4"/>
        <path d="M 6 24 Q 24 8 42 24 L 42 28 L 6 28 Z" fill="#a06a3a" stroke="#3a2512" stroke-width="1.4"/>
        <path d="M 8 28 l 3 5 l 3 -5 l 3 5 l 3 -5 l 3 5 l 3 -5 l 3 5 l 3 -5 l 3 5 l 3 -5" fill="#f3efe0" stroke="#3a2512" stroke-width="0.8"/>
        <path d="M 14 36 Q 24 46 34 36 Z" fill="#c4505a"/><circle cx="17" cy="18" r="2.4" fill="#f3e8a0"/><circle cx="31" cy="18" r="2.4" fill="#f3e8a0"/><rect x="21" y="26" width="6" height="5" rx="1" fill="#d4b45a"/>`, size);
    case 'percival':
      return FRAME(`
        <path d="M 24 2 Q 30 -2 40 6 Q 34 6 28 10 Z" fill="#5fb7ff"/><path d="M 24 2 Q 18 -2 8 6 Q 14 6 20 10 Z" fill="#3d86d1"/>
        <path d="M 9 44 L 9 22 Q 9 8 24 8 Q 39 8 39 22 L 39 44 Z" fill="#3a3f4a" stroke="#14161c" stroke-width="1.6"/>
        <path d="M 13 24 H 35 V 32 H 13 Z" fill="#0b0d12"/>
        <path d="M 16 28 C 18 22 22 22 22 28 C 22 31 16 31 16 28 Z" fill="#6ad1ff"/><path d="M 26 28 C 28 22 32 22 32 28 C 32 31 26 31 26 28 Z" fill="#6ad1ff"/>
        <path d="M 24 8 V 24" stroke="#14161c" stroke-width="2"/><path d="M 12 38 H 36 M 12 42 H 36" stroke="#14161c" stroke-width="1.2"/>
        <path d="M 9 22 Q 9 8 24 8" fill="none" stroke="#7b8494" stroke-width="1.2"/>`, size);
    default:
      return FRAME(`<circle cx="24" cy="24" r="14" fill="#6c747c"/>`, size);
  }
}

export function supplyIcon(kind, size = 38) {
  const inner = {
    stew: '<path d="M 8 24 H 40 Q 40 40 24 40 Q 8 40 8 24 Z" fill="#8a5a32" stroke="#3a2512" stroke-width="1.4"/><ellipse cx="24" cy="24" rx="16" ry="4.5" fill="#c98a3a"/><circle cx="19" cy="23.5" r="1.6" fill="#7aa04a"/><circle cx="27" cy="24.5" r="1.6" fill="#a33b3b"/><path d="M 17 16 Q 15 11 18 8 M 24 15 Q 22 10 25 6 M 31 16 Q 29 11 32 8" stroke="#e9e2cf" stroke-width="1.6" fill="none" stroke-linecap="round" opacity="0.8"/>',
    bandage: '<rect x="8" y="16" width="32" height="16" rx="8" fill="#efe3c2" stroke="#a89a72" stroke-width="1.4"/><path d="M 16 16 V 32 M 24 16 V 32 M 32 16 V 32" stroke="#cdbd90" stroke-width="1.4"/><circle cx="24" cy="24" r="4" fill="#b44532"/><path d="M 24 21.5 V 26.5 M 21.5 24 H 26.5" stroke="#f3e6c4" stroke-width="1.6"/>',
    flask: '<path d="M 20 6 H 28 V 16 L 38 36 Q 40 42 34 42 H 14 Q 8 42 10 36 L 20 16 Z" fill="#b44532" stroke="#3a1612" stroke-width="1.4"/><rect x="19" y="4" width="10" height="5" rx="1.5" fill="#8a5a32"/><path d="M 14 34 H 34" stroke="#ffb454" stroke-width="3" opacity="0.8"/><path d="M 24 22 C 28 26 27 30 24 31 C 21 30 20 26 24 22 Z" fill="#ffd166"/>',
    egg: '<ellipse cx="24" cy="26" rx="13" ry="16" fill="#9ab86a" stroke="#34481f" stroke-width="1.4"/><circle cx="19" cy="22" r="2.4" fill="#5a7a30"/><circle cx="29" cy="30" r="3" fill="#5a7a30"/><circle cx="27" cy="19" r="1.6" fill="#5a7a30"/><path d="M 12 10 Q 16 4 20 9 M 28 8 Q 32 3 36 9" stroke="#7aa04a" stroke-width="1.6" fill="none" stroke-linecap="round" opacity="0.8"/>',
  }[kind] || '<circle cx="24" cy="24" r="12" fill="#888"/>';
  return `<svg viewBox="0 0 48 48" width="${size}" height="${size}" aria-hidden="true">${inner}</svg>`;
}

/**
 * Gear: original items, equipment slots, and stat math.
 * Gear changes the numbers the rules engine reads (checkBonus, atk, ac, damage, maxHp).
 */

export const SLOTS = [
  { id: 'head', label: 'Head' },
  { id: 'cloak', label: 'Cloak' },
  { id: 'chest', label: 'Chest' },
  { id: 'hands', label: 'Hands' },
  { id: 'feet', label: 'Feet' },
  { id: 'amulet', label: 'Amulet' },
  { id: 'ring', label: 'Ring' },
  { id: 'main', label: 'Main hand' },
  { id: 'off', label: 'Off hand' },
];

export const RARITIES = {
  common: { label: 'Common', color: '#c9bfa8' },
  uncommon: { label: 'Uncommon', color: '#62c46f' },
  rare: { label: 'Rare', color: '#4f94ea' },
  epic: { label: 'Epic', color: '#b773ea' },
};

export const UNARMED = '1d2';

/** 21 original items. Stats are small on purpose. */
export const ITEMS = [
  // Main hand
  { id: 'arming-sword', name: 'Trusty Arming Sword', slot: 'main', rarity: 'common', price: 10,
    stats: { damage: '1d8' }, art: { kind: 'sword', color: '#cfd6dc' },
    blurb: 'Nicked, honest, and always where you left it. The sword equivalent of a good dog.' },
  { id: 'pigsticker', name: 'Pigsticker Dagger', slot: 'main', rarity: 'common', price: 8,
    stats: { damage: '1d6', skills: { sneak: 1 } }, art: { kind: 'dagger', color: '#d9dee2' },
    blurb: 'Short, quiet, and rude. Named after an incident nobody discusses.' },
  { id: 'oak-staff', name: 'Gnarled Oak Staff', slot: 'main', rarity: 'common', price: 8,
    stats: { damage: '1d4', skills: { lore: 1 } }, art: { kind: 'staff', color: '#8a5a32' },
    blurb: 'Half walking stick, half thinking stick. Hums when you are about to be wrong.' },
  { id: 'grumble-hammer', name: "Sir Grumble's Warhammer", slot: 'main', rarity: 'rare', price: 35,
    stats: { damage: '1d10', skills: { fight: 1 } }, art: { kind: 'hammer', color: '#9aa3ab' },
    blurb: 'Its last owner complained about everything. The hammer settled every complaint.' },
  { id: 'bellringer', name: 'Bellringer, the Very Loud Sword', slot: 'main', rarity: 'epic', price: 90,
    stats: { damage: '1d10', atk: 1, skills: { talk: 1 } }, art: { kind: 'bellsword', color: '#f2c94c' },
    blurb: 'Rings like a chapel bell on every hit. Stealth is not an option. Neither is being ignored.' },

  // Off hand
  { id: 'door-shield', name: 'Tavern-Door Shield', slot: 'off', rarity: 'common', price: 8,
    stats: { ac: 1 }, art: { kind: 'shield', color: '#8b5a2b', trim: '#c9a24a' },
    blurb: 'Still has the hinge marks. The tavern has stopped asking for it back.' },
  { id: 'lantern', name: 'Lantern of Second Opinions', slot: 'off', rarity: 'uncommon', price: 14,
    stats: { skills: { search: 1, lore: 1 } }, art: { kind: 'lantern', color: '#f5b84a' },
    blurb: 'Its light falls exactly where you were not going to look.' },

  // Head
  { id: 'kettle-helm', name: 'Dented Kettle Helm', slot: 'head', rarity: 'common', price: 8,
    stats: { ac: 1 }, art: { kind: 'kettle', color: '#9aa3ab' },
    blurb: 'The dent is from a goblin. Or a low doorway. The story improves every time.' },
  { id: 'floppy-hat', name: "Wizard's Floppy Hat", slot: 'head', rarity: 'uncommon', price: 14,
    stats: { skills: { lore: 1, talk: 1 } }, art: { kind: 'hat', color: '#4a5fb0' },
    blurb: 'Immediately makes you sound twelve percent more correct.' },

  // Chest
  { id: 'gambeson', name: 'Padded Gambeson', slot: 'chest', rarity: 'common', price: 8,
    stats: { ac: 1 }, art: { kind: 'gambeson', color: '#b49a6a' },
    blurb: 'A quilt that learned to fight. Warm, too.' },
  { id: 'studded-jerkin', name: 'Studded Leather Jerkin', slot: 'chest', rarity: 'uncommon', price: 16,
    stats: { ac: 1, skills: { sneak: 1 } }, art: { kind: 'leather', color: '#6b4426' },
    blurb: 'Every stud is polished so it never, ever clinks.' },
  { id: 'many-pockets', name: 'Robe of Many Pockets', slot: 'chest', rarity: 'common', price: 8,
    stats: { skills: { search: 1 } }, art: { kind: 'robe', color: '#5b3f86' },
    blurb: 'Pockets inside pockets. Somewhere in here is a sandwich from last spring.' },
  { id: 'lumpy-chain', name: 'Lumpy Chainmail', slot: 'chest', rarity: 'rare', price: 30,
    stats: { ac: 2, skills: { sneak: -1 } }, art: { kind: 'chain', color: '#a9b1b8' },
    blurb: 'Excellent protection. Sounds like a cutlery drawer falling down the stairs.' },

  // Hands
  { id: 'aldous-gauntlets', name: "Aldous's Spare Gauntlets", slot: 'hands', rarity: 'uncommon', price: 16,
    stats: { ac: 1, skills: { fight: 1 } }, art: { kind: 'gauntlets', color: '#b9c1c8' },
    blurb: 'Sir Aldous owns many pairs. He insists this is not a problem.' },
  { id: 'gatewarden-gloves', name: "Gatewarden's Gloves", slot: 'hands', rarity: 'uncommon', price: 14,
    stats: { skills: { search: 1, sneak: 1 } }, art: { kind: 'gloves', color: '#4a3826' },
    blurb: 'Thin, supple, and somehow already know where every lock keeps its secrets.' },

  // Feet
  { id: 'mudlark-boots', name: 'Mudlark Boots', slot: 'feet', rarity: 'uncommon', price: 12,
    stats: { hp: 1, skills: { sneak: 1 } }, art: { kind: 'boots', color: '#5a4030' },
    blurb: 'Pulled out of a ditch. Still squelch, but very quietly.' },

  // Cloak
  { id: 'patchwork-cloak', name: "Patchwork Traveler's Cloak", slot: 'cloak', rarity: 'common', price: 6,
    stats: { hp: 1 }, art: { kind: 'cloak', color: '#7a5a3a' },
    blurb: 'Seven patches, three colors, one very good story per patch.' },

  // Ring
  { id: 'rook-ring', name: "Rook's Lucky Ring", slot: 'ring', rarity: 'uncommon', price: 14,
    stats: { skills: { talk: 1, sneak: 1 } }, art: { kind: 'ring', color: '#e2b13c', gem: '#d1453b' },
    blurb: 'Rook swears he won it fairly. Rook swears a lot of things.' },

  // Amulet
  { id: 'bone-charm', name: 'Lucky Bone Charm', slot: 'amulet', rarity: 'uncommon', price: 12,
    stats: { skills: { fight: 1, search: 1 } }, art: { kind: 'amulet', color: '#efe3c2' },
    blurb: 'A hound buried it. You dug it up. Somewhere, a hound is furious.' },
  { id: 'prayer-beads', name: "Mira's Prayer Beads", slot: 'amulet', rarity: 'uncommon', price: 14,
    stats: { hp: 3 }, art: { kind: 'amulet', color: '#7fb6d6' },
    blurb: 'Warm to the touch. Mira says each bead is a small promise to come home.' },
  { id: 'ember-eye', name: 'Ember-Eye Amulet', slot: 'amulet', rarity: 'epic', price: 70,
    stats: { hp: 3, skills: { lore: 1, fight: 1 } }, art: { kind: 'amulet', color: '#ff7a3d' },
    blurb: 'A coal that never cools, set in old gold. It blinks, sometimes. Do not mention it.' },
  // ---- Milestone 3: Blackmere castle drops (not sold by Mags) ----
  { id: 'soup-ladle', name: 'Soup Ladle of Surprising Reach', slot: 'main', rarity: 'uncommon', price: 18, drop: true,
    stats: { damage: '1d6', atk: 1 }, art: { kind: 'staff', color: '#b9a98a' },
    blurb: 'Taken from a castle scullion who is, even now, filing a complaint. Ladles gravy. Ladles worse.' },
  { id: 'cobweb-cloak', name: 'Cobweb Cloak', slot: 'cloak', rarity: 'uncommon', price: 16, drop: true,
    stats: { hp: 1, skills: { sneak: 1 }, init: 1 }, art: { kind: 'cloak', color: '#a9aab0' },
    blurb: 'Light as a rumor, sticky as a promise. The spiders were very understanding about it.' },
  { id: 'reginald-plate', name: "Sir Reginald's Polished Breastplate", slot: 'chest', rarity: 'rare', price: 40, drop: true,
    stats: { ac: 2, hp: 1 }, art: { kind: 'chain', color: '#d6dde3' },
    blurb: 'Buffed daily by a ghost with a cloth and a grudge. You can see your face in it. It looks worried.' },
  { id: 'knuckle-guards', name: 'Spiked Knuckle-Guards', slot: 'hands', rarity: 'uncommon', price: 18, drop: true,
    stats: { atk: 1, dmg: 1 }, art: { kind: 'gauntlets', color: '#8b8f96' },
    blurb: 'For when a handshake is a threat and a threat is a handshake.' },
  { id: 'night-maid-slippers', name: "Night-Maid's Silent Slippers", slot: 'feet', rarity: 'rare', price: 34, drop: true,
    stats: { ac: 1, init: 2, skills: { sneak: 2 } }, art: { kind: 'boots', color: '#3a3050' },
    blurb: 'Worn by a maid who dusted the whole keep and was never seen doing it. Allegedly still dusting.' },
  { id: 'chandelier-prism', name: 'Dancing Chandelier Prism', slot: 'amulet', rarity: 'rare', price: 32, drop: true,
    stats: { hp: 2, skills: { search: 1, lore: 1 } }, art: { kind: 'amulet', color: '#bfe6ff' },
    blurb: 'It fell on someone important once. It has been smug ever since.' },
  { id: 'hollow-signet', name: 'Signet of the Hollow Court', slot: 'ring', rarity: 'rare', price: 34, drop: true,
    stats: { ac: 1, skills: { talk: 1, lore: 1 } }, art: { kind: 'ring', color: '#9fb4c8', gem: '#6ad1b0' },
    blurb: 'Press it into wax and a dead duke approves your request. Press it into the wrong wax and he does too.' },
  // Boss drops
  { id: 'gravebrand', name: "Gravebrand, Sir Percival's Reluctant Blade", slot: 'main', rarity: 'epic', price: 100, drop: true,
    stats: { damage: '1d10', atk: 1, dmg: 1, bleed: true, skills: { fight: 1 } }, art: { kind: 'sword', color: '#7fe0c8' },
    blurb: 'It still thinks it belongs to a knight. Wounds from it do not close politely.' },
  { id: 'plumed-helm', name: "Percival's Plumed Helm", slot: 'head', rarity: 'epic', price: 80, drop: true,
    stats: { ac: 2, init: 1, skills: { talk: 1 } }, art: { kind: 'crown', color: '#c9ced4' },
    blurb: 'The plume is entirely for confidence. It works. Not on the plume. On you.' },
];

export const STARTING_GEAR = {
  fighter: ['arming-sword', 'door-shield', 'gambeson'],
  rogue: ['pigsticker', 'studded-jerkin', 'patchwork-cloak'],
  wizard: ['oak-staff', 'many-pockets', 'patchwork-cloak'],
};


/** Consumables carried in the pack (counts), used in fights and on the road. */
export const SUPPLIES = {
  stew: { id: 'stew', name: 'Flagon Stew', price: 6, icon: 'stew', who: 'ally',
    text: 'Heal 1d8+3. Tastes like a hug from a cauldron.' },
  bandage: { id: 'bandage', name: 'Clean Bandage', price: 3, icon: 'bandage', who: 'ally',
    text: 'Stop bleeding and mend 1d4. Mostly clean.' },
  'fire-flask': { id: 'fire-flask', name: 'Fire Flask', price: 8, icon: 'flask', who: 'foe',
    text: 'Hurl at a foe for 2d6 fire. Always hits. Never indoors, they say.' },
  'stink-egg': { id: 'stink-egg', name: 'Stink Egg', price: 5, icon: 'egg', who: 'foe',
    text: 'Frightens a foe for 2 turns. Everyone regrets this.' },
};
export const STARTING_SUPPLIES = { stew: 2, bandage: 1 };
export const SHOP_SUPPLIES = ['stew', 'bandage', 'fire-flask', 'stink-egg'];
export function supplyCount(player, id) {
  return (player?.supplies && player.supplies[id]) || 0;
}
export function addSupply(player, id, n = 1) {
  const supplies = { ...(player.supplies || {}) };
  supplies[id] = (supplies[id] || 0) + n;
  return { ...player, supplies };
}
export function useSupplyItem(player, id) {
  if (!supplyCount(player, id)) return player;
  const supplies = { ...(player.supplies || {}) };
  supplies[id] -= 1;
  if (supplies[id] <= 0) delete supplies[id];
  return { ...player, supplies };
}

export const STARTING_GOLD = { fighter: 20, rogue: 25, wizard: 20 };

export const SHOP = {
  name: 'Mags Coppertooth',
  title: "Mags's Peddler Cart",
  line: 'A traveling peddler with a gold tooth, a creaky cart, and a firm belief that everything is "practically new."',
  stock: [
    'patchwork-cloak', 'kettle-helm', 'lantern', 'floppy-hat', 'studded-jerkin',
    'lumpy-chain', 'grumble-hammer', 'ember-eye', 'bellringer',
  ],
};

const BY_ID = Object.fromEntries(ITEMS.map((i) => [i.id, i]));

export function getItem(id) {
  return BY_ID[id] || null;
}

export function sellPrice(item) {
  return Math.max(1, Math.floor((item?.price || 0) / 2));
}

function diceRank(expr) {
  const m = String(expr || '').match(/(\d+)d(\d+)/i);
  return m ? Number(m[1]) * Number(m[2]) : 0;
}

export function newInstance(player, itemId, source) {
  const n = (player.nextUid || 1);
  player.nextUid = n + 1;
  return { uid: `${itemId}#${n}`, id: itemId, source: source || { type: 'found', note: '' } };
}

export function findInstance(player, uid) {
  return (player.inventory || []).find((i) => i.uid === uid) || null;
}

export function equippedUid(player, slot) {
  return player.equipment ? player.equipment[slot] || null : null;
}

export function isEquipped(player, uid) {
  return Object.values(player.equipment || {}).includes(uid);
}

export function equippedItems(player) {
  const out = {};
  for (const s of SLOTS) {
    const uid = equippedUid(player, s.id);
    const inst = uid ? findInstance(player, uid) : null;
    out[s.id] = inst ? { ...inst, item: getItem(inst.id) } : null;
  }
  return out;
}

/** Recompute derived numbers from base + gear. Keeps current HP sensible. */
export function recalc(player) {
  const base = player.base;
  if (!base) return player;
  const checkBonus = { ...base.checkBonus };
  let atk = base.atk;
  let ac = base.ac;
  let maxHp = base.maxHp;
  let damage = UNARMED;
  const gearBonus = { talk: 0, fight: 0, sneak: 0, search: 0, lore: 0 };
  let dmgBonus = 0;
  let init = 0;
  let bleed = false;
  for (const s of SLOTS) {
    const uid = equippedUid(player, s.id);
    const inst = uid ? findInstance(player, uid) : null;
    const item = inst ? getItem(inst.id) : null;
    if (!item) continue;
    const st = item.stats || {};
    atk += st.atk || 0;
    ac += st.ac || 0;
    maxHp += st.hp || 0;
    dmgBonus += st.dmg || 0;
    init += st.init || 0;
    if (st.bleed) bleed = true;
    if (s.id === 'main' && st.damage) damage = st.damage;
    for (const [k, v] of Object.entries(st.skills || {})) {
      checkBonus[k] = (checkBonus[k] || 0) + v;
      gearBonus[k] = (gearBonus[k] || 0) + v;
    }
  }
  if (base.claws && diceRank(base.claws) > diceRank(damage)) damage = base.claws;
  const oldMax = player.maxHp ?? maxHp;
  const oldHp = player.hp ?? maxHp;
  let hp = oldHp + (maxHp - oldMax);
  hp = Math.max(1, Math.min(maxHp, hp));
  return { ...player, atk, ac, maxHp, hp, damage, checkBonus, gearBonus, dmgBonus, init, bleed };
}

export function canEquip(player, uid) {
  const inst = findInstance(player, uid);
  return Boolean(inst && getItem(inst.id));
}

export function equip(player, uid) {
  const inst = findInstance(player, uid);
  const item = inst ? getItem(inst.id) : null;
  if (!item) return player;
  const equipment = { ...(player.equipment || {}) };
  equipment[item.slot] = uid;
  return recalc({ ...player, equipment });
}

export function unequip(player, slot) {
  const equipment = { ...(player.equipment || {}) };
  delete equipment[slot];
  return recalc({ ...player, equipment });
}

export function addItem(player, itemId, source, { autoEquipIfEmpty = false } = {}) {
  const p = { ...player, inventory: [...(player.inventory || [])] };
  const inst = newInstance(p, itemId, source);
  p.inventory.push(inst);
  const item = getItem(itemId);
  if (autoEquipIfEmpty && item && !equippedUid(p, item.slot)) {
    return { player: equip(p, inst.uid), inst };
  }
  return { player: recalc(p), inst };
}

export function removeItem(player, uid) {
  let p = player;
  for (const s of SLOTS) {
    if (equippedUid(p, s.id) === uid) p = unequip(p, s.id);
  }
  return recalc({ ...p, inventory: (p.inventory || []).filter((i) => i.uid !== uid) });
}

/** What would change if this item were equipped (or removed, if already equipped). */
export function previewDelta(player, uid) {
  const inst = findInstance(player, uid);
  const item = inst ? getItem(inst.id) : null;
  if (!item) return null;
  const after = isEquipped(player, uid) ? unequip(player, item.slot) : equip(player, uid);
  const delta = {
    hp: after.maxHp - player.maxHp,
    atk: after.atk - player.atk,
    ac: after.ac - player.ac,
    damageFrom: player.damage,
    damageTo: after.damage,
    skills: {},
  };
  for (const k of ['fight', 'talk', 'sneak', 'search', 'lore']) {
    const d = (after.checkBonus[k] || 0) - (player.checkBonus[k] || 0);
    if (d) delta.skills[k] = d;
  }
  return delta;
}

export function statLines(item) {
  const st = item?.stats || {};
  const out = [];
  if (st.damage) out.push(`Damage ${st.damage}`);
  if (st.atk) out.push(`${st.atk > 0 ? '+' : ''}${st.atk} ATK`);
  if (st.ac) out.push(`${st.ac > 0 ? '+' : ''}${st.ac} AC`);
  if (st.hp) out.push(`${st.hp > 0 ? '+' : ''}${st.hp} HP`);
  if (st.dmg) out.push(`${st.dmg > 0 ? '+' : ''}${st.dmg} damage`);
  if (st.init) out.push(`${st.init > 0 ? '+' : ''}${st.init} initiative`);
  if (st.bleed) out.push('Wounds bleed');
  for (const [k, v] of Object.entries(st.skills || {})) out.push(`${v > 0 ? '+' : ''}${v} ${k}`);
  return out;
}

export function sourceLabel(source) {
  if (!source) return '';
  const note = source.note ? ` — ${source.note}` : '';
  if (source.type === 'starting') return 'Starting gear';
  if (source.type === 'found') return `Found${note}`;
  if (source.type === 'rewarded') return `Rewarded${note}`;
  if (source.type === 'bought') return `Bought${note}`;
  return '';
}

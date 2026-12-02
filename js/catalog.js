import { STARTING_GEAR, STARTING_SUPPLIES, newInstance, equip, recalc, getItem } from './gear.js';

/**
 * Hero peoples, classes, and companions.
 * All names, places, and powers here are original. No licensed-setting terms.
 */

export const SKILLS = ['fight', 'talk', 'sneak', 'search', 'lore'];

export const CLASSES = [
  {
    id: 'fighter',
    name: 'Fighter',
    blurb: 'You stand in the front, take a hit, and hit back harder.',
    hp: 18,
    atk: 3,
    ac: 12,
    damage: '1d8',
    checkBonus: { fight: 2, talk: 1 },
  },
  {
    id: 'rogue',
    name: 'Rogue',
    blurb: 'You notice the tripwire everyone else walks into, and you hit from the side.',
    hp: 14,
    atk: 2,
    ac: 12,
    damage: '1d6',
    checkBonus: { sneak: 2, search: 1 },
  },
  {
    id: 'wizard',
    name: 'Wizard',
    blurb: 'You are not built for a brawl, but a well-aimed spell changes a fight.',
    hp: 12,
    atk: 1,
    ac: 12,
    damage: '1d4',
    spellDamage: '1d10',
    checkBonus: { lore: 2, talk: 1 },
  },
];

/**
 * Ten original peoples. Bonuses stay small: +1 or +2 to simple skills,
 * plus one always-on trait and one once-per-rest power, resolved in code.
 */
export const RACES = [
  {
    id: 'rimeborn',
    look: { skin: '#f1d2c2', hair: '#e8c46a', eyes: '#4f8fd6', ears: 'round', beard: true, emblem: 'snowflake', emblemColor: '#9fd3ff' },
    name: 'Rimeborn',
    blurb: 'Ice on the cloak, a joke in the teeth, and a swing that does not mind the weather.',
    bonuses: { fight: 2 },
    hpBonus: 0,
    resists: ['frost'],
    traits: [{ id: 'frost-hide', name: 'Frost-hide', text: 'Cold and frost magic have a hard time getting through.' }],
    power: {
      id: 'hall-howl',
      name: 'Hall-Howl',
      text: 'Once per rest, loose a hearth-hall shout that spooks a foe into skipping their next turn.',
      applies: ['help', 'contest', 'hound'],
    },
    arrival: 'The draft from the door follows you in, then seems to think better of it.',
  },
  {
    id: 'caldoran',
    look: { skin: '#d9a47c', hair: '#3a2618', eyes: '#3a2618', ears: 'round', emblem: 'coin', emblemColor: '#e2b13c' },
    name: 'Caldoran',
    blurb: 'They could sell a mule a saddle and call it a favor.',
    bonuses: { talk: 2, lore: 1 },
    resists: [],
    traits: [{ id: 'lucky-coins', name: 'Lucky coins', text: 'When gold turns up, a little extra finds its way into your palm.' }],
    power: {
      id: 'honeyed-word',
      name: 'Honeyed Word',
      text: 'Once per rest, a talk check counts as a success. You simply sound that sure.',
      applies: ['help'],
    },
    arrival: 'You hang your cloak like someone who has been in better inns, and might write a polite letter about it.',
  },
  {
    id: 'wyrdling',
    look: { skin: '#e8c3a8', hair: '#6b2f5a', eyes: '#7a4fc2', ears: 'round', emblem: 'moon', emblemColor: '#c9b3ff' },
    name: 'Wyrdling',
    blurb: 'Half the village thinks they are a witch. The other half is asking for charms.',
    bonuses: { lore: 2, talk: 1 },
    resists: ['magic'],
    traits: [{ id: 'spellhide', name: 'Spellhide', text: 'Charms and curses slip off you like rain off a good cloak.' }],
    power: {
      id: 'spell-eater',
      name: 'Spell-Eater',
      text: 'Once per rest, shrug off a spell aimed at you and keep walking.',
      applies: ['hex'],
    },
    arrival: 'A candle nearest the door leans toward you, as if it recognizes a colleague.',
  },
  {
    id: 'haradi',
    look: { skin: '#8a5634', hair: '#1c120c', eyes: '#2a1a10', ears: 'round', emblem: 'sun', emblemColor: '#f2a93b' },
    name: 'Haradi',
    blurb: 'Born with a blade in one hand and the sun in the other.',
    bonuses: { fight: 2, sneak: 1 },
    resists: ['poison'],
    traits: [{ id: 'iron-stomach', name: 'Iron stomach', text: 'Poison has to work a lot harder than usual.' }],
    power: {
      id: 'second-wind',
      name: 'Second Wind',
      text: 'Once per rest, find a burst of vigor in a fight: a sharper blow, or you shrug a small bruise.',
      applies: ['contest', 'ford'],
    },
    arrival: 'You shake the road off your boots as if the road should apologize.',
  },
  {
    id: 'lumenari',
    look: { skin: '#f3dfa6', hair: '#f6eccb', eyes: '#d9a13a', ears: 'point', emblem: 'star', emblemColor: '#fff1b8' },
    name: 'Lumenari',
    blurb: 'Taller than the doorway and twice as sure they belong in it.',
    bonuses: { lore: 2, talk: 1 },
    resists: [],
    traits: [{ id: 'deep-well', name: 'Deep well', text: 'You have more spell left in you than most people have dinner.' }],
    power: {
      id: 'bright-reservoir',
      name: 'Bright Reservoir',
      text: 'Once per rest, refresh a spent spell, or fling a single bright spark if you have none.',
      applies: ['spark'],
    },
    arrival: 'You have to dip your head under the lintel. A regular mutters, "Show-off," without much heat.',
  },
  {
    id: 'briarfolk',
    look: { skin: '#c79a6a', hair: '#5a3a1e', eyes: '#3f7a3a', ears: 'point', emblem: 'leaf', emblemColor: '#7ccf6a' },
    name: 'Briarfolk',
    blurb: 'They apologize to trees. The trees, reportedly, appreciate it.',
    bonuses: { sneak: 2, search: 1 },
    resists: ['poison', 'disease'],
    traits: [{ id: 'green-blooded', name: 'Green-blooded', text: 'Poison and lingering sickness have trouble taking hold.' }],
    power: {
      id: 'soft-word',
      name: 'Soft Word to Beasts',
      text: 'Once per rest, calm an animal with a few low words and a steady hand.',
      applies: ['hound'],
    },
    arrival: 'You clock the exits, the rafters, and a cat under the bench, in that order.',
  },
  {
    id: 'cindari',
    look: { skin: '#7d8a99', hair: '#2a1c22', eyes: '#ff4a3a', ears: 'point', emblem: 'flame', emblemColor: '#ff7a3d' },
    name: 'Cindari',
    blurb: 'Ash on the boots, fire in the jokes, and no patience for fools.',
    bonuses: { fight: 1, lore: 1, sneak: 1 },
    resists: ['fire'],
    traits: [{ id: 'ember-skin', name: 'Ember-skin', text: 'Fire has to try harder than that.' }],
    power: {
      id: 'cinder-veil',
      name: 'Cinder Veil',
      text: 'Once per rest, wreath yourself in sparks. A foe that strikes you takes a lick of fire.',
      applies: ['contest'],
    },
    arrival: 'The hearth gives a cheerful pop, as if it has spotted a cousin.',
  },
  {
    id: 'urgrym',
    look: { skin: '#7d9a5e', hair: '#1f1a14', eyes: '#e8c046', ears: 'point', tusks: true, emblem: 'hammer', emblemColor: '#c9c1b0' },
    name: 'Urgrym',
    blurb: 'They hug like a portcullis and smith like they are late for a war.',
    bonuses: { fight: 2 },
    hpBonus: 2,
    resists: [],
    traits: [{ id: 'thick-hide', name: 'Thick hide', text: 'You start a little sturdier than most people who walk in from the road.' }],
    power: {
      id: 'blood-price',
      name: 'Blood-Price',
      text: 'Once per rest, put your full weight into a blow: a sharper fight check, and the next hit you take is softer.',
      applies: ['contest', 'ford'],
    },
    arrival: 'The floorboards have an opinion about you. They keep it to themselves.',
  },
  {
    id: 'veshka',
    look: { skin: '#d59a52', hair: '#8a5422', eyes: '#9fe04a', ears: 'cat', whiskers: true, emblem: 'paw', emblemColor: '#f2c27a' },
    name: 'Veshka',
    blurb: 'Soft feet, sharp compliments, and sharper nails.',
    bonuses: { sneak: 2, search: 1 },
    resists: [],
    traits: [{ id: 'claws', name: 'Claws and dim-sight', text: 'Your nails make a light strike hit like a proper blade, and dim rooms bother you less than they should.' }],
    claws: '1d6',
    power: {
      id: 'night-lamp',
      name: 'Night-Lamp Eyes',
      text: 'Once per rest, see perfectly in the dark for a scene — a search in darkness just works.',
      applies: ['postern', 'search-dark'],
    },
    arrival: 'You find the quietest path between tables without looking like you tried.',
  },
  {
    id: 'ssarith',
    look: { skin: '#4f9a7a', hair: '#2f6a52', eyes: '#f2c94c', ears: 'none', crest: true, emblem: 'wave', emblemColor: '#6ad1d6' },
    name: 'Ssarith',
    blurb: 'They smile with too many teeth and swim like the river owes them money.',
    bonuses: { sneak: 1, search: 1 },
    resists: ['disease'],
    traits: [
      { id: 'river-lung', name: 'River-lung', text: 'You can breathe underwater as easily as in a warm room.' },
      { id: 'sun-scale', name: 'Sun-scale', text: 'Ordinary sickness has a hard time sticking.' },
    ],
    power: {
      id: 'river-favor',
      name: "River's Favor",
      text: 'Once per rest, a pulse of river-cool healing mends your wounds.',
      applies: ['heal'],
    },
    arrival: 'The damp on your cloak looks comfortable, which is not a sentence most people would claim.',
  },
];

export const COMPANIONS = [
  {
    id: 'mira',
    short: 'Mira',
    name: 'Sister Mira',
    className: 'Cleric',
    personality: 'loyal',
    role: 'Loyal sidekick',
    blurb: 'Stays close and spends her prayers on whoever is hurt most. A true sidekick.',
    hp: 10,
    maxHp: 10,
    atk: 1,
    ac: 13,
    damage: '1d6',
    heals: 2,
    healDice: '1d6+2',
    loyalty: 78,
  },
  {
    id: 'branik',
    short: 'Branik',
    name: 'Branik Ironhelm',
    className: 'Fighter',
    personality: 'brave',
    role: 'Loyal-leaning',
    blurb: 'Charges in first and tries to keep the blades off you. Will not run.',
    hp: 12,
    maxHp: 12,
    atk: 3,
    ac: 14,
    damage: '1d8',
    loyalty: 65,
  },
  {
    id: 'rook',
    short: 'Rook',
    name: 'Rook Venn',
    className: 'Sellsword',
    personality: 'rival',
    role: 'Possible rival',
    blurb: 'Quick with a blade and a punchline. Charming. Keep an eye on the purse — including yours.',
    hp: 11,
    maxHp: 11,
    atk: 2,
    ac: 13,
    damage: '1d6',
    loyalty: 50,
  },
  {
    id: 'lyra',
    short: 'Lyra',
    name: 'Lyra Swift',
    className: 'Rogue',
    personality: 'cautious',
    role: 'Possible rival',
    blurb: 'Watches the shadows and finds traps. If loyalty sours, she might pocket a prize on the way out.',
    hp: 9,
    maxHp: 9,
    atk: 2,
    ac: 13,
    damage: '1d6',
    loyalty: 48,
  },
];

export const MAX_PARTY = 3;

export function getRace(id) {
  return RACES.find((r) => r.id === id) || null;
}

export function getClass(id) {
  return CLASSES.find((c) => c.id === id) || null;
}

export function getCompanion(id) {
  return COMPANIONS.find((c) => c.id === id) || null;
}

export function formatBonusMap(bonuses) {
  return SKILLS.filter((s) => bonuses[s])
    .map((s) => `${bonuses[s] > 0 ? '+' : ''}${bonuses[s]} ${s}`)
    .join('  ·  ');
}

export function buildPlayer(name, raceId, classId) {
  const race = getRace(raceId);
  const cls = getClass(classId);
  if (!race || !cls) throw new Error('Need a people and a class to build a hero.');
  const checkBonus = { talk: 0, fight: 0, sneak: 0, search: 0, lore: 0, heal: 0 };
  for (const [k, v] of Object.entries(cls.checkBonus || {})) checkBonus[k] += v;
  for (const [k, v] of Object.entries(race.bonuses || {})) checkBonus[k] += v;
  const baseMaxHp = cls.hp + (race.hpBonus || 0);
  let player = {
    id: 'player',
    name,
    raceId: race.id,
    raceName: race.name,
    classId: cls.id,
    className: cls.name,
    base: {
      maxHp: baseMaxHp,
      atk: cls.atk,
      ac: cls.ac + (race.acBonus || 0),
      checkBonus,
      claws: race.claws || null,
    },
    hp: baseMaxHp,
    maxHp: baseMaxHp,
    spellDamage: cls.spellDamage || null,
    spellUsed: false,
    resists: [...(race.resists || [])],
    traits: race.traits.map((t) => ({ ...t })),
    power: { ...race.power, used: false },
    inventory: [],
    equipment: {},
    supplies: { ...STARTING_SUPPLIES },
    nextUid: 1,
  };
  for (const itemId of STARTING_GEAR[cls.id] || []) {
    if (!getItem(itemId)) continue;
    const inst = newInstance(player, itemId, { type: 'starting', note: `${cls.name} kit` });
    player.inventory.push(inst);
    player = equip(player, inst.uid);
  }
  player = recalc(player);
  player.hp = player.maxHp;
  return player;
}

export function skillBonus(player, skill) {
  return (player?.checkBonus && player.checkBonus[skill]) || 0;
}

export function restHero(player) {
  return {
    ...player,
    hp: player.maxHp,
    spellUsed: false,
    power: player.power ? { ...player.power, used: false } : player.power,
  };
}

export function powerApplies(player, actionId) {
  if (!player?.power || player.power.used) return false;
  return (player.power.applies || []).includes(actionId);
}

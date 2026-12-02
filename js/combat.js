/**
 * Tactical combat. Everything here is decided by code and seeded dice.
 * No narrator ever changes a number. The log lines are templates.
 *
 * Shape: state.combat = { units, order, turn, round, log, over, awaiting, boss, ... }
 * Functions mutate the (already cloned) state they are given.
 */

import { d20, rollDice } from './dice.js';
import { getItem, SUPPLIES, supplyCount, useSupplyItem } from './gear.js';
import { clamp } from './helpers.js';

// ---------------------------------------------------------------- statuses

export const STATUS_INFO = {
  stunned: { label: 'Stunned', short: 'STUN', tone: 'bad', text: 'Loses their next turn.' },
  bleeding: { label: 'Bleeding', short: 'BLEED', tone: 'bad', text: 'Loses 1 HP at the start of each turn.' },
  frightened: { label: 'Frightened', short: 'FEAR', tone: 'bad', text: '-2 to attack rolls.' },
  guarded: { label: 'Guarded', short: 'GUARD', tone: 'good', text: '+3 armor until their next turn.' },
  exposed: { label: 'Exposed', short: 'OPEN', tone: 'bad', text: 'Attacks against them roll twice and keep the best.' },
  veiled: { label: 'Cinder-veil', short: 'VEIL', tone: 'good', text: 'Foes that hit them take a lick of fire.' },
  warded: { label: 'Warded', short: 'WARD', tone: 'good', text: 'Shrugs off curses and fright.' },
  braced: { label: 'Braced', short: 'BRACE', tone: 'good', text: 'Damage taken is cut by 3.' },
  covering: { label: 'Covering', short: 'COVER', tone: 'good', text: 'Takes hits meant for the hero.' },
  fired: { label: 'Fired up', short: 'FIRED', tone: 'good', text: '+2 to attack rolls.' },
};

export const GUARD_BONUS = 3;

// ---------------------------------------------------------------- foes

export const FOES = {
  rats: {
    name: 'Hall-Rat Pack', hp: 6, ac: 11, atk: 2, init: 2, tags: ['beast'], immune: [],
    blurb: 'Eleven rats in a trench coat of fur.',
    moves: [{ id: 'bite', name: 'swarming bites', verb: 'swarms over', dmg: '1d4', weight: 1 }],
  },
  'goblin-scullion': {
    name: 'Goblin Scullion', hp: 7, ac: 12, atk: 2, init: 1, tags: [], immune: [],
    blurb: 'Armed with a ladle and a grievance.',
    moves: [
      { id: 'ladle', name: 'ladle whack', verb: 'whacks', dmg: '1d6', weight: 3 },
      { id: 'dishwater', name: 'dishwater splash', verb: 'splashes', dmg: '1d4', weight: 1, status: { name: 'frightened', turns: 1, text: 'gags and flinches' } },
    ],
  },
  'goblin-cutthroat': {
    name: 'Goblin Cutthroat', hp: 8, ac: 12, atk: 2, init: 3, tags: [], immune: [],
    blurb: 'Small, quick, and extremely committed to the bit.',
    moves: [
      { id: 'stab', name: 'rusty stab', verb: 'stabs at', dmg: '1d6', weight: 3 },
      { id: 'nick', name: 'nasty nick', verb: 'nicks', dmg: '1d4', weight: 2, status: { name: 'bleeding', turns: 2 } },
    ],
  },
  'skeleton-footman': {
    name: 'Skeleton Footman', hp: 10, ac: 12, atk: 2, init: 0, tags: ['undead'], immune: ['bleeding'],
    blurb: 'Still on duty. Technically off the clock since the last war.',
    moves: [
      { id: 'spear', name: 'rusty spear thrust', verb: 'thrusts at', dmg: '1d6', weight: 3 },
      { id: 'shove', name: 'shield shove', verb: 'shoves', dmg: '1d4', weight: 1, status: { name: 'stunned', turns: 1, text: 'sees stars' } },
    ],
  },
  'skeleton-crossbow': {
    name: 'Bone Crossbowman', hp: 7, ac: 11, atk: 2, init: 1, tags: ['undead'], immune: ['bleeding'],
    blurb: 'Aims with the confidence of someone who has no eyes to check.',
    moves: [{ id: 'bolt', name: 'crossbow bolt', verb: 'shoots', dmg: '1d8', weight: 1, ranged: true }],
    target: 'weakest',
  },
  'armor-haunt': {
    name: 'Haunted Armor', hp: 14, ac: 14, atk: 2, init: -1, tags: ['undead'], immune: ['bleeding', 'frightened'],
    blurb: 'Nobody home but a very firm opinion.',
    moves: [
      { id: 'smash', name: 'clanging smash', verb: 'clangs into', dmg: '1d8', weight: 3 },
      { id: 'guard', name: 'stands to attention', guard: true, weight: 1 },
    ],
  },
  'candle-wight': {
    name: 'Candle-Wight', hp: 9, ac: 12, atk: 2, init: 2, tags: ['undead', 'ghost'], immune: ['bleeding'],
    blurb: 'A drip of wax, a flicker of malice, a distinct smell of birthday.',
    moves: [
      { id: 'snuff', name: 'snuffing touch', verb: 'snuffs at', dmg: '1d4', weight: 2 },
      { id: 'dread', name: 'guttering dread', verb: 'gutters at', dmg: '1d4', weight: 2, status: { name: 'frightened', turns: 2, text: 'shivers', tag: 'curse' } },
    ],
  },
  mimic: {
    name: 'Mimic Chest', hp: 14, ac: 12, atk: 4, init: 0, tags: [], immune: [],
    blurb: 'It was a chest. It is also, now, extremely a mouth.',
    moves: [
      { id: 'chomp', name: 'chomp', verb: 'chomps', dmg: '1d8', weight: 3 },
      { id: 'lid', name: 'lid slam', verb: 'slams a lid on', dmg: '1d4', weight: 1, status: { name: 'stunned', turns: 1, text: 'is dazed' } },
    ],
  },
  percival: {
    name: 'Sir Percival Gloomwick', hp: 32, ac: 14, atk: 3, init: 2, tags: ['undead', 'boss'], immune: ['bleeding', 'frightened'],
    boss: true,
    blurb: 'Knight-Marshal of Blackmere. Dead two hundred years, and still miffed about the paperwork.',
    moves: [],
  },
};

export const BOSS = {
  id: 'percival',
  name: 'Sir Percival Gloomwick',
  short: 'Percival',
  title: 'Knight-Marshal of Blackmere, the Unrested',
  phase2At: 0.5,
  barks: {
    intro: [
      '"Halt. State your name, rank, and why you are in my hall. Ah, never mind — nobody has a rank any more. En garde."',
    ],
    hit: [
      '"A palpable hit! I have not said that since the Treaty of Wet Stones."',
      '"Splendid form. Terrible, but splendid."',
      '"Observe, I am defeating you politely."',
    ],
    miss: [
      '"Do hold still. It is much more dignified."',
      '"My arm remembers. My aim does not."',
    ],
    guard: ['"I shall now defend. It is in the manual. Page nine."'],
    summon: ['"Footmen! To the hall! ...Is anyone there? ...Oh good, you are."'],
    bash: ['"Pardon my pommel."'],
    phase: [
      '"You have dented me. Nobody has dented me since a pigeon, in the year of the Long Soup."',
      'His helm rolls off his shoulders, thinks about it, and rolls back on. The armor falls to pieces; the knight inside is only angrier.',
      '"Very well. No more manners. I shall merely be... correct."',
    ],
    cleave: ['"Grave Cleave! I named it myself. It is the only thing I\'ve done since dying."'],
    dirge: ['"Hear the dirge of Blackmere! It rhymes. In a way."'],
    rust: ['"Gravebrand, be a dear and bite."'],
    death: ['"Ah. So that is what it feels like. ...The second time is worse. Do mind the plume on the way out."'],
  },
};

// ---------------------------------------------------------------- unit building

const WEAPON_VERBS = { sword: 'cuts', dagger: 'stabs', staff: 'whacks', hammer: 'clobbers', bellsword: 'rings out on', none: 'punches' };

function weaponVerb(player) {
  const uid = player.equipment?.main;
  const inst = uid ? (player.inventory || []).find((i) => i.uid === uid) : null;
  const item = inst ? getItem(inst.id) : null;
  return WEAPON_VERBS[item?.art?.kind] || WEAPON_VERBS.none;
}

const RESIST_MAP = {
  'frost-hide': 'frost', 'ember-skin': 'fire', 'iron-stomach': 'poison', 'green-blooded': 'poison', spellhide: 'curse', 'sun-scale': 'poison',
};

export function resistTags(player) {
  const tags = new Set();
  for (const t of player.traits || []) if (RESIST_MAP[t.id]) tags.add(RESIST_MAP[t.id]);
  for (const r of player.resists || []) tags.add(r === 'magic' ? 'curse' : r);
  return [...tags];
}

export function heroAttackMod(player) {
  return (player.atk || 0) + Math.floor(((player.checkBonus?.fight) || 0) / 2);
}

export function heroSpellMod(player) {
  return 2 + ((player.checkBonus?.lore) || 0);
}

export function heroInitMod(player) {
  return Math.floor(((player.checkBonus?.sneak) || 0) / 2) + (player.init || 0);
}

/** Hero and allies for the fight. */
function buildHero(player) {
  return {
    id: 'hero',
    side: 'hero',
    name: player.name,
    short: player.name.split(' ')[0],
    kind: 'hero',
    hp: player.hp,
    maxHp: player.maxHp,
    ac: player.ac,
    atk: heroAttackMod(player),
    dmg: player.damage,
    dmgBonus: (player.dmgBonus || 0) + ({ fighter: 2, rogue: 1 }[player.classId] || 0),
    bleed: Boolean(player.bleed),
    verb: weaponVerb(player),
    init: heroInitMod(player),
    st: {},
    cd: {},
    resists: resistTags(player),
    talk: player.checkBonus?.talk || 0,
    lore: player.checkBonus?.lore || 0,
    resolve: Math.floor(((player.checkBonus?.talk || 0) + (player.checkBonus?.lore || 0)) / 2),
    down: false,
  };
}

function buildAlly(c) {
  return {
    id: `ally-${c.id}`,
    side: 'ally',
    name: c.name,
    short: c.short || c.name.split(' ')[0],
    kind: c.id,
    personality: c.personality,
    hp: c.hp,
    maxHp: c.maxHp,
    ac: c.ac,
    atk: c.atk,
    dmg: c.damage,
    dmgBonus: 0,
    verb: 'hits',
    init: c.id === 'rook' || c.id === 'lyra' ? 2 : 0,
    st: {},
    cd: {},
    heals: c.heals ? 3 : 0,
    healDice: c.healDice || null,
    loyalty: c.loyalty ?? 50,
    resists: [],
    resolve: 1,
    down: false,
  };
}

function buildFoe(foeId, letter, depthBonus = 0) {
  const f = FOES[foeId];
  const unit = {
    id: '',
    side: 'foe',
    name: f.name,
    short: f.name,
    kind: foeId,
    hp: f.hp + depthBonus,
    maxHp: f.hp + depthBonus,
    ac: f.ac,
    atk: f.atk,
    init: f.init || 0,
    tags: [...(f.tags || [])],
    immune: [...(f.immune || [])],
    moves: f.moves,
    targetRule: f.target || 'any',
    st: {},
    cd: {},
    resolve: 0,
    down: false,
    boss: Boolean(f.boss),
  };
  if (f.boss) {
    unit.name = BOSS.name;
    unit.short = BOSS.short;
    unit.phase = 1;
    unit.phaseAt = Math.floor(unit.maxHp * BOSS.phase2At);
    unit.summoned = 0;
    unit.dmg = '1d8+1';
  }
  return unit;
}

function labelFoes(units) {
  const counts = {};
  for (const u of units) if (u.side === 'foe') counts[u.kind] = (counts[u.kind] || 0) + 1;
  const seen = {};
  for (const u of units) {
    if (u.side !== 'foe') continue;
    seen[u.kind] = (seen[u.kind] || 0) + 1;
    const letter = counts[u.kind] > 1 ? ` ${String.fromCharCode(64 + seen[u.kind])}` : '';
    u.short = (u.boss ? BOSS.short : FOES[u.kind].name) + letter;
    u.name = u.boss ? BOSS.name : u.short;
  }
}

// ---------------------------------------------------------------- logging

function logT(c, k, text, extra = {}) {
  c.log.push({ k, text, ...extra });
  if (c.log.length > 80) c.log.splice(0, c.log.length - 80);
}

function pick(rng, arr) {
  return arr[Math.floor(rng.next() * arr.length)];
}

function bark(c, rng, key) {
  const lines = BOSS.barks[key];
  if (!lines) return;
  logT(c, 'bark', pick(rng, lines), { who: BOSS.short });
}

// ---------------------------------------------------------------- core helpers

export function getUnit(c, id) {
  return c.units.find((u) => u.id === id) || null;
}

export function living(c, side) {
  return c.units.filter((u) => u.side === side && !u.down);
}

export function sideOf(u) {
  return u.side === 'foe' ? 'foe' : 'party';
}

function partyUnits(c) {
  return c.units.filter((u) => u.side !== 'foe');
}

function isImmune(u, status) {
  if (u.boss) {
    if (status === 'bleeding') return true;
    if (u.phase === 1 && status === 'frightened') return true;
    if (u.phase === 2 && status === 'stunned') return true;
    return false;
  }
  return (u.immune || []).includes(status);
}

export function effectiveAc(u) {
  return u.ac + (u.st.guarded ? GUARD_BONUS : 0) - (u.st.stunned ? 2 : 0);
}

function applyStatus(c, u, name, turns, opts = {}) {
  if (u.down) return false;
  if (u.side === 'foe' ? isImmune(u, name) : false) {
    logT(c, 'status', `${u.short} is immune to ${STATUS_INFO[name].label.toLowerCase()}.`);
    return false;
  }
  if (u.side !== 'foe' && (name === 'frightened' || name === 'stunned' || name === 'bleeding')) {
    if (u.st.warded && name === 'frightened') {
      logT(c, 'status', `${u.short}'s ward swats the fear away.`);
      return false;
    }
    if (opts.tag && (u.resists || []).includes(opts.tag)) {
      logT(c, 'status', `${u.short} shrugs it off (${opts.tag} resistance).`);
      return false;
    }
    if (opts.tag === 'poison' && (u.resists || []).includes('poison')) return false;
  }
  const had = u.st[name] || 0;
  u.st[name] = Math.max(had, turns);
  logT(c, 'status', `${u.short} is ${STATUS_INFO[name].label.toLowerCase()}${turns > 1 && name !== 'guarded' ? ` (${turns} turns)` : ''}.`, { status: name, tone: STATUS_INFO[name].tone });
  return true;
}

function setDown(c, u) {
  u.down = true;
  u.hp = 0;
  u.st = {};
  logT(c, 'down', u.side === 'foe' ? `${u.short} is down!` : `${u.short} is knocked out!`);
}

/** Apply damage with braced / phase / down handling. Returns actual damage. */
function damage(c, rng, target, amount, { source } = {}) {
  let amt = Math.max(0, amount);
  if (target.st.braced && amt > 0) {
    amt = Math.max(1, amt - 3);
  }
  if (target.boss && target.phase === 1 && target.hp - amt < 1) {
    amt = Math.max(0, target.hp - 1);
    target.phaseTrigger = true;
  }
  target.hp = Math.max(0, target.hp - amt);
  if (target.hp <= 0 && !target.down) setDown(c, target);
  else if (target.boss && target.phase === 1 && (target.hp <= target.phaseAt || target.phaseTrigger)) {
    target.phaseTrigger = true;
  }
  return amt;
}

function maybePhaseShift(c, rng) {
  const boss = c.units.find((u) => u.boss && !u.down);
  if (!boss || boss.phase !== 1 || !boss.phaseTrigger) return;
  boss.phase = 2;
  boss.phaseTrigger = false;
  boss.st = {};
  boss.ac -= 2;
  boss.atk += 1;
  const heal = Math.min(8, boss.maxHp - boss.hp);
  boss.hp += heal;
  logT(c, 'phase', 'PHASE TWO: the Knight-Marshal comes unbuttoned.', { who: BOSS.short });
  for (const line of BOSS.barks.phase) logT(c, 'bark', line, { who: BOSS.short });
  logT(c, 'status', `${boss.short} loses 2 armor, gains +1 to hit, and rises with ${heal} HP. He can no longer be stunned. But now he can be frightened.`);
}

function healUnit(c, u, amount) {
  if (u.down && amount > 0) return 0;
  const before = u.hp;
  u.hp = Math.min(u.maxHp, u.hp + amount);
  return u.hp - before;
}

/** Deal damage, then log with the 'down' line after the hit line. */
function hurtAndLog(c, rng, target, amount, logFn) {
  const mark = c.log.length;
  const dealt = damage(c, rng, target, amount);
  const downs = c.log.splice(mark);
  logFn(dealt);
  c.log.push(...downs);
  return dealt;
}

/** One attack roll. Returns the roll record; does not deal damage. */
function attackRoll(rng, attacker, defender, { bonus = 0, adv = false, auto = false } = {}) {
  const mod = attacker.atk + bonus + (attacker.st.frightened ? -2 : 0) + (attacker.st.fired ? 2 : 0);
  const ac = effectiveAc(defender);
  const hasAdv = adv || Boolean(defender.st.exposed);
  const r1 = d20(rng, mod);
  let r = r1;
  let other = null;
  if (hasAdv) {
    const r2 = d20(rng, mod);
    if (r2.value > r1.value) { r = r2; other = r1; } else { other = r2; }
  }
  const crit = r.value === 20;
  const fumble = r.value === 1;
  const hit = auto || crit || (!fumble && r.total >= ac);
  return { die: r.value, mod, total: r.total, ac, hit, crit, fumble, adv: hasAdv, other: other ? other.value : null };
}

function rollRec(rec, label) {
  return { label, die: rec.die, mod: rec.mod, total: rec.total, vs: rec.ac, hit: rec.hit, crit: rec.crit, adv: rec.adv, other: rec.other };
}

function dmgRoll(rng, expr, bonus, crit) {
  const r = rollDice(rng, expr);
  let total = r.total + bonus;
  let parts = [...r.parts];
  if (crit) {
    const extra = rollDice(rng, expr);
    total += extra.total - extra.bonus;
    parts = parts.concat(extra.parts);
  }
  return { expr, parts, bonus: r.bonus + bonus, total: Math.max(1, total), crit };
}

function fmtDmg(d) {
  return `${d.expr}${d.bonus ? (d.bonus > 0 ? '+' : '') + d.bonus : ''} → ${d.total}`;
}

/** A full weapon strike: attack roll, damage, log. Returns { hit, dealt }. */
function strike(c, rng, attacker, target, { verb, label, bonus = 0, adv = false, dmgExpr, dmgBonus = 0, extra = 0, auto = false, keepStatusOnHit } = {}) {
  const rec = attackRoll(rng, attacker, target, { bonus, adv, auto });
  const rollInfo = rollRec(rec, label || `${attacker.short} vs ${target.short}`);
  let dealt = 0;
  let dinfo = null;
  const v = verb || attacker.verb || 'hits';
  if (rec.hit) {
    dinfo = dmgRoll(rng, dmgExpr || attacker.dmg, (attacker.dmgBonus || 0) + dmgBonus + extra, rec.crit);
    dealt = hurtAndLog(c, rng, target, dinfo.total, (d) => {
      logT(c, 'hit', `${attacker.short} ${v} ${target.short}${rec.crit ? ' — CRITICAL!' : ''} for ${d}.`, { roll: rollInfo, dmg: dinfo, side: attacker.side });
    });
  } else {
    logT(c, 'miss', `${attacker.short} ${v} ${target.short}${rec.fumble ? ' — and trips on it' : ''}, but misses.`, { roll: rollInfo, side: attacker.side });
  }
  // Cinder-veil and thorns
  if (rec.hit && target.st.veiled && attacker.side !== target.side) {
    const burn = rollDice(rng, '1d4').total;
    damage(c, rng, attacker, burn);
    logT(c, 'hit', `Cinder-veil licks ${attacker.short} for ${burn} fire.`);
  }
  return { hit: rec.hit, crit: rec.crit, dealt, rec };
}

// ---------------------------------------------------------------- combat setup

/**
 * spec: { foes: ['rats', ...], surprise: 'party' | 'foes' | null, depth: 0, boss: false }
 * Returns nothing; sets state.combat and advances to the hero's first turn.
 */
export function startCombat(state, rng, spec) {
  const player = state.player;
  const units = [buildHero(player), ...state.party.map(buildAlly)];
  (spec.foes || []).forEach((id) => units.push(buildFoe(id, '', spec.depth || 0)));
  units.forEach((u, i) => { if (!u.id) u.id = `${u.side}-${i}`; });
  labelFoes(units);
  const bossUnit = units.find((u) => u.boss);
  if (bossUnit && spec.bossHp) {
    bossUnit.hp = bossUnit.maxHp = spec.bossHp;
    bossUnit.phaseAt = Math.floor(spec.bossHp * BOSS.phase2At);
    if ((spec.partySize || 4) <= 2) bossUnit.atk -= 1;
  }
  const c = {
    units,
    order: [],
    turn: 0,
    round: 1,
    log: [],
    over: null,
    awaiting: false,
    boss: Boolean(spec.boss),
    surprise: spec.surprise || null,
    spec: { foes: [...(spec.foes || [])], depth: spec.depth || 0, boss: Boolean(spec.boss), partySize: spec.partySize || 4 },
    stats: { dealt: 0, taken: 0 },
    id: Math.floor(rng.next() * 1e9),
  };
  // Initiative: d20 + modifier, highest first. Ties go to the party.
  for (const u of units) {
    const roll = d20(rng, u.init || 0);
    u.initRoll = roll.total;
    u.initDie = roll.value;
    if (spec.surprise === 'party' && u.side !== 'foe') u.initRoll += 5;
    if (spec.surprise === 'foes' && u.side === 'foe') u.initRoll += 5;
    if (spec.partyInit && u.side !== 'foe') u.initRoll += spec.partyInit;
  }
  c.order = [...units]
    .sort((a, b) => b.initRoll - a.initRoll || (a.side === 'foe' ? 1 : -1) - (b.side === 'foe' ? 1 : -1))
    .map((u) => u.id);
  state.combat = c;
  if (spec.preDamage) {
    for (const u of units) if (u.side === 'foe') u.hp = Math.max(1, u.hp - spec.preDamage);
  }
  logT(c, 'round', 'Roll for initiative!');
  logT(c, 'info', `Initiative: ${c.order.map((id) => getUnit(c, id).short).join(' › ')}`);
  if (spec.surprise === 'party') {
    for (const u of units) if (u.side === 'foe') u.st.stunned = 1;
    logT(c, 'status', 'You caught them napping! Every foe loses their first turn.');
  } else if (spec.surprise === 'foes') {
    logT(c, 'status', 'They heard you coming. The foes have the jump on you.');
  }
  if (spec.preDamage) logT(c, 'status', `${spec.label || 'The room helped.'} Every foe loses ${spec.preDamage} HP before the fight starts.`, { tone: 'good' });
  if (spec.boss) bark(c, rng, 'intro');
  advance(state, rng);
}

function currentUnit(c) {
  return getUnit(c, c.order[c.turn]);
}

function checkOver(c) {
  const hero = getUnit(c, 'hero');
  if (hero.down) { c.over = 'lose'; c.awaiting = false; return true; }
  if (!living(c, 'foe').length) { c.over = 'win'; c.awaiting = false; return true; }
  return false;
}

function nextTurn(c) {
  c.turn += 1;
  if (c.turn >= c.order.length) {
    c.turn = 0;
    c.round += 1;
    logT(c, 'round', `Round ${c.round}`);
  }
}

function endTurn(c, u) {
  for (const k of ['frightened', 'veiled', 'warded', 'braced', 'covering', 'fired', 'exposed']) {
    if (u.st[k]) {
      u.st[k] -= 1;
      if (u.st[k] <= 0) delete u.st[k];
    }
  }
}

function beginTurn(c, rng, u) {
  if (u.st.guarded) delete u.st.guarded;
  if (u.side === 'hero') {
    for (const k of Object.keys(u.cd)) if (u.cd[k] > 0) u.cd[k] -= 1;
  }
  if (u.st.bleeding) {
    const lost = damage(c, rng, u, 1);
    logT(c, 'status', `${u.short} bleeds for ${lost}.`, { tone: 'bad' });
    if (u.down) return;
    u.st.bleeding -= 1;
    if (u.st.bleeding <= 0) delete u.st.bleeding;
  }
}

/** Run turns until it is the hero's turn or the fight is over. */
export function advance(state, rng) {
  const c = state.combat;
  let guard = 0;
  maybePhaseShift(c, rng);
  while (!c.over && guard++ < 400) {
    if (checkOver(c)) break;
    const u = currentUnit(c);
    if (!u || u.down) { nextTurn(c); continue; }
    beginTurn(c, rng, u);
    if (u.down) { if (checkOver(c)) break; nextTurn(c); continue; }
    if (u.st.stunned) {
      logT(c, 'status', `${u.short} is stunned and loses the turn.`);
      u.st.stunned -= 1;
      if (u.st.stunned <= 0) delete u.st.stunned;
      endTurn(c, u);
      nextTurn(c);
      continue;
    }
    if (u.side === 'hero') {
      c.awaiting = true;
      c.actor = u.id;
      return;
    }
    if (u.side === 'ally') allyTurn(state, rng, u);
    else if (u.boss) bossTurn(state, rng, u);
    else foeTurn(state, rng, u);
    maybePhaseShift(c, rng);
    endTurn(c, u);
    if (checkOver(c)) break;
    nextTurn(c);
  }
  c.awaiting = false;
  if (c.over) finishLog(c);
}

function finishLog(c) {
  if (c.over === 'win') logT(c, 'round', 'Victory!');
  else logT(c, 'round', 'You go down in a heap.');
}

// ---------------------------------------------------------------- foe AI

function pickTarget(c, rng, foe) {
  const cands = partyUnits(c).filter((u) => !u.down);
  if (!cands.length) return null;
  let target;
  if (foe.targetRule === 'weakest') {
    target = cands.reduce((a, b) => (a.hp / a.maxHp <= b.hp / b.maxHp ? a : b));
  } else {
    const weighted = cands.map((u) => ({ u, weight: (u.side === 'hero' ? 3 : 2) * (u.st.guarded ? 0.6 : 1) }));
    const total = weighted.reduce((s, w) => s + w.weight, 0);
    let r = rng.next() * total;
    target = weighted[weighted.length - 1].u;
    for (const w of weighted) { r -= w.weight; if (r <= 0) { target = w.u; break; } }
  }
  if (target.side === 'hero') {
    const cover = cands.find((u) => u.st.covering);
    if (cover && rng.next() < 0.65) {
      logT(c, 'status', `${cover.short} steps in front of ${target.short}!`, { tone: 'good' });
      return cover;
    }
  }
  return target;
}

function weightedMove(rng, moves, avoid) {
  const pool = moves.filter((m) => m.id !== avoid);
  const list = pool.length ? pool : moves;
  const total = list.reduce((s, m) => s + (m.weight || 1), 0);
  let r = rng.next() * total;
  for (const m of list) { r -= m.weight || 1; if (r <= 0) return m; }
  return list[list.length - 1];
}

function foeTurn(state, rng, foe) {
  const c = state.combat;
  const move = weightedMove(rng, foe.moves, foe.lastMove);
  foe.lastMove = move.id;
  if (move.guard) {
    foe.st.guarded = 1;
    logT(c, 'status', `${foe.short} ${move.name}. (+${GUARD_BONUS} armor)`, { tone: 'bad' });
    return;
  }
  const target = pickTarget(c, rng, foe);
  if (!target) return;
  foeAttack(c, rng, foe, target, move);
}

function foeAttack(c, rng, foe, target, move, extra = {}) {
  const res = strike(c, rng, foe, target, {
    verb: move.verb, dmgExpr: move.dmg, bonus: extra.bonus || 0, dmgBonus: extra.dmgBonus || 0, label: `${foe.short}: ${move.name}`,
  });
  if (res.hit) {
    c.stats.taken += res.dealt;
    if (move.status && !target.down) {
      applyStatus(c, target, move.status.name, move.status.turns, { tag: move.status.tag });
    }
  }
  return res;
}

// ---------------------------------------------------------------- boss AI

function bossTurn(state, rng, boss) {
  const c = state.combat;
  const heroes = partyUnits(c).filter((u) => !u.down);
  if (!heroes.length) return;
  boss.turns = (boss.turns || 0) + 1;

  if (boss.phase === 1) {
    if (boss.turns === 2 && !boss.summoned && (c.spec.partySize || 4) >= 3) {
      boss.summoned = 1;
      bark(c, rng, 'summon');
      const add = buildFoe('skeleton-crossbow', '', c.spec.depth || 0);
      add.id = `foe-add-${c.units.length}`;
      c.units.push(add);
      c.order.push(add.id);
      labelFoes(c.units);
      logT(c, 'status', `${add.short} clatters in from the gallery!`, { tone: 'bad' });
      return;
    }
    const moves = [
      { id: 'cut', name: 'Formal Cut', weight: 4 },
      { id: 'parry', name: 'Parry Stance', weight: boss.st.guarded ? 0 : 1 },
      { id: 'bash', name: 'Pommel Bash', weight: boss.lastMove === 'bash' ? 0 : 1.5 },
    ].filter((m) => m.weight > 0);
    const m = weightedMove(rng, moves, boss.lastMove === 'parry' ? 'parry' : null);
    boss.lastMove = m.id;
    if (m.id === 'parry') {
      boss.st.guarded = 1;
      bark(c, rng, 'guard');
      logT(c, 'status', `${boss.short} takes a parry stance. (+${GUARD_BONUS} armor until his next turn)`, { tone: 'bad' });
      return;
    }
    const target = pickTarget(c, rng, boss);
    if (!target) return;
    if (m.id === 'bash') {
      bark(c, rng, 'bash');
      const res = strike(c, rng, boss, target, { verb: 'bashes', dmgExpr: '1d6', dmgBonus: 1, label: `${boss.short}: Pommel Bash` });
      if (res.hit) { c.stats.taken += res.dealt; if (!target.down) applyStatus(c, target, 'stunned', 1); }
      return;
    }
    const res = strike(c, rng, boss, target, { verb: 'cuts at', dmgExpr: '1d8', dmgBonus: 1, label: `${boss.short}: Formal Cut` });
    c.stats.taken += res.dealt;
    bark(c, rng, res.hit ? 'hit' : 'miss');
    return;
  }

  // Phase 2
  const moves = [
    { id: 'cleave', name: 'Grave Cleave', weight: 3 },
    { id: 'dirge', name: 'Rattling Dirge', weight: boss.lastMove === 'dirge' ? 0 : 1.5 },
    { id: 'rust', name: 'Rusted Edge', weight: 2 },
  ].filter((m) => m.weight > 0);
  const m = weightedMove(rng, moves, null);
  boss.lastMove = m.id;
  if (m.id === 'dirge') {
    bark(c, rng, 'dirge');
    for (const u of heroes) {
      const r = d20(rng, u.resolve || 0);
      const dc = 12;
      const ok = r.total >= dc || u.st.warded || (u.resists || []).includes('curse');
      logT(c, ok ? 'miss' : 'hit', `${u.short} resists the dirge? d20 ${r.value}${u.resolve ? (u.resolve > 0 ? '+' : '') + u.resolve : ''} = ${r.total} vs ${dc}: ${ok ? 'holds firm.' : 'shaken!'}`, {
        roll: { label: `${u.short}: resolve`, die: r.value, mod: u.resolve || 0, total: r.total, vs: dc, hit: !ok, kind: 'save' },
      });
      if (!ok) applyStatus(c, u, 'frightened', 2, { tag: 'curse' });
    }
    return;
  }
  if (m.id === 'cleave') {
    bark(c, rng, 'cleave');
    const first = pickTarget(c, rng, boss);
    const others = heroes.filter((u) => u.id !== first?.id);
    const second = others.length ? others[Math.floor(rng.next() * others.length)] : null;
    for (const t of [first, second]) {
      if (!t || t.down) continue;
      const res = strike(c, rng, boss, t, { verb: 'cleaves', dmgExpr: '1d8', dmgBonus: 1, label: `${boss.short}: Grave Cleave` });
      c.stats.taken += res.dealt;
    }
    return;
  }
  const target = pickTarget(c, rng, boss);
  if (!target) return;
  bark(c, rng, 'rust');
  const res = strike(c, rng, boss, target, { verb: 'rakes', dmgExpr: '1d8', dmgBonus: 0, label: `${boss.short}: Rusted Edge` });
  if (res.hit) { c.stats.taken += res.dealt; if (!target.down) applyStatus(c, target, 'bleeding', 3); }
}

// ---------------------------------------------------------------- ally AI

const REFUSALS = {
  rook: ['Rook inspects his nails. "Busy."', 'Rook: "Ask me again when it benefits me."', 'Rook grins. "Order received. Order... filed."'],
  lyra: ['Lyra does not even look at you. "No."', 'Lyra: "Not like that."'],
  branik: ['Branik grumbles. "I had a better plan."', 'Branik: "Not yet. I am thinking."'],
  mira: ['Mira winces. "Forgive me — one moment."', 'Mira bows her head. "I am busy with a prayer."'],
};
const SULKS = {
  rook: 'Rook leans on a pillar and watches. "Don\'t mind me."',
  lyra: 'Lyra melts into a shadow and decides not to help.',
  branik: 'Branik sits on a barrel. "Holding the line. Remotely."',
  mira: 'Mira hesitates, praying for guidance. None arrives.',
};

function allyTurn(state, rng, ally) {
  const c = state.combat;
  const foes = living(c, 'foe');
  if (!foes.length) return;
  if (ally.loyalty < 30 && rng.next() < 0.25) {
    logT(c, 'status', SULKS[ally.kind] || `${ally.short} sulks.`);
    return;
  }
  const party = partyUnits(c).filter((u) => !u.down);
  const hero = getUnit(c, 'hero');

  if (ally.kind === 'mira' && ally.heals > 0) {
    const hurt = party.filter((u) => u.hp / u.maxHp < 0.5).sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
    if (hurt) { allyHeal(c, rng, ally, hurt); return; }
  }
  if (ally.kind === 'branik' && !hero.down && hero.hp / hero.maxHp < 0.45 && !ally.st.covering && rng.next() < 0.7) {
    ally.st.covering = 2;
    ally.st.guarded = 1;
    logT(c, 'status', `Branik plants himself beside ${hero.short}: covering.`, { tone: 'good' });
    return;
  }
  if (ally.kind === 'lyra' && ally.hp / ally.maxHp < 0.4 && !ally.st.guarded) {
    ally.st.guarded = 1;
    logT(c, 'status', 'Lyra ducks behind a pillar. (+3 armor)', { tone: 'good' });
    return;
  }
  if (ally.kind === 'rook' && ally.hp / ally.maxHp < 0.3 && rng.next() < 0.5) {
    ally.st.guarded = 1;
    logT(c, 'status', 'Rook backs away, "tactically". (+3 armor)', { tone: 'good' });
    return;
  }
  let target;
  if (ally.kind === 'branik') target = foes.reduce((a, b) => (a.hp >= b.hp ? a : b));
  else if (ally.kind === 'lyra') target = foes.find((f) => Object.keys(f.st).length) || foes.reduce((a, b) => (a.hp <= b.hp ? a : b));
  else target = foes.reduce((a, b) => (a.hp <= b.hp ? a : b));
  allyAttack(c, rng, ally, target);
}

function allyAttack(c, rng, ally, target) {
  let extra = 0;
  if (ally.kind === 'lyra' && Object.keys(target.st).length) extra = rollDice(rng, '1d4').total;
  const res = strike(c, rng, ally, target, { extra, label: `${ally.short} vs ${target.short}` });
  if (res.hit) c.stats.dealt += res.dealt;
  return res;
}

function allyHeal(c, rng, healer, target) {
  healer.heals -= 1;
  const r = rollDice(rng, healer.healDice || '1d6+2');
  const got = healUnit(c, target, r.total);
  logT(c, 'heal', `${healer.short} prays over ${target.short}: +${got} HP.`, { dmg: { expr: healer.healDice, parts: r.parts, bonus: r.bonus, total: r.total } });
  if (target.st.bleeding) { delete target.st.bleeding; logT(c, 'status', `${target.short} stops bleeding.`, { tone: 'good' }); }
}

// ---------------------------------------------------------------- hero actions

export function heroAbilities(player) {
  const cls = player.classId;
  if (cls === 'fighter') {
    return [
      { id: 'bash', name: 'Shield Bash', text: 'Hit a foe and stun it for a turn.', needs: 'foe', cd: 3 },
      { id: 'rally', name: 'Rallying Cry', text: 'Your whole party is guarded and shakes off fear.', needs: 'none', cd: 4 },
    ];
  }
  if (cls === 'rogue') {
    return [
      { id: 'backstab', name: 'Backstab', text: 'Roll twice. +1d6 if the foe is stunned, bleeding, afraid or exposed.', needs: 'foe', cd: 2 },
      { id: 'rend', name: 'Rend', text: 'A hit that leaves the foe bleeding for 3 turns.', needs: 'foe', cd: 3 },
    ];
  }
  return [
    { id: 'spark', name: 'Spark Bolt', text: 'A spell attack for 1d10. Needs a turn to recharge.', needs: 'foe', cd: 1 },
    { id: 'dread', name: 'Dread Glimmer', text: 'Foes make a nerve check or become frightened.', needs: 'none', cd: 4 },
  ];
}

export function heroPower(player) {
  const p = player.power;
  if (!p) return null;
  const needsFoe = ['hall-howl', 'honeyed-word', 'bright-reservoir', 'soft-word', 'blood-price', 'night-lamp'];
  return { id: p.id, name: p.name, text: COMBAT_POWER_TEXT[p.id] || p.text, used: Boolean(p.used), needs: needsFoe.includes(p.id) ? 'foe' : 'none' };
}

export const COMBAT_POWER_TEXT = {
  'hall-howl': 'Stun one foe for a turn and frighten the rest.',
  'honeyed-word': 'Charm a foe into losing a turn. You get fired up (+2 to hit).',
  'spell-eater': 'Ward yourself from curses and fear for 3 turns, and guard.',
  'second-wind': 'Heal 1d6+2 and get fired up (+2 to hit).',
  'bright-reservoir': 'Refresh your spells and cooldowns, and fling a 1d6 spark.',
  'soft-word': 'Calm a beast (stunned 2 turns) or unsettle anything else.',
  'cinder-veil': 'Sparks wreath you: foes that hit you take fire. Guard too.',
  'blood-price': 'A heavy blow (+4 to hit, +1d6) and you brace against the next hits.',
  'night-lamp': 'See every weak point: one foe is exposed for 3 turns.',
  'river-favor': 'Heal yourself 1d8+2 and your allies 1d4+1.',
};

export function abilityState(unit, ab) {
  const cd = unit.cd?.[ab.id] || 0;
  return { ready: cd <= 0, note: cd > 0 ? `${cd} turn${cd > 1 ? 's' : ''}` : 'ready' };
}

/** What target an action needs: 'foe' | 'ally' | 'none'. */
export function actionNeeds(state, action) {
  if (action.type === 'attack') return 'foe';
  if (action.type === 'guard') return 'none';
  if (action.type === 'ability') return heroAbilities(state.player).find((a) => a.id === action.id)?.needs || 'none';
  if (action.type === 'power') return heroPower(state.player)?.needs || 'none';
  if (action.type === 'item') return SUPPLIES[action.id]?.who === 'foe' ? 'foe' : 'ally';
  if (action.type === 'order') return action.order === 'strike' ? 'foe' : 'none';
  return 'none';
}

export function orderChance(ally, hero) {
  return clamp(0.3 + (ally.loyalty ?? 50) * 0.006 + (hero.talk || 0) * 0.04, 0.35, 0.98);
}

function heroStrikeFlavored(c, rng, hero, target, opts) {
  const res = strike(c, rng, hero, target, opts);
  if (res.hit) {
    c.stats.dealt += res.dealt;
    if (hero.bleed && !target.down && opts.noBleed !== true) {
      if (!isImmune(target, 'bleeding')) applyStatus(c, target, 'bleeding', 2);
    }
  }
  return res;
}

export function heroAct(state, rng, action) {
  const c = state.combat;
  if (!c || c.over || !c.awaiting) return { ok: false, reason: 'Not your turn.' };
  const hero = getUnit(c, 'hero');
  const player = state.player;
  const tgt = action.target ? getUnit(c, action.target) : null;
  const needs = actionNeeds(state, action);
  if (needs === 'foe' && (!tgt || tgt.side !== 'foe' || tgt.down)) return { ok: false, reason: 'Pick a foe.' };
  if (needs === 'ally' && (!tgt || tgt.side === 'foe')) return { ok: false, reason: 'Pick an ally.' };

  const t = action.type;
  let spent = true;

  if (t === 'attack') {
    heroStrikeFlavored(c, rng, hero, tgt, { label: `${hero.short} vs ${tgt.short}` });
  } else if (t === 'guard') {
    hero.st.guarded = 1;
    const cured = [];
    for (const k of ['bleeding', 'frightened']) if (hero.st[k]) { delete hero.st[k]; cured.push(k); }
    logT(c, 'status', `${hero.short} raises their guard (+${GUARD_BONUS} armor)${cured.length ? ` and shakes off ${cured.join(' and ')}` : ''}.`, { tone: 'good' });
  } else if (t === 'ability') {
    spent = doAbility(c, rng, state, hero, action.id, tgt);
  } else if (t === 'power') {
    spent = doPower(c, rng, state, hero, tgt);
  } else if (t === 'item') {
    spent = doItem(c, rng, state, hero, action.id, tgt);
  } else if (t === 'order') {
    spent = doOrder(c, rng, state, hero, action);
  } else {
    return { ok: false, reason: 'Unknown action.' };
  }
  if (spent === false) return { ok: false, reason: c.lastReason || 'That cannot be done right now.' };
  maybePhaseShift(c, rng);
  endTurn(c, hero);
  c.awaiting = false;
  if (!checkOver(c)) nextTurn(c);
  advance(state, rng);
  return { ok: true };
}

function doAbility(c, rng, state, hero, id, tgt) {
  const ab = heroAbilities(state.player).find((a) => a.id === id);
  if (!ab) return false;
  const st = abilityState(hero, ab);
  if (!st.ready) { c.lastReason = `${ab.name} is not ready.`; return false; }
  if (ab.cd) hero.cd[id] = ab.cd + 1;
  if (id === 'bash') {
    const res = heroStrikeFlavored(c, rng, hero, tgt, { verb: 'bashes', dmgExpr: '1d4', label: `Shield Bash vs ${tgt.short}` });
    if (res.hit && !tgt.down) applyStatus(c, tgt, 'stunned', 1);
  } else if (id === 'rally') {
    for (const u of partyUnits(c)) {
      if (u.down) continue;
      u.st.guarded = 1;
      delete u.st.frightened;
    }
    logT(c, 'status', `${hero.short} bellows a rallying cry. The party is guarded (+${GUARD_BONUS} armor) and fear is cleared.`, { tone: 'good' });
  } else if (id === 'backstab') {
    const has = ['stunned', 'bleeding', 'frightened', 'exposed'].some((k) => tgt.st[k]);
    const extra = has ? rollDice(rng, '1d6').total : 0;
    heroStrikeFlavored(c, rng, hero, tgt, { verb: 'backstabs', adv: true, extra, label: `Backstab vs ${tgt.short}${has ? ' (+sneak attack)' : ''}` });
  } else if (id === 'rend') {
    const res = heroStrikeFlavored(c, rng, hero, tgt, { verb: 'rends', label: `Rend vs ${tgt.short}` });
    if (res.hit && !tgt.down) applyStatus(c, tgt, 'bleeding', 3);
  } else if (id === 'spark') {
    const mod = heroSpellMod(state.player);
    const rec = attackRoll(rng, { ...hero, atk: mod, st: hero.st }, tgt, {});
    const rollInfo = rollRec(rec, `Spark Bolt vs ${tgt.short}`);
    if (rec.hit) {
      const d = dmgRoll(rng, state.player.spellDamage || '1d10', Math.floor((hero.lore || 0) / 2), rec.crit);
      const dealt = hurtAndLog(c, rng, tgt, d.total, (n) => {
        logT(c, 'hit', `A spark bolt hits ${tgt.short}${rec.crit ? ' — CRITICAL!' : ''} for ${n}.`, { roll: rollInfo, dmg: d, side: 'hero' });
      });
      c.stats.dealt += dealt;
    } else {
      logT(c, 'miss', `The spark bolt fizzles past ${tgt.short}.`, { roll: rollInfo, side: 'hero' });
    }
  } else if (id === 'dread') {
    const dc = 10 + (hero.lore || 0);
    for (const f of living(c, 'foe')) {
      const r = d20(rng, f.boss ? 2 : 0);
      const fail = r.total < dc;
      logT(c, fail ? 'hit' : 'miss', `${f.short} nerve check: d20 ${r.value} = ${r.total} vs ${dc}: ${fail ? 'rattled!' : 'steady.'}`, {
        roll: { label: `${f.short}: nerve`, die: r.value, mod: f.boss ? 2 : 0, total: r.total, vs: dc, hit: fail, kind: 'save' },
      });
      if (fail) applyStatus(c, f, 'frightened', 2);
    }
  }
  return true;
}

function doPower(c, rng, state, hero, tgt) {
  const player = state.player;
  const pw = heroPower(player);
  if (!pw || pw.used) { c.lastReason = 'Your power is spent until you rest.'; return false; }
  player.power = { ...player.power, used: true };
  logT(c, 'power', `${hero.short} uses ${pw.name}!`, { tone: 'good' });
  switch (pw.id) {
    case 'hall-howl':
      applyStatus(c, tgt, 'stunned', 1);
      for (const f of living(c, 'foe')) if (f.id !== tgt.id) applyStatus(c, f, 'frightened', 2);
      break;
    case 'honeyed-word':
      applyStatus(c, tgt, 'stunned', 1);
      hero.st.fired = 2;
      logT(c, 'status', `${hero.short} is fired up (+2 to hit).`, { tone: 'good' });
      break;
    case 'spell-eater':
      hero.st.warded = 3;
      hero.st.guarded = 1;
      logT(c, 'status', `${hero.short} is warded against curses and fear, and guarded.`, { tone: 'good' });
      break;
    case 'second-wind': {
      const r = rollDice(rng, '1d6+2');
      const got = healUnit(c, hero, r.total);
      hero.st.fired = 2;
      logT(c, 'heal', `${hero.short} finds a second wind: +${got} HP and fired up.`, { dmg: { expr: '1d6+2', parts: r.parts, bonus: r.bonus, total: r.total } });
      break;
    }
    case 'bright-reservoir': {
      hero.cd = {};
      const r = rollDice(rng, '1d6');
      hurtAndLog(c, rng, tgt, r.total, (n) => {
        logT(c, 'hit', `Spent spells refresh. A bright spark hits ${tgt.short} for ${n}.`, { dmg: { expr: '1d6', parts: r.parts, bonus: 0, total: r.total }, side: 'hero' });
      });
      break;
    }
    case 'soft-word':
      if (tgt.tags?.includes('beast')) {
        applyStatus(c, tgt, 'stunned', 2);
        logT(c, 'status', `${tgt.short} sits down, soothed.`, { tone: 'good' });
      } else {
        applyStatus(c, tgt, 'frightened', 2);
      }
      break;
    case 'cinder-veil':
      hero.st.veiled = 3;
      hero.st.guarded = 1;
      break;
    case 'blood-price': {
      hero.st.braced = 2;
      const res = heroStrikeFlavored(c, rng, hero, tgt, { verb: 'hammers', bonus: 4, extra: rollDice(rng, '1d6').total, label: `Blood-Price vs ${tgt.short}` });
      void res;
      logT(c, 'status', `${hero.short} braces: damage taken is cut by 3.`, { tone: 'good' });
      break;
    }
    case 'night-lamp':
      applyStatus(c, tgt, 'exposed', 3);
      break;
    case 'river-favor': {
      const r = rollDice(rng, '1d8+2');
      const got = healUnit(c, hero, r.total);
      logT(c, 'heal', `River-cool light mends ${hero.short}: +${got} HP.`, { dmg: { expr: '1d8+2', parts: r.parts, bonus: r.bonus, total: r.total } });
      for (const a of partyUnits(c)) if (a.side === 'ally' && !a.down) healUnit(c, a, rollDice(rng, '1d4+1').total);
      break;
    }
    default:
      break;
  }
  return true;
}

function doItem(c, rng, state, hero, id, tgt) {
  if (!supplyCount(state.player, id)) { c.lastReason = 'None left.'; return false; }
  const def = SUPPLIES[id];
  state.player = useSupplyItem(state.player, id);
  if (id === 'stew') {
    const r = rollDice(rng, '1d8+3');
    const got = healUnit(c, tgt, r.total);
    logT(c, 'heal', `${hero.short} passes ${tgt.short} a bowl of Flagon Stew: +${got} HP.`, { dmg: { expr: '1d8+3', parts: r.parts, bonus: r.bonus, total: r.total } });
    if (tgt.side === 'ally') tgt.fedByHero = true;
  } else if (id === 'bandage') {
    const r = rollDice(rng, '1d4');
    const got = healUnit(c, tgt, r.total);
    const had = Boolean(tgt.st.bleeding);
    delete tgt.st.bleeding;
    logT(c, 'heal', `${hero.short} binds ${tgt.short}'s wounds: +${got} HP${had ? ', bleeding stopped' : ''}.`, { dmg: { expr: '1d4', parts: r.parts, bonus: 0, total: r.total } });
    if (tgt.side === 'ally') tgt.fedByHero = true;
  } else if (id === 'fire-flask') {
    let r = rollDice(rng, '2d6');
    const dealt = hurtAndLog(c, rng, tgt, r.total, (n) => {
      logT(c, 'hit', `A Fire Flask bursts on ${tgt.short} for ${n} fire.`, { dmg: { expr: '2d6', parts: r.parts, bonus: 0, total: r.total }, side: 'hero' });
    });
    c.stats.dealt += dealt;
  } else if (id === 'stink-egg') {
    logT(c, 'info', `${hero.short} lobs a Stink Egg at ${tgt.short}.`);
    applyStatus(c, tgt, 'frightened', 2);
  }
  void def;
  return true;
}

function doOrder(c, rng, state, hero, action) {
  const ally = getUnit(c, action.ally);
  if (!ally || ally.down || ally.side !== 'ally') { c.lastReason = 'They cannot act.'; return false; }
  const chance = orderChance(ally, hero);
  const orderName = { strike: 'Strike', cover: 'Cover me', mend: 'Patch me up' }[action.order];
  logT(c, 'order', `${hero.short} orders ${ally.short}: "${orderName}!"`);
  const follows = rng.next() < chance;
  ally.followed = follows;
  if (!follows) {
    logT(c, 'status', pick(rng, REFUSALS[ally.kind] || [`${ally.short} does not follow the order.`]), { tone: 'bad', refused: true });
    return true;
  }
  if (action.order === 'strike') {
    const tgt = getUnit(c, action.target);
    if (!tgt || tgt.down) return true;
    const res = allyAttack(c, rng, ally, tgt);
    if (res.hit) {
      // An ordered strike hits a little harder: they were told to mean it.
      const extra = 1;
      const real = damage(c, rng, tgt, extra);
      if (real) logT(c, 'info', `${ally.short} puts a little extra into it (+${real}).`);
    }
  } else if (action.order === 'cover') {
    ally.st.covering = 2;
    ally.st.guarded = 1;
    logT(c, 'status', `${ally.short} covers ${hero.short} for two turns and guards.`, { tone: 'good' });
  } else if (action.order === 'mend') {
    if (ally.kind === 'mira' && ally.heals > 0) allyHeal(c, rng, ally, hero);
    else {
      const r = rollDice(rng, '1d4');
      const got = healUnit(c, hero, r.total);
      delete hero.st.bleeding;
      logT(c, 'heal', `${ally.short} wraps you up as best they can: +${got} HP.`, { dmg: { expr: '1d4', parts: r.parts, bonus: 0, total: r.total } });
    }
  }
  return true;
}

export function orderOptions(state) {
  const c = state.combat;
  const allies = c ? c.units.filter((u) => u.side === 'ally' && !u.down) : [];
  return allies;
}

// ---------------------------------------------------------------- after the fight

/** Copy results back to the real player and party. Returns a summary. */
export function applyOutcome(state) {
  const c = state.combat;
  const hero = getUnit(c, 'hero');
  const won = c.over === 'win';
  const player = state.player;
  player.hp = hero.down ? 1 : Math.max(1, hero.hp);
  const summary = { won, heroDown: hero.down, allyDown: [] };
  state.party = state.party.map((m) => {
    const u = getUnit(c, `ally-${m.id}`);
    if (!u) return m;
    if (u.down) summary.allyDown.push(m.short || m.name);
    return { ...m, hp: Math.max(1, u.hp) };
  });
  return summary;
}

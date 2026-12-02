/**
 * The castle run: walking Blackmere's halls room by room, starting fights,
 * handing out loot, and handling victory and defeat. Pure code, seeded dice.
 */

import { skillCheck } from './rules.js';
import { rollDice } from './dice.js';
import { createNarrator } from './narrator.js';
import {
  clone, rngFrom, commitRng, story, you, companionLine, system, pushRoll, addGold, grantItem, saveState, bumpLoyalty,
} from './helpers.js';
import { skillBonus, restHero } from './catalog.js';
import { getItem, SUPPLIES, addSupply, useSupplyItem, supplyCount, recalc } from './gear.js';
import {
  generateRun, getChoiceRoom, getCombatRoom, roomName, BOSS_ROOM, rollLoot,
} from './castle.js';
import { startCombat, heroAct, applyOutcome, BOSS } from './combat.js';

const MAX_ROOMS_HINT = (run) => run.rooms.length;

// ---------------------------------------------------------------- helpers

function ownedSet(player) {
  return new Set((player.inventory || []).map((i) => i.id));
}

function hurt(player, n) {
  const before = player.hp;
  player.hp = Math.max(1, player.hp + n);
  player.hp = Math.min(player.maxHp, player.hp);
  return player.hp - before;
}

function labelWithoutSkill(label) {
  return label.replace(/\s*\((?:search|sneak|fight|lore|talk|a gamble)[^)]*\)\s*$/i, '').replace(/\s*\(\d+ gold\)\s*$/, '').trim();
}

function formatRoll(result) {
  const sign = result.roll.modifier >= 0 ? '+' : '';
  const verdict = result.success ? 'Success!' : 'Not quite.';
  return {
    text: `${result.label}: d20 ${sign}${result.roll.modifier} → ${result.roll.total} vs ${result.dc}. ${verdict}`,
    roll: result,
    klass: result.success ? 'ok' : 'fail',
  };
}

const SKILL_LABEL = { search: 'Search', sneak: 'Sneak', fight: 'Muscle', lore: 'Lore', talk: 'Talk', luck: 'Luck' };

function doCheck(s, rng, skill, dc) {
  const mod = skill === 'luck' ? 0 : skillBonus(s.player, skill);
  const res = skillCheck(rng, { name: s.player.name, modifier: mod, dc, label: SKILL_LABEL[skill] || 'Check' });
  pushRoll(s, formatRoll(res));
  return res.success;
}

function addSupplyLogged(s, id, n, why) {
  s.player = addSupply(s.player, id, n);
  const def = SUPPLIES[id];
  s.log.push({ type: 'gold', text: `+${n} ${def.name}${n > 1 ? 's' : ''}${why ? ' — ' + why : ''}` });
}

function giveLoot(s, rng, tier, why) {
  const loot = rollLoot(rng, tier, ownedSet(s.player));
  if (loot.type === 'item') grantItem(s, loot.id, { type: 'found', note: why });
  else if (loot.type === 'supply') addSupplyLogged(s, loot.id, loot.n, why);
  else addGold(s, loot.n, why);
  return loot;
}

function giveItemOrGold(s, id, why) {
  if (ownedSet(s.player).has(id)) {
    addGold(s, 8, `a second ${getItem(id).name} sells itself on the spot`);
  } else {
    grantItem(s, id, { type: 'found', note: why });
  }
}

function applyFx(s, rng, fxList, ctx) {
  let combatSpec = null;
  for (const fx of fxList || []) {
    switch (fx.t) {
      case 'hp': {
        const d = hurt(s.player, fx.n);
        if (d < 0) system(s, `${-d} HP lost.`);
        else if (d > 0) system(s, `You recover ${d} HP.`);
        break;
      }
      case 'gold': {
        const n = Array.isArray(fx.n) ? rng.int(fx.n[0], fx.n[1]) : fx.n;
        addGold(s, n, ctx.why);
        break;
      }
      case 'spend':
        s.gold = Math.max(0, (s.gold || 0) - fx.n);
        s.log.push({ type: 'gold', text: `−${fx.n} gold` });
        break;
      case 'loot':
        giveLoot(s, rng, fx.tier, ctx.why);
        break;
      case 'item':
        giveItemOrGold(s, fx.id, ctx.why);
        break;
      case 'supply':
        addSupplyLogged(s, fx.id, fx.n, ctx.why);
        break;
      case 'heal-all': {
        const h = Math.max(1, Math.round(s.player.maxHp * fx.pct));
        const d = hurt(s.player, h);
        s.party = s.party.map((c) => ({ ...c, hp: Math.min(c.maxHp, c.hp + Math.max(1, Math.round(c.maxHp * fx.pct))) }));
        system(s, `Warmth runs through the party. You recover ${d} HP.`);
        break;
      }
      case 'loyalty':
        for (const c of s.party) bumpLoyalty(s, c.id, fx.n);
        break;
      case 'combat':
        combatSpec = fx;
        break;
      default:
        break;
    }
  }
  return combatSpec;
}

function partyHeader(s) {
  return s.party.length;
}

// ---------------------------------------------------------------- choices

function optionChoices(s, room) {
  const gold = s.gold || 0;
  return room.options
    .filter((o) => !o.cost || gold >= o.cost)
    .map((o) => ({ id: `c-opt:${o.id}`, label: o.label }));
}

function betweenChoices(s) {
  const run = s.run;
  const out = [];
  const next = run.rooms[run.idx + 1];
  const hasNext = Boolean(next);
  if (hasNext) {
    const left = run.rooms.length - (run.idx + 1);
    out.push({ id: 'c-next', label: left === 1 ? 'Onward. The Hollow Court is next.' : `Press on (${left} rooms left).` });
  }
  const p = s.player;
  if (p.hp < p.maxHp && supplyCount(p, 'stew')) out.push({ id: 'c-sup-stew', label: `Eat Flagon Stew (${supplyCount(p, 'stew')} left).` });
  if (p.hp < p.maxHp && supplyCount(p, 'bandage')) out.push({ id: 'c-sup-bandage', label: `Use a Clean Bandage (${supplyCount(p, 'bandage')} left).` });
  out.push({ id: 'c-retreat', label: 'Retreat to the Flagon (keep your loot).' });
  return out;
}

function endChoices() {
  return [
    { id: 'castle', label: "Back into Blackmere's halls (a new run)." },
    { id: 'shop', label: "Browse Mags's peddler cart." },
    { id: 'again', label: 'Play again with this hero' },
  ];
}

// ---------------------------------------------------------------- run flow

export async function startRun(s, narrator = createNarrator()) {
  const rng = rngFrom(s);
  s.phase = 'castle';
  s.sceneId = 'castle';
  s.powerArmed = false;
  s.lastRolls = [];
  s.combat = null;
  s.player = restHero(recalc(s.player));
  s.party = s.party.map((c) => ({ ...c, hp: c.maxHp }));
  const rooms = generateRun(rng, s.party.length + 1);
  s.run = { rooms, idx: -1, stage: 'room', visited: [], pending: null, cleared: 0, id: Math.floor(rng.next() * 1e9) };
  commitRng(s, rng);
  const told = await narrator.narrate({
    templateText:
      "The postern gives with a shrug, and the castle takes you in. Blackmere's halls smell of dust and old soup. Somewhere deep inside, a very formal voice is clearing its throat.",
    kind: 'scene',
  });
  story(s, told);
  system(s, `Blackmere's halls: ${rooms.length} rooms ahead. The end of the corridor waits for you.`);
  return enterRoom(s, 0, narrator);
}

async function enterRoom(s, idx, narrator) {
  const run = s.run;
  run.idx = idx;
  run.stage = 'room';
  run.visited = [...new Set([...(run.visited || []), idx])];
  const room = run.rooms[idx];
  s.lastRolls = [];
  if (room.type === 'combat') {
    const flavor = getCombatRoom(room.tid);
    story(s, await narrator.narrate({ templateText: flavor.text, kind: 'scene' }));
    system(s, `You hear about ${room.foes.length === 1 ? 'one thing' : `${room.foes.length} things`} moving around.`);
    s.choices = [
      { id: 'c-charge', label: 'Charge in! (+3 to initiative)' },
      { id: 'c-creep', label: 'Creep in (sneak, DC 12: catch them napping)' },
    ];
  } else if (room.type === 'boss') {
    story(s, await narrator.narrate({ templateText: BOSS_ROOM.text, kind: 'scene' }));
    for (const line of BOSS_ROOM.intro) story(s, line);
    s.choices = [
      { id: 'c-boss-charge', label: 'Draw your steel and charge!' },
      { id: 'c-boss-bow', label: 'Bow properly first (talk, DC 13: he lets you strike first)' },
    ];
  } else if (room.type === 'rest') {
    const r = getChoiceRoom('rest', room.tid);
    story(s, await narrator.narrate({ templateText: r.text, kind: 'scene' }));
    const mira = s.party.find((c) => c.id === 'mira');
    if (mira) companionLine(s, mira.name, '"This is a safe place. Let us not waste it."');
    s.choices = [
      { id: 'c-rest', label: 'Rest here (heal 60%, power refreshed)' },
      { id: 'c-scav', label: 'Scavenge instead (search, DC 11: a supply or loot)' },
    ];
  } else {
    const r = getChoiceRoom(room.type, room.tid);
    story(s, await narrator.narrate({ templateText: r.text, kind: 'scene' }));
    s.choices = optionChoices(s, r);
  }
  saveState(s);
  return s;
}

function toBetween(s) {
  s.run.stage = 'between';
  s.run.cleared += 1;
  s.choices = betweenChoices(s);
  s.powerArmed = false;
}

async function resolveOption(s, optId, narrator) {
  const room = s.run.rooms[s.run.idx];
  const r = getChoiceRoom(room.type, room.tid);
  const opt = r.options.find((o) => o.id === optId);
  if (!opt) return s;
  const rng = rngFrom(s);
  you(s, labelWithoutSkill(opt.label) + '.');
  let ok = true;
  if (opt.skill) ok = doCheck(s, rng, opt.skill, opt.dc);
  const out = ok ? opt.win : opt.lose;
  if (out.text) story(s, await narrator.narrate({ templateText: out.text, kind: 'outcome' }));
  const combatSpec = applyFx(s, rng, out.fx, { why: r.name });
  commitRng(s, rng);
  if (combatSpec) return beginCombat(s, combatSpec, narrator);
  toBetween(s);
  saveState(s);
  return s;
}

function beginCombat(s, spec, narrator, extra = {}) {
  const rng = rngFrom(s);
  const room = s.run.rooms[s.run.idx];
  const idx = s.run.idx;
  let foes = spec.foes || room.foes;
  const partySize = s.party.length + 1;
  let bossHp = null;
  if (spec.foes && room.type !== 'boss') {
    // Set-piece fights are written for a full company; trim them for smaller parties.
    const cap = { 1: 1, 2: 2, 3: 3, 4: 3 }[partySize] || 3;
    foes = foes.slice(0, cap);
  }
  if (room.type === 'boss') {
    // The Knight-Marshal scales to the size of your company. Balanced, not brutal.
    bossHp = { 1: 19, 2: 25, 3: 28, 4: 32 }[partySize] || 30;
    foes = partySize >= 4 ? ['percival', 'skeleton-footman'] : ['percival'];
  }
  s.run.pending = { drop: spec.drop || null, gold: spec.gold || null, label: spec.label || null };
  s.run.stage = 'combat';
  startCombat(s, rng, {
    foes,
    surprise: spec.surprise || null,
    preDamage: spec.preDamage || 0,
    label: spec.label,
    depth: idx >= 3 ? 1 : 0,
    boss: room.type === 'boss',
    bossHp,
    partySize,
    partyInit: extra.partyInit || 0,
  });
  commitRng(s, rng);
  s.choices = [];
  saveState(s);
  return s;
}

export async function runAct(s, actionId, narrator = createNarrator()) {
  s.lastRolls = [];
  const run = s.run;
  if (!run) return s;

  if (actionId === 'c-after') return afterCombat(s, narrator);
  if (run.stage === 'combat') return s;

  if (actionId === 'c-retreat') {
    you(s, 'Retreat. Quietly. Back out the way you came.');
    story(s, 'You back out of the halls with your pockets and your pride mostly intact. The Flagon is still there, still warm, still smelling of last week.');
    return endRun(s, 'retreat');
  }
  if (actionId === 'c-sup-stew' || actionId === 'c-sup-bandage') {
    const id = actionId === 'c-sup-stew' ? 'stew' : 'bandage';
    if (!supplyCount(s.player, id)) return s;
    const rng = rngFrom(s);
    const roll = rollDice(rng, id === 'stew' ? '1d8+3' : '1d4');
    s.player = useSupplyItem(s.player, id);
    const got = hurt(s.player, roll.total);
    commitRng(s, rng);
    system(s, `${SUPPLIES[id].name}: +${got} HP (${roll.expr} → ${roll.total}).`);
    s.choices = betweenChoices(s);
    saveState(s);
    return s;
  }
  if (actionId === 'c-next' && run.stage === 'between') return enterRoom(s, run.idx + 1, narrator);

  const room = run.rooms[run.idx];
  if (run.stage !== 'room' || !room) return s;

  if (actionId === 'c-charge' && room.type === 'combat') {
    you(s, 'Charge!');
    return beginCombat(s, { foes: room.foes }, narrator, { partyInit: 3 });
  }
  if (actionId === 'c-creep' && room.type === 'combat') {
    const rng = rngFrom(s);
    you(s, 'Creep in. Quietly. Mostly.');
    const ok = doCheck(s, rng, 'sneak', 12);
    const last = s.log[s.log.length - 1];
    const total = last?.roll?.roll?.total ?? 10;
    commitRng(s, rng);
    let surprise = null;
    if (ok) story(s, 'You slip in like a draft with opinions. They never see you coming.');
    else if (total <= 6) { surprise = 'foes'; story(s, 'A board creaks like a gunshot. Every head in the room turns.'); }
    else story(s, 'You are spotted a heartbeat before you commit. So much for the element of surprise.');
    return beginCombat(s, { foes: room.foes, surprise: ok ? 'party' : surprise }, narrator);
  }
  if (actionId === 'c-boss-charge' && room.type === 'boss') {
    you(s, 'Steel out. Charge.');
    return beginCombat(s, { foes: room.foes }, narrator, { partyInit: 3 });
  }
  if (actionId === 'c-boss-bow' && room.type === 'boss') {
    const rng = rngFrom(s);
    you(s, 'You bow. Properly. Hand over heart, knee a little bent.');
    const ok = doCheck(s, rng, 'talk', 13);
    commitRng(s, rng);
    if (ok) {
      story(s, '"Hm," says Sir Percival, taken aback. "That is the correct angle. Do, by all means, take the first strike. It is only manners."');
      return beginCombat(s, { foes: room.foes, surprise: 'party' }, narrator);
    }
    story(s, '"Too low," says Sir Percival. "Far too low. Rise, and be unmannered in your own time."');
    return beginCombat(s, { foes: room.foes }, narrator);
  }
  if (actionId === 'c-rest' && room.type === 'rest') {
    you(s, 'Rest a while.');
    const healed = Math.round(s.player.maxHp * 0.6);
    const d = hurt(s.player, healed);
    s.player = { ...s.player, spellUsed: false, power: s.player.power ? { ...s.player.power, used: false } : s.player.power };
    s.party = s.party.map((c) => ({ ...c, hp: Math.min(c.maxHp, c.hp + Math.round(c.maxHp * 0.6)) }));
    story(s, await narrator.narrate({ templateText: 'You sit. You breathe. A candle that belongs to nobody burns steadily and does not try to kill you. When you stand, you feel almost recently washed.', kind: 'outcome' }));
    system(s, d > 0 ? `Rested: +${d} HP. Your race power is ready again.` : 'You were in decent shape already, but your race power is ready again.');
    toBetween(s);
    saveState(s);
    return s;
  }
  if (actionId === 'c-scav' && room.type === 'rest') {
    const rng = rngFrom(s);
    you(s, 'Skip the nap. Poke around.');
    const ok = doCheck(s, rng, 'search', 11);
    if (ok) {
      story(s, 'Behind a loose stone, somebody\'s very old emergency stash.');
      giveLoot(s, rng, 'good', 'a scavenged nook');
    } else {
      story(s, 'You find a lot of dust and one spider who finds you rude.');
      addSupplyLogged(s, 'bandage', 1, 'a scrap of clean linen');
    }
    commitRng(s, rng);
    toBetween(s);
    saveState(s);
    return s;
  }
  if (actionId.startsWith('c-opt:')) return resolveOption(s, actionId.slice(6), narrator);
  return s;
}

// ---------------------------------------------------------------- combat entry points

/** Take one hero action in a fight. Returns { state, ok, reason? }. */
export function combatAction(state, action) {
  if (!state.combat || state.combat.over) return { state, ok: false, reason: 'No fight right now.' };
  const s = clone(state);
  s.lastRolls = [];
  const rng = rngFrom(s);
  const before = s.combat.log.length;
  const res = heroAct(s, rng, action);
  commitRng(s, rng);
  if (!res.ok) return { state, ok: false, reason: res.reason };
  const fresh = s.combat.log.slice(before);
  const heroRoll = fresh.find((e) => e.roll && e.side === 'hero' && e.roll.die != null && !e.roll.kind);
  if (heroRoll) {
    s.lastRolls = [{ label: heroRoll.roll.label, roll: { value: heroRoll.roll.die, modifier: heroRoll.roll.mod, total: heroRoll.roll.total } }];
  }
  saveState(s);
  return { state: s, ok: true };
}

async function afterCombat(s, narrator) {
  const c = s.combat;
  if (!c || !c.over) return s;
  const rng = rngFrom(s);
  const room = s.run.rooms[s.run.idx];
  const pending = s.run.pending || {};
  const summary = applyOutcome(s);
  s.combat = null;
  s.powerArmed = false;

  if (!summary.won) {
    commitRng(s, rng);
    return defeat(s, narrator, room);
  }

  // Victory
  const names = s.party.map((m) => m.short || m.name);
  system(s, `Victory${room.type === 'boss' ? ' over Sir Percival Gloomwick' : ''}! The room falls quiet.`);
  if (summary.allyDown.length) {
    system(s, `${summary.allyDown.join(' and ')} ${summary.allyDown.length > 1 ? 'are' : 'is'} back on ${summary.allyDown.length > 1 ? 'their' : 'their'} feet, groaning, at 1 HP.`);
  }
  // Breather
  const heal = hurt(s.player, Math.max(3, Math.round(s.player.maxHp * 0.35)));
  s.party = s.party.map((m) => ({ ...m, hp: Math.min(m.maxHp, m.hp + 2) }));
  system(s, `You catch your breath: +${heal} HP.`);
  // Loyalty: standing together matters.
  for (const m of c.units.filter((u) => u.side === 'ally')) {
    if (!m.down) bumpLoyalty(s, m.kind, m.fedByHero ? 3 : 1);
    else bumpLoyalty(s, m.kind, -1);
  }
  void names;

  if (room.type === 'boss') {
    commitRng(s, rng);
    return bossVictory(s, rng, narrator);
  }
  // Loot
  const foeCountN = c.spec.foes.length;
  const goldN = pending.gold ?? rng.int(2, 5) + foeCountN;
  addGold(s, goldN, 'picked from the wreckage');
  if (pending.drop === 'rich') giveLoot(s, rng, 'rich', 'a mimic\'s belly');
  else if (pending.drop) giveItemOrGold(s, pending.drop, roomName(room));
  else if (rng.next() < 0.5) giveLoot(s, rng, s.run.idx >= 3 ? 'good' : 'low', roomName(room));
  commitRng(s, rng);
  s.run.pending = null;
  toBetween(s);
  saveState(s);
  return s;
}

function bossVictory(s, rng, narrator) {
  void narrator;
  story(s, `${BOSS.barks.death[0]}`);
  story(s, 'Sir Percival folds slowly, politely, into a heap of black iron. The blue flame in his helm gutters, sighs, and goes out like a candle after a long dinner. For the first time in two hundred years, the Hollow Court is quiet.');
  addGold(s, 25, "Sir Percival's tithe chest");
  grantItem(s, 'gravebrand', { type: 'rewarded', note: "dropped by Sir Percival Gloomwick" });
  if (rng.next() < 0.5 && !ownedSet(s.player).has('plumed-helm')) {
    grantItem(s, 'plumed-helm', { type: 'rewarded', note: "the Knight-Marshal's plumed helm" });
  } else {
    giveLoot(s, rng, 'rich', "the Knight-Marshal's tithe chest");
  }
  s.flags = { ...s.flags, bossDown: (s.flags?.bossDown || 0) + 1 };
  commitRng(s, rng);
  for (const m of s.party) {
    if (m.id === 'rook') companionLine(s, m.name, '"I did not steal anything. I merely... accepted a gift. From the floor."');
    if (m.id === 'mira') companionLine(s, m.name, '"Rest well, Sir. I hope the afterlife has better paperwork."');
    if (m.id === 'branik') companionLine(s, m.name, '"That was a proper fight. I will be bragging about it by dinner."');
    if (m.id === 'lyra') companionLine(s, m.name, '"The helm is mine if you do not want it. You want it. Fine."');
  }
  story(s, "You walk back out through the castle with the wind at your back and a noticeable swagger. The Flagon will want to hear about this. The Flagon will want to hear it twice.");
  system(s, 'THE END OF THE CASTLE HALLS — for now. Blackmere has deeper places yet.');
  s.run = { ...s.run, stage: 'done' };
  s.phase = 'ended';
  s.sceneId = 'castle-clear';
  s.choices = endChoices();
  saveState(s);
  return s;
}

function defeat(s, narrator, room) {
  void narrator;
  const gold = s.gold || 0;
  const lost = gold > 0 ? Math.max(1, Math.ceil(gold * 0.25)) : 0;
  s.gold = Math.max(0, gold - lost);
  s.flags = { ...s.flags, defeats: (s.flags?.defeats || 0) + 1 };
  const where = room.type === 'boss' ? 'Sir Percival Gloomwick, who is gracious about it' : 'the ground, which is rude';
  story(s, `The world goes soft and sideways. You were beaten by ${where}. The last thing you hear is a dry, distant voice: "Do mind the stairs."`);
  story(s, 'Hands haul you out through the postern. Cold air. A wheelbarrow. A smell of beer and old wood. When you open your eyes, you are on a bench in the Rusty Flagon with a blanket over you and a very sore everything.');
  if (lost) s.log.push({ type: 'gold', text: `−${lost} gold — Mags's blanket fee (and the wheelbarrow)` });
  system(s, "You wake up at the Flagon. You are fine. Your loot is fine. Your pride is in the shop being repaired.");
  for (const m of s.party) {
    if (m.id === 'rook') companionLine(s, m.name, '"I carried you. I want that on the record. Also I charged for it. Not much."');
    if (m.id === 'mira') companionLine(s, m.name, '"I prayed over you the whole way. You snore, by the way."');
    if (m.id === 'branik') companionLine(s, m.name, '"You fight fine. The floor fought better. Next time."');
    if (m.id === 'lyra') companionLine(s, m.name, '"There was a trick to that room. I would have told you, if you had been awake."');
  }
  s.player = restHero(s.player);
  s.party = s.party.map((c) => ({ ...c, hp: c.maxHp }));
  return endRun(s, 'defeat');
}

function endRun(s, why) {
  s.run = null;
  s.combat = null;
  s.phase = 'ended';
  s.sceneId = why === 'defeat' ? 'flagon-wake' : 'castle-retreat';
  s.powerArmed = false;
  if (why !== 'defeat') {
    s.player = restHero(s.player);
    s.party = s.party.map((c) => ({ ...c, hp: c.maxHp }));
  }
  s.choices = endChoices();
  saveState(s);
  return s;
}

export { MAX_ROOMS_HINT, partyHeader };

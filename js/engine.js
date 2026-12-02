/**
 * Code-driven game master.
 * Dice, outcomes, powers, and loyalty changes are decided here — never by a narrator.
 */

import { skillCheck, heal as healTarget } from './rules.js';
import { createRng, rollDice } from './dice.js';
import { createNarrator } from './narrator.js';
import {
  DEFAULT_NAME,
  LOYALTY,
  CHECKS,
  CHOICES,
  LANE_CHOICES,
  openingText,
  partyEntrance,
  meetingText,
  OUTCOMES,
  powerOutcome,
  closingText,
  YOU_LINES,
  FREE_TEXT_MAP,
  companionTavernLine,
  laneText,
  LANE_ADVICE,
  LANE_OUTCOMES,
  laneClosing,
  LANE_LOOT,
  ADVICE_GIFTS,
} from './data.js';
import {
  COMPANIONS,
  MAX_PARTY,
  getRace,
  getClass,
  getCompanion,
  buildPlayer,
  skillBonus,
  restHero,
  powerApplies,
} from './catalog.js';
import {
  getItem,
  addItem,
  removeItem,
  equip as equipGear,
  unequip as unequipGear,
  findInstance,
  isEquipped,
  sellPrice,
  recalc,
  STARTING_GOLD,
  SHOP,
  RARITIES,
} from './gear.js';

export const SAVE_KEY = 'candle-and-company-v3';
export { MAX_PARTY };

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function rngFrom(state) {
  return createRng(state.seed, state.rngState);
}

function commitRng(state, rng) {
  state.rngState = rng.getState();
}

function clamp(n, min, max) {
  return Math.max(min, Math.min(max, n));
}

/** Hidden loyalty. Never shown as a number in the UI. */
export function shiftLoyalty(companion, delta) {
  return {
    ...companion,
    loyalty: clamp((companion.loyalty ?? 50) + delta, LOYALTY.min, LOYALTY.max),
  };
}

function formatCheck(result) {
  const sign = result.roll.modifier >= 0 ? '+' : '';
  const verdict = result.success ? 'Success!' : 'Not quite.';
  const klass = result.success ? 'ok' : 'fail';
  return {
    text: `${result.label}: d20 ${sign}${result.roll.modifier} → ${result.roll.total} vs ${result.dc}. ${verdict}`,
    roll: result,
    klass,
  };
}

async function narrate(narrator, templateText, extra = {}) {
  return narrator.narrate({ templateText, ...extra });
}

function story(state, text) {
  state.log.push({ type: 'story', text });
}

function you(state, text) {
  state.log.push({ type: 'you', text });
}

function companionLine(state, who, text) {
  state.log.push({ type: 'companion', who, text });
}

function system(state, text) {
  state.log.push({ type: 'system', text });
}

function pushRoll(state, formatted) {
  state.lastRolls.push(formatted.roll);
  state.log.push({ type: 'roll', text: formatted.text, roll: formatted.roll, klass: formatted.klass });
}

function addGold(state, amount, why) {
  if (!amount) return 0;
  let total = amount;
  if (amount > 0 && state.player?.traits?.some((t) => t.id === 'lucky-coins')) total += 2;
  state.gold = Math.max(0, (state.gold || 0) + total);
  const bonus = total !== amount ? ' (Lucky coins: +2)' : '';
  state.log.push({ type: 'gold', text: `+${total} gold — ${why}${bonus}` });
  return total;
}

/** Give an item and log it. source: { type: 'found' | 'rewarded' | 'bought', note } */
function grantItem(state, itemId, source) {
  const item = getItem(itemId);
  if (!item) return null;
  const { player, inst } = addItem(state.player, itemId, source);
  state.player = player;
  const verb = source.type === 'found' ? 'Found' : source.type === 'rewarded' ? 'Received' : 'Bought';
  state.log.push({
    type: 'loot',
    rarity: item.rarity,
    text: `${verb}: ${item.name}`,
    sub: `${RARITIES[item.rarity].label} ${source.note ? '· ' + source.note : ''}`.trim(),
    uid: inst.uid,
  });
  state.flags = { ...state.flags, newGear: true };
  return inst;
}

export function newTitleState() {
  const seed = (Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0;
  return {
    version: 3,
    seed,
    rngState: seed,
    phase: 'title',
    createStep: null,
    draft: { name: '', raceId: null, classId: null, companionIds: [] },
    player: null,
    party: [],
    sceneId: null,
    flags: {},
    gold: 0,
    log: [],
    choices: [],
    lastRolls: [],
    powerArmed: false,
    combat: null,
  };
}

export function loadSave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    if (!data || data.version !== 3) return null;
    return data;
  } catch {
    return null;
  }
}

export function saveState(state) {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(state));
  } catch {
    // Private mode or full storage should not break play.
  }
}

export function clearSave() {
  try {
    localStorage.removeItem(SAVE_KEY);
  } catch {
    // ignore
  }
}

export function startCreate(name = '') {
  const state = newTitleState();
  state.phase = 'create';
  state.createStep = 'race';
  state.draft = {
    name: (name || '').trim(),
    raceId: null,
    classId: null,
    companionIds: [],
  };
  saveState(state);
  return state;
}

export function updateDraft(state, patch) {
  const s = clone(state);
  s.draft = { ...s.draft, ...patch };
  if (Array.isArray(patch.companionIds)) {
    const unique = [];
    for (const id of patch.companionIds) {
      if (getCompanion(id) && !unique.includes(id) && unique.length < MAX_PARTY) unique.push(id);
    }
    s.draft.companionIds = unique;
  }
  saveState(s);
  return s;
}

export function toggleCompanion(state, companionId) {
  const current = state.draft?.companionIds || [];
  const has = current.includes(companionId);
  const next = has ? current.filter((id) => id !== companionId) : [...current, companionId];
  return updateDraft(state, { companionIds: next });
}

export function setCreateStep(state, step) {
  const s = clone(state);
  s.createStep = step;
  saveState(s);
  return s;
}

export function draftIsReady(draft) {
  return Boolean(
    (draft?.name || '').trim() &&
      getRace(draft?.raceId) &&
      getClass(draft?.classId)
  );
}

function makeParty(ids) {
  return (ids || []).map((id) => {
    const c = getCompanion(id);
    return c ? { ...c } : null;
  }).filter(Boolean);
}

function withArrival(player) {
  const race = getRace(player.raceId);
  return { ...player, arrivalNote: race?.arrival || '' };
}

export async function beginAdventureFromDraft(state, narrator = createNarrator()) {
  const draft = state.draft || {};
  const name = (draft.name || '').trim() || DEFAULT_NAME;
  if (!getRace(draft.raceId) || !getClass(draft.classId)) {
    throw new Error('Pick a people and a class first.');
  }
  const s = clone(state);
  s.player = withArrival(buildPlayer(name, draft.raceId, draft.classId));
  s.party = makeParty(draft.companionIds);
  s.phase = 'play';
  s.createStep = null;
  s.sceneId = 'flagon';
  s.log = [];
  s.flags = {};
  s.powerArmed = false;
  s.lastRolls = [];
  s.gold = STARTING_GOLD[draft.classId] ?? 20;
  s.choices = CHOICES.map((c) => ({ ...c }));
  const open = await narrate(narrator, openingText(s.player), { kind: 'scene' });
  story(s, open);
  system(s, partyEntrance(s.party));
  const meet = await narrate(narrator, meetingText(s.player, s.party), { kind: 'scene' });
  story(s, meet);
  saveState(s);
  return s;
}

export function parseFreeText(text, choices) {
  const available = new Set((choices || []).map((c) => c.id));
  const raw = (text || '').trim();
  if (!raw) return null;
  for (const entry of FREE_TEXT_MAP) {
    if (available.has(entry.id) && entry.pattern.test(raw)) return entry.id;
  }
  return null;
}

function loyaltyDeltaFor(choiceId, success) {
  if (choiceId === 'help') return LOYALTY.help + (success ? LOYALTY.helpSuccessBonus : 0);
  if (choiceId === 'abandon') return LOYALTY.abandon;
  if (choiceId === 'contest') return LOYALTY.contest;
  return 0;
}

export function armPower(state, armed) {
  const s = clone(state);
  if (!s.player?.power || s.player.power.used) {
    s.powerArmed = false;
  } else {
    s.powerArmed = Boolean(armed);
  }
  return s;
}

function resolvePower(state, actionId, rng) {
  const player = state.player;
  if (!state.powerArmed || !powerApplies(player, actionId)) {
    return { bonus: 0, autoSuccess: false, flavor: null, used: false, heal: 0 };
  }
  const id = player.power.id;
  let bonus = 0;
  let autoSuccess = false;
  let heal = 0;
  if (id === 'honeyed-word' && actionId === 'help') autoSuccess = true;
  if (id === 'hall-howl' && (actionId === 'help' || actionId === 'hound')) autoSuccess = true;
  if (id === 'hall-howl' && actionId === 'contest') bonus = 2;
  if (id === 'second-wind' && (actionId === 'contest' || actionId === 'ford')) bonus = 2;
  if (id === 'blood-price' && (actionId === 'contest' || actionId === 'ford')) bonus = 2;
  if (id === 'cinder-veil' && actionId === 'contest') bonus = 1;
  if (id === 'soft-word' && actionId === 'hound') autoSuccess = true;
  if (id === 'night-lamp' && actionId === 'postern') autoSuccess = true;
  if (id === 'river-favor') {
    const rolled = rollDice(rng, '1d8+2');
    heal = rolled.total;
  }
  const flavor = powerOutcome(id, actionId, player.name);
  return { bonus, autoSuccess, flavor, used: true, heal, powerId: id };
}

function maybeJoinRook(state, delta) {
  const helped = delta > 0;
  if (!helped) return false;
  if (state.party.some((c) => c.id === 'rook')) return false;
  if (state.party.length >= MAX_PARTY) return false;
  const rook = { ...getCompanion('rook') };
  state.party = [...state.party, shiftLoyalty(rook, delta)];
  system(state, 'Rook falls in beside you as if that had always been the arrangement.');
  return true;
}

async function resolveCheck(state, actionId, narrator) {
  const check = CHECKS[actionId];
  const rng = rngFrom(state);
  const power = resolvePower(state, actionId, rng);
  if (power.used) {
    state.player = { ...state.player, power: { ...state.player.power, used: true } };
    if (power.powerId === 'blood-price') state.flags = { ...state.flags, thickNextHit: true };
    if (power.powerId === 'second-wind') state.flags = { ...state.flags, secondWind: true };
    state.powerArmed = false;
  }

  if (power.heal) {
    const before = state.player.hp;
    state.player = healTarget(state.player, power.heal);
    commitRng(state, rng);
    system(state, `River's Favor mends you for ${power.heal} (${before} → ${state.player.hp} HP).`);
    return { success: true, power, skippedCheck: true };
  }

  const bonus = skillBonus(state.player, check.bonusKey) + power.bonus;
  const result = skillCheck(rng, {
    name: state.player.name,
    modifier: bonus,
    dc: check.dc,
    label: check.label,
  });
  if (power.autoSuccess) {
    result.success = true;
    result.autoSuccess = true;
  }
  commitRng(state, rng);

  if (power.autoSuccess && !result.roll) {
    // still have a roll; keep it visible, mark the power
  }
  if (power.autoSuccess) {
    pushRoll(state, {
      text: `${check.label}: ${state.player.power.name} — that's a success.`,
      roll: result,
      klass: 'ok',
    });
  } else {
    pushRoll(state, formatCheck(result));
  }
  if (power.flavor) {
    const told = await narrate(narrator, power.flavor, { kind: 'power', actionId });
    story(state, told);
  }
  return { success: result.success, power, result };
}

export async function act(state, actionId, narrator = createNarrator()) {
  const s = clone(state);
  s.lastRolls = [];

  if (actionId === 'again') {
    return playAgain(narrator);
  }

  if (s.phase === 'ended' && actionId === 'lane') {
    return startLane(s, narrator);
  }
  if (s.phase === 'ended' && actionId === 'night') {
    system(s, "You call it a night. Tomorrow can have the castle.");
    s.choices = [
      { id: 'shop', label: "Browse Mags's peddler cart." },
      { id: 'again', label: 'Play again with this hero' },
    ];
    saveState(s);
    return s;
  }

  if (s.phase === 'play' && s.sceneId === 'flagon' && CHOICES.some((c) => c.id === actionId)) {
    return tavernAct(s, actionId, narrator);
  }
  if (s.phase === 'play' && s.sceneId === 'lane' && LANE_CHOICES.some((c) => c.id === actionId)) {
    return laneAct(s, actionId, narrator);
  }
  if (actionId === 'use-river' && powerApplies(s.player, 'heal')) {
    s.powerArmed = true;
    const rng = rngFrom(s);
    const power = resolvePower(s, 'heal', rng);
    s.player = { ...s.player, power: { ...s.player.power, used: true } };
    const before = s.player.hp;
    s.player = healTarget(s.player, power.heal);
    commitRng(s, rng);
    s.powerArmed = false;
    system(s, `River's Favor mends you for ${power.heal} (${before} → ${s.player.hp} HP).`);
    s.choices = s.choices.filter((c) => c.id !== 'use-river');
    saveState(s);
    return s;
  }

  return s;
}

async function tavernAct(s, actionId, narrator) {
  you(s, YOU_LINES[actionId]);
  const { success, power } = await resolveCheck(s, actionId, narrator);

  const delta = loyaltyDeltaFor(actionId, success);
  const hadRook = s.party.some((c) => c.id === 'rook');
  if (hadRook) {
    s.party = s.party.map((c) => (c.id === 'rook' ? shiftLoyalty(c, delta) : c));
  }

  if (!power.flavor) {
    const template = OUTCOMES[actionId][success ? 'success' : 'fail'](s.player.name);
    const told = await narrate(narrator, template, { kind: 'outcome', choiceId: actionId });
    story(s, told);
  } else if (!success || (power.flavor && actionId === 'contest' && !power.autoSuccess)) {
    // Power added flavor; still narrate the bout result when it wasn't an auto-win speech.
    if (actionId === 'contest') {
      const template = OUTCOMES[actionId][success ? 'success' : 'fail'](s.player.name);
      const told = await narrate(narrator, template, { kind: 'outcome', choiceId: actionId });
      story(s, told);
    }
  }

  const bruise =
    ((actionId === 'abandon' && !success) || (actionId === 'contest' && !success)) &&
    !s.flags.secondWind;
  if (bruise) {
    let loss = 1;
    if (s.flags.thickNextHit) {
      loss = 0;
      s.flags = { ...s.flags, thickNextHit: false };
      system(s, 'Blood-Price pays off — the bruise lands softer than it should, and does not stick.');
    } else {
      s.player = { ...s.player, hp: Math.max(1, s.player.hp - loss) };
      system(
        s,
        actionId === 'contest'
          ? 'Pride, and one point of hide, left behind in the puddle.'
          : 'A mug clips your shoulder on the way down. You will have a very unheroic bruise.'
      );
    }
  } else if (actionId === 'contest' && !success && s.flags.secondWind) {
    system(s, 'Second Wind keeps you on your feet. The puddle will have to wait.');
    s.flags = { ...s.flags, secondWind: false };
  }

  for (const c of s.party) {
    const line = companionTavernLine(c, actionId, success);
    if (line) companionLine(s, c.name, line);
  }

  // REWARDED gear and gold from the tavern outcome.
  if (actionId === 'help' && success) {
    companionLine(s, 'Rook Venn', 'Rook presses a ring into your palm. "For later. It is lucky. Mostly for me, so far."');
    grantItem(s, 'rook-ring', { type: 'rewarded', note: 'a gift from Rook Venn' });
    addGold(s, 6, 'Rook splits the "recovered" purse');
  } else if (actionId === 'contest' && success) {
    system(s, 'Sir Aldous, dripping, hands over a pair of gauntlets. "A fair bout earns a fair prize. I have several."');
    grantItem(s, 'aldous-gauntlets', { type: 'rewarded', note: 'a prize from Sir Aldous' });
    addGold(s, 4, 'the crowd paid in peanuts, and some coins');
  } else if (actionId === 'abandon' && success) {
    addGold(s, 3, "Sir Aldous's finder's fee for honesty");
  }

  let rookJoined = false;
  if (!hadRook) {
    rookJoined = maybeJoinRook(s, delta);
    if (!rookJoined && delta < 0) {
      system(s, 'Rook will remember the temperature of that welcome.');
    } else if (!rookJoined && delta > 0 && s.party.length >= MAX_PARTY) {
      system(s, 'Rook tips an imaginary hat. "Three is a company. I will not squeeze. I will be around."');
    }
  }

  const rookInParty = s.party.some((c) => c.id === 'rook');
  const close = await narrate(narrator, closingText(actionId, { rookJoined, rookInParty }), { kind: 'close' });
  story(s, close);

  s.flags = { ...s.flags, choiceId: actionId, success, rookJoined };
  s.phase = 'ended';
  s.choices = [
    { id: 'lane', label: 'Step out toward the castle lane.' },
    { id: 'shop', label: "Browse Mags's peddler cart." },
    { id: 'night', label: 'Call it a night.' },
  ];
  if (s.player.hp < s.player.maxHp && powerApplies(s.player, 'heal')) {
    s.choices.unshift({ id: 'use-river', label: "Use River's Favor to mend up." });
  }
  s.powerArmed = false;
  saveState(s);
  return s;
}

async function startLane(s, narrator) {
  s.phase = 'play';
  s.sceneId = 'lane';
  s.powerArmed = false;
  s.lastRolls = [];
  const told = await narrate(narrator, laneText(s.player, s.party), { kind: 'scene' });
  story(s, told);

  // One companion offers advice; listening later nudges hidden loyalty.
  const advisor = s.party.find((c) => LANE_ADVICE[c.id]);
  if (advisor) {
    const advice = LANE_ADVICE[advisor.id];
    companionLine(s, advisor.name, advice.text);
    s.flags = { ...s.flags, adviceFrom: advisor.id, adviceChoice: advice.id };
  }

  s.choices = LANE_CHOICES.map((c) => ({ ...c }));
  saveState(s);
  return s;
}

async function laneAct(s, actionId, narrator) {
  you(s, YOU_LINES[actionId]);

  if (s.flags.adviceFrom) {
    const listened = actionId === s.flags.adviceChoice;
    const advisor = s.party.find((c) => c.id === s.flags.adviceFrom);
    if (advisor) {
      const delta = listened ? LOYALTY.listen : LOYALTY.ignoreAdvice;
      s.party = s.party.map((c) => (c.id === advisor.id ? shiftLoyalty(c, delta) : c));
      if (listened) {
        companionLine(s, advisor.name, `${(advisor.short || advisor.name.split(' ')[0])} looks a little prouder of the company.`);
        const gift = ADVICE_GIFTS[advisor.id];
        if (gift && !(s.player.inventory || []).some((i) => i.id === gift.item)) {
          companionLine(s, advisor.name, gift.line);
          grantItem(s, gift.item, { type: 'rewarded', note: `a gift from ${advisor.name}` });
        }
      } else {
        companionLine(s, advisor.name, `${(advisor.short || advisor.name.split(' ')[0])} files that away without making a speech about it.`);
      }
    }
  }

  // Ssarith fords water easily.
  let autoTrait = false;
  if (actionId === 'ford' && s.player.traits?.some((t) => t.id === 'river-lung')) {
    autoTrait = true;
    system(s, 'River-lung makes the ditch a rude puddle, not a problem.');
  }

  const { success, power } = autoTrait
    ? { success: true, power: { flavor: null } }
    : await resolveCheck(s, actionId, narrator);

  if (autoTrait) {
    // Still show an honest automatic result without faking a die the player didn't need.
    s.log.push({
      type: 'roll',
      text: 'The roadside ditch: River-lung — you just swim it.',
      klass: 'ok',
    });
  }

  if (!power.flavor) {
    const template = LANE_OUTCOMES[actionId][success ? 'success' : 'fail'];
    const told = await narrate(narrator, template, { kind: 'outcome', choiceId: actionId });
    story(s, told);
  } else {
    const template = LANE_OUTCOMES[actionId][success ? 'success' : 'fail'];
    const told = await narrate(narrator, template, { kind: 'outcome', choiceId: actionId });
    story(s, told);
  }

  if (actionId === 'ford' && !success && !s.flags.secondWind) {
    let loss = 1;
    if (s.flags.thickNextHit) {
      loss = 0;
      s.flags = { ...s.flags, thickNextHit: false };
      system(s, 'Blood-Price keeps the ditch from collecting any hide.');
    } else {
      s.player = { ...s.player, hp: Math.max(1, s.player.hp - loss) };
      system(s, 'The ditch collected a point of pride. And shin.');
    }
  }

  if (success && LANE_LOOT[actionId]) {
    const loot = LANE_LOOT[actionId];
    system(s, loot.line);
    grantItem(s, loot.item, { type: 'found', note: loot.where });
    if (loot.gold) addGold(s, loot.gold, loot.goldWhy);
  }

  const close = await narrate(narrator, laneClosing(actionId), { kind: 'close' });
  story(s, close);
  system(s, "End of tonight's tale — for now.");

  s.phase = 'ended';
  s.sceneId = 'lane-done';
  s.choices = [
    { id: 'shop', label: "Browse Mags's peddler cart." },
    { id: 'again', label: 'Play again with this hero' },
  ];
  s.powerArmed = false;
  saveState(s);
  return s;
}

export async function playAgain(narrator = createNarrator()) {
  const saved = loadSave();
  if (!saved?.player) return startCreate(saved?.draft?.name || DEFAULT_NAME);
  const s = newTitleState();
  s.seed = saved.seed;
  s.rngState = saved.rngState;
  s.draft = {
    name: saved.player.name,
    raceId: saved.player.raceId,
    classId: saved.player.classId,
    companionIds: (saved.party || []).map((c) => c.id),
  };
  const fresh = await beginAdventureFromDraft(s, narrator);
  // Keep hidden loyalty, gear, and gold. HP and powers refresh, like a night's rest.
  const loyaltyById = Object.fromEntries((saved.party || []).map((c) => [c.id, c.loyalty]));
  fresh.party = fresh.party.map((c) => (loyaltyById[c.id] != null ? { ...c, loyalty: loyaltyById[c.id] } : c));
  let player = {
    ...fresh.player,
    inventory: saved.player.inventory || fresh.player.inventory,
    equipment: saved.player.equipment || fresh.player.equipment,
    nextUid: saved.player.nextUid || fresh.player.nextUid,
  };
  player = recalc(player);
  fresh.player = restHero(player);
  fresh.gold = saved.gold ?? fresh.gold;
  saveState(fresh);
  return fresh;
}

// ---------- Gear and shop actions (UI calls these; each one saves) ----------

export function equipItem(state, uid) {
  const s = clone(state);
  if (!findInstance(s.player, uid)) return s;
  s.player = equipGear(s.player, uid);
  saveState(s);
  return s;
}

export function unequipItem(state, slot) {
  const s = clone(state);
  s.player = unequipGear(s.player, slot);
  saveState(s);
  return s;
}

export function buyItem(state, itemId) {
  const item = getItem(itemId);
  if (!item || !SHOP.stock.includes(itemId)) return { state, ok: false, reason: 'Not for sale.' };
  if ((state.gold || 0) < item.price) return { state, ok: false, reason: 'Not enough gold.' };
  const s = clone(state);
  s.gold -= item.price;
  const { player, inst } = addItem(s.player, itemId, { type: 'bought', note: `from ${SHOP.name}` });
  s.player = player;
  s.log.push({
    type: 'loot',
    rarity: item.rarity,
    text: `Bought: ${item.name}`,
    sub: `${RARITIES[item.rarity].label} · ${item.price} gold to ${SHOP.name}`,
    uid: inst.uid,
  });
  saveState(s);
  return { state: s, ok: true, uid: inst.uid };
}

export function sellItem(state, uid) {
  const inst = findInstance(state.player, uid);
  const item = inst ? getItem(inst.id) : null;
  if (!item) return { state, ok: false, reason: 'Nothing to sell.' };
  if (isEquipped(state.player, uid)) return { state, ok: false, reason: 'Unequip it first.' };
  const s = clone(state);
  const price = sellPrice(item);
  s.player = removeItem(s.player, uid);
  s.gold = (s.gold || 0) + price;
  s.log.push({ type: 'gold', text: `+${price} gold — sold ${item.name} to ${SHOP.name}` });
  saveState(s);
  return { state: s, ok: true };
}

export { CHOICES, COMPANIONS };
export { draftIsReady as isDraftReady };

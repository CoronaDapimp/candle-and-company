/** Small shared helpers: log lines, gold, loot, loyalty. Used by the engine, castle, and combat. */

import { createRng } from './dice.js';
import { LOYALTY } from './data.js';
import { getItem, addItem, RARITIES } from './gear.js';

export function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

export function rngFrom(state) {
  return createRng(state.seed, state.rngState);
}

export function commitRng(state, rng) {
  state.rngState = rng.getState();
}

export function clamp(n, min, max) {
  return Math.max(min, Math.min(max, n));
}

export function story(state, text) {
  state.log.push({ type: 'story', text });
}

export function you(state, text) {
  state.log.push({ type: 'you', text });
}

export function companionLine(state, who, text) {
  state.log.push({ type: 'companion', who, text });
}

export function system(state, text) {
  state.log.push({ type: 'system', text });
}

export function pushRoll(state, formatted) {
  state.lastRolls.push(formatted.roll);
  state.log.push({ type: 'roll', text: formatted.text, roll: formatted.roll, klass: formatted.klass });
}

export function addGold(state, amount, why) {
  if (!amount) return 0;
  let total = amount;
  if (amount > 0 && state.player?.traits?.some((t) => t.id === 'lucky-coins')) total += 2;
  state.gold = Math.max(0, (state.gold || 0) + total);
  const bonus = total !== amount ? ' (Lucky coins: +2)' : '';
  state.log.push({ type: 'gold', text: `+${total} gold — ${why}${bonus}` });
  return total;
}

/** Give an item and log it. source: { type: 'found' | 'rewarded' | 'bought', note } */
export function grantItem(state, itemId, source) {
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


export function bumpLoyalty(state, companionId, delta) {
  state.party = state.party.map((c) =>
    c.id === companionId
      ? { ...c, loyalty: clamp((c.loyalty ?? 50) + delta, LOYALTY.min, LOYALTY.max) }
      : c
  );
}

export const SAVE_KEY = 'candle-and-company-v3';

export function saveState(state) {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(state));
  } catch {
    // Private mode or full storage should not break play.
  }
}

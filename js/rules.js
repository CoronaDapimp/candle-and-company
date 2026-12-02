/** Combat and skill checks. Outcomes are decided here, then described later. */

import { d20, rollDice } from './dice.js';

export function skillCheck(rng, { name, modifier = 0, dc, label }) {
  const roll = d20(rng, modifier);
  const success = roll.total >= dc;
  return {
    kind: 'check',
    name,
    label,
    dc,
    roll,
    success,
  };
}

export function attackRoll(rng, { attacker, defender, advantage = false }) {
  const first = d20(rng, attacker.atk);
  let roll = first;
  if (advantage) {
    const second = d20(rng, attacker.atk);
    roll = second.total > first.total ? second : first;
    roll.advantage = true;
    roll.other = first === roll ? second : first;
  }
  const hit = roll.total >= defender.ac;
  let damage = null;
  if (hit) {
    damage = rollDice(rng, attacker.damage);
  }
  return {
    kind: 'attack',
    attackerName: attacker.name,
    defenderName: defender.name,
    ac: defender.ac,
    roll,
    hit,
    damage,
  };
}

export function applyDamage(combatant, amount) {
  const hp = Math.max(0, combatant.hp - amount);
  return { ...combatant, hp };
}

export function heal(combatant, amount) {
  const hp = Math.min(combatant.maxHp, combatant.hp + amount);
  return { ...combatant, hp };
}

export function isDown(combatant) {
  return combatant.hp <= 0;
}

export function hpRatio(combatant) {
  return combatant.maxHp <= 0 ? 0 : combatant.hp / combatant.maxHp;
}

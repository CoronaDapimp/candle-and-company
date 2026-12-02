// Balance simulator for the castle run. Usage: node tools/sim.mjs [runs]
// Plays many runs with a simple "decent player" bot and prints win rates.
const store = {};
globalThis.localStorage = {
  getItem: (k) => (k in store ? store[k] : null),
  setItem: (k, v) => { store[k] = String(v); },
  removeItem: (k) => { delete store[k]; },
};
const { startCreate, updateDraft, beginAdventureFromDraft, act, combatAction } = await import('../js/engine.js');
const { heroAbilities, heroPower, abilityState, getUnit, living, orderOptions } = await import('../js/combat.js');
const { supplyCount } = await import('../js/gear.js');
const { RACES } = await import('../js/catalog.js');

const RUNS = Number(process.argv[2] || 300);
const CLASSES = ['fighter', 'rogue', 'wizard'];
const PARTIES = [[], ['mira'], ['branik', 'rook'], ['mira', 'branik', 'rook'], ['lyra', 'mira']];

function botAction(s) {
  const c = s.combat;
  const hero = getUnit(c, 'hero');
  const foes = living(c, 'foe');
  const weakest = [...foes].sort((a, b) => a.hp - b.hp)[0];
  const strongest = [...foes].sort((a, b) => b.hp - a.hp)[0];
  const allies = c.units.filter((u) => u.side !== 'foe' && !u.down);
  const ratio = hero.hp / hero.maxHp;
  if (ratio < 0.4 && supplyCount(s.player, 'stew')) return { type: 'item', id: 'stew', target: 'hero' };
  const hurtAlly = allies.find((a) => a.side === 'ally' && a.hp / a.maxHp < 0.35);
  if (hurtAlly && supplyCount(s.player, 'stew') > 1) return { type: 'item', id: 'stew', target: hurtAlly.id };
  const pw = heroPower(s.player);
  if (pw && !pw.used) {
    const heal = ['second-wind', 'river-favor'].includes(pw.id);
    if (heal && ratio < 0.5) return { type: 'power', target: pw.needs === 'foe' ? strongest.id : undefined };
    if (!heal && (foes.length >= 3 || c.boss || foes.some((f) => f.hp > 9))) return { type: 'power', target: pw.needs === 'foe' ? strongest.id : undefined };
  }
  if (supplyCount(s.player, 'fire-flask') && (c.boss || foes.length >= 3)) return { type: 'item', id: 'fire-flask', target: strongest.id };
  if (ratio < 0.3 && !hero.st.guarded && Math.random() < 0.5) return { type: 'guard' };
  const abs = heroAbilities(s.player);
  for (const ab of abs) {
    const st = abilityState(hero, ab);
    if (!st.ready) continue;
    if (ab.id === 'rally' && foes.length < 2) continue;
    if (ab.id === 'dread' && (foes.length < 2 || c.boss && false)) continue;
    return { type: 'ability', id: ab.id, target: ab.needs === 'foe' ? (ab.id === 'bash' ? strongest.id : weakest.id) : undefined };
  }
  return { type: 'attack', target: weakest.id };
}

function pickOption(s) {
  const choices = s.choices.map((c) => c.id);
  return choices.find((id) => id.startsWith('c-opt:')) ? bestOpt(s) : null;
}
import { getChoiceRoom } from '../js/castle.js';
function bestOpt(s) {
  const room = s.run.rooms[s.run.idx];
  const r = getChoiceRoom(room.type, room.tid);
  const avail = s.choices.map((c) => c.id.slice(6));
  let best = null; let bestScore = -99;
  for (const o of r.options) {
    if (!avail.includes(o.id)) continue;
    const mod = o.skill && o.skill !== 'luck' ? (s.player.checkBonus[o.skill] || 0) : 0;
    const score = o.skill ? mod - o.dc : 0;
    if (score > bestScore) { bestScore = score; best = o; }
  }
  return `c-opt:${best.id}`;
}

async function playRun(seedIdx, classId, raceId, party) {
  for (const k of Object.keys(store)) delete store[k];
  let s = startCreate('Sim');
  s = updateDraft(s, { name: 'Sim', raceId, classId, companionIds: party });
  s.seed = 1000 + seedIdx * 7919; s.rngState = s.seed;
  s = await beginAdventureFromDraft(s);
  s.phase = 'ended';
  s = await act(s, 'castle');
  const result = { win: false, roomsCleared: 0, diedAt: null, hpAtBoss: null, rooms: s.run.rooms.length, fights: 0 };
  let guard = 0;
  while (guard++ < 2000) {
    if (s.phase === 'ended') { result.win = s.sceneId === 'castle-clear'; if (!result.win) result.diedAt = result.diedAt ?? 'retreat'; break; }
    if (s.combat) {
      if (s.combat.over) {
        const roomType = s.run.rooms[s.run.idx].type;
        if (s.combat.over === 'lose') result.diedAt = roomType === 'boss' ? 'boss' : `room${s.run.idx}`;
        result.fights++;
        { const h = getUnit(s.combat, 'hero'); const rt = s.run.rooms[s.run.idx]; const key = rt.type === 'boss' ? 'boss/p' + (s.party.length + 1) : 'f' + (s.combat.spec.foes.length) + '/p' + (s.party.length + 1);
          const f = (globalThis.__fs ||= {}); const o = (f[key] ||= { n: 0, lost: 0, hpLoss: 0, rounds: 0, won: 0 }); o.n++; if (s.combat.over === 'lose') o.lost++; else o.won++; o.hpLoss += (h.maxHp - h.hp) / h.maxHp; o.rounds += s.combat.round; }
        s = await act(s, 'c-after');
        continue;
      }
      const a = botAction(s);
      const r = combatAction(s, a.target === 'hero' ? { ...a, target: 'hero' } : a);
      if (!r.ok) { const r2 = combatAction(s, { type: 'attack', target: living(s.combat, 'foe')[0].id }); if (!r2.ok) throw new Error('stuck ' + r.reason); s = r2.state; } else s = r.state;
      continue;
    }
    const ids = s.choices.map((c) => c.id);
    let pick;
    const room = s.run.rooms[s.run.idx];
    if (s.run.stage === 'between') {
      if (s.player.hp / s.player.maxHp < 0.6 && ids.includes('c-sup-stew')) pick = 'c-sup-stew';
      else if (s.player.hp / s.player.maxHp < 0.6 && ids.includes('c-sup-bandage')) pick = 'c-sup-bandage';
      else pick = 'c-next';
      if (pick === 'c-next' && room.type !== 'boss') { /* about to enter next room */ }
      const nextRoom = s.run.rooms[s.run.idx + 1];
      if (pick === 'c-next' && nextRoom?.type === 'boss') result.hpAtBoss = s.player.hp / s.player.maxHp;
    } else if (room.type === 'combat') pick = (s.player.checkBonus.sneak >= 2 ? 'c-creep' : 'c-charge');
    else if (room.type === 'boss') pick = s.player.checkBonus.talk >= 2 ? 'c-boss-bow' : 'c-boss-charge';
    else if (room.type === 'rest') pick = s.player.hp / s.player.maxHp < 0.85 || s.player.power?.used ? 'c-rest' : 'c-scav';
    else pick = bestOpt(s);
    s = await act(s, pick);
  }
  return result;
}

const stats = { runs: 0, wins: 0, deaths: {}, byClass: {}, byParty: {}, bossReach: 0, bossWin: 0, hpBoss: [], roomsTotal: 0, ttf: [] };
for (let i = 0; i < RUNS; i++) {
  const classId = CLASSES[i % 3];
  const raceId = RACES[(i * 7) % RACES.length].id;
  const party = PARTIES[i % PARTIES.length];
  const r = await playRun(i, classId, raceId, party);
  stats.runs++;
  if (r.win) stats.wins++;
  const key = r.win ? 'WIN' : r.diedAt;
  stats.deaths[key] = (stats.deaths[key] || 0) + 1;
  const bc = (stats.byClass[classId] ||= { n: 0, w: 0 }); bc.n++; if (r.win) bc.w++;
  const pk = party.length;
  const bp = (stats.byParty[pk] ||= { n: 0, w: 0 }); bp.n++; if (r.win) bp.w++;
  if (r.hpAtBoss != null) stats.hpBoss.push(r.hpAtBoss);
  stats.roomsTotal += r.rooms;
}
const avg = (a) => (a.length ? (a.reduce((x, y) => x + y, 0) / a.length).toFixed(2) : '-');
console.log('runs', stats.runs, 'win%', ((100 * stats.wins) / stats.runs).toFixed(1), 'avg rooms', (stats.roomsTotal / stats.runs).toFixed(1));
console.log('outcomes', JSON.stringify(stats.deaths));
console.log('by class', JSON.stringify(Object.fromEntries(Object.entries(stats.byClass).map(([k, v]) => [k, (100 * v.w / v.n).toFixed(0) + '%']))));
console.log('by party size', JSON.stringify(Object.fromEntries(Object.entries(stats.byParty).map(([k, v]) => [k, (100 * v.w / v.n).toFixed(0) + '% of ' + v.n]))));
console.log('avg hp ratio entering boss room', avg(stats.hpBoss));

for (const [k, o] of Object.entries(globalThis.__fs).sort()) console.log(k.padEnd(8), 'n', String(o.n).padStart(4), 'lose%', (100 * o.lost / o.n).toFixed(0).padStart(3), 'avg hp lost%', (100 * o.hpLoss / o.n).toFixed(0).padStart(3), 'rounds', (o.rounds / o.n).toFixed(1));

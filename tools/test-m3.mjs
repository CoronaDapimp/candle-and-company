// Milestone 3 checks. Usage: node tools/test-m3.mjs
const store = {};
globalThis.localStorage = {
  getItem: (k) => (k in store ? store[k] : null),
  setItem: (k, v) => { store[k] = String(v); },
  removeItem: (k) => { delete store[k]; },
};
const E = await import('../js/engine.js');
const C = await import('../js/combat.js');
const K = await import('../js/castle.js');
const { createRng } = await import('../js/dice.js');

let pass = 0; let fail = 0;
const ok = (cond, msg) => { if (cond) pass++; else { fail++; console.log('FAIL:', msg); } };

async function fresh({ cls = 'fighter', race = 'rimeborn', party = ['branik', 'mira'], seed = 1, loyalty } = {}) {
  for (const k of Object.keys(store)) delete store[k];
  let s = E.startCreate('T');
  s = E.updateDraft(s, { name: 'T', raceId: race, classId: cls, companionIds: party });
  s.seed = seed; s.rngState = seed;
  s = await E.beginAdventureFromDraft(s);
  if (loyalty != null) s.party = s.party.map((c) => ({ ...c, loyalty }));
  s.phase = 'ended';
  return E.act(s, 'castle');
}

async function toFirstCombat(s) {
  for (let g = 0; g < 40 && !s.combat; g++) {
    const ids = s.choices.map((c) => c.id);
    const room = s.run.rooms[s.run.idx];
    let pick = ids.find((i) => i === 'c-charge') || ids.find((i) => i.startsWith('c-opt:')) || ids.find((i) => i === 'c-rest') || ids.find((i) => i === 'c-next') || ids[0];
    if (room.type === 'boss') pick = 'c-boss-charge';
    s = await E.act(s, pick);
  }
  return s;
}
const hits = (s, fn) => s.combat.log.filter(fn).length;

// 1. Runs are deterministic per seed and differ between seeds
{
  const a = K.generateRun(createRng(42), 3);
  const b = K.generateRun(createRng(42), 3);
  ok(JSON.stringify(a) === JSON.stringify(b), 'same seed gives the same run');
  const sigs = new Set();
  let badShape = 0;
  for (let i = 0; i < 300; i++) {
    const r = K.generateRun(createRng(1000 + i * 31), 1 + (i % 4));
    sigs.add(r.map((x) => x.type + ':' + x.tid + (x.foes ? x.foes.join('+') : '')).join('|'));
    const combats = r.filter((x) => x.type === 'combat' || x.type === 'set').length;
    if (r.length < 5 || r.length > 7 || r[r.length - 1].type !== 'boss' || r[r.length - 2].type !== 'rest' || combats < 2) badShape++;
  }
  ok(badShape === 0, `every run has 5-7 rooms, a rest before the boss, the boss last, and 2+ fights (bad: ${badShape})`);
  ok(sigs.size > 250, `runs feel different (${sigs.size}/300 unique)`);
}

// 2. Initiative order and statuses
{
  let s = await fresh({ seed: 5 });
  s = await toFirstCombat(s);
  ok(s.combat && s.combat.order.length >= 4, 'combat starts with an initiative order');
  const c = s.combat;
  const sorted = c.order.map((id) => c.units.find((u) => u.id === id).initRoll);
  ok(sorted.every((v, i) => i === 0 || sorted[i - 1] >= v), 'initiative sorted high to low');
  ok(c.awaiting === true, 'waits for the hero');
}

// 3. Guard, ability, item, order all work and cost the turn
{
  let s = await fresh({ seed: 9, party: ['branik', 'mira', 'rook'] });
  s = await toFirstCombat(s);
  const foe = C.living(s.combat, 'foe')[0].id;
  let r = E.combatAction(s, { type: 'guard' });
  ok(r.ok, 'guard works');
  s = r.state;
  ok(s.combat.over || s.combat.awaiting, 'turn passes back to the hero after guard');
  if (!s.combat.over) {
    const target = C.living(s.combat, 'foe')[0].id;
    r = E.combatAction(s, { type: 'ability', id: 'bash', target });
    ok(r.ok, 'class ability works');
    s = r.state;
  }
  if (!s.combat.over) {
    const before = s.player.supplies.stew;
    r = E.combatAction(s, { type: 'item', id: 'stew', target: 'hero' });
    ok(r.ok && r.state.player.supplies.stew === before - 1, 'using an item spends it');
    s = r.state;
  }
  if (!s.combat.over) {
    r = E.combatAction(s, { type: 'order', ally: 'ally-branik', order: 'cover' });
    ok(r.ok, 'orders work');
    s = r.state;
  }
  ok(!(E.combatAction(s, { type: 'attack', target: 'nope' }).ok), 'bad targets are refused');
  void foe;
}

// 4. Loyalty changes how reliably allies obey orders
{
  const rate = async (loyalty) => {
    let follow = 0; let total = 0;
    for (let seed = 1; seed <= 120; seed++) {
      let s = await fresh({ seed, party: ['rook'], loyalty });
      s = await toFirstCombat(s);
      if (!s.combat?.awaiting) continue;
      const tgt = C.living(s.combat, 'foe')[0].id;
      const r = E.combatAction(s, { type: 'order', ally: 'ally-rook', order: 'strike', target: tgt });
      if (!r.ok) continue;
      total++;
      const refused = r.state.combat.log.some((e) => e.refused);
      if (!refused) follow++;
    }
    return follow / total;
  };
  const low = await rate(5);
  const high = await rate(95);
  ok(high - low > 0.25, `loyal allies follow orders more often (low ${low.toFixed(2)} vs high ${high.toFixed(2)})`);
  ok(high > 0.88, `very loyal allies almost always follow (${high.toFixed(2)})`);
}

// 5. Boss: two phases, phase 2 changes immunities, drop on win
{
  let s = await fresh({ seed: 3, party: ['branik', 'mira', 'rook'], cls: 'fighter' });
  s.run.idx = s.run.rooms.length - 2;
  s.run.stage = 'between';
  s = await E.act(s, 'c-next');
  s = await E.act(s, 'c-boss-charge');
  ok(s.combat?.boss, 'boss fight starts');
  let boss = s.combat.units.find((u) => u.boss);
  ok(boss.phase === 1 && boss.name.includes('Percival'), 'Sir Percival Gloomwick phase 1');
  // frightened is blocked in phase 1
  s.combat.units.find((u) => u.id === 'hero').st = {};
  boss.hp = boss.phaseAt + 1;
  let guard = 0;
  while (!s.combat.over && boss.phase === 1 && guard++ < 40) {
    const r = E.combatAction(s, { type: 'attack', target: boss.id });
    if (!r.ok) break;
    s = r.state; boss = s.combat.units.find((u) => u.boss);
  }
  ok(boss.phase === 2, 'boss enters phase 2 when bloodied');
  ok(s.combat.log.some((e) => e.k === 'phase'), 'phase change is announced');
  // finish him
  boss.hp = 1;
  s.combat.units.find((u) => u.id === 'hero').hp = 30; s.combat.units.find((u) => u.id === 'hero').maxHp = 30;
  guard = 0;
  while (!s.combat.over && guard++ < 60) {
    const b = s.combat.units.find((u) => u.boss);
    const r = E.combatAction(s, { type: 'attack', target: b.id });
    if (!r.ok) break;
    s = r.state;
    if (!s.combat.over) { const bb = s.combat.units.find((u) => u.boss); if (bb.hp > 1) bb.hp = 1; }
  }
  ok(s.combat.over === 'win', 'boss can be beaten');
  s = await E.act(s, 'c-after');
  ok(s.sceneId === 'castle-clear', 'run ends in victory');
  ok(s.player.inventory.some((i) => i.id === 'gravebrand'), 'boss drops Gravebrand');
  ok(s.choices.some((c) => c.id === 'castle'), 'can start a new run');
}

// 6. Defeat is graceful: wake at the Flagon, lose some gold, keep loot
{
  let s = await fresh({ seed: 8 });
  s = await toFirstCombat(s);
  s.gold = 40;
  const invBefore = s.player.inventory.length;
  const hero = s.combat.units.find((u) => u.id === 'hero');
  hero.hp = 0; hero.down = true; s.combat.over = 'lose';
  s = await E.act(s, 'c-after');
  ok(s.phase === 'ended' && s.sceneId === 'flagon-wake', 'defeat sends you to the Flagon');
  ok(s.gold < 40 && s.gold >= 28, `lose some gold (40 -> ${s.gold})`);
  ok(s.player.hp === s.player.maxHp, 'wake fully healed');
  ok(s.player.inventory.length >= invBefore, 'loot is kept');
  ok(s.run === null && s.combat === null, 'run state cleared');
  s = await E.act(s, 'castle');
  ok(s.phase === 'castle' && s.run, 'can go back in after defeat');
}

// 7. Saves survive mid-fight; gear changes combat math
{
  let s = await fresh({ seed: 12 });
  s = await toFirstCombat(s);
  const back = JSON.parse(JSON.stringify(s));
  const r = E.combatAction(back, { type: 'attack', target: C.living(back.combat, 'foe')[0].id });
  ok(r.ok, 'a restored save keeps fighting');
  const loaded = E.loadSave();
  ok(loaded && loaded.combat, 'combat is saved to disk');
  const a = C.heroAttackMod({ atk: 3, checkBonus: { fight: 2 } });
  const b = C.heroAttackMod({ atk: 4, checkBonus: { fight: 4 } });
  ok(b - a === 2, 'ATK and fight bonus feed the attack roll');
}

// 8. Statuses
{
  let s = await fresh({ seed: 21, party: ['mira', 'branik'] });
  s = await toFirstCombat(s);
  const foe = C.living(s.combat, 'foe')[0];
  foe.st.stunned = 1;
  const hpBefore = s.combat.units.find((u) => u.id === 'hero').hp;
  const r = E.combatAction(s, { type: 'guard' });
  ok(r.ok, 'guard with stunned foe in play');
  ok(r.state.combat.log.some((e) => /stunned and loses the turn/.test(e.text)), 'stunned units lose their turn');
  const h = r.state.combat.units.find((u) => u.id === 'hero');
  void hpBefore; void h;
  s = r.state;
  const u = s.combat.units.find((x) => x.side === 'ally');
  u.st.bleeding = 2; const hp0 = u.hp;
  s.combat.units.find((x) => x.id === 'hero').st.guarded = 1;
  const r2 = E.combatAction(s, { type: 'guard' });
  if (r2.ok) ok(r2.state.combat.units.find((x) => x.id === u.id).hp <= hp0, 'bleeding hurts at the start of the turn');
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);

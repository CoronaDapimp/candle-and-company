/** Combat screen markup and wiring. State lives in app.js; this file only draws and reports taps. */

import {
  STATUS_INFO, getUnit, living, heroAbilities, heroPower, abilityState, actionNeeds, BOSS, heroAttackMod,
} from './combat.js';
import { SUPPLIES, supplyCount } from './gear.js';
import { foeIcon } from './art.js';
import { getItem } from './gear.js';

function esc(str) {
  return String(str ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function hpClass(u) {
  const r = u.maxHp ? u.hp / u.maxHp : 0;
  if (r <= 0.25) return 'crit';
  if (r <= 0.5) return 'low';
  return '';
}

function pills(u) {
  const out = [];
  for (const [name, turns] of Object.entries(u.st || {})) {
    const info = STATUS_INFO[name];
    if (!info) continue;
    const showTurns = name !== 'guarded' && name !== 'covering' ? ` ${turns}` : '';
    out.push(`<span class="spill ${info.tone}" title="${esc(info.label + ': ' + info.text)}">${info.short}${showTurns}</span>`);
  }
  return out.join('');
}

function hpBar(u, tick) {
  const pct = u.maxHp ? Math.max(0, Math.min(100, (u.hp / u.maxHp) * 100)) : 0;
  return `<div class="hp-bar ${hpClass(u)} ${tick ? 'ticked' : ''}"><span style="width:${pct}%"></span>${tick ? `<i class="tick" style="left:${tick}%"></i>` : ''}</div>`;
}

function foeCard(c, u, pick) {
  const pickable = pick === 'foe' && !u.down;
  const attrs = pickable ? `data-pick="${u.id}"` : 'disabled';
  if (u.boss) {
    return `<button class="foe-card boss-card ${u.down ? 'down' : ''} ${pickable ? 'pickable' : ''}" ${attrs} type="button">
      <div class="foe-art">${foeIcon(u.kind, 62)}</div>
      <div class="foe-body">
        <div class="foe-name">${esc(u.name)}</div>
        <div class="foe-sub">Knight-Marshal · Phase ${u.phase} of 2</div>
        ${hpBar(u, u.phase === 1 ? Math.round((u.phaseAt / u.maxHp) * 100) : 0)}
        <div class="foe-meta">HP ${u.hp}/${u.maxHp} · AC ${u.ac + (u.st.guarded ? 3 : 0)}${u.st.guarded ? ' (guarding)' : ''}</div>
        <div class="pills">${pills(u)}</div>
      </div>
    </button>`;
  }
  return `<button class="foe-card ${u.down ? 'down' : ''} ${pickable ? 'pickable' : ''}" ${attrs} type="button">
    <div class="foe-art">${foeIcon(u.kind, 36)}</div>
    <div class="foe-body">
      <div class="foe-name">${esc(u.short)}</div>
      ${hpBar(u)}
      <div class="foe-meta">HP ${u.hp}/${u.maxHp} · AC ${u.ac + (u.st.guarded ? 3 : 0) - (u.st.stunned ? 2 : 0)}</div>
      <div class="pills">${pills(u)}</div>
    </div>
  </button>`;
}

function partyCard(c, u, pick) {
  const pickable = pick === 'ally' && !u.down;
  const you = u.side === 'hero';
  return `<button class="pcard ${you ? 'you' : ''} ${u.down ? 'down' : ''} ${pickable ? 'pickable' : ''}" ${pickable ? `data-pick="${u.id}"` : 'disabled'} type="button">
    <div class="pname">${esc(u.short)}${you ? ' <em>you</em>' : ''}</div>
    ${hpBar(u)}
    <div class="pmeta">${u.hp}/${u.maxHp} HP · AC ${u.ac + (u.st.guarded ? 3 : 0)}</div>
    <div class="pills">${pills(u)}</div>
  </button>`;
}

function initBar(c) {
  const order = c.order.map((id) => getUnit(c, id));
  const cur = c.order[c.turn];
  return `<div class="init-bar" aria-label="Initiative order">
    <span class="init-r">R${c.round}</span>
    <div class="init-chips">${order.map((u) => `<span class="ichip ${u.side} ${u.id === cur && !c.over ? 'now' : ''} ${u.down ? 'down' : ''}" title="${esc(u.name)}"><b>${u.initRoll}</b>${esc((u.short || '').split(' ').slice(0, 2).join(' ').slice(0, 13))}</span>`).join('')}</div>
  </div>`;
}

function rollChip(r) {
  if (!r) return '';
  const sign = r.mod >= 0 ? '+' : '';
  const label = r.kind === 'save' ? `DC ${r.vs}` : `AC ${r.vs}`;
  const adv = r.adv && r.other != null ? ` <i>(also ${r.other})</i>` : '';
  const verdict = r.kind === 'save' ? (r.hit ? 'FAIL' : 'HOLD') : r.crit ? 'CRIT' : r.hit ? 'HIT' : 'MISS';
  const cls = r.kind === 'save' ? (r.hit ? 'hit' : 'miss') : r.crit ? 'crit' : r.hit ? 'hit' : 'miss';
  return `<span class="dchip ${cls}"><span class="d20mini">d20</span><b>${r.die}</b> ${sign}${r.mod} = <b>${r.total}</b> vs ${label}${adv} <em>${verdict}</em></span>`;
}

function dmgChip(d) {
  if (!d) return '';
  return `<span class="dchip dmg">${esc(d.expr)}${d.bonus ? (d.bonus > 0 ? '+' : '') + d.bonus : ''} (${d.parts.join('+')}) = <b>${d.total}</b></span>`;
}

function logEntry(e) {
  if (e.k === 'round') return `<div class="clog-round">${esc(e.text)}</div>`;
  if (e.k === 'bark') return `<div class="clog-bark"><strong>${esc(e.who || '')}</strong> ${esc(e.text)}</div>`;
  if (e.k === 'phase') return `<div class="clog-phase">${esc(e.text)}</div>`;
  const side = e.side ? ` ${e.side}` : '';
  const tone = e.tone ? ` ${e.tone}` : '';
  const chips = (e.roll ? rollChip(e.roll) : '') + (e.dmg ? dmgChip(e.dmg) : '');
  return `<div class="clog-line ${e.k}${side}${tone}"><span>${esc(e.text)}</span>${chips ? `<div class="chips">${chips}</div>` : ''}</div>`;
}

function dock(state, ui) {
  const c = state.combat;
  const hero = getUnit(c, 'hero');
  if (c.over) {
    const win = c.over === 'win';
    return `<div class="dock cdock result ${win ? 'win' : 'lose'}">
      <div class="result-title">${win ? 'Victory!' : 'You are knocked out…'}</div>
      <p class="result-sub">${win ? 'The room is yours. Catch your breath and see what they left behind.' : 'No permadeath here. You will wake at the Flagon, a little poorer and a lot sorer.'}</p>
      <button class="choice primary" data-cmd="continue" type="button">${win ? 'Collect the spoils' : 'Wake up at the Flagon'}</button>
    </div>`;
  }
  const mode = ui.mode;
  if (mode === 'pick') {
    const need = ui.pending ? actionNeeds(state, ui.pending) : 'foe';
    return `<div class="dock cdock">
      <div class="cprompt"><strong>${need === 'ally' ? 'Choose who gets it' : 'Choose a target'}</strong><span>${esc(ui.pendingLabel || '')} — tap ${need === 'ally' ? 'a party card' : 'a foe'}</span></div>
      <button class="cmd back" data-cmd="cancel" type="button">Cancel</button>
    </div>`;
  }
  if (mode === 'ability') {
    const abs = heroAbilities(state.player);
    return `<div class="dock cdock">
      <div class="cprompt"><strong>Class abilities</strong><span>${esc(state.player.className)}</span></div>
      <div class="cmd-list">${abs.map((ab) => {
        const st = abilityState(hero, ab);
        return `<button class="cmd row" data-ability="${ab.id}" ${st.ready ? '' : 'disabled'} type="button"><b>${esc(ab.name)}</b><small>${esc(ab.text)}</small><em>${st.ready ? 'ready' : esc(st.note)}</em></button>`;
      }).join('')}</div>
      <button class="cmd back" data-cmd="cancel" type="button">Back</button>
    </div>`;
  }
  if (mode === 'item') {
    const have = Object.values(SUPPLIES).filter((s) => supplyCount(state.player, s.id) > 0);
    return `<div class="dock cdock">
      <div class="cprompt"><strong>Use an item</strong><span>${have.length ? 'Supplies from your pack' : 'Your pack is bare'}</span></div>
      <div class="cmd-list">${have.map((s) => `<button class="cmd row" data-supply="${s.id}" type="button"><b>${esc(s.name)}</b><small>${esc(s.text)}</small><em>×${supplyCount(state.player, s.id)}</em></button>`).join('') || '<p class="hint">Buy supplies from Mags, or find them in the halls.</p>'}</div>
      <button class="cmd back" data-cmd="cancel" type="button">Back</button>
    </div>`;
  }
  if (mode === 'order') {
    const allies = c.units.filter((u) => u.side === 'ally' && !u.down);
    return `<div class="dock cdock">
      <div class="cprompt"><strong>Give an order</strong><span>Costs your turn. They may or may not listen.</span></div>
      <div class="cmd-list">${allies.map((a) => `<button class="cmd row" data-order-ally="${a.id}" type="button"><b>${esc(a.short)}</b><small>${esc(a.kind === 'mira' ? 'Cleric: heals the hurt' : a.kind === 'branik' ? 'Fighter: holds the line' : a.kind === 'rook' ? 'Sellsword: opportunist' : 'Rogue: sneaks and stings')}</small><em>HP ${a.hp}/${a.maxHp}</em></button>`).join('') || '<p class="hint">Nobody is left to give orders to.</p>'}</div>
      <button class="cmd back" data-cmd="cancel" type="button">Back</button>
    </div>`;
  }
  if (mode === 'order-type') {
    const ally = getUnit(c, ui.pending?.ally);
    return `<div class="dock cdock">
      <div class="cprompt"><strong>Order ${esc(ally?.short || '')}</strong><span>What should they do?</span></div>
      <div class="cmd-list">
        <button class="cmd row" data-order="strike" type="button"><b>Strike!</b><small>They hit a foe you choose, a little harder.</small></button>
        <button class="cmd row" data-order="cover" type="button"><b>Cover me</b><small>They take hits meant for you for 2 turns.</small></button>
        <button class="cmd row" data-order="mend" type="button"><b>Patch me up</b><small>${ally?.kind === 'mira' ? 'A prayer for your wounds.' : 'A hasty bandage.'}</small></button>
      </div>
      <button class="cmd back" data-cmd="cancel" type="button">Back</button>
    </div>`;
  }
  const pw = heroPower(state.player);
  const abs = heroAbilities(state.player);
  const readyAbs = abs.filter((a) => abilityState(hero, a).ready).length;
  const itemsLeft = Object.values(SUPPLIES).reduce((n, s) => n + supplyCount(state.player, s.id), 0);
  const allies = c.units.filter((u) => u.side === 'ally' && !u.down).length;
  const atk = heroAttackMod(state.player);
  return `<div class="dock cdock">
    <div class="turn-banner"><strong>Your turn</strong><span>Round ${c.round} · pick an action</span></div>
    <div class="cmd-grid">
      <button class="cmd" data-cmd="attack" type="button"><b>Attack</b><small>d20 ${atk >= 0 ? '+' : ''}${atk} · ${esc(state.player.damage)}${(hero.dmgBonus || 0) ? '+' + hero.dmgBonus : ''}</small></button>
      <button class="cmd" data-cmd="guard" type="button"><b>Guard</b><small>+3 armor, shake off fear</small></button>
      <button class="cmd" data-cmd="ability" type="button"><b>Ability</b><small>${readyAbs} of ${abs.length} ready</small></button>
      <button class="cmd" data-cmd="power" type="button" ${pw && !pw.used ? '' : 'disabled'}><b>${pw ? esc(pw.name) : 'Power'}</b><small>${pw?.used ? 'spent until you rest' : 'once per rest'}</small></button>
      <button class="cmd" data-cmd="item" type="button" ${itemsLeft ? '' : 'disabled'}><b>Item</b><small>${itemsLeft} in pack</small></button>
      <button class="cmd" data-cmd="order" type="button" ${allies ? '' : 'disabled'}><b>Order</b><small>${allies ? allies + (allies > 1 ? ' allies' : ' ally') : 'no allies'}</small></button>
    </div>
  </div>`;
}

/** The inner sections of the combat screen (initiative, foes, log, party, dock). */
export function renderCombatBody(state, ui) {
  const c = state.combat;
  const pickKind = ui.mode === 'pick' && ui.pending ? actionNeeds(state, ui.pending) : null;
  const foes = c.units.filter((u) => u.side === 'foe');
  const party = c.units.filter((u) => u.side !== 'foe');
  const bossFirst = [...foes].sort((a, b) => (b.boss ? 1 : 0) - (a.boss ? 1 : 0));
  const entries = c.log.slice(-18);
  return `
    ${initBar(c)}
    <div class="foes ${foes.length > 2 ? 'many' : ''}">${bossFirst.map((u) => foeCard(c, u, pickKind)).join('')}</div>
    <div class="clog" id="clog">${entries.map(logEntry).join('')}</div>
    <div class="cparty">${party.map((u) => partyCard(c, u, pickKind)).join('')}</div>
    ${dock(state, ui)}
  `;
}

/** Wire taps. handlers: { go(action), set(patch), cont() } */
export function bindCombat(root, state, ui, handlers) {
  const c = state.combat;
  const q = (sel) => root.querySelectorAll(sel);
  const log = root.querySelector('#clog');
  if (log) log.scrollTop = log.scrollHeight;
  const needTarget = (action, label) => {
    const need = actionNeeds(state, action);
    if (need === 'none') return handlers.go(action);
    if (need === 'foe') {
      const alive = living(c, 'foe');
      if (alive.length === 1) return handlers.go({ ...action, target: alive[0].id });
    }
    return handlers.set({ mode: 'pick', pending: action, pendingLabel: label });
  };
  q('[data-cmd]').forEach((b) => b.addEventListener('click', () => {
    const cmd = b.getAttribute('data-cmd');
    if (cmd === 'attack') return needTarget({ type: 'attack' }, 'Attack');
    if (cmd === 'guard') return handlers.go({ type: 'guard' });
    if (cmd === 'ability') return handlers.set({ mode: 'ability', pending: null });
    if (cmd === 'item') return handlers.set({ mode: 'item', pending: null });
    if (cmd === 'order') return handlers.set({ mode: 'order', pending: null });
    if (cmd === 'power') return needTarget({ type: 'power' }, heroPower(state.player)?.name || 'Power');
    if (cmd === 'cancel') return handlers.set({ mode: 'root', pending: null });
    if (cmd === 'continue') return handlers.cont();
    return null;
  }));
  q('[data-ability]').forEach((b) => b.addEventListener('click', () => {
    const id = b.getAttribute('data-ability');
    const ab = heroAbilities(state.player).find((a) => a.id === id);
    needTarget({ type: 'ability', id }, ab?.name || 'Ability');
  }));
  q('[data-supply]').forEach((b) => b.addEventListener('click', () => {
    const id = b.getAttribute('data-supply');
    needTarget({ type: 'item', id }, SUPPLIES[id]?.name || 'Item');
  }));
  q('[data-order-ally]').forEach((b) => b.addEventListener('click', () => {
    handlers.set({ mode: 'order-type', pending: { type: 'order', ally: b.getAttribute('data-order-ally') } });
  }));
  q('[data-order]').forEach((b) => b.addEventListener('click', () => {
    const order = b.getAttribute('data-order');
    const action = { type: 'order', ally: ui.pending.ally, order };
    if (order === 'strike') needTarget(action, 'Strike!');
    else handlers.go(action);
  }));
  q('[data-pick]').forEach((b) => b.addEventListener('click', () => {
    const target = b.getAttribute('data-pick');
    handlers.go({ ...ui.pending, target });
  }));
}

export { getItem };

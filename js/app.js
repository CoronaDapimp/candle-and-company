import {
  startCreate,
  updateDraft,
  toggleCompanion,
  setCreateStep,
  beginAdventureFromDraft,
  act,
  playAgain,
  loadSave,
  parseFreeText,
  armPower,
  MAX_PARTY,
  equipItem,
  unequipItem,
  buyItem,
  sellItem,
  buySupply,
  sellSupply,
  combatAction,
} from './engine.js';
import {
  SLOTS,
  RARITIES,
  SHOP,
  getItem,
  findInstance,
  isEquipped,
  previewDelta,
  statLines,
  sourceLabel,
  sellPrice,
  STARTING_GOLD,
  SUPPLIES,
  SHOP_SUPPLIES,
  supplyCount,
} from './gear.js';
import { renderCombatBody, bindCombat } from './combat-ui.js';
import { roomName } from './castle.js';
import { supplyIcon } from './art.js';
import { figureSvg, itemIcon, slotGhost } from './figure.js';
import { DEFAULT_NAME as FALLBACK_NAME } from './data.js';
import {
  RACES,
  CLASSES,
  COMPANIONS,
  formatBonusMap,
  getRace,
  getClass,
  getCompanion,
  powerApplies,
  SKILLS,
  buildPlayer,
} from './catalog.js';
import { createNarrator } from './narrator.js';

const app = document.getElementById('app');
const overlay = document.getElementById('dice-overlay');
const d20el = document.getElementById('d20');
const d20num = document.getElementById('d20-number');
const d20cap = document.getElementById('dice-caption');

const narrator = createNarrator('noop');
let state = null;
let menuOpen = false;
let busy = false;
// Gear / shop UI state (not saved; the gear itself is saved in state.player)
let gearOpen = false;
let shopOpen = false;
let shopTab = 'buy';
let picked = null; // { from: 'inv' | 'slot' | 'shop', uid?, slot?, itemId? }
let toast = '';
let lastStats = null;
let cui = { mode: 'root', pending: null, pendingLabel: '' };

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatStory(text) {
  return escapeHtml(text).replace(/\n/g, '<br>');
}

function hpClass(member) {
  const r = member.maxHp ? member.hp / member.maxHp : 0;
  if (r <= 0.3) return 'crit';
  if (r <= 0.5) return 'low';
  return '';
}

function renderTitle(saved) {
  const defaultName = saved?.player?.name || saved?.draft?.name || '';
  const canContinue =
    saved &&
    (saved.phase === 'play' || saved.phase === 'ended' || saved.phase === 'create' || saved.phase === 'castle');
  let continueLabel = 'Continue';
  if (saved?.phase === 'ended') continueLabel = 'See how it ended';
  if (saved?.phase === 'create') continueLabel = 'Continue your hero';
  if (saved?.phase === 'castle') continueLabel = saved.combat ? 'Back to the fight' : 'Back into the castle';
  app.innerHTML = `
    <section class="screen" id="title-screen">
      <div class="brand">
        <div class="candle" aria-hidden="true"><div class="candle-flame"></div><div class="candle-body"></div></div>
        <div class="brand-kicker">A tavern tale</div>
        <h1>Candle &amp; Company</h1>
        <p>Make a hero, pick a company, and walk into the Rusty Flagon. The dice — and a punchline — do the rest.</p>
      </div>
      <div class="stack">
        <div class="field">
          <label for="hero-name">Your name</label>
          <input id="hero-name" type="text" maxlength="24" placeholder="${escapeHtml(FALLBACK_NAME)}" value="${escapeHtml(defaultName)}" autocomplete="nickname">
        </div>
        <button class="btn btn-primary" id="btn-begin" type="button">Create your hero</button>
        ${canContinue ? `<button class="btn" id="btn-continue" type="button">${continueLabel}</button>` : ''}
      </div>
      <p class="hint">No account. No AI required. Race, class, and a party of up to three.</p>
    </section>
  `;
  const input = document.getElementById('hero-name');
  document.getElementById('btn-begin').addEventListener('click', () => start(input.value));
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') start(input.value);
  });
  const cont = document.getElementById('btn-continue');
  if (cont) {
    cont.addEventListener('click', () => {
      state = saved;
      render();
    });
  }
}

function stepBar(current, title) {
  const steps = [
    { id: 'race', label: 'People' },
    { id: 'class', label: 'Class' },
    { id: 'party', label: 'Company' },
    { id: 'sheet', label: 'Hero' },
  ];
  const idx = steps.findIndex((s) => s.id === current);
  return `
    <header class="create-top">
      <div class="brand-kicker">${escapeHtml(title)}</div>
      <div class="stepper" aria-label="Character creation steps">
        ${steps
          .map(
            (s, i) =>
              `<span class="step ${i === idx ? 'on' : ''} ${i < idx ? 'done' : ''}">${i + 1}</span>`
          )
          .join('<span class="step-line"></span>')}
      </div>
      <div class="step-label">${idx + 1} of 4 — ${escapeHtml(steps[idx].label)}</div>
    </header>
  `;
}

function renderRaceStep() {
  const draft = state.draft || {};
  const name = draft.name || '';
  const selected = draft.raceId;
  app.innerHTML = `
    <section class="screen create" id="create-race">
      ${stepBar('race', 'Character creation')}
      <div class="field">
        <label for="hero-name">Your name</label>
        <input id="hero-name" type="text" maxlength="24" placeholder="${escapeHtml(FALLBACK_NAME)}" value="${escapeHtml(name)}" autocomplete="nickname">
      </div>
      <p class="prompt">Which people are you from?</p>
      <div class="card-grid race-grid" id="race-grid">
        ${RACES.map((r) => raceCard(r, selected === r.id)).join('')}
      </div>
      <div class="create-dock">
        <button class="btn btn-ghost" id="btn-back" type="button">Title</button>
        <button class="btn btn-primary" id="btn-next" type="button" ${selected ? '' : 'disabled'}>Continue</button>
      </div>
    </section>
  `;
  const input = document.getElementById('hero-name');
  input.addEventListener('change', () => {
    state = updateDraft(state, { name: input.value });
  });
  input.addEventListener('blur', () => {
    state = updateDraft(state, { name: input.value });
  });
  document.querySelectorAll('[data-race]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state = updateDraft(state, { name: input.value, raceId: btn.getAttribute('data-race') });
      render();
      const el = document.querySelector(`[data-race="${btn.getAttribute('data-race')}"]`);
      el?.scrollIntoView({ block: 'nearest' });
    });
  });
  document.getElementById('btn-back').addEventListener('click', () => {
    state = updateDraft(state, { name: input.value });
    renderTitle(loadSave());
  });
  document.getElementById('btn-next').addEventListener('click', () => {
    if (!state.draft?.raceId) return;
    state = updateDraft(state, { name: input.value });
    state = setCreateStep(state, 'class');
    render();
  });
}

function raceCard(race, on) {
  return `
    <button class="race-card ${on ? 'selected' : ''}" data-race="${escapeHtml(race.id)}" type="button">
      <div class="card-head">
        <h3>${escapeHtml(race.name)}</h3>
        ${on ? '<span class="picked">Selected</span>' : ''}
      </div>
      <p class="blurb">${escapeHtml(race.blurb)}</p>
      <div class="stat-row">
        ${Object.entries(race.bonuses)
          .map(([k, v]) => `<span class="pill">${v > 0 ? '+' : ''}${v} ${escapeHtml(k)}</span>`)
          .join('')}
        ${race.hpBonus ? `<span class="pill">+${race.hpBonus} HP</span>` : ''}
      </div>
      ${race.traits.map((tr) => `<div class="trait-line"><strong>${escapeHtml(tr.name)}.</strong> ${escapeHtml(tr.text)}</div>`).join('')}
      <div class="power-block">
        <div class="power-kicker">Once per rest</div>
        <div class="power-name">${escapeHtml(race.power.name)}</div>
        <p>${escapeHtml(race.power.text)}</p>
      </div>
    </button>
  `;
}

function renderClassStep() {
  const draft = state.draft || {};
  const selected = draft.classId;
  const race = getRace(draft.raceId);
  app.innerHTML = `
    <section class="screen create" id="create-class">
      ${stepBar('class', 'Character creation')}
      <p class="prompt">How do you make your way, ${escapeHtml((draft.name || FALLBACK_NAME).trim() || FALLBACK_NAME)}${race ? `, of the ${escapeHtml(race.name)}` : ''}?</p>
      <div class="card-grid">
        ${CLASSES.map((c) => classCard(c, selected === c.id)).join('')}
      </div>
      <div class="create-dock">
        <button class="btn btn-ghost" id="btn-back" type="button">Back</button>
        <button class="btn btn-primary" id="btn-next" type="button" ${selected ? '' : 'disabled'}>Continue</button>
      </div>
    </section>
  `;
  document.querySelectorAll('[data-class]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state = updateDraft(state, { classId: btn.getAttribute('data-class') });
      render();
    });
  });
  document.getElementById('btn-back').addEventListener('click', () => {
    state = setCreateStep(state, 'race');
    render();
  });
  document.getElementById('btn-next').addEventListener('click', () => {
    if (!state.draft?.classId) return;
    state = setCreateStep(state, 'party');
    render();
  });
}

function classCard(cls, on) {
  return `
    <button class="class-card ${on ? 'selected' : ''}" data-class="${escapeHtml(cls.id)}" type="button">
      <h3>${escapeHtml(cls.name)}</h3>
      <div class="stat-row">
        <span class="pill">HP ${cls.hp}</span>
        <span class="pill">ATK +${cls.atk}</span>
        <span class="pill">AC ${cls.ac}</span>
        <span class="pill">${escapeHtml(cls.damage)}</span>
      </div>
      <div class="stat-row">
        ${Object.entries(cls.checkBonus)
          .map(([k, v]) => `<span class="pill">${v > 0 ? '+' : ''}${v} ${escapeHtml(k)}</span>`)
          .join('')}
      </div>
      <p class="blurb">${escapeHtml(cls.blurb)}</p>
    </button>
  `;
}

function renderPartyStep() {
  const picked = state.draft?.companionIds || [];
  app.innerHTML = `
    <section class="screen create" id="create-party">
      ${stepBar('party', 'Character creation')}
      <p class="prompt">Who walks in with you? Pick none, or up to three. You can still meet people along the way.</p>
      <p class="hint">${picked.length} of ${MAX_PARTY} chosen</p>
      <div class="card-grid">
        ${COMPANIONS.map((c) => companionCard(c, picked.includes(c.id), picked.length >= MAX_PARTY && !picked.includes(c.id))).join('')}
      </div>
      <div class="create-dock">
        <button class="btn btn-ghost" id="btn-back" type="button">Back</button>
        <button class="btn btn-primary" id="btn-next" type="button">${picked.length ? 'Continue' : 'Go alone'}</button>
      </div>
    </section>
  `;
  document.querySelectorAll('[data-companion]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (btn.disabled) return;
      state = toggleCompanion(state, btn.getAttribute('data-companion'));
      render();
    });
  });
  document.getElementById('btn-back').addEventListener('click', () => {
    state = setCreateStep(state, 'class');
    render();
  });
  document.getElementById('btn-next').addEventListener('click', () => {
    state = setCreateStep(state, 'sheet');
    render();
  });
}

function companionCard(c, on, locked) {
  return `
    <button class="npc-card ${on ? 'selected' : ''}" data-companion="${escapeHtml(c.id)}" type="button" ${locked ? 'disabled' : ''}>
      <div class="card-head">
        <h3>${escapeHtml(c.name)}</h3>
        ${on ? '<span class="picked">Coming</span>' : ''}
      </div>
      <div class="role">${escapeHtml(c.role)} · ${escapeHtml(c.className)}</div>
      <p class="blurb">${escapeHtml(c.blurb)}</p>
    </button>
  `;
}

function renderSheet() {
  const d = state.draft || {};
  const name = (d.name || '').trim() || FALLBACK_NAME;
  const race = getRace(d.raceId);
  const cls = getClass(d.classId);
  if (!race || !cls) {
    state = setCreateStep(state, 'race');
    render();
    return;
  }
  // Preview the real hero (race + class + starting gear) without committing play state
  const preview = buildPlayer(name, race.id, cls.id);
  const previewBonus = preview.checkBonus;
  const hp = preview.maxHp;
  const kit = (preview.inventory || []).map((i) => getItem(i.id)).filter(Boolean);
  const party = (d.companionIds || []).map(getCompanion).filter(Boolean);
  app.innerHTML = `
    <section class="screen create" id="create-sheet">
      ${stepBar('sheet', 'Your hero')}
      <article class="hero-sheet" id="hero-sheet">
        <div class="sheet-kicker">Character sheet</div>
        <h2>${escapeHtml(name)}</h2>
        <p class="sheet-line">${escapeHtml(race.name)} ${escapeHtml(cls.name)}</p>
        <p class="blurb">${escapeHtml(race.blurb)}</p>
        <div class="stat-row">
          <span class="pill">HP ${hp}</span>
          <span class="pill">ATK +${preview.atk}</span>
          <span class="pill">AC ${preview.ac}</span>
          <span class="pill">${escapeHtml(preview.damage)}</span>
        </div>
        <div class="sheet-doll">${figureSvg(preview, race)}</div>
        <h4>Skills</h4>
        <div class="stat-row">
          ${SKILLS.map((s) => `<span class="pill">${previewBonus[s] ? '+' + previewBonus[s] : '+0'} ${s}</span>`).join('')}
        </div>
        <h4>Trait</h4>
        ${race.traits.map((t) => `<p class="trait-line"><strong>${escapeHtml(t.name)}.</strong> ${escapeHtml(t.text)}</p>`).join('')}
        <h4>Power <span class="power-kicker">once per rest</span></h4>
        <div class="power-block">
          <div class="power-name">${escapeHtml(race.power.name)}</div>
          <p>${escapeHtml(race.power.text)}</p>
        </div>
        <h4>Starting gear · ${STARTING_GOLD[cls.id] ?? 20} gold</h4>
        <div class="kit-row">${kit.map((it) => `<span class="kit" style="--rar:${rarityOf(it).color}">${itemIcon(it, 26)}${escapeHtml(it.name)}</span>`).join('')}</div>
        <h4>Company</h4>
        <p class="blurb">${party.length ? party.map((c) => `${c.name} (${c.role})`).join(' · ') : 'You are walking in alone. For now.'}</p>
      </article>
      <div class="create-dock">
        <button class="btn btn-ghost" id="btn-back" type="button">Back</button>
        <button class="btn btn-primary" id="btn-next" type="button">Walk into the Flagon</button>
      </div>
    </section>
  `;
  document.getElementById('btn-back').addEventListener('click', () => {
    state = setCreateStep(state, 'party');
    render();
  });
  document.getElementById('btn-next').addEventListener('click', startAdventure);
}

function memberCard(member, isHero) {
  const ratio = member.maxHp ? Math.max(0, Math.min(100, (member.hp / member.maxHp) * 100)) : 0;
  const klass = hpClass(member);
  const down = member.hp <= 0 ? ' down' : '';
  const sub = isHero
    ? `${member.raceName || ''} ${member.className || 'You'}`.trim()
    : member.className || member.role || 'Companion';
  if (isHero) {
    return `
    <button class="member hero-card${down}" id="hero-card" type="button" aria-label="Open character and gear">
      <div class="name">${escapeHtml(member.name)} <span class="gear-hint">Gear ›</span></div>
      <div class="klass">${escapeHtml(sub)}</div>
      <div class="hp-bar ${klass}"><span style="width:${ratio}%"></span></div>
      <div class="hp-label">HP ${member.hp}/${member.maxHp} · ${state?.gold ?? 0} gold</div>
    </button>`;
  }
  return `
    <div class="member${down}">
      <div class="name">${escapeHtml(member.name)}</div>
      <div class="klass">${escapeHtml(sub)}</div>
      <div class="hp-bar ${klass}"><span style="width:${ratio}%"></span></div>
      <div class="hp-label">HP ${member.hp}/${member.maxHp}</div>
    </div>
  `;
}

function logHtml(entry) {
  if (entry.type === 'story') {
    return `<div class="bubble story">${formatStory(entry.text)}</div>`;
  }
  if (entry.type === 'you') {
    return `<div class="bubble you">${escapeHtml(entry.text)}</div>`;
  }
  if (entry.type === 'companion') {
    return `<div class="bubble companion"><div class="who">${escapeHtml(entry.who)}</div>${formatStory(entry.text)}</div>`;
  }
  if (entry.type === 'roll') {
    const klass = entry.klass === 'ok' ? 'ok' : entry.klass === 'fail' ? 'fail' : '';
    return `<div class="roll-chip"><strong>Roll</strong> <span class="${klass}">${escapeHtml(entry.text)}</span></div>`;
  }
  if (entry.type === 'system') {
    return `<div class="bubble system">${escapeHtml(entry.text)}</div>`;
  }
  if (entry.type === 'loot') {
    const r = RARITIES[entry.rarity] || RARITIES.common;
    const inst = entry.uid && state?.player ? findInstance(state.player, entry.uid) : null;
    const item = inst ? getItem(inst.id) : null;
    return `<button class="loot-chip" data-loot="${escapeHtml(entry.uid || '')}" type="button" style="--rar:${r.color}">
      ${item ? itemIcon(item, 34) : ''}
      <span><strong>${escapeHtml(entry.text)}</strong><small>${escapeHtml(entry.sub || '')}</small></span>
      <em>View</em></button>`;
  }
  if (entry.type === 'gold') {
    return `<div class="gold-chip-log"><span class="coin"></span>${escapeHtml(entry.text)}</div>`;
  }
  return '';
}

function renderMenu() {
  if (!menuOpen) return '';
  const hero = state.player
    ? `${state.player.name}, ${state.player.raceName} ${state.player.className}`
    : 'Your hero';
  return `
    <div class="modal-back" id="menu-back">
      <div class="sheet" role="dialog" aria-label="Menu">
        <h2>Menu</h2>
        <p>${escapeHtml(hero)}. Your game is saved in this browser after every step. Loyalty stays hidden — listen to what people say.</p>
        <div class="stack" style="margin-top:14px">
          <button class="btn btn-primary" id="btn-menu-gear" type="button">Character &amp; gear</button>
          <button class="btn" id="btn-menu-shop" type="button">${escapeHtml(SHOP.title)}</button>
          <button class="btn" id="btn-title" type="button">Back to title</button>
          <button class="btn btn-ghost" id="btn-close-menu" type="button">Close</button>
        </div>
      </div>
    </div>
  `;
}

function usefulPower(state) {
  const p = state.player;
  if (!p?.power || p.power.used) return null;
  const ids = (state.choices || []).map((c) => c.id);
  if (ids.some((id) => powerApplies(p, id))) return p.power;
  return null;
}

function sceneSubtitle() {
  if (state.run) {
    const room = state.run.rooms[state.run.idx];
    return `Room ${state.run.idx + 1}/${state.run.rooms.length}${room ? ' · ' + roomName(room) : ''}`;
  }
  if (state.sceneId === 'castle-clear') return 'Blackmere Castle · cleared';
  if (state.sceneId === 'flagon-wake' || state.sceneId === 'castle-retreat') return 'The Rusty Flagon';
  if (state.sceneId === 'lane' || state.sceneId === 'lane-done') return 'The castle lane';
  return 'The Rusty Flagon';
}

const PIP_LETTER = { combat: 'F', trap: 'T', treasure: '$', event: '?', set: '★', rest: 'R', boss: 'B' };

function renderRunMap() {
  const run = state.run;
  if (!run) return '';
  return `<div class="runmap" aria-label="Rooms in this run">${run.rooms.map((r, i) => {
    const seen = (run.visited || []).includes(i) || i === run.rooms.length - 1;
    const cls = i === run.idx ? 'now' : (run.visited || []).includes(i) && (i < run.idx || run.stage === 'between') ? 'done' : '';
    const kind = r.type;
    return `<span class="pip ${cls} ${seen ? kind : 'unknown'}" title="${seen ? escapeHtml(roomName(r)) : 'Unexplored'}">${seen ? PIP_LETTER[kind] : '·'}</span>`;
  }).join('<i class="pip-line"></i>')}</div>`;
}

function renderPlay() {
  const inCastle = state.phase === 'castle';
  const ended = state.phase === 'ended' || inCastle;
  const inCombat = Boolean(state.combat);
  const choices = state.choices || [];
  const party = [state.player, ...(state.party || [])].filter(Boolean);
  const power = usefulPower(state);
  const normalBody = `
      <div class="party-strip" aria-label="The party">
        ${party.map((m, i) => memberCard(m, i === 0)).join('')}
      </div>
      <div class="feed" id="feed">
        ${(state.log || []).map(logHtml).join('')}
      </div>
      <div class="dock">
        ${
          power
            ? `<button class="power-toggle ${state.powerArmed ? 'on' : ''}" id="btn-power" type="button">${
                state.powerArmed ? 'Using' : 'Use'
              } ${escapeHtml(power.name)}</button>`
            : ''
        }
        <div class="choices">
          ${choices.map((c) => `<button class="choice" data-act="${escapeHtml(c.id)}" type="button">${escapeHtml(c.label)}</button>`).join('')}
        </div>
        ${ended ? '' : `
        <form class="free" id="free-form">
          <input id="free-text" type="text" maxlength="80" placeholder="Or type a short action…" autocomplete="off">
          <button type="submit">Say</button>
        </form>`}
      </div>`;
  app.innerHTML = `
    <section class="play ${inCombat ? 'combat' : ''}">
      <header class="topbar">
        <div>
          <div class="title">Candle &amp; Company</div>
          <div class="sub">${escapeHtml(sceneSubtitle())}</div>
        </div>
        <div class="top-actions">
          <button class="icon-btn gear-btn" id="btn-gear" type="button" aria-label="Character and gear" ${inCombat ? 'disabled' : ''}>${state.flags?.newGear && !inCombat ? '<span class="dot"></span>' : ''}Gear</button>
          <button class="icon-btn" id="btn-menu" type="button">Menu</button>
        </div>
        ${renderRunMap()}
      </header>
      ${inCombat ? renderCombatBody(state, cui) : normalBody}
    </section>
    ${renderMenu()}
    ${renderGear()}
    ${renderShop()}
    ${renderToast()}
  `;
  const feed = document.getElementById('feed');
  if (feed) feed.scrollTop = feed.scrollHeight;
  if (inCombat) bindCombat(app, state, cui, { go: doCombat, set: setCui, cont: () => onChoice('c-after') });
  bindGearAndShop();
  document.getElementById('btn-menu').addEventListener('click', () => {
    menuOpen = true;
    renderPlay();
  });
  document.getElementById('btn-gear').addEventListener('click', () => { if (!state.combat) openGear(); });
  document.getElementById('hero-card')?.addEventListener('click', () => { if (!state.combat) openGear(); });
  document.querySelectorAll('[data-loot]').forEach((b) => {
    b.addEventListener('click', () => {
      const uid = b.getAttribute('data-loot');
      if (!uid || !findInstance(state.player, uid)) return;
      gearOpen = true;
      picked = isEquipped(state.player, uid) ? { from: 'slot', slot: getItem(findInstance(state.player, uid).id).slot } : { from: 'inv', uid };
      clearNewGear();
      renderPlay();
    });
  });
  const pbtn = document.getElementById('btn-power');
  if (pbtn) {
    pbtn.addEventListener('click', () => {
      state = armPower(state, !state.powerArmed);
      renderPlay();
    });
  }
  document.querySelectorAll('[data-act]').forEach((btn) => {
    btn.addEventListener('click', () => onChoice(btn.getAttribute('data-act')));
  });
  const form = document.getElementById('free-form');
  if (form) {
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const text = document.getElementById('free-text').value;
      const id = parseFreeText(text, state.choices);
      if (id) {
        onChoice(id);
      } else {
        state = {
          ...state,
          log: [
            ...(state.log || []),
            {
              type: 'system',
              text: "You're not sure how to do that. Try a button, or a shorter action like \"help him,\" \"tell the truth,\" or \"fight.\"",
            },
          ],
        };
        renderPlay();
      }
    });
  }
  if (menuOpen) {
    document.getElementById('btn-close-menu').addEventListener('click', () => {
      menuOpen = false;
      renderPlay();
    });
    document.getElementById('btn-title').addEventListener('click', () => {
      menuOpen = false;
      renderTitle(loadSave());
    });
    document.getElementById('btn-menu-gear').addEventListener('click', () => {
      menuOpen = false;
      openGear();
    });
    document.getElementById('btn-menu-shop').addEventListener('click', () => {
      menuOpen = false;
      openShop();
    });
    document.getElementById('menu-back').addEventListener('click', (e) => {
      if (e.target.id === 'menu-back') {
        menuOpen = false;
        renderPlay();
      }
    });
  }
}


// ---------- Character & gear window, item details, and the peddler ----------

function clearNewGear() {
  if (state?.flags?.newGear) state = { ...state, flags: { ...state.flags, newGear: false } };
}

function openGear() {
  gearOpen = true;
  picked = null;
  clearNewGear();
  renderPlay();
}

function openShop() {
  shopOpen = true;
  shopTab = 'buy';
  picked = null;
  renderPlay();
}

function showToast(msg) {
  toast = msg;
  renderPlay();
  setTimeout(() => {
    if (toast === msg) {
      toast = '';
      document.getElementById('toast')?.remove();
    }
  }, 1800);
}

function renderToast() {
  return toast ? `<div class="toast" id="toast" role="status">${escapeHtml(toast)}</div>` : '';
}

function rarityOf(item) {
  return RARITIES[item?.rarity] || RARITIES.common;
}

function slotLabel(id) {
  return SLOTS.find((s) => s.id === id)?.label || id;
}

function slotTile(slotId) {
  const uid = state.player.equipment?.[slotId];
  const inst = uid ? findInstance(state.player, uid) : null;
  const item = inst ? getItem(inst.id) : null;
  const on = picked?.from === 'slot' && picked.slot === slotId;
  if (!item) {
    return `<button class="slot empty ${on ? 'on' : ''}" data-slot="${slotId}" type="button" aria-label="${slotLabel(slotId)}: empty">
      ${slotGhost(slotId)}<span class="slot-label">${slotLabel(slotId)}</span></button>`;
  }
  return `<button class="slot filled ${on ? 'on' : ''}" data-slot="${slotId}" type="button" style="--rar:${rarityOf(item).color}" aria-label="${slotLabel(slotId)}: ${escapeHtml(item.name)}">
    ${itemIcon(item, 34)}<span class="slot-label">${slotLabel(slotId)}</span></button>`;
}

function currentStats() {
  const p = state.player;
  return { hp: p.maxHp, atk: p.atk, ac: p.ac, damage: p.damage, ...Object.fromEntries(SKILLS.map((s) => [s, p.checkBonus?.[s] || 0])) };
}

function statPill(key, label, value, prev) {
  let cls = '';
  if (prev && prev[key] !== undefined && prev[key] !== value) {
    cls = typeof value === 'number' && value < prev[key] ? 'bump down' : 'bump up';
  }
  return `<div class="stat ${cls}"><span>${label}</span><strong>${escapeHtml(String(value))}</strong></div>`;
}

function renderGear() {
  if (!gearOpen || !state?.player) return '';
  const p = state.player;
  const race = getRace(p.raceId);
  const stats = currentStats();
  const prev = lastStats;
  lastStats = stats;
  const pack = (p.inventory || []).filter((i) => !isEquipped(p, i.uid));
  const cells = Math.max(10, Math.ceil((pack.length + 1) / 5) * 5);
  const leftSlots = ['head', 'cloak', 'chest', 'hands', 'feet'];
  const rightSlots = ['amulet', 'ring', 'main', 'off'];
  const gearSkill = (s) => (p.gearBonus?.[s] ? `<em>${p.gearBonus[s] > 0 ? '+' : ''}${p.gearBonus[s]} gear</em>` : '');
  return `
    <div class="gear-back" id="gear-back" role="dialog" aria-label="Character and gear">
      <div class="gear-sheet">
        <header class="gear-head">
          <div>
            <div class="brand-kicker">Character &amp; gear</div>
            <h2>${escapeHtml(p.name)}</h2>
            <div class="gear-sub">${escapeHtml(p.raceName)} ${escapeHtml(p.className)}</div>
          </div>
          <div class="gear-head-right">
            <div class="gold-pill"><span class="coin"></span>${state.gold ?? 0}</div>
            <button class="close-x" id="gear-close" type="button" aria-label="Close">✕</button>
          </div>
        </header>
        <div class="paperdoll">
          <div class="slot-col">${leftSlots.map(slotTile).join('')}</div>
          <div class="doll">${figureSvg(p, race)}
            <div class="doll-power">${escapeHtml(p.power?.name || '')}${p.power?.used ? ' · spent' : ' · ready'}</div>
          </div>
          <div class="slot-col right">${rightSlots.map(slotTile).join('')}</div>
        </div>
        <div class="gear-stats">
          ${statPill('hp', 'HP', stats.hp, prev)}
          ${statPill('atk', 'ATK', `+${stats.atk}`, prev && { atk: `+${prev.atk}` })}
          ${statPill('ac', 'AC', stats.ac, prev)}
          ${statPill('damage', 'DMG', stats.damage, prev)}
        </div>
        <div class="skill-row">
          ${SKILLS.map((s) => {
            const changed = prev && prev[s] !== stats[s];
            return `<div class="skill ${changed ? (stats[s] < prev[s] ? 'bump down' : 'bump up') : ''}"><span>${s}</span><strong>${stats[s] >= 0 ? '+' : ''}${stats[s]}</strong>${gearSkill(s)}</div>`;
          }).join('')}
        </div>
        <div class="inv-head">
          <div><strong>Pack</strong> <span>${pack.length} item${pack.length === 1 ? '' : 's'} · tap to inspect</span></div>
          <button class="mini-btn" id="gear-to-shop" type="button">Peddler</button>
        </div>
        <div class="inv-grid">
          ${pack.map((inst) => {
            const item = getItem(inst.id);
            const on = picked?.from === 'inv' && picked.uid === inst.uid;
            return `<button class="inv-cell ${on ? 'on' : ''}" data-inv="${escapeHtml(inst.uid)}" type="button" style="--rar:${rarityOf(item).color}" aria-label="${escapeHtml(item.name)}">${itemIcon(item, 36)}</button>`;
          }).join('')}
          ${Array.from({ length: cells - pack.length }, () => '<div class="inv-cell blank"></div>').join('')}
        </div>
        <div class="sup-row" aria-label="Supplies">
          <strong>Supplies</strong>
          ${Object.values(SUPPLIES).filter((s) => supplyCount(p, s.id) > 0).map((s) => `<span class="sup-chip" title="${escapeHtml(s.text)}">${supplyIcon(s.icon, 22)}${escapeHtml(s.name)} <b>×${supplyCount(p, s.id)}</b></span>`).join('') || '<span class="hint">None. Mags sells some.</span>'}
        </div>
        <div class="legend">${Object.values(RARITIES).map((r) => `<span style="--rar:${r.color}">${r.label}</span>`).join('')}</div>
      </div>
      ${!shopOpen ? renderItemPop() : ''}
    </div>`;
}

function deltaLine(delta) {
  if (!delta) return '';
  const bits = [];
  if (delta.hp) bits.push(`${delta.hp > 0 ? '+' : ''}${delta.hp} HP`);
  if (delta.atk) bits.push(`${delta.atk > 0 ? '+' : ''}${delta.atk} ATK`);
  if (delta.ac) bits.push(`${delta.ac > 0 ? '+' : ''}${delta.ac} AC`);
  if (delta.damageFrom !== delta.damageTo) bits.push(`DMG ${delta.damageFrom} → ${delta.damageTo}`);
  for (const [k, v] of Object.entries(delta.skills || {})) bits.push(`${v > 0 ? '+' : ''}${v} ${k}`);
  if (!bits.length) return '<span class="delta same">No change to your numbers.</span>';
  return bits
    .map((b) => `<span class="delta ${/^-|→/.test(b) && !/^\+/.test(b) ? (b.startsWith('-') ? 'down' : 'swap') : 'up'}">${escapeHtml(b)}</span>`)
    .join('');
}

/** Detail card for the picked item: equip / unequip in the gear window, buy / sell in the shop. */
function renderItemPop() {
  if (!picked || !state?.player) return '';
  const p = state.player;
  let item = null;
  let inst = null;
  if (picked.from === 'slot') {
    const uid = p.equipment?.[picked.slot];
    inst = uid ? findInstance(p, uid) : null;
    item = inst ? getItem(inst.id) : null;
    if (!item) {
      const options = (p.inventory || []).filter((i) => !isEquipped(p, i.uid) && getItem(i.id)?.slot === picked.slot);
      return `<div class="item-pop" id="item-pop">
        <div class="pop-title">${slotLabel(picked.slot)} — empty</div>
        <p class="pop-blurb">${options.length ? 'Tap something from your pack to wear it here:' : 'Nothing in your pack fits here yet. Find it, earn it, or buy it.'}</p>
        ${options.length ? `<div class="pop-options">${options.map((o) => `<button class="inv-cell" data-inv="${escapeHtml(o.uid)}" type="button" style="--rar:${rarityOf(getItem(o.id)).color}">${itemIcon(getItem(o.id), 36)}</button>`).join('')}</div>` : ''}
        <div class="pop-actions"><button class="btn btn-ghost" id="pop-close" type="button">Close</button>${!options.length ? '<button class="btn" id="pop-shop" type="button">Visit the peddler</button>' : ''}</div>
      </div>`;
    }
  } else if (picked.from === 'inv') {
    inst = findInstance(p, picked.uid);
    item = inst ? getItem(inst.id) : null;
  } else if (picked.from === 'shop') {
    item = getItem(picked.itemId);
  }
  if (!item) return '';
  const r = rarityOf(item);
  const equipped = inst ? isEquipped(p, inst.uid) : false;
  let delta = null;
  if (inst) {
    delta = previewDelta(p, inst.uid);
  } else {
    // Shop preview: compare against what is in that slot now.
    const fake = { ...p, inventory: [...(p.inventory || []), { uid: '__preview', id: item.id, source: {} }] };
    delta = previewDelta(fake, '__preview');
  }
  const current = !equipped && p.equipment?.[item.slot] ? getItem(findInstance(p, p.equipment[item.slot])?.id) : null;
  let actions = '';
  if (picked.from === 'shop') {
    const afford = (state.gold || 0) >= item.price;
    actions = `<button class="btn btn-ghost" id="pop-close" type="button">Close</button>
      <button class="btn btn-primary" id="pop-buy" type="button" ${afford ? '' : 'disabled'}>${afford ? `Buy · ${item.price} gold` : `Need ${item.price} gold`}</button>`;
  } else if (shopOpen && inst) {
    actions = `<button class="btn btn-ghost" id="pop-close" type="button">Close</button>
      <button class="btn btn-primary" id="pop-sell" type="button" ${equipped ? 'disabled' : ''}>${equipped ? 'Unequip to sell' : `Sell · ${sellPrice(item)} gold`}</button>`;
  } else {
    actions = `<button class="btn btn-ghost" id="pop-close" type="button">Close</button>
      ${equipped
        ? '<button class="btn" id="pop-unequip" type="button">Unequip</button>'
        : `<button class="btn btn-primary" id="pop-equip" type="button">${current ? 'Swap in' : 'Equip'}</button>`}`;
  }
  return `<div class="item-pop" id="item-pop" style="--rar:${r.color}">
    <div class="pop-top">
      <div class="pop-icon">${itemIcon(item, 52)}</div>
      <div>
        <div class="pop-title" style="color:${r.color}">${escapeHtml(item.name)}</div>
        <div class="pop-meta">${r.label} · ${slotLabel(item.slot)}${equipped ? ' · <b>Equipped</b>' : ''}</div>
      </div>
    </div>
    <div class="stat-row">${statLines(item).map((s) => `<span class="pill">${escapeHtml(s)}</span>`).join('')}</div>
    <p class="pop-blurb">${escapeHtml(item.blurb)}</p>
    <div class="pop-delta"><span class="delta-label">${equipped ? 'If removed:' : current ? `Instead of ${escapeHtml(current.name)}:` : 'If equipped:'}</span>${deltaLine(delta)}</div>
    ${inst ? `<div class="pop-source">${escapeHtml(sourceLabel(inst.source))}</div>` : `<div class="pop-source">Sold by ${escapeHtml(SHOP.name)} · resells for ${sellPrice(item)} gold</div>`}
    <div class="pop-actions">${actions}</div>
  </div>`;
}

function renderShop() {
  if (!shopOpen || !state?.player) return '';
  const p = state.player;
  const stock = SHOP.stock.map(getItem).filter(Boolean);
  const pack = p.inventory || [];
  const list =
    shopTab === 'buy'
      ? stock
          .map((item) => {
            const afford = (state.gold || 0) >= item.price;
            const r = rarityOf(item);
            return `<div class="shop-row" style="--rar:${r.color}">
              <button class="shop-info" data-shop-item="${item.id}" type="button">
                <span class="shop-icon">${itemIcon(item, 38)}</span>
                <span class="shop-text"><strong style="color:${r.color}">${escapeHtml(item.name)}</strong><small>${r.label} · ${slotLabel(item.slot)} · ${escapeHtml(statLines(item).join(', '))}</small></span>
              </button>
              <button class="price-btn" data-buy="${item.id}" type="button" ${afford ? '' : 'disabled'}><span class="coin"></span>${item.price}</button>
            </div>`;
          })
          .join('')
      : pack.length
        ? pack
            .map((inst) => {
              const item = getItem(inst.id);
              const r = rarityOf(item);
              const eq = isEquipped(p, inst.uid);
              return `<div class="shop-row ${eq ? 'is-eq' : ''}" style="--rar:${r.color}">
                <button class="shop-info" data-sell-item="${escapeHtml(inst.uid)}" type="button">
                  <span class="shop-icon">${itemIcon(item, 38)}</span>
                  <span class="shop-text"><strong style="color:${r.color}">${escapeHtml(item.name)}</strong><small>${eq ? 'Equipped — unequip to sell' : escapeHtml(sourceLabel(inst.source))}</small></span>
                </button>
                <button class="price-btn sell" data-sell="${escapeHtml(inst.uid)}" type="button" ${eq ? 'disabled' : ''}>+${sellPrice(item)}</button>
              </div>`;
            })
            .join('')
        : '<p class="hint">Your pack is empty. Mags looks personally wounded.</p>';
  const supBuy = SHOP_SUPPLIES.map((id) => {
    const def = SUPPLIES[id];
    const afford = (state.gold || 0) >= def.price;
    return `<div class="shop-row sup" style="--rar:#c9bfa8">
      <div class="shop-info"><span class="shop-icon">${supplyIcon(def.icon, 38)}</span>
        <span class="shop-text"><strong>${escapeHtml(def.name)}</strong><small>${escapeHtml(def.text)} · you have ${supplyCount(p, id)}</small></span></div>
      <button class="price-btn" data-buy-sup="${id}" type="button" ${afford ? '' : 'disabled'}><span class="coin"></span>${def.price}</button>
    </div>`;
  }).join('');
  const supSell = SHOP_SUPPLIES.filter((id) => supplyCount(p, id) > 0).map((id) => {
    const def = SUPPLIES[id];
    return `<div class="shop-row sup" style="--rar:#c9bfa8">
      <div class="shop-info"><span class="shop-icon">${supplyIcon(def.icon, 38)}</span>
        <span class="shop-text"><strong>${escapeHtml(def.name)} ×${supplyCount(p, id)}</strong><small>Supply</small></span></div>
      <button class="price-btn sell" data-sell-sup="${id}" type="button">+${Math.max(1, Math.floor(def.price / 2))}</button>
    </div>`;
  }).join('');
  const listAll = shopTab === 'buy'
    ? `${list}<h3 class="shop-sub">Supplies <small>for fights and the road</small></h3>${supBuy}`
    : `${list}${supSell ? `<h3 class="shop-sub">Supplies</h3>${supSell}` : ''}`;
  return `
    <div class="shop-back" id="shop-back" role="dialog" aria-label="${escapeHtml(SHOP.title)}">
      <div class="gear-sheet shop-sheet">
        <header class="gear-head">
          <div>
            <div class="brand-kicker">Traveling peddler</div>
            <h2>${escapeHtml(SHOP.title)}</h2>
          </div>
          <div class="gear-head-right">
            <div class="gold-pill"><span class="coin"></span>${state.gold ?? 0}</div>
            <button class="close-x" id="shop-close" type="button" aria-label="Close">✕</button>
          </div>
        </header>
        <div class="mags">
          <div class="mags-face" aria-hidden="true">
            <svg viewBox="0 0 60 60" width="56" height="56"><circle cx="30" cy="30" r="29" fill="#2a2018" stroke="#c9a24a" stroke-width="1.5"/>
              <path d="M 12 30 C 12 10, 48 10, 48 30 L 50 34 L 10 34 Z" fill="#6a2a3a"/><circle cx="30" cy="34" r="13" fill="#e0b48e"/>
              <circle cx="25" cy="32" r="1.6" fill="#2a1a10"/><circle cx="35" cy="32" r="1.6" fill="#2a1a10"/>
              <path d="M 24 39 Q 30 44 36 39" stroke="#6a3a2a" stroke-width="1.5" fill="none"/><rect x="31" y="39.5" width="3" height="3" fill="#f2c94c"/>
              <circle cx="16" cy="38" r="2.5" fill="#f2c94c"/></svg>
          </div>
          <p>“${escapeHtml(SHOP.line)} Everything's practically new. Some of it twice.”</p>
        </div>
        <div class="tabs" role="tablist">
          <button class="tab ${shopTab === 'buy' ? 'on' : ''}" id="tab-buy" type="button" role="tab">Buy</button>
          <button class="tab ${shopTab === 'sell' ? 'on' : ''}" id="tab-sell" type="button" role="tab">Sell <span>(half price)</span></button>
        </div>
        <div class="shop-list">${listAll}</div>
      </div>
      ${renderItemPop()}
    </div>`;
}

function bindGearAndShop() {
  const on = (id, fn) => document.getElementById(id)?.addEventListener('click', fn);
  on('gear-close', () => {
    gearOpen = false;
    picked = null;
    renderPlay();
  });
  on('gear-to-shop', openShop);
  on('shop-close', () => {
    shopOpen = false;
    picked = null;
    renderPlay();
  });
  on('tab-buy', () => {
    shopTab = 'buy';
    picked = null;
    renderPlay();
  });
  on('tab-sell', () => {
    shopTab = 'sell';
    picked = null;
    renderPlay();
  });
  document.querySelectorAll('[data-slot]').forEach((b) =>
    b.addEventListener('click', () => {
      picked = { from: 'slot', slot: b.getAttribute('data-slot') };
      renderPlay();
    })
  );
  document.querySelectorAll('[data-inv]').forEach((b) =>
    b.addEventListener('click', () => {
      picked = { from: 'inv', uid: b.getAttribute('data-inv') };
      renderPlay();
    })
  );
  document.querySelectorAll('[data-shop-item]').forEach((b) =>
    b.addEventListener('click', () => {
      picked = { from: 'shop', itemId: b.getAttribute('data-shop-item') };
      renderPlay();
    })
  );
  document.querySelectorAll('[data-sell-item]').forEach((b) =>
    b.addEventListener('click', () => {
      picked = { from: 'inv', uid: b.getAttribute('data-sell-item') };
      renderPlay();
    })
  );
  const doBuy = (itemId) => {
    const res = buyItem(state, itemId);
    if (!res.ok) return showToast(res.reason);
    state = res.state;
    picked = null;
    showToast(`Bought ${getItem(itemId).name}. Find it in your pack.`);
  };
  const doSell = (uid) => {
    const name = getItem(findInstance(state.player, uid)?.id)?.name || 'it';
    const res = sellItem(state, uid);
    if (!res.ok) return showToast(res.reason);
    state = res.state;
    picked = null;
    showToast(`Sold ${name}.`);
  };
  document.querySelectorAll('[data-buy-sup]').forEach((b) =>
    b.addEventListener('click', () => {
      const id = b.getAttribute('data-buy-sup');
      const res = buySupply(state, id);
      if (!res.ok) return showToast(res.reason);
      state = res.state;
      showToast(`Bought ${SUPPLIES[id].name}.`);
    })
  );
  document.querySelectorAll('[data-sell-sup]').forEach((b) =>
    b.addEventListener('click', () => {
      const id = b.getAttribute('data-sell-sup');
      const res = sellSupply(state, id);
      if (!res.ok) return showToast(res.reason);
      state = res.state;
      showToast(`Sold ${SUPPLIES[id].name}.`);
    })
  );
  document.querySelectorAll('[data-buy]').forEach((b) => b.addEventListener('click', () => doBuy(b.getAttribute('data-buy'))));
  document.querySelectorAll('[data-sell]').forEach((b) => b.addEventListener('click', () => doSell(b.getAttribute('data-sell'))));
  on('pop-close', () => {
    picked = null;
    renderPlay();
  });
  on('pop-shop', openShop);
  on('pop-buy', () => doBuy(picked.itemId));
  on('pop-sell', () => doSell(picked.uid));
  on('pop-equip', () => {
    const uid = picked.uid;
    const item = getItem(findInstance(state.player, uid)?.id);
    state = equipItem(state, uid);
    picked = { from: 'slot', slot: item.slot };
    renderPlay();
  });
  on('pop-unequip', () => {
    const slot = picked.slot || getItem(findInstance(state.player, picked.uid)?.id)?.slot;
    const uid = state.player.equipment?.[slot];
    state = unequipItem(state, slot);
    picked = uid ? { from: 'inv', uid } : null;
    renderPlay();
  });
}

function setCui(patch) {
  cui = { ...cui, ...patch };
  renderPlay();
}

async function doCombat(action) {
  if (busy || !state?.combat) return;
  busy = true;
  try {
    const res = combatAction(state, action);
    if (!res.ok) {
      showToast(res.reason || 'Cannot do that.');
      return;
    }
    state = res.state;
    cui = { mode: 'root', pending: null, pendingLabel: '' };
    if (state.lastRolls && state.lastRolls[0]) await playDice(state.lastRolls[0], true);
    renderPlay();
  } finally {
    busy = false;
  }
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function playDice(rollEvent, fast = false) {
  const roll = rollEvent?.roll;
  if (!roll || roll.value == null) return;
  overlay.classList.remove('hidden');
  overlay.setAttribute('aria-hidden', 'false');
  d20el.classList.add('spinning');
  d20cap.textContent = rollEvent.label || 'Rolling…';
  const end = Date.now() + (fast ? 380 : 700);
  while (Date.now() < end) {
    d20num.textContent = String(1 + Math.floor(Math.random() * 20));
    await sleep(60);
  }
  d20num.textContent = String(roll.value);
  d20el.classList.remove('spinning');
  const sign = roll.modifier >= 0 ? '+' : '';
  d20cap.textContent = `${roll.value} ${sign} ${roll.modifier} = ${roll.total}`;
  await sleep(fast ? 420 : 700);
  overlay.classList.add('hidden');
  overlay.setAttribute('aria-hidden', 'true');
}

async function start(name) {
  if (busy) return;
  state = startCreate(name);
  menuOpen = false;
  render();
}

async function startAdventure() {
  if (busy) return;
  busy = true;
  try {
    const nameInput = (state.draft?.name || '').trim();
    if (nameInput) state = updateDraft(state, { name: nameInput });
    state = await beginAdventureFromDraft(state, narrator);
    menuOpen = false;
    render();
  } finally {
    busy = false;
  }
}

async function onChoice(id) {
  if (busy || !state) return;
  if (id === 'shop') {
    openShop();
    return;
  }
  busy = true;
  cui = { mode: 'root', pending: null, pendingLabel: '' };
  try {
    state = await act(state, id, narrator);
    if (state.lastRolls && state.lastRolls[0] && !state.lastRolls[0].autoSuccess) {
      await playDice(state.lastRolls[0]);
    }
    render();
  } finally {
    busy = false;
  }
}

function render() {
  if (!state || state.phase === 'title') {
    renderTitle(loadSave());
    return;
  }
  if (state.phase === 'create') {
    const step = state.createStep || 'race';
    if (step === 'class') return renderClassStep();
    if (step === 'party') return renderPartyStep();
    if (step === 'sheet') return renderSheet();
    return renderRaceStep();
  }
  renderPlay();
}

function boot() {
  const saved = loadSave();
  renderTitle(saved);
}

boot();

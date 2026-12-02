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
} from './engine.js';
import { DEFAULT_NAME as FALLBACK_NAME } from './data.js';
import {
  RACES,
  CLASSES,
  COMPANIONS,
  formatBonusMap,
  getRace,
  getClass,
  getCompanion,
  skillBonus,
  powerApplies,
  SKILLS,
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
    (saved.phase === 'play' || saved.phase === 'ended' || saved.phase === 'create');
  let continueLabel = 'Continue';
  if (saved?.phase === 'ended') continueLabel = 'See how it ended';
  if (saved?.phase === 'create') continueLabel = 'Continue your hero';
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
  // Preview bonuses without committing play state
  const previewBonus = { talk: 0, fight: 0, sneak: 0, search: 0, lore: 0 };
  for (const [k, v] of Object.entries(cls.checkBonus || {})) previewBonus[k] += v;
  for (const [k, v] of Object.entries(race.bonuses || {})) previewBonus[k] += v;
  const hp = cls.hp + (race.hpBonus || 0);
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
          <span class="pill">ATK +${cls.atk}</span>
          <span class="pill">AC ${cls.ac + (race.acBonus || 0)}</span>
          <span class="pill">${escapeHtml(race.claws && cls.damage.startsWith('1d4') ? race.claws : cls.damage)}</span>
        </div>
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
  if (state.sceneId === 'lane' || state.sceneId === 'lane-done') return 'The castle lane';
  return 'The Rusty Flagon';
}

function renderPlay() {
  const ended = state.phase === 'ended';
  const choices = state.choices || [];
  const party = [state.player, ...(state.party || [])].filter(Boolean);
  const power = usefulPower(state);
  app.innerHTML = `
    <section class="play">
      <header class="topbar">
        <div>
          <div class="title">Candle &amp; Company</div>
          <div class="sub">${escapeHtml(sceneSubtitle())}</div>
        </div>
        <button class="icon-btn" id="btn-menu" type="button">Menu</button>
      </header>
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
      </div>
    </section>
    ${renderMenu()}
  `;
  const feed = document.getElementById('feed');
  feed.scrollTop = feed.scrollHeight;
  document.getElementById('btn-menu').addEventListener('click', () => {
    menuOpen = true;
    renderPlay();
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
    document.getElementById('menu-back').addEventListener('click', (e) => {
      if (e.target.id === 'menu-back') {
        menuOpen = false;
        renderPlay();
      }
    });
  }
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function playDice(rollEvent) {
  const roll = rollEvent?.roll;
  if (!roll || roll.value == null) return;
  overlay.classList.remove('hidden');
  overlay.setAttribute('aria-hidden', 'false');
  d20el.classList.add('spinning');
  d20cap.textContent = rollEvent.label || 'Rolling…';
  const end = Date.now() + 700;
  while (Date.now() < end) {
    d20num.textContent = String(1 + Math.floor(Math.random() * 20));
    await sleep(60);
  }
  d20num.textContent = String(roll.value);
  d20el.classList.remove('spinning');
  const sign = roll.modifier >= 0 ? '+' : '';
  d20cap.textContent = `${roll.value} ${sign} ${roll.modifier} = ${roll.total}`;
  await sleep(700);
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
  busy = true;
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

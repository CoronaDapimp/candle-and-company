# Candle & Company — Build Plan

A solo D&D-style adventure for Josh ("Boss").

This plan is written for a Windows PC and an iPhone, with no Mac and no budget to spend until the game is actually worth shipping. Nothing in Milestone 1 through 6 requires a paid account.

**The big design choice:** the game is hybrid, and it must run fully with the AI turned off. A code-driven game master handles rules, dice, combat, and outcomes. Adventures are built from hand-written scene templates plus procedural random tables. Companions (0–3) act from simple personality and behavior rules, plus a hidden loyalty meter. An optional AI narrator can be plugged in later to dress up the prose — it never decides what happens.

**Tone:** a tavern tale. Lighthearted, with sword fights and punchlines. The default voice is warm, funny, and a little rowdy — the kind of story you tell after a good fight and a better drink. Later, there will be an option to lean darker (same rules and places, a bleaker telling). Milestone 1 stays firmly in the light.

**Setting:** medieval. Castles, dungeons, crypts, and caves are the playground. The first scene is an inn in the shadow of a castle; later milestones take the party into the rest of that map.

---

## 1. Recommended stack

**Build it as a web app (HTML, CSS, and JavaScript) that can be installed to the iPhone home screen (a PWA).** Host it free on Cloudflare Pages or GitHub Pages.

### Why not Godot first?

Godot 4 is free, runs on Windows, and can export a web build you can open on an iPhone. It is a great later choice if the game grows real 2D animation, movement, or action combat.

This game is mostly text, buttons, a story feed, and menus. For that kind of RPG:

- Plain HTML/CSS/JS is faster to learn and faster to ship a first playable version.
- The UI (chat-style story, big tap targets, a party sidebar) is what browsers are already good at.
- You can test on the PC in Chrome, then open the same URL on the iPhone.
- There is no engine to install and no export step for early milestones.
- Hosting a static site is free.

A small React app would also work, but it adds a build toolchain before Boss needs one. Vanilla HTML/CSS/JS (or a light optional build later) is the shortest path.

### How it gets onto the iPhone, for free

1. Develop on the Windows PC.
2. Host the static files on [Cloudflare Pages](https://developers.cloudflare.com/pages/) or [GitHub Pages](https://docs.github.com/en/pages) (both have a real free tier).
3. Open the site in Safari on the iPhone, then **Share → Add to Home Screen**. It launches full-screen like an app, and later we can make it work offline.

Same Wi-Fi testing also works before hosting: run a tiny local server on the PC and open the PC's address on the phone.

### Later, if you want the App Store

A real App Store listing needs:

- An [Apple Developer Program](https://developer.apple.com/programs/) account, **$99 per year**.
- A Mac to build and upload (Xcode). There is no official Windows path.

When (and only when) the game is good enough to ship, rent a cloud Mac for a few days (MacinCloud, MacStadium, or a GitHub Actions macOS runner) and wrap the web app (for example with Capacitor) or do a native SwiftUI port. Do not pay for this until Milestone 5 is done and you still want a store listing.

---

## 2. How the game works (the core)

### Character creation (keep it simple)

No 20-minute rules lesson. From Milestone 2, the player types a name, picks a people, and picks one of three classes. Race bonuses and class bonuses add together for skill checks (the tavern scene already uses them). There is no ability-score shopping.

**The ten peoples are original.** Names, traits, and powers were written for this game. They are lighthearted medieval archetypes (hardy northerners, city diplomats, hedge-charm folk, desert blade-dancers, tall spell-proud folk, forest scouts, ash-and-ember folk, tusked smith-warriors, cat-folk, and river lizardfolk). The game does not use any licensed-setting names, terms, or lore.

| People    | What they're good at (simple bonuses) | Always-on trait | Once-per-rest power |
|-----------|----------------------------------------|-----------------|---------------------|
| Rimeborn  | +2 fight | Frost-hide (resist cold) | Hall-Howl — spook a foe into skipping a turn |
| Caldoran  | +2 talk, +1 lore | Lucky coins (a little extra gold) | Honeyed Word — a talk check counts as a success |
| Wyrdling  | +2 lore, +1 talk | Spellhide (resist magic) | Spell-Eater — shrug one spell |
| Haradi    | +2 fight, +1 sneak | Iron stomach (resist poison) | Second Wind — a burst of vigor in a fight |
| Lumenari  | +2 lore, +1 talk | Deep well (more spell left in you) | Bright Reservoir — refresh a spent spell, or one spark |
| Briarfolk | +2 sneak, +1 search | Green-blooded (resist poison and disease) | Soft Word to Beasts — calm an animal |
| Cindari   | +1 fight, +1 lore, +1 sneak | Ember-skin (resist fire) | Cinder Veil — sparks that sting a foe who hits you |
| Urgrym    | +2 fight, +2 HP | Thick hide | Blood-Price — a heavier blow, and the next hit lands softer |
| Veshka    | +2 sneak, +1 search | Claws (light strikes hit like 1d6) and dim-sight | Night-Lamp Eyes — see perfectly in the dark for a scene |
| Ssarith   | +1 sneak, +1 search | River-lung (breathe water), Sun-scale (resist disease) | River's Favor — mend your wounds |

| Class   | Feel              | HP  | Attack | Armor | Damage      | Skill bonuses      |
|---------|-------------------|-----|--------|-------|-------------|--------------------|
| Fighter | Tough, hits hard  | 18  | +3     | 14    | 1d8         | +2 fight, +1 talk  |
| Rogue   | Sneaky, sharp-eyed| 14  | +2     | 13    | 1d6         | +2 sneak, +1 search|
| Wizard  | Fragile, clever   | 12  | +1     | 12    | 1d4, plus Spark Bolt 1d10 every other turn | +2 lore, +1 talk |

A short plain-English blurb sits on each card, along with the racial power. Powers are usable once per rest and are resolved in code, the same way dice are.

### Party picker (0 to 3 companions)

After the class is chosen (Milestone 2 onward), the player picks **zero to three** NPC companions from a small roster. Each card shows a name, role, and one-line personality. The roster is a mix of **loyal sidekicks** and **possible rivals**.

Starting roster (to be fully playable from Milestone 2):

- **Sister Mira** — Loyal cleric and a true sidekick. Starts with high loyalty. Heals the most wounded ally and sticks close to the player.
- **Branik Ironhelm** — Brave fighter, loyal-leaning. Charges in, won't flee, tries to draw attacks off the player.
- **Lyra Swift** — Cautious rogue and a possible rival. Searches for traps, prefers a sneak attack, and might pocket a prize if loyalty has soured.
- **Rook Venn** — Charming sellsword and a possible rival. Quick with a blade and a punchline. Introduced in Milestone 1.
- **Aldric Vale** — Curious wizard, could go either way. Identifies odd loot, hangs back in a fight, comments on lore.

Companions are **not** run by an AI. Each has a short behavior list the code consults, for example:

- If an ally is at or below half HP and I can heal, I heal the most wounded ally (Mira).
- If I am brave and a fight is on, I attack the biggest threat (Branik).
- If I am cautious and a room can be searched, I suggest searching first (Lyra).
- If HP is critical and I am not brave, I defend or fall back.

They also have a small deck of hand-written lines (banter, warnings, victory quips) so they feel like people without a language model.

### Hidden loyalty

Every companion has a hidden loyalty score from 0 to 100, stored in the save JSON and **never shown as a number** on screen. The player only feels it in what the companion says and does.

- Loyal sidekicks start high (around 70–80). Possible rivals start in the middle (around 40–55).
- Generous, protective, or "I've got your back" choices raise it.
- Selfish choices — hanging them out to dry, taking the loot, leaving them in the trap — lower it.
- In Milestone 1, the one tavern choice already nudges Rook's meter, and his reply is the only hint.
- Toward the end of a later adventure, a companion whose loyalty has fallen too low (especially a rival) may turn: walk away, steal the prize, or switch sides in the last fight. High loyalty means they take a blow, refuse a bribe, or stay when leaving would be smarter.

The code decides this with thresholds, not with an AI.

### The game master (code, not a chatbot)

The "GM" is a rules engine plus content:

1. **Hand-written scene templates.** Each scene has narration text, the choices the player sees, skill checks, and what happens on success or failure. Text can fill in the hero's name and who is in the party.
2. **Procedural random tables.** Rooms, monsters, loot, and events are rolled from weighted tables so a second playthrough is not a carbon copy. Tables will cover castle halls, dungeons, crypts, and caves. A hand-written scene can jump into a generated room, then back to a scripted beat.
3. **Rules and dice live in code.** Attack rolls, damage, armor, skill checks, HP, and loyalty changes are never "decided" by prose. The engine rolls a d20, adds the modifier, compares it to a target number, and *then* asks the narrator to describe the result.
4. **Game state is one JSON object:** current scene, HP, inventory, gold, location, flags, party status (including hidden loyalty), and a combat block if a fight is underway. Saves are just that object, written to `localStorage` and exportable as a file.

A typical check looks like this in the log:

> You back Rook's story. **d20 + 2 → 16** vs 12. Success!

The story text around it can be a punchline, but the numbers came from the rules module.

### The pluggable narrator (no-op by default)

Every story beat produces a structured event, for example: `{ kind: "check", templateText: "Rook's grin widens…", roll: { die: 20, value: 14, modifier: 2, target: 12, success: true } }`.

A **narrator** is a tiny interface with one job: turn that event into the words shown on screen.

- **Default: `NoOpNarrator`.** It returns the hand-written `templateText` unchanged. The game is complete without any AI service.
- **Later: `AiNarrator`.** It may rewrite the same event into fresher prose (and, later still, a darker tone if that option is on). It is not allowed to change HP, inventory, location, loyalty, or dice. If the API is down, the game falls back to the template text and play continues.

This is how the game stays fun on a plane, on a bad signal, or on a $0 budget.

### Character & gear window

Open it with the **Gear** button in the top bar (a green dot means new gear) or by tapping the hero's card. The hero is drawn as a layered 2D figure (inline SVG, not 3D). It changes as gear goes on: the helmet, cloak, chest piece, gloves, boots, weapon, shield or lantern, ring, and amulet all show up. The figure is tinted for the hero's people and wears their emblem (snowflake, coin, moon, and so on).

- **Slots (Diablo/Skyrim style, around the figure):** head, cloak, chest, hands, feet, amulet, ring, main hand, off hand.
- **Live stats:** HP, ATK, AC, and damage die, plus the five skills with the gear part shown. The numbers bump when they change.
- **Pack:** a grid of everything carried. Tap an item to see its stats, its flavor line, where it came from, and an "if equipped" preview (+/−). Then Equip, Swap, or Unequip.
- **Rarity colors:** common (parchment), uncommon (green), rare (blue), epic (purple).
- **Gear feeds the rules.** Stats come from the class/people base plus equipped items. Skill checks, AC, HP, and damage use the result. Everything is saved with the run and carries over on "Play again with this hero."

**Where gear comes from (all three work now):**

- **Found:** pass the castle-lane check for the loot there (postern: Gatewarden's Gloves + 2 gold; hound: Lucky Bone Charm; ditch: Mudlark Boots).
- **Rewarded:** win the tavern scene (back Rook: Rook's Lucky Ring + 6 gold; beat Sir Aldous in the yard: Aldous's Spare Gauntlets + 4 gold), or take a companion's advice on the lane (Mira: Prayer Beads, Branik: Kettle Helm, Lyra: Gatewarden's Gloves, Rook: his ring).
- **Bought:** Mags Coppertooth's peddler cart opens after the tavern, after the lane, from the menu, or from the gear window. Buy with gold. Sell for half price; equipped items have to come off first.

**Starting kit:** fighter: Trusty Arming Sword, Tavern-Door Shield, Padded Gambeson, 20 gold. Rogue: Pigsticker Dagger, Studded Leather Jerkin, Patchwork Cloak, 25 gold. Wizard: Gnarled Oak Staff, Robe of Many Pockets, Patchwork Cloak, 20 gold.

**Items (21, all original):**

| Item | Slot | Rarity | Price | Does |
|---|---|---|---|---|
| Trusty Arming Sword | main | common | 10 | 1d8 |
| Pigsticker Dagger | main | common | 8 | 1d6, +1 sneak |
| Gnarled Oak Staff | main | common | 8 | 1d4, +1 lore |
| Sir Grumble's Warhammer | main | rare | 35 | 1d10, +1 fight |
| Bellringer, the Very Loud Sword | main | epic | 90 | 1d10, +1 ATK, +1 talk |
| Tavern-Door Shield | off | common | 8 | +1 AC |
| Lantern of Second Opinions | off | uncommon | 14 | +1 search, +1 lore |
| Dented Kettle Helm | head | common | 8 | +1 AC |
| Wizard's Floppy Hat | head | uncommon | 14 | +1 lore, +1 talk |
| Padded Gambeson | chest | common | 8 | +1 AC |
| Studded Leather Jerkin | chest | uncommon | 16 | +1 AC, +1 sneak |
| Robe of Many Pockets | chest | common | 8 | +1 search |
| Lumpy Chainmail | chest | rare | 30 | +2 AC, −1 sneak |
| Aldous's Spare Gauntlets | hands | uncommon | 16 | +1 AC, +1 fight |
| Gatewarden's Gloves | hands | uncommon | 14 | +1 search, +1 sneak |
| Mudlark Boots | feet | uncommon | 12 | +1 HP, +1 sneak |
| Patchwork Traveler's Cloak | cloak | common | 6 | +1 HP |
| Rook's Lucky Ring | ring | uncommon | 14 | +1 talk, +1 sneak |
| Lucky Bone Charm | amulet | uncommon | 12 | +1 fight, +1 search |
| Mira's Prayer Beads | amulet | uncommon | 14 | +3 HP |
| Ember-Eye Amulet | amulet | epic | 70 | +3 HP, +1 lore, +1 fight |

Code: `js/gear.js` (items, slots, shop, stat math), `js/figure.js` (paperdoll and icons), with the window and shop in `js/app.js`. Save key `candle-and-company-v3`.

### The castle run and tactical combat (Milestone 3, built)

**The run.** After the castle lane, "Slip through the postern" starts a run through **Blackmere's halls**: 5 to 7 rooms rolled from weighted tables, so no two runs match. The last room is always the boss. The one before it is always a rest room. At least two rooms are fights. The same seed rolls the same run.

| Room type | Weight | What happens |
|---|---|---|
| Fight | 5 | One of 6 halls (Great Hall, Kitchens, Servants' Passage, Armory, Portrait Gallery, Barracks). Foes are rolled from that hall's weighted table. Charge in (+3 initiative) or creep in (sneak check, win it and every foe loses their first turn). |
| Trap | 2.2 | 3 traps, each with 3 ways through (search, fight, sneak, or lore). A failure costs a few HP (never kills). |
| Treasure | 2.4 | 3 rooms (tidy chest, pantry, dressing room). Loot rolls on a weighted table by tier. |
| Event | 2.6 | 5 small stories (ghost butler, goblin in a birdcage, riddling portrait, wishing fountain, a Very Friendly Chest that may be a mimic). |
| Set piece | 1–2 per run | Hand-written: the Banquet of the Unfinished Course, Sir Reginald's Armory, the Gallery of the Great Chandelier. Each has a talk, sneak, or smash route and a named drop. |
| Rest | always 1 | Heal 60%, refresh your race power, or scavenge instead. |
| Boss | last | The Hollow Court. |

Between rooms you can eat Flagon Stew or use a bandage, press on, or **retreat** to the Flagon (keep everything you found, lose nothing).

**Fights are tactical.** Initiative is d20 plus sneak and gear bonuses, shown as a bar of chips. Each turn the hero picks one of: **Attack**, **Guard** (+3 armor and shakes off bleeding and fear), **Ability** (class), **Power** (race, once per rest), **Item** (supplies), or **Order** (an ally). Most actions ask you to tap a target.

- **Statuses:** stunned (lose a turn), bleeding (1 HP at the start of each turn), frightened (-2 to hit), guarded (+3 armor until your next turn). Also exposed (attacks against you roll twice), cinder-veil, warded, braced, covering, fired up.
- **Class abilities:** fighter: Shield Bash (stun), Rallying Cry (party guarded). Rogue: Backstab (roll twice, +1d6 vs a statused foe), Rend (bleed). Wizard: Spark Bolt (1d10, every other turn), Dread Glimmer (nerve check or frightened).
- **Race powers in combat:** all 10 have a fight effect (for example Hall-Howl stuns one foe and frightens the rest, Night-Lamp Eyes exposes a foe, River's Favor heals the party, Blood-Price is a heavy blow and a brace).
- **The math uses everything you own:** attack = class ATK + gear ATK + half your fight bonus (race, class, gear). Damage = weapon die + class and gear damage. Armor = class + race + gear. HP = class + race + gear. Initiative uses sneak and gear. Spark Bolt and Dread Glimmer use your lore. Order reliability uses your talk bonus. Racial resistances (frost, fire, poison, curses) block matching effects.
- **Supplies:** Flagon Stew (heal 1d8+3), Clean Bandage (stop bleeding, heal 1d4), Fire Flask (2d6, always hits), Stink Egg (frighten). Sold by Mags; also found in the halls. The hero starts with 2 stews and a bandage.
- **Companions act on their own rules**, no AI: Mira heals the most hurt ally under half HP, Branik covers the hero when the hero is low and attacks the toughest foe, Lyra guards when hurt and backstabs statused foes, Rook picks off the weakest foe and backs away when low.
- **Loyalty matters (hidden).** When you give an order, the chance they obey is about `30% + loyalty * 0.6% + your talk bonus * 4%` (35% to 98%). Anyone under 30 loyalty sometimes sulks on their own turn. Fighting beside you raises loyalty by 1, being fed or patched up by you by 3, being knocked out lowers it by 1. The player never sees a number, only how they react.

**The boss: Sir Percival Gloomwick, the Unrested** (Knight-Marshal of Blackmere). Dead two hundred years, very formal, and annoyed about the paperwork. Two phases:

1. *The Knight-Marshal:* Formal Cut, Parry Stance (+3 armor), Pommel Bash (stuns). He cannot be frightened or made to bleed. At turn two he calls a skeleton crossbowman (parties of three or more).
2. *Unbuttoned* (at half HP): his armor falls off (-2 armor), he gets +1 to hit and rises with 8 HP. Now he cannot be stunned, but he **can** be frightened. Grave Cleave hits two of you, Rattling Dirge frightens the party (a resolve check each), Rusted Edge makes you bleed.

He scales to your company (19 / 25 / 28 / 32 HP for a hero alone or with 1, 2, 3 allies; a footman at his side with a full party of four).

**Balanced difficulty, and defeat.** A bot that plays decently (no use of orders) clears a run about 69% of the time (fighter 85%, rogue 64%, wizard 58%; alone 34%, with one ally 68%, with two or more 79–86%). Run `node tools/sim.mjs 1000` to check it after any tuning. If the hero goes down, the party hauls you out and you **wake at the Flagon**: fully healed, loot kept, **a quarter of your gold lost** (the blanket fee), no permadeath. Allies that fall are back on their feet at 1 HP after the fight.

**Rewards.** Gold after fights, loot rolled by tier, 9 new items (below), and supplies. Beating the boss drops Gravebrand, 25 gold, and 50% of the time his plumed helm (else a rich loot roll).

| New item | Slot | Rarity | Does | Where |
|---|---|---|---|---|
| Soup Ladle of Surprising Reach | main | uncommon | 1d6, +1 ATK | loot |
| Cobweb Cloak | cloak | uncommon | +1 HP, +1 sneak, +1 initiative | loot |
| Sir Reginald's Polished Breastplate | chest | rare | +2 AC, +1 HP | Armory set piece |
| Spiked Knuckle-Guards | hands | uncommon | +1 ATK, +1 damage | loot |
| Night-Maid's Silent Slippers | feet | rare | +1 AC, +2 sneak, +2 initiative | loot |
| Dancing Chandelier Prism | amulet | rare | +2 HP, +1 search, +1 lore | Chandelier set piece |
| Signet of the Hollow Court | ring | rare | +1 AC, +1 talk, +1 lore | Banquet set piece |
| **Gravebrand, Sir Percival's Reluctant Blade** | main | epic | 1d10, +1 ATK, +1 damage, +1 fight, hits cause bleeding | **boss** |
| **Percival's Plumed Helm** | head | epic | +2 AC, +1 initiative, +1 talk | **boss (50%)** |

Code: `js/combat.js` (rules and AI), `js/castle.js` (tables, rooms, set pieces), `js/run.js` (run flow, rewards, defeat), `js/combat-ui.js` and `js/art.js` (screen and portraits), `tools/sim.mjs` (balance bot), `tools/test-m3.mjs` (checks).

### Save system

- **Autosave** after every meaningful action (localStorage on the phone or PC).
- **Continue** on the title screen if a save exists.
- **Export / import** a `.json` save file so a run can move between the PC and the iPhone (or survive a cleared browser cache).
- One active slot is enough for Milestone 1. Multiple slots can come in Milestone 5.

### UI layout (easy to read on a phone)

Designed for a thumb, on a screen about the size of an iPhone:

- **Top bar:** game title, save/load, and a menu button.
- **Party strip:** the hero and each companion as a compact card with a name and HP bar. Loyalty stays off this strip on purpose.
- **Story feed:** a chat-style column. The GM's narration looks like parchment bubbles; the player's actions are tagged "You"; companion lines are tagged with their name; dice results are a clear, separate chip so the rules stay honest.
- **Bottom sheet:** big choice buttons (easy to tap) plus an optional free-text box. If the engine does not recognize the text, it says so and the buttons are still there. The game is never blocked on typing.
- **Dice:** when a roll happens, a short d20 animation plays, then the number lands. Satisfying, not slow.
- Look: dark tavern wood, warm parchment, gold edges. High contrast, large type, no clutter.

---

## 3. Milestones

Each milestone ends with something Boss can actually play. No milestone requires a paid account.

### Milestone 1 — One tavern scene *(this prototype)*

**Result:** a single playable scene, in the browser, with no API key and no internet AI.

Exactly this, and no more:

- The player arrives at a tavern (the Rusty Flagon, under Blackmere Castle).
- They meet **one** companion: Rook Venn, a possible rival.
- They hit **one** choice point (back his lie, tell the truth, or settle it with a comic sword bout in the yard).
- The outcome is **dice-driven** in code (a d20 against a target number), then described with a punchline.
- That same choice **nudges Rook's hidden loyalty meter** (help or stand with him raises it; hanging him out to dry lowers it). His reply is the only hint; the number stays hidden.
- Chat-style UI, choice buttons, a simple name field, party strip, dice animation, autosave, and the `NoOpNarrator` interface already in place.

Playable result: you can walk in, meet Rook, make one decision, see the roll and the joke, and know there is more of this world later (castle, crypt, cave, dungeon).

### Milestone 2 — A hero, a party, and a next beat *(in the prototype now)*

**Result:** a full character-creation flow, a 0–3 companion picker, race and class feeding the tavern dice, and a second short scene on the castle lane.

- Name field, a ten-people race picker (cards with blurb, bonuses, trait, and once-per-rest power), and the fighter / rogue / wizard class picker.
- Pick from the mixed roster: Sister Mira (loyal sidekick), Branik Ironhelm (loyal-leaning), Rook Venn (possible rival), and Lyra Swift (possible rival). Hidden starting loyalty is stored, never shown as a number.
- Combined race + class modifiers apply to the Rusty Flagon checks. A relevant racial power can be armed and is resolved in code.
- After the tavern, a second beat on the castle lane (postern, hound, or ditch), with one more dice roll and a quiet loyalty nudge if you take or skip a companion's advice.
- A character sheet review before you walk in.

Playable result: you can build a hero, walk into the Flagon with a company (or alone), settle Rook's scene, and take a look at Blackmere's back door before calling it a night.

**Added on top of Milestone 2 (built):** the Character & gear window. It has the paperdoll hero, 9 slots, live stats, a pack, and rarity colors. There are 21 items you can find, be rewarded with, or buy and sell at Mags's peddler cart, plus starting kit and gold per class. See "Character & gear window" in section 2.

### Milestone 3 — The castle halls and a first boss *(built)*

**Result:** a roguelite-style run through Blackmere's halls with tactical fights and an undead-knight boss. No two runs match.

- A procedural run of 5 to 7 rooms from weighted tables (rooms, monsters, traps, loot, events) plus three hand-written set pieces. Always a rest before the boss.
- Tactical turn-based fights: initiative order, attack / guard / class ability / race power / item / order a companion, target choice, and four core statuses (stunned, bleeding, guarded, frightened) plus a few more.
- Companions act on rule-based behavior. Hidden loyalty changes how often they obey orders.
- Gear, race, and class feed every number. Supplies (stew, bandages, flasks, stink eggs) are sold and found.
- Boss: Sir Percival Gloomwick, two phases, a named drop (Gravebrand). 9 new items.
- Balanced difficulty. Defeat means waking up at the Flagon with a quarter less gold. No permadeath.
- Still AI-free. Every combat line is a template; the no-op narrator is still in place.

See "The castle run and tactical combat" in section 2 for the full rules and tables.

**Not in this milestone (still to come):** dungeons, crypts, and caves as separate areas (Milestone 4+), an inventory screen to give items to companions, darker-tone option, multiple save slots.

### Milestone 4 — Loyalty pays off, and an optional darker tale

**Result:** how you treated people matters, and you can change the mood.

- Endgame checks against hidden loyalty: a low-loyalty rival may turn; a loyal companion stands with you.
- Richer banter and in-combat behavior tied to personality and loyalty.
- An option to go darker later: a tone flag that swaps punchlines for a bleaker telling, without changing the rules.

### Milestone 5 — Make it feel like a phone app

**Result:** it looks finished, and it works without a signal.

- Turn it into a PWA: icon, splash, "Add to Home Screen," offline cache of the game files and adventure data.
- Tighter typography, combat feedback, reduced-motion option, larger tap targets, VoiceOver-friendly labels.
- Multiple save slots and a clearer export/import.
- A short help / how-to-play card on first launch.

### Milestone 6 — Put it on the iPhone for free

**Result:** Boss can open it from the home screen, anywhere.

- Host on Cloudflare Pages or GitHub Pages (free).
- Test on the real iPhone (Safari quirks, safe-area notches, Add to Home Screen).
- A tiny landing / title screen that explains the game in one paragraph.

### Milestone 7 — Optional AI narrator (only if you want it)

**Result:** the same game, with richer prose when a free (or cheap) API is available — and unchanged play when it is not.

See the short note in section 4. This milestone is optional. The game is already complete at Milestone 6.

A later, also-optional App Store path is described in section 1. Do not start it while the web version is still the fun one to play.

---

## 4. Later note: optional AI narrator (keep this short)

The narrator is a plugin. It must never be required to play. If we add one, the API key **must not** be baked into the iPhone app or the web page — anyone can extract it and run up a bill (or burn a free quota). The safe, free pattern is a **Cloudflare Worker** that holds the key as a secret and only forwards narrate requests. The Worker free plan includes **100,000 requests per day** and 10 ms of CPU per request, which is plenty for a personal game. Docs: [Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/), [Workers secrets](https://developers.cloudflare.com/workers/configuration/secrets/).

The game would send the already-decided event (what happened, the dice, the template sentence) and ask only for a rewritten paragraph. On error or a missing key, fall back to the template.

**Free options worth trying first** (limits change — always recheck the official page and your own console):

- **Google Gemini API (AI Studio)** — Free tier: input and output tokens are free of charge on several Flash / Flash-Lite models; daily request caps are **per project**, reset at midnight Pacific, and are shown in AI Studio (Google no longer prints a single guaranteed table). As of late 2026, independent reads of a free project showed very tight caps on Flash (on the order of **5 requests/minute and 20/day** for Gemini 3.8 Flash) and more headroom on **Flash-Lite** (on the order of **15 requests/minute and 500/day** for 3.5 / 3.1 Flash-Lite). Pro / flagship models are generally not free. Confirm at [Rate limits](https://aistudio.google.com/docs/rate-limits) and [Pricing](https://aistudio.google.com/docs/pricing). For a personal game, prefer Flash-Lite if the free quota is this uneven.
- **Groq** — A real [Free plan](https://console.groq.com/settings/billing/plans) with no payment method required. Exact caps live on your [limits page](https://console.groq.com/settings/limits); the [rate-limit docs](https://console.groq.com/docs/rate-limits) also summarize models such as `openai/gpt-oss-20b`, `openai/gpt-oss-120b`, and `qwen/qwen3.8-27b`. Third-party documentation of the Free plan (1 Dec 2026) listed **30 requests/minute, 1,000 requests/day, 8,000 tokens/minute, and 200,000 tokens/day** for those text models. Fast, and likely enough for solo play. Paid prices on Groq's [model page](https://console.groq.com/docs/models) include **gpt-oss-20b at $0.17 / $0.36 per 1M input / output tokens**.
- **OpenRouter free models** — Model IDs ending in `:free` are $0. Official cap: **20 requests/minute and 50/day**, rising to **1,000/day** after you have purchased at least $10 in credits (the higher cap starts at $9 to cover top-up fees). Failed attempts count. Docs: [Limits](https://openrouter.ai/docs/api_reference/limits), [free models](https://openrouter.ai/collections/free-models). Fine as a backup, tight for a long session until that $10 is spent.
- **Cloudflare Workers AI** — **10,000 Neurons per day** free, reset 00:00 UTC, on the Workers Free plan; past that, requests fail unless you move to Workers Paid ($5/month minimum, then $0.011 / 1,000 Neurons). Small models can narrate many turns from 10,000 Neurons; bigger "paid-method" models are not ideal on a $0 budget. Docs: [Workers AI pricing](https://developers.cloudflare.com/workers-ai/platform/pricing/), [limits](https://developers.cloudflare.com/workers-ai/platform/limits/).
- **Mistral API** — [Free mode includes no API usage](https://docs.mistral.ai/admin/billing-usage/usage-limits/). Keys can be created, but chat calls return HTTP 402 until pay-as-you-go or a paid plan is enabled. Skip this for a free-tier narrator.
- **On-device / local (always free, quality varies):** [Ollama](https://ollama.com) on the Windows PC is the practical local option (good if the phone talks to a tiny home proxy — more moving parts). In-browser WebLLM / Transformers.js can run a small model on a strong PC, but is a poor fit for a typical iPhone. Apple on-device models would need a native iOS app and a Mac to build it. None of these should block shipping the AI-free game.

**What a typical session would cost on a cheap paid model** (only if free tiers are not enough): a 30-turn session that sends already-short events, about 1,500 input tokens and 250 output tokens per turn, is roughly 45k input + 7.5k output tokens.

- Gemini 3.1 Flash-Lite at **$0.25 / $1.50 per 1M** input / output ([pricing](https://aistudio.google.com/docs/pricing)) ≈ **$0.02 per session**.
- Groq gpt-oss-20b at **$0.17 / $0.36 per 1M** ≈ **a penny per session**.

So if a narrator is added later, start with the Gemini Flash-Lite free tier or Groq's free plan, behind a Cloudflare Worker, with template fallback. Do not pay until the free quota is clearly not enough.

Companion *voices* (TTS) are a separate, later luxury. The free-tier story should stay text-first; the phone's built-in screen reader already speaks the log if we label it well.

---

## 5. How to run the Milestone 1 prototype

On the Windows PC (or any computer), from this folder:

```bash
python -m http.server 8000
```

Then open http://localhost:8000 in a browser. To try it on the iPhone, put the phone on the same Wi-Fi and visit `http://YOUR-PC-LAN-IP:8000`.

No API key, no sign-up, no install (beyond a browser). A save is stored in that browser.

---

## 6. What not to spend money on yet

- No Apple Developer account until (if) you still want a store listing after Milestone 6.
- No cloud Mac until then.
- No paid AI plan for the game itself; Milestone 1–6 need none.
- No Unity / Godot asset-store packs for a text-first RPG.
- No domain is required; the free `*.pages.dev` or `*.github.io` URL is enough to play.

Revisit spending only after Boss has played the tavern scene, wanted the next one, and still wants more after that.

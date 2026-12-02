/**
 * Blackmere Castle halls: a procedural run built from weighted tables,
 * with a few hand-written set pieces and an undead-knight boss.
 *
 * Everything here is data plus small rules. The same seed always rolls the same run.
 */

import { ITEMS, getItem, SUPPLIES, addSupply, useSupplyItem, supplyCount } from './gear.js';

// ---------------------------------------------------------------- weighted tables

/** How rooms are rolled. Weights, then a few guard-rails in generateRun. */
export const ROOM_WEIGHTS = [
  { type: 'combat', weight: 5 },
  { type: 'trap', weight: 2.2 },
  { type: 'treasure', weight: 2.4 },
  { type: 'event', weight: 2.6 },
];

export const COMBAT_ROOMS = [
  {
    id: 'great-hall', name: 'The Great Hall', weight: 3,
    text: 'The Great Hall is the size of a village green and about as welcoming. Banners hang like laundry. Something in the rafters shifts.',
    foes: [{ id: 'skeleton-footman', weight: 4 }, { id: 'goblin-cutthroat', weight: 2 }, { id: 'candle-wight', weight: 2 }],
  },
  {
    id: 'kitchens', name: 'The Abandoned Kitchens', weight: 3,
    text: 'The kitchens still smell of onions and old grudges. Pots hang, ladles gleam, and something small and furious is guarding the pantry.',
    foes: [{ id: 'goblin-scullion', weight: 5 }, { id: 'rats', weight: 3 }, { id: 'goblin-cutthroat', weight: 1 }],
  },
  {
    id: 'servants', name: "The Servants' Passage", weight: 2.5,
    text: "A cramped corridor behind the walls, built so nobles would never see the people who kept them alive. Tonight it's full of goblins with a pointed view on that.",
    foes: [{ id: 'goblin-cutthroat', weight: 4 }, { id: 'goblin-scullion', weight: 3 }, { id: 'rats', weight: 2 }],
  },
  {
    id: 'armory', name: 'The Dusty Armory', weight: 2.5,
    text: 'Racks of weapons, mostly ornamental, some alarmingly not. A suit of armor in the corner has changed positions since you walked in. You are almost sure.',
    foes: [{ id: 'armor-haunt', weight: 4 }, { id: 'skeleton-footman', weight: 3 }],
  },
  {
    id: 'gallery', name: 'The Portrait Gallery', weight: 2.5,
    text: 'Forty generations of Blackmeres glare from gilt frames. Their eyes follow you. Their candles, on the other hand, follow you and hum.',
    foes: [{ id: 'candle-wight', weight: 4 }, { id: 'skeleton-crossbow', weight: 3 }, { id: 'skeleton-footman', weight: 2 }],
  },
  {
    id: 'barracks', name: 'The Old Barracks', weight: 2,
    text: 'Rows of cots, all neatly made. The occupants are on duty. They have been on duty for a very long time and want you to know it.',
    foes: [{ id: 'skeleton-footman', weight: 4 }, { id: 'skeleton-crossbow', weight: 2 }, { id: 'armor-haunt', weight: 1.5 }],
  },
];

// ---------------------------------------------------------------- loot

const TIERS = {
  low: { common: 6, uncommon: 3, rare: 0.6 },
  good: { common: 2, uncommon: 5, rare: 2.5 },
  rich: { uncommon: 3, rare: 5 },
};

/** Roll one loot result for a tier. owned = Set of item ids already in the pack. */
export function rollLoot(rng, tier, owned) {
  const w = TIERS[tier] || TIERS.low;
  const pool = ITEMS.filter((i) => i.rarity !== 'epic' && !owned.has(i.id) && w[i.rarity])
    .map((i) => ({ id: i.id, weight: w[i.rarity] * (i.drop ? 2.5 : 1) }));
  if (!pool.length) return { type: 'gold', n: 6 };
  const kind = rng.next();
  if (kind < 0.28) {
    const sup = rng.weighted([
      { id: 'stew', weight: 4 }, { id: 'bandage', weight: 3 }, { id: 'fire-flask', weight: 2 }, { id: 'stink-egg', weight: 2 },
    ]);
    return { type: 'supply', id: sup.id, n: 1 };
  }
  const it = rng.weighted(pool);
  return { type: 'item', id: it.id };
}

// ---------------------------------------------------------------- choice rooms

/**
 * Choice rooms share one shape:
 *   { id, kind, name, text, weight, options: [{ id, label, skill, dc, win, lose }] }
 * skill = 'search' | 'sneak' | 'fight' | 'lore' | 'talk' | 'luck' | null (no roll, just win).
 * win/lose = { text, fx: [...] }.
 * fx: { t:'hp', n } | { t:'gold', n: n | [lo,hi] } | { t:'loot', tier } | { t:'item', id }
 *   | { t:'supply', id, n } | { t:'combat', foes:[...], surprise, preDamage, drop, gold, label }
 *   | { t:'heal-all', pct } | { t:'rest' } | { t:'loyalty', n } | { t:'spend', n }
 */
export const CHOICE_ROOMS = [
  // ---- traps
  {
    id: 'dart-corridor', kind: 'trap', weight: 3, name: 'The Corridor of Many Little Holes',
    text: 'The walls are polka-dotted with neat round holes, each one exactly the size of a bad idea. The floor tiles are a suspiciously friendly shade of clean.',
    options: [
      { id: 'search', label: 'Hunt for the trigger tile (search)', skill: 'search', dc: 12,
        win: { text: 'There. A tile with a smug little rim. You step around it, and all those holes sulk.', fx: [{ t: 'gold', n: [1, 3] }] },
        lose: { text: 'You find the tile with your foot. A cloud of darts finds the rest of you.', fx: [{ t: 'hp', n: -3 }] } },
      { id: 'dash', label: 'Sprint it, elbows out (fight)', skill: 'fight', dc: 11,
        win: { text: 'You run so fast the darts file a complaint about your tail lights. You come out unpunctured, and rather pleased.', fx: [] },
        lose: { text: 'Two of them get you in the seat of the britches. Dignity is a vague memory.', fx: [{ t: 'hp', n: -2 }] } },
      { id: 'rhyme', label: 'Read the rhymes on the wall (lore)', skill: 'lore', dc: 12,
        win: { text: '"Skip the cream and skip the white, step on grey and you\'re all right." You step on grey. It is, in fact, all right.', fx: [{ t: 'supply', id: 'bandage', n: 1 }] },
        lose: { text: 'You get most of the rhyme. The darts take issue with the last line.', fx: [{ t: 'hp', n: -2 }] } },
    ],
  },
  {
    id: 'chandelier-trap', kind: 'trap', weight: 2.5, name: 'The Sagging Chandelier',
    text: 'A great iron chandelier hangs low over the only way through, creaking in a draft that is not there. A single candle remains lit, for atmosphere.',
    options: [
      { id: 'sneak', label: 'Slip under it, quietly (sneak)', skill: 'sneak', dc: 12,
        win: { text: 'You tiptoe beneath the chandelier like a thief at a lullaby. It does not so much as clink.', fx: [] },
        lose: { text: 'A boot scrapes. The chandelier drops six inches and thinks about it. It thinks about it on your shoulder.', fx: [{ t: 'hp', n: -3 }] } },
      { id: 'cut', label: 'Cut the rope and be done (fight)', skill: 'fight', dc: 12,
        win: { text: 'CRASH. A little rubble, a lot of dust, and a surprising number of old coins from the ceiling plaster.', fx: [{ t: 'gold', n: [3, 6] }] },
        lose: { text: 'The rope parts. The chandelier lands wrong. A candle-holder gets your ear.', fx: [{ t: 'hp', n: -2 }] } },
      { id: 'look', label: 'Study the winch and chain (search)', skill: 'search', dc: 11,
        win: { text: 'A pin, a counterweight, and a note that says "DO NOT". You do not. You step around.', fx: [{ t: 'supply', id: 'stink-egg', n: 1 }] },
        lose: { text: 'You study it so hard that you walk into the winch. It hurts less than the embarrassment.', fx: [{ t: 'hp', n: -2 }] } },
    ],
  },
  {
    id: 'slippery-stair', kind: 'trap', weight: 2, name: 'The Polished Staircase',
    text: 'Someone has waxed the stairs. Whoever it was is gone, but the habit was strong, and the wax is as thick as frosting.',
    options: [
      { id: 'balance', label: 'Walk the banister (sneak)', skill: 'sneak', dc: 12,
        win: { text: 'You walk the banister like a cat on a very grumpy fence. Neat.', fx: [] },
        lose: { text: 'You get halfway before gravity files a motion. The motion is carried.', fx: [{ t: 'hp', n: -3 }] } },
      { id: 'sand', label: 'Scatter dust and rubble for grip (search)', skill: 'search', dc: 11,
        win: { text: 'A little grit, a little grace. You climb it like a ladder and find a coin in the wax.', fx: [{ t: 'gold', n: [1, 4] }] },
        lose: { text: 'The grit rolls. You roll with it. All the way down.', fx: [{ t: 'hp', n: -2 }] } },
      { id: 'slide', label: 'Slide down it on purpose (fight)', skill: 'fight', dc: 10,
        win: { text: 'WHEEEE. You arrive at the bottom upright, flushed, and a little in love with the staircase.', fx: [] },
        lose: { text: 'WHEEE... oof. Stairs end. Floors do not.', fx: [{ t: 'hp', n: -2 }] } },
    ],
  },
  // ---- treasure
  {
    id: 'tidy-chest', kind: 'treasure', weight: 3, name: 'A Suspiciously Tidy Chest',
    text: 'In a room of dust and cobwebs sits a single chest, spotless, polished, and positioned with the care of an ambush.',
    options: [
      { id: 'pick', label: 'Pick the lock (sneak)', skill: 'sneak', dc: 12,
        win: { text: 'Click. The chest sighs like an old friend and gives up its secrets.', fx: [{ t: 'loot', tier: 'good' }, { t: 'gold', n: [2, 5] }] },
        lose: { text: 'A tiny needle takes a very small revenge.', fx: [{ t: 'hp', n: -2 }, { t: 'loot', tier: 'low' }] } },
      { id: 'smash', label: 'Smash it open (fight)', skill: 'fight', dc: 10,
        win: { text: 'The lid goes one way. The lock goes the other. The contents land in your lap.', fx: [{ t: 'loot', tier: 'low' }, { t: 'gold', n: [2, 4] }] },
        lose: { text: 'It bounces your blow and lands one back. Bruise on the shin, nothing in the chest but dust.', fx: [{ t: 'hp', n: -2 }] } },
      { id: 'inspect', label: 'Inspect every hinge first (search)', skill: 'search', dc: 11,
        win: { text: 'A hidden catch. A hidden drawer. A hidden, deeply satisfied sigh.', fx: [{ t: 'loot', tier: 'good' }] },
        lose: { text: 'Nothing found, nothing happens, and you feel slightly watched.', fx: [{ t: 'gold', n: 1 }] } },
    ],
  },
  {
    id: 'pantry', kind: 'treasure', weight: 2.5, name: 'The Pantry of Questionable Foods',
    text: 'Shelves of jars, each labeled in handwriting that gets more panicked toward the end. A pot is still warm. Nobody has lit a fire in two hundred years.',
    options: [
      { id: 'forage', label: 'Forage the clean shelves (search)', skill: 'search', dc: 10,
        win: { text: 'Behind the pickled things: stew, bandage linen, and a jar labeled "Not Evil".', fx: [{ t: 'supply', id: 'stew', n: 1 }, { t: 'supply', id: 'bandage', n: 1 }] },
        lose: { text: 'You find mostly vinegar. A jar tips and baptizes your boots.', fx: [{ t: 'supply', id: 'bandage', n: 1 }] } },
      { id: 'taste', label: 'Taste the warm pot (a gamble)', skill: 'luck', dc: 9,
        win: { text: 'It is stew. It is actually good stew. You are not sure you should have trusted that, but you did.', fx: [{ t: 'hp', n: 5 }] },
        lose: { text: 'It is not stew. It is something older and sillier. You feel a bit better about nothing and worse about everything.', fx: [{ t: 'hp', n: -2 }] } },
      { id: 'leave-tip', label: 'Leave a coin for the cook (2 gold)', skill: null, dc: 0, cost: 2,
        win: { text: 'A ghostly hand reaches out, takes the coin, and presses a warm bundle into yours. "Thank you for visiting."', fx: [{ t: 'spend', n: 2 }, { t: 'supply', id: 'stew', n: 2 }] }, lose: { text: '', fx: [] } },
    ],
  },
  {
    id: 'dressing-room', kind: 'treasure', weight: 2, name: "The Dead Duke's Dressing Room",
    text: 'Wardrobes, hat stands, mirrors. A small bell on the dresser rings when you enter and rings again, politely, to ask you to leave.',
    options: [
      { id: 'rummage', label: 'Rummage the wardrobes (search)', skill: 'search', dc: 11,
        win: { text: 'Behind forty identical capes you find the one with the good pockets.', fx: [{ t: 'loot', tier: 'good' }] },
        lose: { text: 'The wardrobe is mostly moths in a coat. The moths take offense.', fx: [{ t: 'hp', n: -1 }, { t: 'gold', n: [1, 2] }] } },
      { id: 'flatter', label: 'Compliment the mirror (talk)', skill: 'talk', dc: 11,
        win: { text: 'The mirror blushes. "Take whatever you like, darling. Just promise to come back."', fx: [{ t: 'loot', tier: 'low' }, { t: 'gold', n: [3, 6] }] },
        lose: { text: 'The mirror finds your outfit "adventurous" in the way a scream is adventurous.', fx: [{ t: 'hp', n: -1 }] } },
    ],
  },
  // ---- events
  {
    id: 'ghost-butler', kind: 'event', weight: 3, name: 'The Ghost Who Still Announces People',
    text: 'A transparent butler in a very crisp collar clears his throat. "May I announce... oh. I do not know your names. How rude of me to ask."',
    options: [
      { id: 'talk', label: 'Give him your best introduction (talk)', skill: 'talk', dc: 11,
        win: { text: '"The most distinguished guests in two centuries!" He passes you a tray: coins, a wrapped stew, and a small napkin saying "Tip well."', fx: [{ t: 'gold', n: [4, 7] }, { t: 'supply', id: 'stew', n: 1 }] },
        lose: { text: 'He announces you incorrectly, loudly, to nobody. Something upstairs wakes up and rolls over.', fx: [{ t: 'hp', n: -1 }] } },
      { id: 'lore', label: 'Quiz him on castle history (lore)', skill: 'lore', dc: 12,
        win: { text: 'His whole afterlife lights up. He draws you a map of the back halls in dust and gives you a coin purse he "found".', fx: [{ t: 'gold', n: [3, 5] }, { t: 'loyalty', n: 1 }] },
        lose: { text: 'You get the Duke\'s name wrong. He gets very quiet in a very cold way.', fx: [{ t: 'hp', n: -2 }] } },
      { id: 'ignore', label: 'Walk past with a nod', skill: null, dc: 0,
        win: { text: 'He announces your back. It sounds important.', fx: [] }, lose: { text: '', fx: [] } },
    ],
  },
  {
    id: 'birdcage', kind: 'event', weight: 2.5, name: 'The Goblin in the Birdcage',
    text: 'A goblin sits in a hanging cage the size of a laundry basket, arms folded, eating a pigeon leg. "Oh good. Rescue. Finally. I was going to start screaming."',
    options: [
      { id: 'free', label: 'Pick the cage lock (sneak)', skill: 'sneak', dc: 11,
        win: { text: '"Name\'s Glim. Take this. And these." A pouch, two stink eggs, and a surprisingly warm handshake.', fx: [{ t: 'gold', n: [4, 8] }, { t: 'supply', id: 'stink-egg', n: 2 }] },
        lose: { text: 'The lock bites. So does Glim, thankfully only the sleeve. "Sorry. Reflex."', fx: [{ t: 'hp', n: -1 }] } },
      { id: 'bargain', label: 'Bargain for the key (talk)', skill: 'talk', dc: 11,
        win: { text: 'He hands over a key, a coin, and his whole life story. You skip most of it.', fx: [{ t: 'gold', n: [3, 6] }, { t: 'loyalty', n: 1 }] },
        lose: { text: 'He haggles you down to nothing. He is quite good at this.', fx: [{ t: 'spend', n: 2 }] } },
      { id: 'leave', label: 'Leave him. He\'s fine.', skill: null, dc: 0,
        win: { text: '"HEY. I HEARD THAT." You hear him for a long time.', fx: [] }, lose: { text: '', fx: [] } },
    ],
  },
  {
    id: 'portrait', kind: 'event', weight: 2.5, name: 'The Portrait That Asks Riddles',
    text: 'A painted noblewoman with a very patient smile says, "Answer me this, and I shall open the way. Fail, and I shall be gentle about it. Liar. I shall not."',
    options: [
      { id: 'riddle', label: 'Answer her riddle (lore)', skill: 'lore', dc: 12,
        win: { text: '"A candle!" you say, because it is always a candle. She swings aside. Behind is a niche with something shiny.', fx: [{ t: 'loot', tier: 'good' }] },
        lose: { text: '"Wrong," she says, sweetly, and a frame corner drops on your foot.', fx: [{ t: 'hp', n: -2 }] } },
      { id: 'charm', label: 'Flatter her instead (talk)', skill: 'talk', dc: 12,
        win: { text: '"Oh, you flatterer." She blushes in oil paint. The wall swings wide and presses a purse into your hand.', fx: [{ t: 'gold', n: [4, 7] }] },
        lose: { text: '"My nose is not THAT long." She is quite sure about it.', fx: [{ t: 'hp', n: -1 }] } },
    ],
  },
  {
    id: 'fountain', kind: 'event', weight: 2.5, name: 'The Fountain of Lukewarm Wishes',
    text: 'A cracked marble fountain, half full of green water and entirely full of old coins. A sign says: WISHES, 2 GOLD. TAKE NOTHING. A smaller sign: (THIS IS A TRAP).',
    options: [
      { id: 'wish', label: 'Toss in 2 gold and wish (heal 5)', skill: null, dc: 0, cost: 2,
        win: { text: 'The water turns clear for a breath. Warmth rolls over you like a good rumor.', fx: [{ t: 'spend', n: 2 }, { t: 'heal-all', pct: 0.35 }] }, lose: { text: '', fx: [] } },
      { id: 'drink', label: 'Drink from it (a gamble)', skill: 'luck', dc: 10,
        win: { text: 'It tastes like coins and clean thoughts. You feel good in a way that costs nothing.', fx: [{ t: 'hp', n: 4 }] },
        lose: { text: 'It tastes like what it looks like. Your stomach files a stern memo.', fx: [{ t: 'hp', n: -2 }] } },
      { id: 'steal', label: 'Scoop the coins (sneak)', skill: 'sneak', dc: 11,
        win: { text: 'Your fingers find a handful and flee. The fountain says nothing, which is almost worse.', fx: [{ t: 'gold', n: [5, 9] }] },
        lose: { text: 'A hand of green water grabs your wrist. It lets go, but it does it slowly.', fx: [{ t: 'hp', n: -2 }] } },
    ],
  },
  {
    id: 'mimic-offer', kind: 'event', weight: 1.6, name: 'A Very Friendly Chest',
    text: 'A chest sits in the corridor, lid slightly open, wagging. Not literally. It is just that kind of chest. A little drool pools at the hinge.',
    options: [
      { id: 'open', label: 'Open it, whatever happens', skill: null, dc: 0,
        win: { text: 'The chest says "WELCOME!" with all of its teeth.', fx: [{ t: 'combat', foes: ['mimic'], surprise: 'foes', drop: 'rich', gold: 6, label: 'The chest bites first.' }] }, lose: { text: '', fx: [] } },
      { id: 'probe', label: 'Poke it with something long (search)', skill: 'search', dc: 11,
        win: { text: 'It bites the stick. That is not a normal reaction. You hit it while it is chewing.', fx: [{ t: 'combat', foes: ['mimic'], surprise: 'party', drop: 'rich', gold: 6, label: 'You found it before it found you.' }] },
        lose: { text: 'It lunges. The stick is gone. So is the mood.', fx: [{ t: 'combat', foes: ['mimic'], surprise: 'foes', drop: 'rich', gold: 6 }] } },
      { id: 'skip', label: 'Politely decline', skill: null, dc: 0,
        win: { text: 'The chest watches you go like a dog watching a door close.', fx: [] }, lose: { text: '', fx: [] } },
    ],
  },
];

/** Rest rooms: guaranteed before the boss. */
export const REST_ROOMS = [
  {
    id: 'chapel-nook', kind: 'rest', name: 'A Little Chapel Nook',
    text: 'A cracked stone saint stands in a corner nook, hands outstretched as if to say "it will be fine". The candles are lit. They are not your candles. They do not seem to mind.',
  },
  {
    id: 'scullery-hearth', kind: 'rest', name: 'A Scullery Hearth',
    text: 'A little hearth has clung to life in the old scullery. There is a stool, a kettle, and a kind of silence that has not made a single threat yet.',
  },
  {
    id: 'laundry-loft', kind: 'rest', name: 'The Laundry Loft',
    text: 'A heap of clean sheets, a skylight, and a sleeping bat who opens one eye and decides you are fine. The air smells like soap and nobody having died in here.',
  },
];

// ---------------------------------------------------------------- set pieces (hand-written)

export const SET_PIECES = [
  {
    id: 'banquet', kind: 'set', weight: 3, name: 'The Banquet of the Unfinished Course',
    text: 'A long table runs the length of a hall, laid for forty. The guests are skeletons in fine hats, frozen mid-toast. A single tureen steams. "Do sit," says a voice from nowhere. "The soup is nearly ready. It has been nearly ready for two hundred years."',
    options: [
      { id: 'sneak', label: 'Creep past the table (sneak)', skill: 'sneak', dc: 13,
        win: { text: 'You pass behind forty guests without a single clink. At the end of the table you find the dessert: a velvet pouch and a very old ring.', fx: [{ t: 'gold', n: [5, 8] }, { t: 'item', id: 'hollow-signet' }] },
        lose: { text: 'A fork drops. Forty skulls turn as one. "WE DO NOT SERVE LATECOMERS."', fx: [{ t: 'combat', foes: ['skeleton-footman', 'skeleton-footman', 'candle-wight'], surprise: 'foes', drop: 'hollow-signet', gold: 8, label: 'The banquet turns on you.' }] } },
      { id: 'dine', label: 'Take a seat and be charming (talk)', skill: 'talk', dc: 13,
        win: { text: 'You compliment the soup (empty), the hats (grand), and the toast (unfinished). A skeleton weeps dust. They press a ring and a bag of coins into your hand and call you "the most polite thing to happen in a century".', fx: [{ t: 'item', id: 'hollow-signet' }, { t: 'gold', n: [4, 7] }, { t: 'loyalty', n: 1 }] },
        lose: { text: 'You call the soup "lovely" and it is, in fact, a tureen of ash. Forty guests rise at once.', fx: [{ t: 'combat', foes: ['skeleton-footman', 'skeleton-footman', 'skeleton-crossbow'], surprise: null, drop: 'hollow-signet', gold: 8 }] } },
      { id: 'flip', label: 'Flip the table and charge!', skill: null, dc: 0,
        win: { text: 'You flip the table. Forty hats go airborne. A great deal of plates are suddenly your problem.', fx: [{ t: 'combat', foes: ['skeleton-footman', 'skeleton-footman', 'candle-wight'], surprise: 'party', drop: 'hollow-signet', gold: 8, preDamage: 2, label: 'The table is flipped. The guests are rattled.' }] }, lose: { text: '', fx: [] } },
    ],
  },
  {
    id: 'armory-reginald', kind: 'set', weight: 2.6, name: "Sir Reginald's Armory",
    text: 'A plaque reads: SIR REGINALD, KEEPER OF THE ARMS. Below it, a tall suit of polished plate is being buffed by a ghostly cloth, held by nothing. The cloth sees you. The cloth stops. "That," says a voice, "was a freshly polished floor."',
    options: [
      { id: 'apologize', label: 'Apologize for the footprints (talk)', skill: 'talk', dc: 12,
        win: { text: 'The cloth goes soft. "No harm. Few visit." Reginald, who is the cloth, leaves his best breastplate on the stand and goes back to polishing.', fx: [{ t: 'item', id: 'reginald-plate' }, { t: 'gold', n: [2, 4] }] },
        lose: { text: '"FOOTPRINTS." The armor rises. All of it.', fx: [{ t: 'combat', foes: ['armor-haunt', 'armor-haunt'], surprise: 'foes', drop: 'reginald-plate', gold: 8 }] } },
      { id: 'strike', label: 'Hit the cloth before it hits you (fight)', skill: 'fight', dc: 12,
        win: { text: 'Your swing finds the polishing rag. A gasp from nowhere. The armor lurches around unsteadily, off-balance and furious.', fx: [{ t: 'combat', foes: ['armor-haunt', 'armor-haunt'], surprise: 'party', drop: 'reginald-plate', gold: 8, label: 'You got the first blow in.' }] },
        lose: { text: 'The rag blocks you with the dignity of a thing that has seen worse. The suits wake.', fx: [{ t: 'combat', foes: ['armor-haunt', 'armor-haunt'], surprise: null, drop: 'reginald-plate', gold: 8 }] } },
    ],
  },
  {
    id: 'chandelier-gallery', kind: 'set', weight: 2.4, name: 'The Gallery of the Great Chandelier',
    text: 'A vast crystal chandelier hangs above a hall of milling, restless guests: wights in tarnished silver, humming like bees in a bad mood. The rope that holds the chandelier is tied to a hook by the door. You are standing next to the hook.',
    options: [
      { id: 'drop', label: 'Cut the rope. Drop the chandelier. (fight)', skill: 'fight', dc: 11,
        win: { text: 'CRRRASH. Crystal rain. The wights shriek, flicker, and then look up at you like one very bruised audience.', fx: [{ t: 'combat', foes: ['candle-wight', 'candle-wight', 'skeleton-crossbow'], surprise: 'party', preDamage: 4, drop: 'chandelier-prism', gold: 8, label: 'The chandelier lands on the audience.' }] },
        lose: { text: 'The rope refuses to be cut. Then it is cut. All at once. From the wrong end.', fx: [{ t: 'hp', n: -2 }, { t: 'combat', foes: ['candle-wight', 'candle-wight', 'skeleton-crossbow'], surprise: 'foes', drop: 'chandelier-prism', gold: 8 }] } },
      { id: 'sneak', label: 'Cross the room unseen (sneak)', skill: 'sneak', dc: 13,
        win: { text: 'You are a draft, a shadow, a faint sense of regret. At the far side hangs a prism from the chandelier\'s lower arm. You pocket it.', fx: [{ t: 'item', id: 'chandelier-prism' }] },
        lose: { text: 'A sneeze. Yours. Thirty wights turn.', fx: [{ t: 'combat', foes: ['candle-wight', 'candle-wight', 'skeleton-crossbow'], surprise: 'foes', drop: 'chandelier-prism', gold: 8 }] } },
    ],
  },
];

// ---------------------------------------------------------------- boss room

export const BOSS_ROOM = {
  id: 'throne',
  name: 'The Hollow Court',
  text: 'The doors are too tall to be friendly. Beyond them: a long hall, a throne with no one on it, and a tall knight in black-iron plate standing very correctly beside it, helm under one arm, one blue flame burning where his face should be.',
  intro: [
    '"Ah. Visitors," says the knight, in a voice like a ledger being opened.',
    '"I am Sir Percival Gloomwick, Knight-Marshal of Blackmere, keeper of the Hollow Court, defender of a throne no one has sat in for two hundred years. I am dead. I am very busy."',
    'He sets the helm on his head with great ceremony. It is slightly crooked. He fixes it. "En garde. Or whatever you do now."',
  ],
};

// ---------------------------------------------------------------- run generation

function weightedPick(rng, items, key = 'weight') {
  const total = items.reduce((s, i) => s + (i[key] ?? 1), 0);
  let r = rng.next() * total;
  for (const item of items) { r -= item[key] ?? 1; if (r <= 0) return item; }
  return items[items.length - 1];
}

function foeCount(rng, partySize, idx) {
  // Party size counts the hero. Solo play gets lighter fights; a full company gets more foes.
  let n = { 1: 1, 2: 2, 3: 2, 4: 3 }[partySize] || 2;
  const bump = idx >= 2 ? (partySize === 1 ? 0.25 : 0.45) : (partySize === 1 ? 0 : 0.15);
  if (rng.next() < bump) n += 1;
  return Math.max(1, Math.min(4, n));
}

export function rollFoes(rng, flavor, partySize, idx) {
  const n = foeCount(rng, partySize, idx);
  const out = [];
  for (let i = 0; i < n; i++) out.push(weightedPick(rng, flavor.foes).id);
  return out;
}

export function generateRun(rng, partySize) {
  const total = rng.int(5, 7);
  const rolled = total - 2; // last = boss; second to last = rest
  const types = [];
  let combats = 0;
  for (let i = 0; i < rolled; i++) {
    let pick;
    for (let tries = 0; tries < 12; tries++) {
      pick = weightedPick(rng, ROOM_WEIGHTS).type;
      const prev = types[i - 1];
      const prev2 = types[i - 2];
      if (prev === pick && prev2 === pick) continue;
      if (pick === 'combat' && combats >= 3) continue;
      if (i === 0 && pick === 'trap') continue;
      break;
    }
    if (pick === 'combat') combats += 1;
    types.push(pick);
  }
  // Guard rail: at least two fights before the boss.
  for (let i = 0; combats < 2 && i < types.length; i++) {
    if (types[i] !== 'combat') { types[i] = 'combat'; combats += 1; }
  }
  // Hand-written set pieces take 1 (or 2) of the rolled slots.
  const setCount = total >= 6 && rng.next() < 0.5 ? 2 : 1;
  const setPool = [...SET_PIECES];
  const setIdxs = [];
  for (let k = 0; k < setCount && setPool.length; k++) {
    const candidates = types.map((_, i) => i).filter((i) => !setIdxs.includes(i) && i >= 1);
    if (!candidates.length) break;
    const idx = candidates[Math.floor(rng.next() * candidates.length)];
    const sp = weightedPick(rng, setPool);
    setPool.splice(setPool.indexOf(sp), 1);
    setIdxs.push(idx);
    types[idx] = `set:${sp.id}`;
  }
  const usedFlavors = new Set();
  const usedChoice = new Set();
  const rooms = types.map((type, idx) => {
    if (type === 'combat') {
      const pool = COMBAT_ROOMS.filter((r) => !usedFlavors.has(r.id));
      const flavor = weightedPick(rng, pool.length ? pool : COMBAT_ROOMS);
      usedFlavors.add(flavor.id);
      return { type: 'combat', tid: flavor.id, foes: rollFoes(rng, flavor, partySize, idx) };
    }
    if (type.startsWith('set:')) return { type: 'set', tid: type.slice(4) };
    const pool = CHOICE_ROOMS.filter((r) => r.kind === type && !usedChoice.has(r.id));
    const room = weightedPick(rng, pool.length ? pool : CHOICE_ROOMS.filter((r) => r.kind === type));
    usedChoice.add(room.id);
    return { type, tid: room.id };
  });
  const rest = REST_ROOMS[Math.floor(rng.next() * REST_ROOMS.length)];
  rooms.push({ type: 'rest', tid: rest.id });
  rooms.push({ type: 'boss', tid: BOSS_ROOM.id, foes: ['percival', 'skeleton-footman'] });
  return rooms;
}

export function getChoiceRoom(type, tid) {
  if (type === 'set') return SET_PIECES.find((r) => r.id === tid) || null;
  if (type === 'rest') return REST_ROOMS.find((r) => r.id === tid) || null;
  return CHOICE_ROOMS.find((r) => r.id === tid) || null;
}

export function getCombatRoom(tid) {
  return COMBAT_ROOMS.find((r) => r.id === tid) || null;
}

export function roomName(room) {
  if (!room) return '';
  if (room.type === 'combat') return getCombatRoom(room.tid)?.name || 'A hall';
  if (room.type === 'boss') return BOSS_ROOM.name;
  return getChoiceRoom(room.type, room.tid)?.name || 'A room';
}

export const ROOM_ICON = { combat: 'sword', trap: 'trap', treasure: 'chest', event: 'spark', set: 'star', rest: 'flame', boss: 'skull' };

export { SUPPLIES, addSupply, useSupplyItem, supplyCount, getItem };

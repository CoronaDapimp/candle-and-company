/** Scene text and tables. The hero catalog lives in catalog.js. */

export const DEFAULT_NAME = 'Wanderer';

export const LOYALTY = {
  min: 0,
  max: 100,
  help: 15,
  helpSuccessBonus: 5,
  abandon: -20,
  contest: 10,
  listen: 6,
  ignoreAdvice: -6,
};

export const CHECKS = {
  help: { label: 'Backing Rook', bonusKey: 'talk', dc: 12 },
  abandon: { label: 'Staying out of it', bonusKey: 'sneak', dc: 10 },
  contest: { label: 'A bout in the yard', bonusKey: 'fight', dc: 12 },
  postern: { label: 'The postern door', bonusKey: 'search', dc: 12 },
  hound: { label: 'Past the hound', bonusKey: 'sneak', dc: 12 },
  ford: { label: 'The roadside ditch', bonusKey: 'fight', dc: 11 },
};

export const CHOICES = [
  { id: 'help', label: "That's right. We're partners." },
  { id: 'abandon', label: "I've never met this person." },
  { id: 'contest', label: 'Settle it with blunted blades in the yard.' },
];

export const LANE_CHOICES = [
  { id: 'postern', label: 'Check the postern door.' },
  { id: 'hound', label: 'Slip past the sleeping hound.' },
  { id: 'ford', label: 'Ford the roadside ditch.' },
];

export function openingText(player) {
  const name = player.name;
  const note = player.arrivalNote;
  const lead =
    `The door of the Rusty Flagon slaps shut behind you, and the cold stays outside, where it belongs. The inn sits in the shadow of Blackmere Castle like a cat that has found a warm stove. Firelight, spilled ale, a fiddle playing a song it only half remembers. At the next table, travelers swap rumors of a locked crypt, a cave full of echoes, and a dungeon the castle swears is "just storage."`;
  return note ? `${lead}\n\n${note}` : lead;
}

export function partyEntrance(party) {
  if (!party.length) {
    return 'You came in alone, which is either brave or a sign that you have not yet made better plans.';
  }
  const names = party.map((c) => c.name);
  if (names.length === 1) return `${names[0]} came in with you, trying to look as if this was the plan.`;
  if (names.length === 2) return `${names[0]} and ${names[1]} came in with you, already arguing, very quietly, about the best table.`;
  return `${names[0]}, ${names[1]}, and ${names[2]} came in with you, which makes this suddenly look like a company.`;
}

export function meetingText(player, party) {
  const name = player.name;
  const rookInParty = party.some((c) => c.id === 'rook');
  const hook = rookInParty
    ? `The sellsword — Rook Venn, who slipped ahead to the bar "for one look around" — spots you like a man who has just been thrown a rope.\n\n"There you are, ${name}! Tell Sir Aldous we rode together all last winter. I would never lift a purse from a man with such committed footwear."`
    : `The sellsword — Rook Venn, by the grin, and a stranger to you until this exact second — spots you like a man who has just been thrown a rope.\n\n"There you are, ${name}! Tell Sir Aldous we rode together all last winter. I would never lift a purse from a man with such committed footwear."`;
  return (
    `At the bar, a knight with extremely sincere boots is poking a finger into a lean sellsword's chest.\n\n"That was my purse, Venn."\n\n${hook}\n\nThe fiddle holds a note. Several regulars lean in, hoping this becomes a story.`
  );
}

export const OUTCOMES = {
  help: {
    success: (name) =>
      `You sell it. You even add a detail about a snowed-in barn and a shared last apple. Sir Aldous looks from your face to Rook's, then sighs like a man quietly deflating.\n\n"Fine. Perhaps I dropped it in the yard."\n\nRook slides a purse along the bar — maybe even the right purse — and murmurs, "I owe you one, partner. Careful. I keep score."`,
    fail: (name) =>
      `Your voice does a small, traitorous squeak on the word "partners." Sir Aldous squints.\n\n"Last winter he was in jail, and you have the look of someone who just walked in from the road."\n\nThe tavern laughs, not unkindly. Rook still claps your shoulder. "A valiant try. Next time blink less." Sir Aldous takes his purse. Rook is out a few coins and, surprisingly, not out a maybe-friend.`,
  },
  abandon: {
    success: (name) =>
      `"Never seen him," you say, like a person who would like to keep their teeth. Sir Aldous nods, satisfied, and hauls Rook toward the door by one strap of his baldric.\n\nRook looks back, smile thin as a knife. "Thanks for the warmth, stranger."`,
    fail: (name) =>
      `You tell the truth. Sir Aldous thanks you — then decides anyone this close to Rook can empty their pockets too. There is a clumsy pat-down, a dropped mug, and you escape a fine by promising never to have friends again.\n\nRook, being dragged past, mutters, "I would have lied for you. Just so you know."`,
  },
  contest: {
    success: (name) =>
      `The yard is mud, lanterns, and an audience that has paid in peanuts. Blunted practice blades. You and Sir Aldous tap, slip, and you hook his ankle with more luck than glory. He sits down in a puddle with a knightly oof.\n\nRook whoops, then helps the knight up, because even a possible rival has an audience. "Round's on me," Rook says, "and ${name} drinks free. I like your style."`,
    fail: (name) =>
      `You last a respectable four clangs and then sit down in the same puddle as your pride. The tavern applauds anyway. Rook offers you a hand and a worse joke: "We can tell people the knight fell up."\n\nSir Aldous, to his credit, buys the round. "A fair bout. The purse was probably in my other armor."`,
  },
};

export function powerOutcome(powerId, actionId, name) {
  const key = `${powerId}:${actionId}`;
  const lines = {
    'honeyed-word:help':
      `You do not even raise your voice. You just sound like the sort of person who has always known Rook, and would be disappointed in anyone who had not. Sir Aldous believes you because it would be rude not to.\n\nRook's eyebrows go up, then down, then into a grin. "I owe you one, ${name}. That was professionally done."`,
    'hall-howl:help':
      `You throw your head back and loose a shout that belongs in a winter hall. Mugs hop. Sir Aldous's mustache twitches. He takes a step back, suddenly very interested in the ceiling.\n\n"Right. Yes. Partners. Obviously."\n\nRook whispers, "I am going to steal that. Fair warning."`,
    'hall-howl:contest':
      `You give the Hall-Howl just as the blades come up. Sir Aldous flinches, which is not in any knightly manual you have read, and the first pass is already yours.`,
    'second-wind:contest':
      `Halfway through, your legs remember they have another mile in them. Second Wind catches the bout by the collar and gives it a shake.`,
    'blood-price:contest':
      `You set your shoulders like a battering ram and spend Blood-Price on one honest blow. The practice blade makes a very sincere sound.`,
    'cinder-veil:contest':
      `Sparks crawl along your sleeves. Sir Aldous blinks, you feint, and Cinder Veil makes the bout look a lot more expensive than it is.`,
    'soft-word:hound':
      `You murmur a Soft Word to the hound. It opens one eye, yawns in a wounded, official way, and goes back to dreaming about soup.`,
    'hall-howl:hound':
      `The Hall-Howl is perhaps more hound than the hound had budgeted for. It bolts under a cart and declines to be involved.`,
    'night-lamp:postern':
      `Night-Lamp Eyes turn the shadow under the arch into something honest. You see the postern, the scratch marks, and the cheap lock as if someone had hung a lantern for you.`,
    'second-wind:ford':
      `The ditch is colder than it looks. Second Wind gets you to the far bank with most of your dignity still attached.`,
    'blood-price:ford':
      `You treat the ditch as if it started it. Blood-Price, it turns out, also works on mud.`,
  };
  return lines[key] || null;
}

export function closingText(choiceId, { rookJoined, rookInParty } = {}) {
  if (choiceId === 'abandon') {
    return `The Flagon settles, a little quieter for you than it was. Somewhere above the thatch, Blackmere Castle keeps its secrets — crypt, cave, and dungeon included. Rook will remember this. The lane outside still leads toward the walls, if you want a look before the night is over.`;
  }
  const rookBit = rookJoined
    ? 'Rook knocks his mug against yours, already talking like he is invited.'
    : rookInParty
      ? 'Rook knocks his mug against yours.'
      : 'Rook lifts his mug from across the room, which is almost the same thing.';
  return `The Flagon settles back into songs it only half knows. ${rookBit} Somewhere above the thatch, Blackmere Castle keeps its secrets — crypt, cave, and dungeon included. The lane outside still leads toward the walls, if you want a look before the night is over.`;
}

export const YOU_LINES = {
  help: "That's right. We're partners.",
  abandon: "I've never met this person.",
  contest: 'Enough talk. Blunted blades in the yard.',
  postern: 'You head for the postern door.',
  hound: 'You try to slip past the hound.',
  ford: 'You take the roadside ditch.',
  lane: 'You step out toward the castle lane.',
  night: "That's enough adventure for one night.",
};

export const FREE_TEXT_MAP = [
  { id: 'help', pattern: /\b(help|lie|partner|back|cover|yes|right|we are|we're)\b/i },
  { id: 'abandon', pattern: /\b(never|truth|don't know|dont know|stranger|not him|no|honest)\b/i },
  { id: 'contest', pattern: /\b(fight|sword|blade|yard|bout|duel|contest|spar|settle)\b/i },
  { id: 'lane', pattern: /\b(lane|castle|outside|out|wall|walk)\b/i },
  { id: 'shop', pattern: /\b(shop|buy|peddler|mags|cart|sell|trade)\b/i },
  { id: 'night', pattern: /\b(night|sleep|stay|done|enough|bed|rest)\b/i },
  { id: 'postern', pattern: /\b(door|postern|gate|lock|check|search)\b/i },
  { id: 'hound', pattern: /\b(hound|dog|animal|sneak|slip|past)\b/i },
  { id: 'ford', pattern: /\b(ditch|ford|water|moat|cross|wade)\b/i },
];

export function companionTavernLine(companion, choiceId, success) {
  const lines = {
    mira: {
      help: 'Mira murmurs, "A kindness, even if it was a slightly sideways one."',
      abandon: 'Mira looks unhappy, but she does not contradict you in public. "We can still be decent later."',
      contest: 'Mira already has a clean rag out, just in case.',
    },
    branik: {
      help: 'Branik laughs once, like a barrel tipping. "Ha! I like a quick lie if it saves a fight. Or starts a better one."',
      abandon: 'Branik grunts. "Cold. Effective. I would have swung first."',
      contest: success
        ? 'Branik whoops loud enough to restart the fiddle. "That is how you make a friend. Or an audience."'
        : 'Branik offers you a forearm up. "You stayed standing longer than the puddle deserved."',
    },
    lyra: {
      help: 'Lyra mutters, "We have been here one song and you are already someone\'s alibi." She does not quite hide a smile.',
      abandon: 'Lyra, very softly: "Good. I like an exit with all of our pockets still attached."',
      contest: 'Lyra watches the blades, then the crowd, then the purses, in that order.',
    },
    rook: {
      help: null,
      abandon: null,
      contest: null,
    },
  };
  return lines[companion.id]?.[choiceId] || null;
}

export function laneText(player, party) {
  const company = party.length ? ` ${party[0].short || party[0].name} keeps pace beside you.` : '';
  const frost = player.resists?.includes('frost')
    ? ' The wind off the stones tries you, finds Frost-hide, and goes to bother someone else.'
    : ' The wind off the stones has an unkind opinion of your ears.';
  return (
    `You step out of the Flagon into a lane that climbs toward Blackmere Castle. Lanterns are few. The ditch beside the path is full of last week's rain, and a castle hound is asleep on a chain by a rusted postern.${frost}${company}\n\nThe door looks used. Recently. The night is not finished making decisions.`
  );
}

export const LANE_ADVICE = {
  lyra: { id: 'hound', text: 'Lyra touches your sleeve. "The hound. We go around, we go quiet."' },
  branik: { id: 'postern', text: 'Branik nods at the door. "If someone used it, we can use it. Let me try the handle."' },
  mira: { id: 'hound', text: 'Mira whispers, "Please do not pick a fight with a dog. I have a whole list of better ideas."' },
  rook: { id: 'ford', text: 'Rook eyes the ditch. "The front way is for people who like being announced. I vote mud."' },
};

export const LANE_OUTCOMES = {
  postern: {
    success: 'The postern is locked, but not honestly. Scratch marks ring the cheap iron, and a thread of dark wool is caught on a nail. Someone went this way tonight, in a hurry, and they will probably be back.',
    fail: 'You rattle the postern just enough to make it rattle you back. The lock holds. The hound sighs, as if disappointed in your technique. Whatever secret the door has, it is keeping it until later.',
  },
  hound: {
    success: 'You give the hound a wide, polite berth. It paddles its paws in a dream and does not wake. Beyond the chain you find a boot print in the clay, pointing up toward the castle — and a second print, slightly smaller, pointing back down.',
    fail: 'A twig announces you. The hound sits up, official and offended, and looses one bark that belongs to a larger dog. A shutter slams in the wall above. You freeze, smiling at nobody, until the hound decides you are boring and lies down again.',
  },
  ford: {
    success: 'The ditch is colder than it looks and deeper than it advertised. You come out the other side with wet shins and a better view of the postern\'s far edge — a loose stone, and a scratch that looks a lot like a mark left for a friend.',
    fail: 'The ditch wins the first round. You climb out wearing a new coat of clay, to quiet applause from a single unhelpful crow. You are across, if not impressive.',
  },
};

export function laneClosing(actionId) {
  return `That is as far as the night will take you. Blackmere Castle keeps its stones close, but the lane has already told a little truth: someone is using the old door, and they are not using it for honest deliveries. Tomorrow's tale starts here.`;
}

/** FOUND gear on the castle lane, on a successful check. */
export const LANE_LOOT = {
  postern: {
    item: 'gatewarden-gloves',
    where: 'tucked behind the postern lock',
    line: 'Behind a loose stone by the lock, someone has stashed a pair of thin, supple gloves. Finders keepers.',
    gold: 2,
    goldWhy: 'a few coins in the glove cuffs',
  },
  hound: {
    item: 'bone-charm',
    where: "dug up near the hound's chain",
    line: 'Where the hound has been digging, a carved bone charm pokes out of the clay. The hound is still asleep. For now.',
  },
  ford: {
    item: 'mudlark-boots',
    where: 'pulled out of the roadside ditch',
    line: 'Your foot hits something in the ditch: a perfectly good pair of boots, abandoned by someone in a hurry.',
  },
};

/** REWARDED gear when you take a companion's advice on the lane. */
export const ADVICE_GIFTS = {
  mira: { item: 'prayer-beads', line: 'Mira loops a string of blue beads over your head. "Small promises. Keep them."' },
  branik: { item: 'kettle-helm', line: 'Branik plunks a dented helm on your head. "I have three. This one has the best dent."' },
  lyra: { item: 'gatewarden-gloves', line: 'Lyra tosses you her spare gloves. "Quiet hands. Don\'t make me regret it."' },
  rook: { item: 'rook-ring', line: 'Rook flips you a ring. "Good call. Wear this. People trust a ring."' },
};

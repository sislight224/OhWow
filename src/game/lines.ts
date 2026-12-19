// Everything Glimmer, Rose and Ivy say, and the replies the player can pick.
// {name} is the player's name (or "friend"), {left} the stars still to find.

import type { DeathCause } from '../core/types';
import type { Mood } from './render';

export type Speaker = 'glimmer' | 'rose' | 'ivy';

/** A spoken line with the face Glimmer makes while saying it. */
export interface Line {
  text: string;
  mood?: Mood;
}

/** What a player's message is about. */
export type Intent =
  | 'greet' | 'howareyou' | 'praise' | 'cheer' | 'sorry' | 'thanks' | 'help' | 'count' | 'joke' | 'christmas'
  | 'love' | 'name' | 'askname' | 'who' | 'rose' | 'ivy' | 'scared' | 'bye' | 'mean' | 'laugh' | 'food'
  | 'quiet' | 'chatty' | 'yes' | 'no' | 'question' | 'unknown' | 'typename' | 'friend' | 'highfive' | 'brave';

/** Moments in play that change what Glimmer says and which replies are offered. */
export type Context = 'meet' | 'start' | 'default' | 'star' | 'open' | 'pop' | 'bump' | 'stuck' | 'idle' | 'danger' | 'close' | 'slow';

export interface Chip {
  /** Text on the button, and what the player says. */
  say: string;
  intent: Intent;
}

const L = (mood: Mood, ...texts: string[]): Line[] => texts.map((text) => ({ text, mood }));

// ---------- Glimmer, speaking up on its own ----------

export const MEET: Line = { text: "Hi! I'm Glimmer, the bauble in this globe. What's your name?", mood: 'happy' };

/** One opening line per globe, in Glimmer's own words. */
export const LEVEL_OPENERS: readonly Line[] = [
  { text: 'First snow! Turn the globe and I roll wherever "down" is.', mood: 'happy' },
  { text: 'So much snow. I hope there is a star under there somewhere.', mood: 'wow' },
  { text: "Holly ahead. I'm a bauble, not a pincushion!", mood: 'scared' },
  { text: 'Candy canes! Bouncy and stripy. My favourite.', mood: 'happy' },
  { text: 'A gingerbread gate. I can smash it if we go fast enough!', mood: 'wow' },
  { text: "Bells! Let's make this globe ring, {name}.", mood: 'happy' },
  { text: "That's a lot of snow up there. Gulp.", mood: 'scared' },
  { text: "The whole village is watching, {name}. Let's make it shine.", mood: 'love' },
];

export const AMBIENT: Record<string, readonly Line[]> = {
  start: L('happy', 'Ready when you are, {name}!', 'Ooh, a new globe. It smells like pine!', "I'll roll, you turn. Deal?", 'My glass is polished and I am ready!'),
  retry: L('happy', 'Again! I like this part.', "Round two. I've got a good feeling.", 'Fresh start, same brave bauble!'),
  star: L('happy', 'Got one!', 'Shiny!', 'Ooh, warm and twinkly!', 'Star caught! {left} to go.', "Into my pocket. Wait, I don't have pockets.", '{left} more, {name}!'),
  open: L('love', 'The wreath is glowing! Take me there!', 'All the stars! Now to the wreath, {name}!', "Look, it's lit! Let's go!"),
  pop: L('ouch', 'Ow ow ow! Prickly!', "Pop! I'm okay, I'm okay.", 'Holly bites! Back to the start I go.', 'Note to self: holly is NOT a pillow.'),
  respawn: L('happy', 'Ta-da! Good as new.', "I'm back! Did you miss me?", 'Fresh glass, same me!'),
  bump: L('dizzy', 'Oof!', 'Bonk!', 'My cap!', 'I saw stars. Not the useful kind.'),
  boing: L('happy', 'Boing!', 'Wheee, candy!', 'Bouncy bouncy!'),
  break: L('happy', 'Crunch! Smashed it!', 'Sorry, gingerbread!', 'Crumbs everywhere!'),
  shake: L('wow', 'Whoa, snowstorm!', "Brrr, everything's swirly!", 'Shake shake shake!', 'Wheee, flurries!'),
  fast: L('scared', 'Too fast! I might crack!', "Slow down! I'm made of glass!", 'Eek! Gently, gently!', 'If I hit the glass like this... crunch!'),
  smash: L('ouch', 'Crack! Too hard, too hard!', 'Ow! Glass and walls do NOT mix.', "I'm made of glass, remember? Gently!", 'Crunch. That was me. Gentler next time?'),
  frozen: L('sleepy', 'Brrr... I froze solid in there.', 'Too long in the snow. My nose is an icicle!', 'Frozen bauble! Shake me out sooner next time.'),
  freezing: L('scared', "I'm freezing in here! Shake the globe!", "So cold... can't... move... Shake me out!", 'Brrr! Dig me out, {name}!'),
  lastLife: L('scared', 'Last heart, {name}. Careful now!', "That's my last heart! Slow and steady.", 'One heart left. No pressure. Lots of pressure.'),
  hurry: L('wow', 'The snow is settling! Hurry, {name}!', "Thirty seconds! Let's roll!", 'Quick, quick! Time is nearly up!'),
  stuck: L('scared', "Mmmf! It's dark in here!", 'Snow in my eyes! Shake me out?', "Is it night already? Oh. I'm buried."),
  idle: L('sleepy', 'Hello? Anyone turning?', 'I could nap in this snow...', "Just admiring the view. It's nice in here.", 'Hum de hum...'),
  danger: L('scared', 'Eek! Holly!', 'Careful, careful!', 'Pointy leaves! Pointy leaves!'),
  close: L('happy', 'Almost there!', 'I can feel the warm glow!', 'So close, {name}!'),
  slow: L('smile', "No rush. The snow isn't going anywhere.", 'We will get there. I believe in us!'),
  win: L('love', 'We did it, {name}!', 'Yay! Home in the wreath!', 'Best team in any globe!'),
};

// ---------- Glimmer, answering the player ----------

export const JOKES: readonly string[] = [
  'What do snowmen eat for breakfast? Frosted flakes!',
  'Why did the bauble go to school? To get a little brighter!',
  "What's a snowglobe's favourite dance? The shake, of course!",
  'Why are Christmas trees bad at knitting? They keep dropping their needles!',
  'What do you call a snowman in July? A puddle!',
  'Why did the gingerbread go to the doctor? It was feeling crumby!',
  'What did the wreath say to the bauble? "Come on in, you\'re lit!"',
  'How do stars stay in touch? They keep twinkling at each other!',
];

export const REPLIES: Record<Intent, readonly Line[]> = {
  greet: L('happy', 'Hi, {name}! Lovely to see you.', 'Hello hello! *wiggles*', 'Hey there! Ready to roll?'),
  howareyou: L('happy', 'Shiny and round, thanks!', "A bit cold, but I'm made of glass, so that's normal.", 'Happy! Snow is my favourite weather.'),
  praise: L('love', "Aww, you're making me blush. Look, I'm extra red!", "Thanks! You're turning like a pro.", 'Teamwork! You turn, I roll.'),
  cheer: L('happy', 'Here I go!', "Yes! Let's do this!", 'Hold on to your snowflakes!', 'Rolling, rolling, rolling!'),
  sorry: L('smile', "It's okay! I bounce back.", 'No harm done. Well, a little harm. Mostly none!', 'Forgiven! Maybe tilt a bit gentler?'),
  thanks: L('happy', 'Any time, {name}!', 'Thank YOU for turning the globe.', "You're welcome!"),
  help: L('smile', 'Hmm, let me look around...'),
  count: L('smile', '{left} more stars to find!'),
  joke: L('happy', '{joke}'),
  christmas: L('love', "Merry Christmas, {name}! You're the best present a bauble could get.", 'Merry Christmas! Can you hear the bells?', "Happy holidays! Let's light every globe."),
  love: L('love', 'Aww! I like you too, {name}!', "You're my favourite globe-turner.", '*happy jingle*'),
  name: L('happy', '{name}! What a sparkly name. Nice to meet you!', "Got it, {name}. I'll remember that!"),
  askname: L('happy', "You're {name}! I'd never forget."),
  who: L('happy', "I'm Glimmer! A bauble who lives in this snowglobe. You're the one who turns it."),
  rose: L('smile', 'Rose is the brave one. She loves a big bounce!'),
  ivy: L('smile', 'Ivy is the clever one. Ask her for tips!'),
  scared: L('scared', "I'm a little scared too. But we've got this!", "Hold my... well, I don't have hands. But I'm right here!"),
  bye: L('smile', "Bye for now! I'll keep the snow warm.", 'See you soon, {name}!'),
  mean: L('ouch', "Hey! I'm doing my best. I'm a round thing in a snowstorm.", 'Ouch. That stung more than holly.'),
  laugh: L('happy', 'Hee hee!', "Haha! You're funny, {name}.", '*giggles in glass*'),
  food: L('happy', "I'd share the gingerbread, but I keep smashing it.", 'Is there cocoa in this globe? No? Pity.'),
  quiet: L('smile', "Okay, I'll keep it down. Say \"chat\" when you want me again."),
  chatty: L('happy', 'Yay! Chatter time!'),
  yes: L('happy', 'Great!', 'Wonderful!'),
  no: L('smile', 'Hmm, okay!', 'Fair enough!'),
  question: L('smile', "Ooh, good question. I'm just a bauble, though!", 'Hmm, the snow might know. I do not!', "I'd answer, but my head is full of glitter."),
  unknown: L('smile', "Mm-hm! I'm listening.", 'The snow is loud in here, but I heard you!', 'Ooh, interesting!', 'If you say so, {name}!'),
  typename: L('happy', "Type your name and I'll remember it!"),
  friend: L('happy', "Friend it is! That's my favourite word anyway."),
  highfive: L('love', '*clink* Glass five!', 'Up high! Well, as high as a bauble goes.'),
  brave: L('love', 'Only because you were turning!', "I'm brave when you're here, {name}."),
};

/** Replies that fit the moment better than the general ones. */
export const CONTEXT_REPLIES: Partial<Record<Context, Partial<Record<Intent, readonly Line[]>>>> = {
  pop: {
    howareyou: L('dizzy', 'A little dizzy, but bauble-strong!', "I'm fine! Glass is tougher than it looks."),
    cheer: L('happy', "Again! This time I'll dodge.", 'Back on my feet. Well, my roundness!'),
  },
  bump: { howareyou: L('dizzy', 'Seeing double. Two globes! Twice the fun.') },
  stuck: {
    cheer: L('happy', 'Dig dig dig! A shake would help!'),
    howareyou: L('scared', 'Mmf! I can hear you! Shake the globe!'),
  },
  star: { praise: L('love', 'I have a nose for stars. Well, no nose. But still!') },
  close: { cheer: L('wow', 'Go go go!') },
  idle: { greet: L('happy', 'Oh! There you are. I thought you went for cocoa.') },
};

// ---------- the replies on offer ----------

export const CHIPS: Record<Context, readonly Chip[]> = {
  meet: [{ say: 'Type my name', intent: 'typename' }, { say: 'Call me friend', intent: 'friend' }, { say: 'Hi Glimmer!', intent: 'greet' }],
  start: [{ say: 'Hi Glimmer!', intent: 'greet' }, { say: "Let's go!", intent: 'cheer' }, { say: 'Any tips?', intent: 'help' }],
  default: [{ say: "You're doing great", intent: 'praise' }, { say: 'Tell me a joke', intent: 'joke' }, { say: 'Where to?', intent: 'help' }],
  star: [{ say: 'Nice catch!', intent: 'praise' }, { say: 'How many left?', intent: 'count' }, { say: 'Shiny!', intent: 'laugh' }],
  open: [{ say: 'Roll for it!', intent: 'cheer' }, { say: "Where's the wreath?", intent: 'help' }, { say: 'Great team!', intent: 'love' }],
  pop: [{ say: 'Are you okay?', intent: 'howareyou' }, { say: 'Sorry, Glimmer!', intent: 'sorry' }, { say: 'Try again!', intent: 'cheer' }],
  bump: [{ say: 'Oops, sorry!', intent: 'sorry' }, { say: 'You okay?', intent: 'howareyou' }, { say: 'Ha, bonk!', intent: 'laugh' }],
  stuck: [{ say: "Hang on, I'll dig!", intent: 'cheer' }, { say: 'Can you hear me?', intent: 'howareyou' }, { say: 'Which way?', intent: 'help' }],
  idle: [{ say: 'Still here!', intent: 'greet' }, { say: 'Tell me a joke', intent: 'joke' }, { say: 'Where to?', intent: 'help' }],
  danger: [{ say: 'Careful!', intent: 'scared' }, { say: 'Trust me!', intent: 'cheer' }, { say: 'Sorry!', intent: 'sorry' }],
  close: [{ say: 'Almost!', intent: 'cheer' }, { say: 'So proud of you', intent: 'praise' }, { say: 'Merry Christmas!', intent: 'christmas' }],
  slow: [{ say: "We'll get it", intent: 'cheer' }, { say: 'Any tips?', intent: 'help' }, { say: 'Tell me a joke', intent: 'joke' }],
};

// ---------- Rose and Ivy ----------

export const GUIDES: Record<string, readonly [Speaker, readonly string[]]> = {
  pop: ['rose', ['Ooh! That looked prickly.', 'Up you get, Glimmer!', 'Holly 1, Glimmer 0. Rematch!']],
  smash: ['rose', ['Ouch! I heard that from out here.', 'Gentle turns! Glimmer is only glass.']],
  frozen: ['ivy', ['Shake sooner next time. Snow packs tight.', 'Poor Glimmer. A shake would have dug it out.']],
  lastLife: ['ivy', ['One heart left. Take your time.', 'Steady now. Small turns.']],
  hurry: ['rose', ['Quick! The snow is nearly settled!', 'Go go go!']],
  open: ['ivy', ['All the stars! The wreath is open.', 'Lovely work, you two.']],
  stuck: ['ivy', ['A shake will dig Glimmer out!', 'Shake the globe. The snow will fly.']],
  joke: ['rose', ['Ha! Glimmer, that was awful. Tell another!', 'I groaned. That means it was good.']],
  praise: ['rose', ["Don't let it go to your cap, Glimmer!", "Aww, look at Glimmer glow."]],
  slow: ['ivy', ['No hurry. A calm turn beats a fast one.']],
  christmas: ['rose', ['Merry Christmas from me too!']],
  love: ['ivy', ['You two are adorable.']],
};

export const GUIDE_REPLIES: Record<'rose' | 'ivy', readonly string[]> = {
  rose: ['Rose here! Keep that bauble rolling!', 'Did someone say my name? Hi, {name}!', "I'm cheering from out here!"],
  ivy: ['Ivy here. Tip: a blanket of snow makes holly safe.', "Hello, {name}! I'm keeping an eye on the stars for you.", 'Ivy here. Gentle turns, big results.'],
};

// ---------- the end of a globe ----------

export const DONE_CHIPS: readonly Chip[] = [{ say: 'High five!', intent: 'highfive' }, { say: 'You were brave', intent: 'brave' }];

/** Glimmer on the card after a run is lost, by what ended it. */
export const LOST_LINES: Record<DeathCause, readonly string[]> = {
  holly: ['Holly 3, Glimmer 0. Rematch?', "Those leaves are sharp! Snow first, then we roll. Again?", "Ow. Let's cover that holly in snow this time, {name}."],
  smash: ["I'm a bauble, not a bowling ball! Gentle turns this time?", 'Crack, crack, crack. Let me polish up and try again.', "Too many bumps! Let's land in the soft snow next time."],
  frozen: ['I turned into a snowball! Shake me out sooner, okay?', 'Brrr. Warm me up with another go, {name}?'],
  time: ['The snow settled before we got there. One more try?', "Out of time! I know a quicker way. Probably. Let's see!"],
};
export const LOST_CHIPS: readonly Chip[] = [{ say: 'Sorry, Glimmer!', intent: 'sorry' }, { say: "We've got this!", intent: 'cheer' }];

// ---------- understanding typed messages ----------

const INTENT_PATTERNS: readonly (readonly [Intent, RegExp])[] = [
  ['askname', /what('?s| is) my name|who am i\b|do you remember me/],
  ['quiet', /\b(shh+|hush|be quiet|quiet|focus|stop talking|silence)\b/],
  ['chatty', /\b(talk to me|chat|chatter|keep talking|talk more)\b/],
  ['rose', /\brose\b/],
  ['ivy', /\bivy\b/],
  ['christmas', /christmas|xmas|holiday|santa|merry|festive/],
  ['joke', /\bjoke|make me laugh|\bpun\b|funny/],
  ['count', /how many|stars? left|left to go/],
  ['help', /\bhelp|\bhint|\btips?\b|where|how do|stuck|lost|which way|what now|what do i do/],
  ['howareyou', /how are (you|u)|how('?re| are) you doing|(are )?(you|u) (ok|okay|alright|fine)|you good/],
  ['who', /who are you|what are you|what('?s| is) your name/],
  ['mean', /\b(stupid|dumb|hate you|idiot|bad bauble|ugly|useless|boring|shut up)\b/],
  ['sorry', /sorry|oops|my bad|apolog/],
  ['thanks', /thank|\bthx\b|\bty\b|cheers/],
  ['love', /love (you|u)|like you|cute|adorable|best friend|<3|♥/],
  ['highfive', /high ?five/],
  ['greet', /^(hi+|hello|hey+|yo|hiya|howdy|greetings|good (morning|evening|afternoon))\b/],
  ['praise', /good job|great|nice|well done|awesome|amazing|clever|smart|you rock|\bcool\b|good bauble|brave|proud|perfect/],
  ['scared', /scared|afraid|nervous|scary|careful|watch out/],
  ['food', /hungry|\beat\b|cookie|cocoa|candy|food|snack|gingerbread/],
  ['bye', /\b(bye|goodbye|good ?night|see (you|ya)|later)\b/],
  ['laugh', /\b(ha(ha)+|lol|hehe+|lmao)\b|😂|🤣/],
  ['cheer', /\b(go+|let'?s|you can|come on|yay|woo+|faster|roll|do it)\b/],
  ['yes', /^(yes|yeah|yep|yup|sure|ok|okay)\b/],
  ['no', /^(no|nope|nah)\b/],
];

const NAME_PATTERN = /\b(?:my name is|my name'?s|call me|i am called|i'm called|name'?s)\s+([\p{L}][\p{L}'\- ]*)/iu;

/** Clean a name for display: letters, spaces, apostrophes and hyphens, at most 16 characters. */
export function cleanName(raw: string): string {
  const s = raw.replace(/[^\p{L}' -]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 16).trim();
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : '';
}

/** Work out what a typed message is about; a name is returned when the player introduced themselves. */
export function understand(text: string, awaitingName: boolean): { intent: Intent; name?: string } {
  const t = text.trim().toLowerCase();
  const named = text.match(NAME_PATTERN);
  if (named?.[1]) {
    const name = cleanName(named[1]);
    if (name) return { intent: 'name', name };
  }
  if (awaitingName && !t.includes('?')) {
    // "Hi, I'm Sam", "it's Sam" or just "Sam".
    const bare = text.replace(/^\s*(hi+|hello|hey+|hiya)[\s,!.]*/i, '').replace(/^\s*(i'?m|i am|it'?s|im|this is)\s+/i, '');
    const b = bare.trim().toLowerCase();
    if (b && b.split(/\s+/).length <= 2 && !INTENT_PATTERNS.some(([, re]) => re.test(b))) {
      const name = cleanName(bare);
      if (name) return { intent: 'name', name };
    }
  }
  for (const [intent, re] of INTENT_PATTERNS) if (re.test(t)) return { intent };
  return { intent: t.endsWith('?') ? 'question' : 'unknown' };
}

/** Kind words grow the friendship; unkind ones shrink it a little. */
export const WARMTH: Partial<Record<Intent, number>> = {
  greet: 1, howareyou: 1, praise: 2, cheer: 1, sorry: 1, thanks: 1, christmas: 2, love: 2, name: 1, friend: 1,
  highfive: 1, brave: 2, laugh: 1, mean: -2,
};

export function friendship(warmth: number): { hearts: number; title: string } {
  if (warmth >= 60) return { hearts: 4, title: 'best friends' };
  if (warmth >= 25) return { hearts: 3, title: 'good friends' };
  if (warmth >= 8) return { hearts: 2, title: 'friends' };
  return { hearts: 1, title: 'new friends' };
}

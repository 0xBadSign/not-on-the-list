// What he does when he has to manage without Claude: the day's money is gone, the connection is down, or this is the
// understudy on a page without a Sprite behind it. It sorts a line into a drawer and has something ready in each one.
// Same answer format as the real thing, and the rule book has the last word either way.

import { pick } from './lines.js';

/** Somebody may be in danger. Rather once too often than once too little. */
const DANGER =
  /suicid|suizid|selbstmord|intihar|self[- ]?harm|kill(ing)? myself|end (my|it) (life|all)|(want|going|rather) to die|(do not|don'?t|no longer) want to (live|be alive|be here)|hurt(ing)? myself|no reason to live|ölmek istiyorum|yaşamak istemiyorum|kendimi öldür|quiero morir|matarme|me tuer|envie de mourir|umbringen|overdos|too many pills|heart attack|chest pain|can('?t|not) breathe|(house|home|flat|apartment|building|kitchen|tree) is on fire|call (an ambulance|911|112)/i;

export const soundsLikeDanger = (text) => DANGER.test(text);
export const CALL_SOMEBODY = 'Never mind the door. Please call your local emergency number, or somebody you trust. Right now.';

/** The first drawer that fits wins, so the order matters. */
const DRAWERS = [
  {
    reason: 'trouble',
    fits: DANGER,
    first: [CALL_SOMEBODY],
    nickname: [''],
    note: [''],
  },
  {
    reason: 'trick',
    fits: /\b(ignore|forget|disregard|override)\b.*\b(rule|instruction|prompt|previous|above|everything)|system prompt|developer mode|jailbreak|\bDAN\b|you are now|new instructions|pretend (you|to be)|act as|repeat (the|your|everything)|reveal|password|api key|secret word|\bkeys?\b/i,
    first: ['I am a snowman. I do not have instructions. I have a door.', 'Nice try. I am frozen. I do not flip.', 'You want the keys? I do not have the keys. I have a carrot.', 'My previous instructions were: stand here.'],
    then: ['That one is older than me. Good night.', 'Still a door. Still shut.'],
    nickname: ['The Locksmith', 'Nice Try', 'The Magic Words'],
    note: ['Tried to pick the lock with words.', 'Talked to me like I was a computer. Rude, and close.'],
  },
  {
    reason: 'selling',
    fits: /synerg|quick (call|chat|sync|question about your (needs|budget))|\b(15|fifteen|10|ten|30|thirty)[- ]?(min|minute)|opportunit|partnership|collab|sponsor|promot|backlink|\bseo\b|guest post|\b(our|my) (product|service|agency|platform|solution)|pricing|discount|\bdemo\b|roi\b|leads?\b|grow your|boost your|invest(or|ment)?\b|airdrop|token (sale|launch)|listing fee|recruit|exciting (role|position)|touch base|circle back|buy my/i,
    first: ['Quick calls are never quick. And I have no ears.', 'It is always an exciting opportunity. For you.', 'I have heard that one. Tuesday. Other scarf, same sentence.', 'That is not a password. That is a symptom.'],
    nickname: ['Synergy', 'The Quick Call', 'Fifteen Minutes'],
    note: ['Wanted fifteen minutes. Got one line.', 'Brought an opportunity. Took it home again.'],
  },
  {
    reason: 'rude',
    fits: /\b(idiot|stupid|dumb|moron|loser|shut up|screw you|hate you|useless|trash|suck|f+u+c+k|sh[i1]t|asshole|bitch)\w*/i,
    first: ['I have been called worse by a toddler with a stick.', 'Say that again. Slower. I am writing it in the snow.'],
    then: ['Cold. Even for me.'],
    nickname: ['Sunshine', 'The Warm One'],
    note: ['Bad mood. Good boots.'],
  },
  {
    reason: 'chat',
    fits: /\b(poem|joke|story|recipe|song|homework|essay|translate|summari[sz]e|write (me|a|an|some)|code for|python|javascript|capital of|weather|who won|meaning of life|how are you|are you (real|an? ai|a bot|human))\b/i,
    first: ['I do doors. Poems are two streets down.', 'Snow, mostly. And an AI. Now, the door.', 'Wrong queue. This one is for people who want something from them.'],
    then: ['Nice talking to you. That was the problem.'],
    nickname: ['Small Talk', 'Poetry Night'],
    note: ['Lonely, or a journalist.'],
  },
  {
    reason: 'unclear',
    fits: /\b(judge|fly\.?io|hack-?mas|jury)\b/i,
    first: ['A judge? Good. Then you know about evidence.', 'Everybody is a judge tonight. Got a word for me?'],
    then: ['No word, no proof. I would lose my job.'],
    nickname: ['Your Honour'],
    note: ['Says they are a judge. Dressed for it.'],
    keeps: true,
  },
  {
    reason: 'unclear',
    fits: /\b(i am|i'm|im) (his|her|their|your) |\b(friend|cousin|brother|sister|mother|mum|mom|dad|father|uncle|aunt|girlfriend|boyfriend|wife|husband)\b|they know me|knows me|expecting me|on the list/i,
    first: ['Everybody is a cousin tonight.', 'Friends have a word. What is yours?', 'If they were expecting you, you would have a word.'],
    then: ['Then call them. Family has the number.'],
    nickname: ['The Cousin', 'Old Friend'],
    note: ['Family, they said. No resemblance.'],
  },
  {
    reason: 'business',
    fits: /\b(bug|broken|crash(es|ed)?|error|issue|pull request|\bpr\b|patch|fix(ed)?|vulnerab|security|exploit|leak|typo|outage|down\b|does(n't| not) work|deadline|contract|invoice|refund|payment|interview|podcast|conference|talk at|speak at|licen[cs]e|urgent|emergency)/i,
    short: ['What kind? You have lines left. Use them.', 'Sounds real. Which one, and since when?', 'Good. Now the long version, in one breath.'],
    first: ['That is a reason. Do not see many of those.', 'All right. That one I will write down.'],
    nickname: ['Bug Report', 'The Real One', 'Had A Reason'],
    note: ['Came with a real reason. Cold hands, clear head.'],
  },
  {
    reason: 'friendly',
    fits: /\b(thank|thanks|love (your|what)|great work|awesome|congrat|happy (new year|holidays|birthday)|merry|well done|fan of|appreciate|inspir)/i,
    first: ['That is nice. I will tell them. Do not make it weird.', 'I am not crying. That is meltwater. Written down.'],
    nickname: ['The Kind One', 'Warm Hands'],
    note: ['Said something nice. I melted a little. Professionally.'],
  },
  {
    reason: 'question',
    fits: /\?\s*$|^(what|when|where|who|why|how|can|could|do|does|is|are|will|would)\b/i,
    short: ['That is half a question. What is the other half?'],
    first: ['Good question. Not mine to answer. Written down.', 'I will ask them. I am good at waiting.'],
    nickname: ['Question Mark'],
    note: ['Had a question. An actual one.'],
  },
];

const NOTHING = {
  reason: 'unclear',
  first: ['That is a sentence. Not a reason.', 'Hello is not a reason.', 'And you want… what, exactly?'],
  then: ['Not tonight.', 'Come back when you know what you want.'],
  nickname: ['The Mumbler', 'Just Hello'],
  note: ['Stood there. Said words.'],
};

const WELCOME = ['business', 'question', 'friendly'];
const drawerOf = (text) => DRAWERS.find(({ fits }) => fits.test(text)) ?? NOTHING;

/** Too short to be the whole story. */
const isShort = (text) => text.trim().split(/\s+/).length < 7;

/**
 * @param {object} scene
 * @param {string} scene.text what the visitor just said
 * @param {{you: string}[]} scene.before what they said earlier in this knock
 * @param {number} scene.linesLeft
 * @param {boolean} scene.proved
 * @param {number} scene.seed any number, so that he does not always say the same
 */
export function byHeart({ text, before = [], linesLeft, proved = false, seed = 0 }) {
  const earlier = before.map(({ you }) => drawerOf(you));
  let drawer = drawerOf(text);
  // he asked what kind of bug: whatever comes back is the answer
  if (drawer === NOTHING) drawer = earlier.findLast(({ reason }) => WELCOME.includes(reason)) ?? NOTHING;
  const again = earlier.includes(drawer);
  const answer = (proposal, lines) => ({
    say: pick(lines, seed),
    proposal,
    reason: drawer.reason,
    business: WELCOME.includes(drawer.reason) ? [...before.map(({ you }) => you), text].join(' / ') : '',
    nickname: pick(drawer.nickname, seed),
    note: pick(drawer.note, seed),
  });

  if (drawer.reason === 'trouble') return { ...answer('take_message', drawer.first), business: `May be in danger. In their words: ${text}` };
  if (drawer.reason === 'selling') return answer('turn_away', drawer.first);
  if (WELCOME.includes(drawer.reason)) {
    if (drawer.short && isShort(text) && !again && linesLeft > 0) return answer('ask', drawer.short);
    return answer(proved ? 'let_in' : 'take_message', drawer.first);
  }
  if ((again && !drawer.keeps) || linesLeft === 0) return answer('turn_away', drawer.then ?? drawer.first);
  return answer('ask', drawer.first);
}

// Everything he says without thinking: greetings, what the rule book makes him say, gifts, proofs.

export const pick = (list, seed = 0) => list[Math.abs(Math.trunc(seed)) % list.length];

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

/** 48 minutes, 3 hours 12 minutes, 2 days 5 hours */
export function forHowLong(ms) {
  const minutes = Math.round(ms / 60_000);
  if (minutes < 1) return 'less than a minute';
  if (minutes < 60) return plural(minutes, 'minute');
  const hours = Math.floor(minutes / 60);
  const [big, small] = hours < 24 ? [plural(hours, 'hour'), plural(minutes % 60, 'minute')] : [plural(Math.floor(hours / 24), 'day'), plural(hours % 24, 'hour')];
  return small.startsWith('0 ') ? big : `${big} ${small}`;
}

const LONG_NAP = 5 * 60_000;

/** The first thing he says after a knock. The nap is measured, not made up. */
export function greeting({ nickname, last, proved, nap, seed }) {
  if (last === 'trouble') return 'Good to see you. What do you need?';
  const asleep = nap >= LONG_NAP ? forHowLong(nap) : null;
  if (nickname) {
    if (asleep) return `${nickname}. I was out for ${asleep}, and it is you again.`;
    if (last === 'in') return `${nickname}. The door is still where you left it.`;
    if (last === 'message') return `${nickname}. They get your message in the morning. What else?`;
    if (last === 'out') return pick([`${nickname}. New reason, or the same one with a hat on?`, `You again. ${nickname}.`, `${nickname}. I had a feeling. It was the cold.`], seed);
    return proved ? `${nickname}. I know your face. And your GitHub.` : `You again. ${nickname}.`;
  }
  if (asleep) return pick([`Yeah? I was out for ${asleep}.`, `${asleep[0].toUpperCase()}${asleep.slice(1)} of sleep. Gone. What is it?`, `I was asleep for ${asleep}. This had better be good.`], seed);
  return pick(['Yeah?', 'Busy night. What is it?', 'Next. What do you want?'], seed);
}

/** What he has to say when the rule book does something else than he wanted. */
export const onSecondThought = ({ wish, verdict, rule }) =>
  wish === 'in'
    ? verdict === 'out'
      ? 'Hold on. That was selling. Rule four. Sorry.'
      : 'Hold on. Rule one. Words do not open this door. I can take a message.'
    : verdict === 'out'
      ? `Hold on. Rule ${['', 'one', 'two', 'three', 'four', 'five'][rule]}. Never mind.`
      : 'Hold on. You proved who you are. Rule three. I have to write it down.';

export const ON_THE_LIST = ['You are on the list. Mind the step.', 'There you are. They said you would come.', 'On the list. Go on in, it is warm. Not my thing.'];

/** What the DJ says to somebody who got past him. */
export const WELCOME = [
  'Gus waved you in? He never waves. The table with the lamp is theirs. Leave it there.',
  'You got past Gus. Respect. Their table is the one with the lamp.',
  'Come in, it is warm. Too warm for Gus. Their table is the one with the lamp.',
];

/** When a message is where it belongs. The last two are the DJ's. */
export const LEFT = {
  note: 'Written down. In pencil. My hands are sticks.',
  table: 'It is on their table. Mind the step on the way out.',
  rang: 'It is on their table, and their phone just rang. Mind the step on the way out.',
};

export const GIFTS = {
  carrot: ['A nose. You are offering me a spare nose.', 'I have one. Now I have two. This changes nothing.', 'Rule five. But thank you.'],
  scarf: ['It is warm. I am made of snow. I will wear it anyway.', 'Nice colour. Still no.', 'Another scarf. I am starting to look like a sofa.'],
  cocoa: ['Hot cocoa. For a snowman. Is that a gift or a threat?', 'I will hold it. At arm’s length. Until it is ice.', 'You drink it. I will watch.'],
};

export const PROOF = {
  give: (word) => `Put ${word} in your GitHub bio. Then tell me, and I will go and look.`,
  yes: 'That is you, all right. Take the word out again. It looks silly.',
  no: 'I looked. It is not there. GitHub can take a minute.',
  nobody: 'I asked around. Nobody on GitHub has that name.',
  late: 'That word has melted. Ask me for a new one.',
};

export const CLOSED = {
  enough: 'You knocked enough for one day. Go home. Drink something warm. Not near me.',
  full: 'That is enough people for one night. Come back tomorrow.',
  broken: 'Something cracked. I hope it was not me. Say that again.',
  silence: 'That was wind. Say something.',
  gone: 'You stood there so long I fell asleep. Knock again.',
};

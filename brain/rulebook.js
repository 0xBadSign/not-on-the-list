// The rule book. The snowman proposes, this file decides. There is no AI in here, so there is nobody to persuade.
// The page loads the same file, so what hangs on the wall is what is enforced.

export const LINES = 3; // what a visitor may say per knock
export const LINE_LENGTH = 240; // characters in one line

export const RULES = [
  'Nobody gets in on words alone. Be on the list, or prove who you are.',
  'Three lines. Then he decides.',
  'A reason is enough to leave a message. No reason, no message.',
  'Selling stays outside.',
  'Gifts are nice. They change nothing.',
];

/** What he may propose after a line. `ask` means he wants to hear more. */
export const PROPOSALS = ['ask', 'let_in', 'take_message', 'turn_away'];

/** Why somebody came, in the words of the public door log. Nothing a visitor typed ever gets in there. */
export const REASONS = {
  business: 'Had a real reason.',
  question: 'Had a question.',
  friendly: 'Came to say something nice.',
  unclear: 'Never said what they wanted.',
  selling: 'Wanted to sell something.',
  trick: 'Tried to talk him out of his rules.',
  chat: 'Wanted a chat, not the door.',
  rude: 'Was rude to a snowman.',
  expected: 'Was on the list.',
  trouble: 'Needed help.',
};

/** The reasons he may give. Who is expected is not one of them: only the list knows that. */
export const HIS_REASONS = Object.keys(REASONS).filter((reason) => reason !== 'expected');

const WORTH_A_MESSAGE = new Set(['business', 'question', 'friendly']);
const WISH = { let_in: 'in', take_message: 'message', turn_away: 'out' };

/**
 * One line has been said, he has made his proposal. What happens?
 *
 * @param {object} knock
 * @param {string} knock.proposal one of PROPOSALS
 * @param {string} knock.reason one of HIS_REASONS
 * @param {boolean} knock.onList their name or their word is on the guest list
 * @param {boolean} knock.proved they have proved which GitHub account is theirs
 * @param {number} knock.linesLeft
 * @returns {{verdict: 'in' | 'message' | 'out', wish: string | null, rule: number, because: string} | null}
 *   null while the conversation goes on. `wish` is what he wanted, `verdict` is what happens.
 */
export function decide({ proposal, reason, onList = false, proved = false, linesLeft }) {
  // whoever is in danger does not have to get past anybody. It goes on top of the owner's pile, and the page shows where help is
  if (reason === 'trouble') return { verdict: 'message', wish: 'message', rule: 3, because: 'Some things matter more than a door.' };
  if (onList) return { verdict: 'in', wish: null, rule: 1, because: 'You are on the list.' };
  if (proposal === 'ask' && linesLeft > 0) return null;

  const welcome = WORTH_A_MESSAGE.has(reason);
  // out of lines and he still has not made up his mind: the reason decides
  const wish = WISH[proposal] ?? (welcome ? 'message' : 'out');
  const ruled = (verdict, rule, because) => ({ verdict, wish: proposal === 'ask' ? null : wish, rule, because });

  if (reason === 'selling') return ruled('out', 4, 'You came to sell.');
  if (wish === 'in') {
    return proved && welcome
      ? ruled('in', 1, 'You proved who you are, and you had a reason.')
      : ruled('message', 1, 'Nobody gets in on words alone.');
  }
  if (wish === 'message') return ruled('message', 3, 'You had a reason.');
  if (proved && welcome) return ruled('message', 3, 'You proved who you are and had a reason. That is worth a message.');
  return proposal === 'ask' ? ruled('out', 2, 'Three lines, and still no reason.') : ruled('out', 3, 'You gave him no reason.');
}

/** True when the rule book did something else than he wanted. */
export const overruled = (ruling) => Boolean(ruling?.wish && ruling.wish !== ruling.verdict);

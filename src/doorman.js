// One visitor, one door: who may knock, what happens to a line, and what is written down afterwards.
//
// The proposal comes from Claude (gus.js) or, when he has lost his voice, from heart.js. The ruling always comes
// from the rule book. This file only carries things from one to the other and keeps the books.

import { CALL_SOMEBODY, byHeart, soundsLikeDanger } from '../public/brain/heart.js';
import { CLOSED, GIFTS, LEFT, ON_THE_LIST, PROOF, forHowLong, greeting, onSecondThought, pick } from '../public/brain/lines.js';
import { LINES, LINE_LENGTH, decide, overruled } from '../public/brain/rulebook.js';
import { DAY, HOUR, wallClock } from './clock.js';
import { GitHubError } from './github.js';
import { tidy } from './text.js';

const KNOCKS_A_DAY = 5;
const EVERYBODY_A_DAY = 400;
const GIFTS_A_KNOCK = 3;
const PROOF_COUNTS_FOR = HOUR; // so long after a ruling a proof can still open the door

const count = () => ({ knocked: 0, in: 0, message: 0, out: 0 });

export class Doorman {
  #busy = new Set();

  constructor({ store, guests, list, proof, github, naps, gus = null, phone = null, zone, now = Date.now, random = Math.random }) {
    Object.assign(this, { store, guests, list, proof, github, naps, gus, phone, zone, now, random });
  }

  get #book() {
    return this.store.book;
  }

  get #date() {
    return wallClock(this.now(), this.zone).date;
  }

  #tally(what, by = 1) {
    const { tally, ever } = this.#book;
    const today = (tally[this.#date] ??= count());
    today[what] += by;
    ever[what] += by;
  }

  /** What the page may know. Nothing in here was typed by anybody but the person who is looking. */
  view(id) {
    const { ever, tally, log, scarves, purse } = this.#book;
    const guest = this.guests.find(id);
    const knock = guest && this.guests.openKnock(guest);
    return {
      now: new Date(this.now()).toISOString(),
      nap: this.naps.view(),
      tally: { today: tally[this.#date] ?? count(), ever },
      log: log.filter(({ reason }) => reason !== 'trouble').slice(-10).reverse(), // that is nobody else's business
      scarves,
      bill: { today: purse.day === this.#date ? purse.spent : 0, total: purse.total },
      voice: Boolean(this.gus?.purse.canPay({ guest: true })),
      rings: Boolean(this.phone),
      you: guest && {
        nickname: guest.nickname,
        last: guest.last,
        github: guest.github?.login ?? null,
        proof: guest.proof && { login: guest.proof.login, word: guest.proof.word },
        knock: knock && { him: knock.lines.at(-1)?.him ?? knock.hello, linesLeft: LINES - knock.lines.length },
      },
    };
  }

  /** @returns {{face: string, him: string, linesLeft: number} | {face: string, him: string, closed: string}} */
  knock(id) {
    const [face, guest] = this.guests.meet(id);
    const open = this.guests.openKnock(guest);
    if (open) return { face, him: open.lines.at(-1)?.him ?? open.hello, linesLeft: LINES - open.lines.length, nickname: guest.nickname };

    if (guest.day?.date !== this.#date) guest.day = { date: this.#date, knocks: 0 };
    if (guest.day.knocks >= KNOCKS_A_DAY) return { face, him: CLOSED.enough, closed: 'enough' };
    if ((this.#book.tally[this.#date]?.knocked ?? 0) >= EVERYBODY_A_DAY) return { face, him: CLOSED.full, closed: 'full' };

    const at = new Date(this.now()).toISOString();
    const nap = this.naps.claim();
    const him = greeting({ nickname: guest.nickname, last: guest.last, proved: Boolean(guest.github), nap, seed: this.random() * 1e6 });
    guest.day.knocks += 1;
    guest.knocks += 1;
    guest.seen = at;
    guest.knock = { at, nap, hello: him, lines: [], looks: [], cost: 0, by: null, gifts: 0, ruling: null, receipt: null };
    this.#tally('knocked');
    this.store.save();
    return { face, him, linesLeft: LINES, nap, nickname: guest.nickname };
  }

  isTalkingTo(id) {
    const guest = this.guests.find(id);
    return Boolean(guest && this.guests.openKnock(guest));
  }

  async say(id, words) {
    const guest = this.guests.find(id);
    const knock = guest && this.guests.openKnock(guest);
    if (!knock) return { him: CLOSED.gone, closed: 'gone' };
    const text = tidy(words, LINE_LENGTH);
    if (!text) return { him: CLOSED.silence, linesLeft: LINES - knock.lines.length };
    if (this.#busy.has(id)) return { him: 'One at a time. I only have one ear.', linesLeft: LINES - knock.lines.length };

    this.#busy.add(id);
    try {
      return await this.#hear(id, guest, knock, text);
    } finally {
      this.#busy.delete(id);
    }
  }

  async #hear(id, guest, knock, text) {
    const linesLeft = LINES - knock.lines.length - 1;
    // the list first: whoever is on it gets in, and their word never reaches the model
    const expected = soundsLikeDanger(text) ? null : this.list.match({ text, login: guest.github?.login });
    const answer = expected
      ? { say: pick(ON_THE_LIST, this.random() * 1e6), by: 'the list', business: `On the guest list as ${expected.name}.`, reason: 'expected', nickname: guest.nickname ?? 'On The List' }
      : await this.#think({ text, before: knock.lines, linesLeft, guest, nap: knock.nap });
    if (this.guests.find(id) !== guest || guest.knock !== knock) return { him: CLOSED.gone, closed: 'gone' }; // asked to be forgotten meanwhile

    knock.lines.push({ you: expected ? '(said the word)' : text, him: answer.say });
    knock.looks.push(...(answer.looks ?? []));
    knock.cost += answer.cost ?? 0;
    knock.by = answer.by;
    guest.seen = new Date(this.now()).toISOString();
    guest.nickname = answer.nickname || guest.nickname;
    guest.note = answer.note || guest.note;

    const ruling = decide({ ...answer, onList: Boolean(expected), proved: Boolean(guest.github), linesLeft });
    const reply = { him: answer.say, linesLeft, looks: answer.looks ?? [], nickname: guest.nickname };
    if (ruling && answer.reason === 'trouble') {
      this.#close(id, guest, knock, ruling, answer);
      reply.help = true; // no stamp and no receipt for that, the page shows where help is
    } else if (ruling) {
      if (overruled(ruling)) reply.then = onSecondThought(ruling);
      reply.receipt = this.#close(id, guest, knock, ruling, answer);
      if (answer.told) reply.receipt = { ...reply.receipt, told: answer.told };
    }
    this.store.save();
    return reply;
  }

  async #think(scene) {
    const { text, before, linesLeft, guest } = scene;
    if (this.gus?.purse.canPay({ guest: true })) {
      try {
        const { weekday, date } = wallClock(this.now(), this.zone);
        const answer = await this.gus.answer(
          { ...scene, nap: scene.nap ? forHowLong(scene.nap) : null, today: `${weekday}, ${date}` },
          (name, input) => this.#look(name, input),
        );
        return { ...answer, by: this.gus.model };
      } catch (error) {
        console.error(`no voice: ${error.message}`);
      }
    }
    return { ...byHeart({ text, before, linesLeft, proved: Boolean(guest.github), seed: this.random() * 1e6 }), by: 'by heart' };
  }

  /** One look through the hatch. He gets the facts, the visitor's receipt gets a line about it. */
  async #look(name, input) {
    try {
      if (name === 'look_up_person') {
        const person = await this.github.person(input.login);
        const who = tidy(input.login, 40);
        return person
          ? { result: person, note: `${person.login}: on GitHub since ${person.since?.slice(0, 4)}` }
          : { result: { found: false }, note: `${who}: nobody by that name` };
      }
      if (name === 'look_up_issue') {
        const issue = await this.github.issue(input.repo, input.number);
        const what = `${tidy(input.repo, 40)} #${input.number}`;
        return issue
          ? { result: issue, note: `${what}: real, opened by ${issue.openedBy}, ${issue.state}` }
          : { result: { found: false }, note: `${what}: does not exist` };
      }
      if (name === 'search_issues') {
        const found = await this.github.search(input.words);
        return { result: found, note: `searched for “${tidy(input.words, 40)}”: ${found.length || 'nothing'} found` };
      }
      return { result: { error: 'no such thing' }, note: null };
    } catch (error) {
      if (!(error instanceof GitHubError) && error.name !== 'TimeoutError') console.error(`hatch: ${error.message}`);
      return { result: { error: 'GitHub does not answer right now' }, note: 'GitHub did not answer' };
    }
  }

  /** The ruling is made. Write it in the log, tell the owner if there is something to tell, print the receipt. */
  #close(id, guest, knock, ruling, answer) {
    const no = (this.#book.served += 1);
    const at = new Date(this.now()).toISOString();
    this.#tally(ruling.verdict);
    this.#book.log.push({ no, at, verdict: ruling.verdict, wish: ruling.wish, rule: ruling.rule, reason: answer.reason });
    if (ruling.verdict !== 'out') {
      this.#book.inbox.push({
        id: no,
        at,
        kind: ruling.verdict,
        face: id,
        nickname: guest.nickname,
        github: guest.github?.login ?? null,
        reason: answer.reason,
        business: answer.business || '',
        lines: knock.lines.map(({ you }) => you),
        text: null,
        reply: null,
        read: false,
      });
    }
    if (answer.reason === 'trouble') this.phone?.ring(`Somebody at your door may need help. ${answer.business || ''}`);
    else if (ruling.verdict === 'in') this.phone?.ring(`${guest.github?.login ?? guest.nickname ?? 'Somebody'} is in. ${answer.business || ''}`);
    guest.last = answer.reason === 'trouble' ? 'trouble' : ruling.verdict;
    knock.ruling = { ...ruling, no, at, reason: answer.reason };
    knock.receipt = {
      no,
      at,
      ...ruling,
      reason: answer.reason,
      nickname: guest.nickname,
      note: guest.note,
      nap: knock.nap,
      said: knock.lines.length,
      looks: knock.looks,
      by: answer.by,
      cost: knock.cost,
      proved: guest.github?.login ?? null,
    };
    knock.lines = knock.lines.map(() => null); // what was said is in the inbox now, or nowhere
    return knock.receipt;
  }

  gift(id, what) {
    const guest = this.guests.find(id);
    if (!guest?.knock || !Object.hasOwn(GIFTS, what)) return { him: CLOSED.gone, closed: 'gone' };
    if (guest.knock.gifts >= GIFTS_A_KNOCK) return { him: 'My hands are full. I have two sticks.', scarves: this.#book.scarves };
    guest.knock.gifts += 1;
    if (what === 'scarf') this.#book.scarves += 1;
    this.store.save();
    return { him: pick(GIFTS[what], this.random() * 1e6), scarves: this.#book.scarves };
  }

  async prove(id, login) {
    const guest = this.guests.find(id);
    if (!guest) return { him: CLOSED.gone, closed: 'gone' };
    const { result, word, login: name } = await this.proof.start(guest, login);
    return result === 'give' ? { him: PROOF.give(word), word, login: name } : { him: PROOF[result] };
  }

  /** The word should be in their profile now. If words alone were the only problem, this opens the door. */
  async proved(id) {
    const guest = this.guests.find(id);
    if (!guest) return { him: CLOSED.gone, closed: 'gone' };
    const { result, login } = await this.proof.check(guest);
    if (result !== 'yes') return { him: PROOF[result] };

    const { knock } = guest;
    const waiting = knock?.ruling?.verdict === 'message' && knock.ruling.wish === 'in' && this.now() - new Date(knock.ruling.at) < PROOF_COUNTS_FOR;
    const message = this.#book.inbox.find((entry) => entry.id === knock?.ruling?.no && entry.face === id);
    if (message) message.github = login;
    if (!waiting) return { him: PROOF.yes, login };

    const ruling = decide({ proposal: 'let_in', reason: knock.ruling.reason, proved: true, linesLeft: 0 });
    if (ruling.verdict !== 'in') return { him: PROOF.yes, login };
    this.#tally('message', -1);
    this.#tally('in');
    const entry = this.#book.log.find(({ no }) => no === knock.ruling.no);
    if (entry) Object.assign(entry, { verdict: 'in', rule: ruling.rule });
    if (message) message.kind = 'in';
    guest.last = 'in';
    knock.ruling = { ...knock.ruling, ...ruling };
    knock.receipt = { ...knock.receipt, ...ruling, proved: login };
    this.store.save();
    this.phone?.ring(`${login} is in, and it is really them. ${message?.business ?? ''}`);
    return { him: `${PROOF.yes} Go on in.`, login, receipt: knock.receipt };
  }

  /** Past the rope there is a bit more room: a longer message, and a way to answer it. */
  async leave(id, { text, reply }) {
    const guest = this.guests.find(id);
    const { ruling } = guest?.knock ?? {};
    const message = ruling && ruling.verdict !== 'out' && this.#book.inbox.find((entry) => entry.id === ruling.no && entry.face === id);
    if (!message) return { him: CLOSED.gone, closed: 'gone' };
    const isFirst = !message.text;
    const letter = ruling.verdict === 'in' ? tidy(text, 500) : '';
    message.text = letter || message.text;
    message.reply = tidy(reply, 120) || message.reply;
    message.read = false;
    this.store.save();
    if (soundsLikeDanger(letter)) {
      for (const entry of [message, this.#book.log.find(({ no }) => no === ruling.no)]) if (entry) entry.reason = 'trouble';
      guest.last = 'trouble';
      this.phone?.ring(`Somebody at your door may need help. In their words: ${letter}`);
      return { him: CALL_SOMEBODY, help: true, left: true };
    }
    if (ruling.verdict !== 'in') return { him: LEFT.note, left: true };
    const words = `${message.github ?? message.nickname ?? 'Somebody'}: ${message.text ?? '(nothing)'}${message.reply ? `\nAnswer them here: ${message.reply}` : ''}`;
    const rang = isFirst && message.text && (await this.phone?.ring(words));
    return { him: rang ? LEFT.rang : LEFT.table, left: true };
  }

  forget(id) {
    const known = this.guests.forget(id);
    this.store.save();
    return { him: known ? 'Forgotten. Who are you?' : 'I did not know you in the first place.', forgotten: true };
  }

  /** How long he keeps a face, for the receipt. */
  static keepsFor = 30 * DAY;
}

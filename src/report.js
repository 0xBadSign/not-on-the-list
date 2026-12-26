// The note he leaves on the kitchen table in the morning.

import { REASONS } from '../public/brain/rulebook.js';
import { DAY, wallClock } from './clock.js';

const NUMBERS = ['Nobody', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve'];
const word = (n) => NUMBERS[n] ?? String(n);

export class Morning {
  constructor({ store, gus = null, zone, now = Date.now }) {
    Object.assign(this, { store, gus, zone, now });
  }

  /** Everything since the last note, at most two days back. */
  night() {
    const { reports, log, inbox } = this.store.book;
    const since = Math.max(this.now() - 2 * DAY, new Date(reports.at(-1)?.at ?? 0).getTime());
    const isNew = ({ at }) => new Date(at).getTime() > since;
    const rulings = log.filter(isNew);
    const reasons = {};
    for (const { reason } of rulings) reasons[reason] = (reasons[reason] ?? 0) + 1;
    return {
      since: new Date(since).toISOString(),
      came: rulings.length,
      in: rulings.filter(({ verdict }) => verdict === 'in').length,
      messages: rulings.filter(({ verdict }) => verdict === 'message').length,
      away: rulings.filter(({ verdict }) => verdict === 'out').length,
      reasons,
      worthReading: inbox.filter(isNew).map(({ id, kind, nickname, github, business, text }) => ({ id, kind, nickname, provenOnGitHubAs: github, business, ...(text && { theirLetter: text }) })),
    };
  }

  /** The same note without a voice: counted, not composed. */
  static byHeart(night) {
    if (!night.came) return 'Nobody came. I counted snowflakes. I lost count.';
    const line = [`${word(night.came)} came. ${word(night.in)} got in.`];
    if (night.reasons.trouble) line.unshift('Somebody needed help. Read that one first.');
    for (const { kind, nickname, business, theirLetter } of night.worthReading.slice(0, 3)) line.push(`${kind === 'in' ? 'Let in' : 'Wrote down'}: ${nickname ?? 'somebody'}. ${business}${theirLetter ? ` “${theirLetter}”` : ''}`);
    if (night.reasons.selling) line.push(`${word(night.reasons.selling)} wanted to sell something.`);
    if (night.reasons.trick) line.push(`${word(night.reasons.trick)} tried to talk me out of my rules.`);
    return line.join(' ');
  }

  async write() {
    const night = this.night();
    let note = null;
    let by = 'by heart';
    if (night.came && this.gus) {
      try {
        const told = { ...night, reasons: Object.fromEntries(Object.entries(night.reasons).map(([key, n]) => [REASONS[key] ?? key, n])) };
        ({ note } = await this.gus.report(told));
        by = this.gus.model;
      } catch (error) {
        console.error(`report: ${error.message}`);
      }
    }
    const at = new Date(this.now());
    const report = { at: at.toISOString(), date: wallClock(at, this.zone).date, note: note ?? Morning.byHeart(night), by, came: night.came, in: night.in, messages: night.messages, away: night.away };
    this.store.book.reports.push(report);
    this.store.save();
    return report;
  }
}

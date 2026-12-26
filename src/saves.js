// Every morning after the note the whole Sprite is saved, him and his memory. If a night ever goes wrong, this brings
// yesterday's snowman back: fly sprites checkpoint restore
//
// He does this himself and not the alarm, because a Sprite cannot be saved while its alarm is still ringing.

import { execFile } from 'node:child_process';
import { existsSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { promisify } from 'node:util';

const TOOL = '/.sprite/bin/sprite-env';
const KEEP = 7;
const OURS = 'morning ';

export class Saves {
  constructor({ run = promisify(execFile), wait = 2000, tries = 10 } = {}) {
    Object.assign(this, { run, wait, tries });
  }

  /** Anywhere but on a Sprite there is nothing to save him with. */
  static get possible() {
    return existsSync(TOOL);
  }

  async #sprite(...words) {
    const { stdout } = await this.run(TOOL, ['checkpoint', ...words], { timeout: 20_000 });
    return stdout ? JSON.parse(stdout) : null;
  }

  /** @returns {Promise<number>} how many mornings there are to go back to */
  async save(date) {
    for (let left = this.tries; ; left--) {
      await sleep(this.wait);
      try {
        await this.#sprite('create', '--comment', OURS + date);
        break;
      } catch (error) {
        if (left <= 1) throw error;
      }
    }
    // only the ones that were made here, and only the old ones
    const { checkpoints } = await this.#sprite('list');
    const mornings = checkpoints.filter(({ name }) => name?.startsWith(OURS)).sort((a, b) => b.created_at - a.created_at);
    let copies = mornings.length;
    for (const { local_id: id } of mornings.slice(KEEP)) {
      try {
        await this.#sprite('delete', id);
        copies -= 1;
      } catch {
        // the one he was brought back from cannot be thrown away, he is still standing on it
      }
    }
    return copies;
  }
}

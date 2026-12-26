// Opens the club: memory, clock, hatch, voice, door and staff entrance.

import { mkdir, rm } from 'node:fs/promises';
import { createServer } from 'node:net';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import Anthropic from '@anthropic-ai/sdk';
import { signFor } from '../public/neon.js';
import { bellPath, readConfig } from './config.js';
import { demoGitHub, fillDemo } from './demo.js';
import { Doorman } from './doorman.js';
import { GitHub, isLogin } from './github.js';
import { GuestList } from './guestlist.js';
import { Guests } from './guests.js';
import { Gus } from './gus.js';
import { Naps } from './naps.js';
import { Phone } from './phone.js';
import { Pockets } from './pockets.js';
import { doorPrompt, reportPrompt } from './prompts.js';
import { Proof } from './proof.js';
import { Purse } from './purse.js';
import { Morning } from './report.js';
import { Saves } from './saves.js';
import { Staff } from './staff.js';
import { Store } from './store.js';
import { Voice } from './voice.js';
import { createWeb } from './web.js';

const demo = process.argv.includes('--demo');
const config = readConfig();
const owner = config.owner ?? (demo ? '0xBadSign' : null);
if (!isLogin(owner)) {
  console.error('Whose door is it? Set OWNER to a GitHub name, or start with --demo.');
  process.exit(1);
}
const { zone } = config;
const phone = config.ring && !demo ? new Phone({ ...config.ring, zone }) : null;
const house = { owner, sign: config.sign ?? signFor(owner), source: config.source, standing: config.standing, rings: Boolean(phone) };

const store = new Store(join(config.data, demo ? 'demo.json' : 'book.json'));
const book = await store.open();
if (demo) fillDemo(book, { now: Date.now(), zone, owner });

const naps = new Naps(store).start();
const guests = new Guests(store);
const list = new GuestList(store);
const github = new GitHub(
  demo
    ? { owner, base: 'http://demo', fetch: demoGitHub({ owner, words: () => Object.values(book.guests).flatMap(({ proof }) => proof?.word ?? []) }) }
    : { owner, base: config.githubUrl },
);
const instructions = doorPrompt(house);
const gus =
  config.claudeUrl && !demo
    ? new Gus({
        // the connector adds the real key on the way out, this word only fills the field
        client: new Anthropic({ baseURL: config.claudeUrl, apiKey: 'sprites', timeout: 40_000, maxRetries: 1 }),
        model: config.model,
        purse: new Purse(book.purse, { daily: config.dailyDollars, zone }),
        instructions,
        reportInstructions: reportPrompt(house),
      })
    : null;

const morning = new Morning({ store, gus, zone });
const saves = Saves.possible ? new Saves() : null;
const staff = new Staff(store);
const spoken = house.sign.toLowerCase().replace(/(^| )\w/g, (letter) => letter.toUpperCase()); // nobody can read 0xBadSign aloud
const voice = config.voice ? new Voice({ ...config.voice, store, zone, names: [[owner, spoken]] }) : null;
const web = createWeb({
  house,
  demo,
  store,
  naps,
  list,
  staff,
  morning,
  voice,
  instructions,
  doorman: new Doorman({ store, guests, list, github, naps, gus, phone, zone, proof: new Proof({ github, store }) }),
  pockets: new Pockets({ folders: [fileURLToPath(new URL('..', import.meta.url)), config.data], list, github, naps, instructions }),
});
web.listen(config.port, '0.0.0.0', () => {
  console.log(`Gus is at the door: http://localhost:${config.port}`);
  if (demo) console.log(`Staff entrance: http://localhost:${config.port}/staff#${staff.newKey('demo')}`);
});

// The bell behind the counter. Only programs on this machine can reach it: the morning alarm and whoever needs a new key.
await mkdir(config.data, { recursive: true });
if (process.platform !== 'win32') await rm(bellPath(), { force: true });
const bell = createServer((socket) => {
  socket.on('error', () => {});
  socket.setEncoding('utf8').once('data', async (word) => {
    naps.tick();
    if (word.trim() === 'morning') {
      guests.clearTheStep();
      const { came, by, note, date } = await morning.write();
      await store.save();
      socket.end(`${came} came. (${by}) ${note}\n`);
      try {
        const copies = await saves?.save(date);
        if (copies) store.book.saved = { at: new Date().toISOString(), copies };
      } catch (error) {
        console.error(`not saved: ${error.message}`);
      }
      return store.save();
    }
    if (word.trim() === 'key') return socket.end(`${staff.newKey()}\n`);
    return socket.end('What?\n');
  });
});
bell.on('error', (error) => console.error(`No bell: ${error.message}`));
bell.listen(bellPath());

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, async () => {
    web.close();
    bell.close();
    await store.save();
    process.exit(0);
  });
}

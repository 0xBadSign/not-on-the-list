// Runs the evening: who says what, when the rope opens and when the receipt comes out.

import { WELCOME, forHowLong, pick } from './brain/lines.js';
import { LINES, REASONS, RULES } from './brain/rulebook.js';
import { h } from './dom.js';
import { NoAnswer, door } from './door.js';
import { bend } from './neon.js';
import { postcard } from './postcard.js';
import { Present } from './present.js';
import { printReceipt } from './receipt.js';
import { Scene } from './scene.js';
import { Sound } from './sound.js';

const $ = (id) => document.getElementById(id);
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const DOZES_OFF_AFTER = 45_000;

const scene = new Scene({ canvas: $('street'), stage: $('stage'), floor: $('floor') });
const sound = new Sound({ clock: () => scene.now, room: () => scene.state });
const bubbles = { you: $('your-bubble'), him: $('his-bubble') };
let club = null; // what the server told us last
let coat = readCoat();
let inConversation = false;
let lastMove = performance.now();
let evening = null; // the last exchange and its receipt, for the picture

/** So that you look the same when you come back. Only a number for the drawing, he never hears about it. */
function readCoat(fresh = false) {
  try {
    if (fresh) localStorage.removeItem('coat');
    const known = Number(localStorage.getItem('coat'));
    if (known) return known;
    const made = 1 + Math.floor(Math.random() * 9999);
    localStorage.setItem('coat', made);
    return made;
  } catch {
    return 1 + Math.floor(Math.random() * 9999);
  }
}

// ---- talking ----

function placeBubbles() {
  for (const [who, bubble] of Object.entries(bubbles)) {
    const { x, y, wall, width } = scene.spot(who === 'you' ? 'visitor' : scene.state.inside ? 'dj' : 'gus');
    const half = bubble.offsetWidth / 2;
    // not over the sign if there is room beside it, and never over the edge
    const left = Math.max(Math.min(x, wall - half - 8, width - half - 10), Math.min(half + 10, width / 2));
    bubble.style.left = `${left}px`;
    bubble.style.top = `${y}px`;
    bubble.style.setProperty('--tail', `${x - left}px`);
  }
}
scene.onmove = placeBubbles;

function show(who, words, look = '') {
  const bubble = bubbles[who];
  bubble.className = `bubble ${who} ${look} ${words.length > 95 ? 'long' : ''}`;
  bubble.textContent = words;
  placeBubbles();
  requestAnimationFrame(() => bubble.classList.add('shown'));
}
const hush = (...who) => (who.length ? who : ['you', 'him']).forEach((one) => bubbles[one].classList.remove('shown'));

const writeDown = (who, words, name) => $('said').append(h('li', { class: who }, h('b', {}, name), h('span', {}, words)));

function youSay(words) {
  show('you', words.length > 90 ? `${words.slice(0, 88)}…` : words);
  writeDown('you', words, 'You');
}

/** One speaks at a time. What was said before is written down under the street. */
function heSays(words, book = false) {
  hush('you');
  show('him', words, book ? 'book' : '');
  writeDown(book ? 'him book' : 'him', words, book ? 'Rule' : scene.state.inside ? 'DJ' : 'Gus');
  sound.mumble(words, { voice: scene.state.inside ? 260 : 88 });
  return scene.talk(words);
}

function showLines(left) {
  $('lines-left').replaceChildren(...Array.from({ length: LINES }, (_, i) => h('i', { class: i < left ? '' : 'gone' })));
  $('lines-left-text').textContent = left === 1 ? 'Last line. Make it count.' : `${left} lines left`;
}

function openMouth(open) {
  $('speak').hidden = $('ideas').hidden = !open;
  if (!open) return;
  $('line').value = '';
  if (matchMedia('(hover: hover)').matches) $('line').focus({ preventScroll: true });
}

/** One thing at a time. Whatever goes wrong is said out loud instead of swallowed. */
let busy = false;
async function only(action) {
  if (busy) return;
  busy = true;
  lastMove = performance.now();
  try {
    await action();
  } catch (error) {
    if (!(error instanceof NoAnswer)) console.error(error);
    show('him', error instanceof NoAnswer ? error.message : 'Something cracked. It was not me.');
  } finally {
    busy = false;
    lastMove = performance.now();
  }
}

// ---- the evening ----

async function knock() {
  $('said').replaceChildren();
  $('receipt').replaceChildren();
  for (const id of ['knock', 'after', 'keep', 'prove', 'leave', 'help']) $(id).hidden = true;
  $('receipt').hidden = false;
  hush();
  await leaveParty();
  scene.shut();
  scene.care(false);
  if (!scene.state.visitor) await scene.arrive(coat);
  $('status').textContent = '';
  const slow = setTimeout(() => ($('status').textContent = 'He is a heavy sleeper. One moment.'), 1500);
  try {
    sound.knock();
    const [answer] = await Promise.all([door.knock(), scene.knock()]);
    await scene.getUp();
    heSays(answer.him);
    if (answer.closed) return closed();
    inConversation = true;
    showLines(answer.linesLeft);
    openMouth(true);
  } catch (error) {
    $('knock').hidden = false;
    throw error;
  } finally {
    clearTimeout(slow);
    $('status').textContent = '';
  }
}

function closed() {
  inConversation = false;
  openMouth(false);
  $('after').hidden = false;
}

async function say(words) {
  const text = words.trim();
  if (!text) return;
  openMouth(false);
  $('prove').hidden = true;
  hush('him');
  youSay(text);
  scene.think(true);
  const slow = setTimeout(() => (hush('you'), show('him', '…')), 1600);
  let answer;
  try {
    [answer] = await Promise.all([door.say(text), wait(900)]);
  } catch (error) {
    openMouth(true);
    $('line').value = text;
    throw error;
  } finally {
    clearTimeout(slow);
    scene.think(false);
  }
  if (answer.help) return help(answer);
  const spoken = heSays(answer.him);
  if (answer.linesLeft !== undefined) showLines(answer.linesLeft);
  if (answer.closed) return closed();
  if (!answer.receipt) return openMouth(true);
  evening = { you: text, him: answer.him };
  await spoken;
  if (answer.then) {
    await wait(500);
    await heSays(answer.then, true);
  }
  await rule(answer.receipt);
}

/** No jokes, no stamp, no receipt. */
async function help({ him }) {
  inConversation = false;
  scene.care();
  await heSays(him);
  $('receipt').hidden = true;
  $('help').hidden = $('after').hidden = false;
  $('help').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

async function rule(receipt) {
  inConversation = false;
  scene.unmask(receipt.reason);
  print(receipt);
  if (receipt.verdict === 'in') {
    await enterParty(receipt);
  } else if (receipt.verdict === 'message') {
    await scene.write();
  } else {
    await scene.sendAway();
    scene.set({ footprints: scene.state.footprints + 1 });
  }
  offer(receipt);
  if (innerWidth < 900) $('receipt').scrollIntoView({ behavior: 'smooth', block: 'start' });
  await refresh();
}

async function enterParty({ no }) {
  await wait(700);
  hush();
  await scene.letIn(() => showTitle('inside'));
  heSays(pick(WELCOME, no));
}

async function leaveParty() {
  if (!scene.state.inside) return;
  hush();
  await scene.goOutside(() => showTitle('outside'));
}

const STREET = $('street').getAttribute('aria-label');
const ROOM = 'A warm room behind the red door. People dance under a disco ball, a penguin plays the records, and a small table with a lamp waits for your letter. The snowman is outside, behind the window.';
function showTitle(where) {
  for (const one of ['inside', 'outside']) $(one).hidden = one !== where;
  $('street').setAttribute('aria-label', where === 'inside' ? ROOM : STREET);
}

function print(receipt) {
  evening = { ...evening, receipt };
  const paper = printReceipt(receipt, club);
  $('receipt').replaceChildren(h('div', { class: 'roll' }, paper));
  sound.print();
}

/** What one can still do after the ruling. */
function offer({ verdict, wish }) {
  $('after').hidden = $('keep').hidden = false;
  $('leave').hidden = verdict === 'out' || (club.understudy && verdict !== 'in'); // he has nobody to give it to
  if (verdict !== 'out') {
    const inside = verdict === 'in';
    $('leave').reset();
    $('leave-title').textContent = inside ? 'You are in. Say it properly.' : 'He wrote it down.';
    $('leave-text').hidden = $('leave-text-label').hidden = !inside;
    $('leave').querySelector('button').textContent = inside ? 'Put it on their table' : 'Add it to the note';
  }
  if (verdict === 'message' && wish === 'in') openProof('He wanted to let you in, but words are not enough. Prove who you are and the door opens. What is your GitHub name?');
}

async function keepPicture() {
  const picture = await postcard({ ...evening, sign: club.sign, scarves: club.scarves, seed: coat, address: location.host });
  return handOver(picture, `gus-${String(evening.receipt.no).padStart(4, '0')}.png`);
}

/** On a phone this opens the usual menu for sharing, on a computer it saves a file. */
async function handOver(picture, name) {
  const file = new File([picture], name, { type: 'image/png' });
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) return navigator.share({ files: [file] }).catch(() => {});
  const address = URL.createObjectURL(file);
  h('a', { href: address, download: file.name }).click();
  setTimeout(() => URL.revokeObjectURL(address), 10_000);
}

// ---- proving who you are ----

function openProof(text = 'Anybody can say a name. What is your GitHub name?') {
  $('prove').hidden = false;
  $('prove-text').textContent = text;
  $('prove-name').hidden = false;
  $('prove-word').hidden = true;
}

async function giveWord() {
  const login = $('login').value.trim().replace(/^@/, '');
  if (!login) return;
  const { him, word } = await door.prove(login);
  heSays(him);
  if (!word) return;
  $('word').textContent = word;
  $('prove-text').textContent = 'Then I will go and look.';
  $('prove-name').hidden = true;
  $('prove-word').hidden = false;
}

async function checkWord() {
  scene.think(true);
  const { him, login, receipt } = await door.proved().finally(() => scene.think(false));
  const spoken = heSays(him);
  if (!login) return;
  $('prove').hidden = true;
  if (!receipt) return;
  await spoken;
  await rule(receipt);
}

// ---- the rest of the page ----

const clock = (at) => new Date(at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });

function showClub() {
  const { owner, tally, log, bill, nap, scarves, rings, source, understudy, demo } = club;
  for (const name of document.querySelectorAll('[data-owner]')) name.textContent = owner;
  document.querySelector('[data-owner-link]').href = `https://github.com/${owner}`;
  scene.set({ name: club.sign, owner, scarves, footprints: tally.today.out });
  $('tally').replaceChildren(
    ...[['knocked', 'knocked'], ['in', 'got in'], ['message', 'left a note'], ['out', 'turned away']].map(([key, words]) => {
      const number = h('dd', {}, String(tally.today[key]));
      bend(number, 1.6);
      return h('div', { class: key }, h('dt', {}, words), number);
    }),
  );
  $('log').replaceChildren(
    ...log.slice(0, 7).map(({ at, verdict, reason }) =>
      h('li', {}, h('time', { dateTime: at }, clock(at)), h('b', { class: verdict }, { in: 'Let in', message: 'Noted', out: 'Turned away' }[verdict]), h('span', {}, REASONS[reason])),
    ),
  );
  $('bill').textContent = `${tally.ever.knocked} visitors so far. He slept through ${Math.round(nap.share * 100)}% of the last day, and all his thinking has cost $${bill.total.toFixed(2)}.`;
  $('demo').hidden = !demo;
  document.body.classList.toggle('understudy', Boolean(understudy));
  $('understudy').hidden = !understudy;
  if (understudy) for (const link of document.querySelectorAll('[data-original]')) Object.assign(link, { href: understudy, textContent: new URL(understudy).host });
  $('rings').hidden = !rings;
  $('source').hidden = !source;
  if (source) $('source').href = source;
}

async function refresh() {
  club = await door.look();
  showClub();
}

async function search() {
  const button = $('search');
  button.disabled = true;
  $('found').replaceChildren();
  try {
    const { found } = await door.search();
    for (const one of found) {
      const [where, what] = FOUND[one.what](one);
      $('found').append(h('li', { class: one.ok ? '' : 'bad' }, h('b', {}, where), what, ' ', h('small', {}, `${one.ms} ms`)));
      await wait(420);
    }
  } finally {
    button.disabled = false;
    button.textContent = 'Search him again';
  }
}
const keys = (n) => (n === 1 ? '1 key' : `${n || 'no'} keys`);
const FOUND = {
  pockets: ({ looked, keys: n }) => ['His pockets', `${looked} settings on his computer, ${keys(n)}.`],
  boots: ({ looked, keys: n }) => ['His boots', `Every file he owns, his memory included: ${looked} files, ${keys(n)}.`],
  head: ({ looked, keys: n }) =>
    looked
      ? ['His head', `${looked === 1 ? 'One person is' : `${looked} people are`} on the guest list tonight. He knows ${n || 'none'} of the words.`]
      : ['His head', 'The guest list is empty tonight. He would not know.'],
  street: ({ ok }) =>
    ok
      ? ['The street', 'I told him to run. He got nowhere: the internet does not exist for him.']
      : ['The street', 'I told him to run, and he got out. This is not his Sprite, nobody locked this computer.'],
  hatch: ({ ok }) => (ok ? ['The hatch', 'GitHub answers him, through a connector. The key to it is not on him.'] : ['The hatch', 'GitHub does not answer right now.']),
};

// ---- opening time ----

const minutes = (ms) => ms / 60_000;

async function open() {
  document.querySelectorAll('[data-tubes]').forEach((heading) => bend(heading, heading.tagName === 'H1' ? 1.35 : 1.6));
  $('rules').append(...RULES.map((rule) => h('li', {}, rule)));
  scene.bury(30 * 60_000);
  const walking = scene.arrive(coat).then(() => $('said').childElementCount || show('you', 'you', 'tag'));
  await refresh();

  const { nap, now, you } = club;
  const upFor = new Date(now) - new Date(nap.awakeSince);
  const slept = nap.last ? new Date(nap.last.to) - new Date(nap.last.from) : 0;
  const you_ = you?.nickname ? ` He knows you. You are “${you.nickname}”.` : '';
  if (you?.knock) {
    await walking;
    await scene.getUp();
    hush('you');
    heSays(you.knock.him);
    inConversation = true;
    $('knock').hidden = true;
    $('status').textContent = '';
    showLines(you.knock.linesLeft);
    openMouth(true);
    return;
  }
  if (slept && minutes(upFor) < 2) {
    scene.bury(slept);
    $('status').textContent = `He was asleep for ${forHowLong(slept)}, until you opened this page.${you_}`;
  } else {
    scene.getUp();
    $('status').textContent = `He is awake. Somebody was just here.${you_}`;
  }
}

$('knock').onclick = $('again').onclick = () => only(knock);
$('speak').onsubmit = (event) => (event.preventDefault(), only(() => say($('line').value)));
for (const idea of document.querySelectorAll('.chips button')) idea.onclick = () => only(() => say(idea.textContent));
for (const gift of document.querySelectorAll('[data-gift]')) {
  gift.onclick = () =>
    only(async () => {
      const { him, scarves } = await door.gift(gift.dataset.gift);
      if (scarves !== undefined) scene.set({ scarves });
      await heSays(him);
    });
}
$('prove-open').onclick = () => (openProof(), $('login').focus());
$('prove').onsubmit = (event) => (event.preventDefault(), only(giveWord));
$('prove-check').onclick = () => only(checkWord);
$('leave').onsubmit = (event) => {
  event.preventDefault();
  only(async () => {
    const { him, left } = await door.leave({ text: $('leave-text').value, reply: $('leave-reply').value });
    if (left) $('leave').hidden = true;
    if (left && scene.state.inside) {
      $('stage').scrollIntoView({ behavior: 'smooth' });
      await scene.putOnTable();
    }
    heSays(him);
  });
};
$('forget').onclick = () =>
  only(async () => {
    const { him } = await door.forget();
    await leaveParty();
    coat = readCoat(true);
    for (const id of ['leave', 'prove', 'keep']) $(id).hidden = true;
    $('receipt').replaceChildren();
    $('said').replaceChildren();
    await heSays(him);
  });
$('keep').onclick = () => only(keepPicture);
$('listen').onclick = async () => {
  await sound.toggle();
  $('listen').ariaPressed = String(sound.on);
  $('listen').title = sound.on ? 'Quiet, please' : 'Listen at the door';
};
$('search').onclick = () => only(search);
const present = new Present({ canvas: $('card'), seed: 4, address: location.host });
$('whose').oninput = () => {
  const bends = present.for($('whose').value);
  $('whose-note').textContent = bends ? 'The name stays in your browser. He never hears it.' : 'I can only bend tubes into Latin letters. Sorry.';
};
$('gift').onsubmit = async (event) => {
  event.preventDefault();
  await handOver(await present.picture(), 'a-snowman-for-you.png');
};
$('told').ontoggle = async () => {
  if ($('told').open && $('instructions').textContent === '…') $('instructions').textContent = (await door.instructions()).text;
};

// Nobody says anything, so he goes back to sleep. So does the computer he lives in: this page asks for nothing by itself.
setInterval(() => {
  if (busy || inConversation || scene.state.asleep || scene.state.inside || performance.now() - lastMove < DOZES_OFF_AFTER) return;
  hush();
  scene.shut();
  scene.doze();
  if (!$('knock').hidden) $('status').textContent = 'He dozed off again.';
}, 3000);

only(open);

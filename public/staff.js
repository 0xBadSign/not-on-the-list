// The back room, for the owner only. What visitors wrote is shown as plain text, whatever it looks like.

import { REASONS } from './brain/rulebook.js';
import { h } from './dom.js';
import { bend } from './neon.js';
import { PACE, Speaker } from './speaker.js';

const $ = (id) => document.getElementById(id);

async function call(what, body) {
  const response = await fetch(`/api/staff/${what}`, body && { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  const answer = await response.json().catch(() => ({}));
  if (!response.ok) throw Object.assign(new Error(answer.error ?? 'Nobody answers.'), { status: response.status });
  return answer;
}

const when = (at) => new Date(at).toLocaleString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

// ---- the note, for people who are still in bed ----

let speaker = null; // browsers only allow one after a click
let reading = null;

function hush() {
  reading = null;
  speaker?.quiet();
  $('aloud').textContent = 'Read it to me';
  for (const line of $('note').querySelectorAll('.aloud')) line.classList.remove('aloud');
}

/** He reads one line after the other. Pressed again, he is quiet. */
async function readOut(tickets) {
  if (reading) return hush();
  const mine = (reading = {});
  $('aloud').textContent = 'Quiet, please';
  if (!speaker) {
    const ctx = new AudioContext();
    speaker = new Speaker(ctx, ctx.destination);
  }
  const lines = [...$('note').querySelectorAll('p')].map((paper, i) => ({ paper, tickets: tickets[i] })).filter((line) => line.tickets); // his voice only knows English
  const fetch = (line) => line && (line.voice ??= speaker.fetch(line.tickets, 'gus'));
  try {
    for (const [i, line] of lines.entries()) {
      const voice = fetch(line);
      fetch(lines[i + 1]);
      const heard = await voice[0];
      if (reading !== mine) return;
      if (!heard) throw new Error('He has lost his voice. You will have to read it yourself.');
      line.paper.classList.add('aloud');
      if (!(await speaker.say(voice, PACE.gus))) return;
      line.paper.classList.remove('aloud');
    }
  } finally {
    if (reading === mine) hush();
  }
}

function showNote([report, ...older]) {
  hush();
  $('aloud').hidden = !report?.voice?.some(Boolean);
  $('aloud').onclick = () => attempt(() => readOut(report.voice));
  if (!report) return $('note').replaceChildren(h('p', {}, 'No note yet. He writes at eight in the morning.'));
  return $('note').replaceChildren(
    ...report.note.split('\n').map((line) => h('p', {}, line)),
    h('footer', {}, 'Gus ', h('span', {}, `${when(report.at)}, ${report.came} came`)),
    ...(older.length ? [h('details', {}, h('summary', {}, 'Older notes'), ...older.map(({ at, note }) => h('p', {}, h('span', { class: 'small' }, `${when(at)} `), note.replaceAll('\n', ' '))))] : []),
  );
}

function message({ id, at, kind, nickname, github, reason, business, lines, text, reply, read }) {
  return h(
    'article',
    { class: `letter ${kind} ${reason === 'trouble' ? 'trouble' : ''} ${read ? 'read' : ''}` },
    h('header', {}, h('b', {}, nickname ?? 'Somebody'), h('span', {}, kind === 'in' ? 'got in' : 'left a message'), h('time', { dateTime: at }, when(at))),
    github && h('p', {}, 'Proven to be ', h('a', { href: `https://github.com/${encodeURIComponent(github)}`, target: '_blank', rel: 'noreferrer' }, `${github} on GitHub`), '.'),
    h('p', { class: 'business' }, business || REASONS[reason]),
    reason === 'trouble' && h('p', {}, h('b', {}, 'This one needed help. '), 'He asked them to call somebody and showed them where to find a help line.'),
    text && h('blockquote', {}, text),
    reply && h('p', {}, 'Answer to: ', h('b', {}, reply)),
    lines.length > 0 && h('details', {}, h('summary', {}, 'Word for word'), h('ul', {}, ...lines.map((line) => h('li', {}, line)))),
    !read && h('button', { type: 'button', onclick: () => attempt(async () => show(await call('read', { id }))) }, 'Read it'),
  );
}

function expected({ id, name, github, word, until, came }) {
  const copy = h('button', { type: 'button' }, 'Copy an invitation');
  copy.onclick = async () => {
    await navigator.clipboard.writeText(`Knock at ${location.origin} and say: ${word}`);
    copy.textContent = 'Copied';
  };
  return h(
    'li',
    {},
    h('b', {}, name),
    h('output', {}, word),
    h('span', { class: 'small' }, [github && `or proves to be ${github}`, `until ${new Date(until).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })}`, came ? `came ${came === 1 ? 'once' : `${came} times`}` : 'not here yet'].filter(Boolean).join(', ')),
    h('p', { class: 'after' }, copy, h('button', { type: 'button', onclick: () => attempt(async () => show(await call('strike', { id }))) }, 'Strike out')),
  );
}

function show({ sign, inbox, list, reports, saved }) {
  $('key').hidden = true;
  $('room').hidden = false;
  document.title = `Back room, ${sign}`;
  const unread = inbox.filter(({ read }) => !read).length;
  $('hello').textContent = unread ? `${unread} ${unread === 1 ? 'person is' : 'people are'} waiting for you. The others are not your problem.` : 'Nothing is waiting for you. Go back to bed.';
  showNote(reports);
  $('saved').hidden = !saved;
  if (saved) $('saved').textContent = `He was saved on ${when(saved.at)}, memory and all. ${saved.copies === 1 ? 'There is one morning' : `There are ${saved.copies} mornings`} to go back to.`;
  // what was not read yet, and there: who needed help, then who got in
  const order = ({ read, kind, reason }) => (read ? 3 : 0) + (reason === 'trouble' ? 0 : kind === 'in' ? 1 : 2);
  $('inbox').replaceChildren(...(inbox.length ? inbox.toSorted((a, b) => order(a) - order(b)).map(message) : [h('p', {}, 'The table is empty. He is good at this.')]));
  $('list').replaceChildren(...list.map(expected));
}

async function attempt(action) {
  $('wrong').textContent = '';
  try {
    await action();
  } catch (error) {
    if (error.status !== 401) return ($('wrong').textContent = error.message);
    $('room').hidden = true;
    $('key').hidden = false;
    $('hello').textContent = 'Staff only.';
  }
  return null;
}

async function enter(key) {
  $('key-wrong').textContent = '';
  try {
    await call('in', { key });
    $('key-text').value = '';
    await attempt(async () => show(await call('book')));
  } catch (error) {
    $('key').hidden = false;
    $('key-wrong').textContent = error.message;
  }
}

document.querySelectorAll('[data-tubes]').forEach((heading) => bend(heading, heading.tagName === 'H1' ? 1.35 : 1.6));
$('key').onsubmit = (event) => (event.preventDefault(), enter($('key-text').value.trim()));
$('write').onclick = async () => {
  $('write').disabled = true;
  await attempt(async () => show(await call('report', {})));
  $('write').disabled = false;
};
// two presses, because there is no way back
let sure = null;
$('fresh').onclick = () => {
  const calm = () => {
    clearTimeout(sure);
    sure = null;
    $('fresh').textContent = 'Start a new book';
  };
  if (sure) return calm(), attempt(async () => show(await call('fresh', {})));
  $('fresh').textContent = 'Yes, forget all of it';
  sure = setTimeout(calm, 6000);
  return null;
};
$('leave').onclick = () => attempt(async () => (await call('out', {}), location.reload()));
$('expect').onsubmit = (event) => {
  event.preventDefault();
  attempt(async () => {
    show(await call('expect', { name: $('who').value, github: $('github').value.trim().replace(/^@/, ''), word: $('own-word').value.trim(), days: $('days').value }));
    $('expect').reset();
  });
};

// the key comes behind the #, which browsers never send anywhere, and leaves the address bar at once
const key = decodeURIComponent(location.hash.slice(1));
if (key) {
  history.replaceState(null, '', location.pathname);
  enter(key);
} else {
  attempt(async () => show(await call('book')));
}

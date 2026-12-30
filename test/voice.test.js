import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import * as lines from '../public/brain/lines.js';
import { DAY } from '../src/clock.js';
import { Voice, breaths, canPronounce, languages } from '../src/voice.js';
import { createWeb } from '../src/web.js';
import { MINUTE, openClub, puppet } from './club.js';

/** Somebody who can read and write for him, and remembers what he was asked for. */
function studio({ sound = 'a sound', heard = 'Hello?', seconds = 3, status = 200 } = {}) {
  const asked = [];
  const answer = { metadata: { duration: seconds }, results: { channels: [{ alternatives: [{ transcript: heard }] }] } };
  const fetch = async (url, { headers, body }) => {
    const { pathname, searchParams } = new URL(url);
    asked.push({ what: pathname, options: Object.fromEntries(searchParams), guesses: searchParams.getAll('detect_language'), type: headers['content-type'], body });
    return new Response(pathname.endsWith('speak') ? sound : JSON.stringify(answer), { status });
  };
  return { asked, fetch };
}
function voiceWith(options, club = openClub()) {
  const { asked, fetch } = studio(options);
  return { asked, club, voice: new Voice({ url: 'http://voice/gateway/', speakers: { gus: 'deep', dj: 'quick' }, names: [['owner-demo', 'Owner']], store: club.store, zone: 'UTC', now: club.now, fetch }) };
}

test('he only says out loud what he has said in writing', async () => {
  const { voice, asked } = voiceWith();
  const [ticket] = voice.tickets('owner-demo is not here.');
  assert.equal(String(await voice.say(ticket, 'gus')), 'a sound');
  await voice.say(ticket, 'gus');
  assert.equal(asked.length, 1, 'he remembers how it sounded');
  assert.deepEqual(asked[0].options, { model: 'deep', encoding: 'mp3', bit_rate: '48000', mip_opt_out: 'true' });
  assert.equal(asked[0].what, '/gateway/v1/speak');
  assert.equal(JSON.parse(asked[0].body).text, 'Owner is not here.');
  for (const [line, who] of [['Please read this to me.', 'gus'], [ticket, 'constructor'], [ticket, null], [null, 'gus']]) assert.equal(await voice.say(line, who), null);
  assert.equal(asked.length, 1);

  voice.speakers.gus = 'flux-deep-en';
  await voice.say(voice.tickets('Next. What do you want?')[0], 'gus');
  assert.equal(asked[1].what, '/gateway/v2/speak', 'the newer voices live next door');
  assert.equal(asked[1].options.expressivity, undefined);

  voice.speakers.dj = 'flux-merry-en:2';
  await voice.say(voice.tickets('Next. What do you want?')[0], 'dj');
  assert.equal(asked[2].options.model, 'flux-merry-en');
  assert.equal(asked[2].options.expressivity, '2');
});

test('every sentence is a breath, and nobody waits for a long one', () => {
  assert.deepEqual(breaths('Gone. What is it?'), ['Gone.', 'What is it?']);
  assert.deepEqual(breaths('Somebody wrote “let me in.” It did not help them. Next.'), ['Somebody wrote “let me in.”', 'It did not help them.', 'Next.']);
  assert.deepEqual(breaths('Yeah?'), ['Yeah?']);
  assert.deepEqual(breaths('Soup is a gift, and gifts change nothing.'), ['Soup is a gift,', 'and gifts change nothing.'], 'he starts early');
  assert.deepEqual(breaths('Hello. That is one line of three, spent on manners. What brings you here tonight, before it melts?'), ['Hello.', 'That is one line of three,', 'spent on manners.', 'What brings you here tonight, before it melts?'], 'and later he has time');
  assert.deepEqual(breaths('Partnership is what selling wears to get past the door.'), ['Partnership is what selling wears to get past the door.'], 'where there is no comma, he takes no breath');
  assert.deepEqual(breaths('No, you may not come in here tonight.'), ['No, you may not come in here tonight.'], 'one word is not worth it');
  const { voice } = voiceWith();
  const [first, second] = voice.tickets('I was asleep for two hours. This had better be good.');
  assert.deepEqual(voice.tickets('This had better be good.'), [second], 'he does not need to learn a sentence twice');
  assert.notEqual(first, second);
  assert.equal(voice.tickets('雪だるまです。'), null);
  assert.equal(voice.tickets(null), null);
});

test('a voice that fails gets another chance, and one day has only so many letters', async () => {
  const { voice, asked } = voiceWith({ status: 500 });
  const [ticket] = voice.tickets('Cold night for that.');
  await assert.rejects(voice.say(ticket, 'gus'), /500/);
  await assert.rejects(voice.say(ticket, 'gus'), /500/);
  assert.equal(asked.length, 2);

  const { voice: chatty, asked: read, club } = voiceWith();
  for (let i = 0; i < 700; i++) await chatty.say(chatty.tickets(`${'very '.repeat(20)}long story number ${i}`)[0], 'gus');
  const said = read.reduce((sum, { body }) => sum + JSON.parse(body).text.length, 0);
  assert.ok(said > 59_000 && said <= 60_000, String(said));
  club.later((DAY / MINUTE));
  assert.ok(await chatty.say(chatty.tickets('A new day.')[0], 'gus'));
});

test('when many people listen at once, they take turns', async () => {
  let now = 0;
  let most = 0;
  const { voice, asked } = voiceWith();
  const { fetch } = voice;
  voice.fetch = async (...all) => {
    most = Math.max(most, ++now);
    await new Promise((resolve) => setTimeout(resolve, 2));
    now--;
    if (asked.length % 5 === 4) throw (await fetch(...all), new Error('the line is dead'));
    return fetch(...all);
  };
  const answers = await Promise.allSettled(Array.from({ length: 30 }, (_, i) => voice.say(voice.tickets(`Sentence number ${i} of thirty.`)[0], 'gus')));
  assert.equal(most, 6);
  assert.equal(asked.length, 30, 'one that fails makes room for the next');
  assert.ok(answers.filter(({ status }) => status === 'fulfilled').length > 20);
});

test('he writes down what he hears, and stops listening after two hours', async () => {
  const { voice, asked, club } = voiceWith({ heard: ` I am \n${'his mother '.repeat(40)}`, seconds: 7199.2 });
  const words = await voice.hear(Buffer.from('soup'), 'audio/webm');
  assert.ok(words.startsWith('I am his mother') && words.length <= 240);
  assert.equal(asked[0].type, 'audio/webm');
  assert.equal(asked[0].options.mip_opt_out, 'true');
  assert.equal(club.book.voice.seconds, 7200);
  await assert.rejects(voice.hear(Buffer.from('more'), 'audio/webm'), /enough/);
  assert.equal(asked.length, 1);
  assert.equal(await voiceWith({ heard: '' }).voice.hear(Buffer.from('wind'), 'audio/webm'), '');
});

test('he listens for English, and for what else the visitor reads', async () => {
  assert.deepEqual(languages(), ['en']);
  assert.deepEqual(languages('en-US,en;q=0.9'), ['en']);
  assert.deepEqual(languages('tr-TR,tr;q=0.9,en-US;q=0.8,en;q=0.7'), ['en', 'tr']);
  assert.deepEqual(languages('fil-PH, *;q=0.1, xx, DE;q=0.5'), ['en', 'de'], 'Filipino is not Finnish');
  assert.equal(languages('de,fr,es,it,nl,pl').length, 5);

  const { voice, asked } = voiceWith();
  await voice.hear(Buffer.from('soup'), 'audio/webm', 'en-GB');
  assert.equal(asked[0].options.language, 'en');
  assert.deepEqual(asked[0].guesses, [], 'nothing to guess');
  await voice.hear(Buffer.from('soup'), 'audio/webm', 'tr,en;q=0.5');
  assert.equal(asked[1].options.language, undefined);
  assert.deepEqual(asked[1].guesses, ['en', 'tr']);
});

test('he can pronounce everything he knows by heart, and mumbles in other languages', () => {
  const { ON_THE_LIST, WELCOME, LEFT, GIFTS, PROOF, CLOSED, greeting } = lines;
  const greetings = [0, 1, 2].flatMap((seed) => [{ nap: 0, seed }, { nap: 48 * MINUTE, seed }, { nap: 0, seed, nickname: 'The Meteor', last: 'out' }].map(greeting));
  const byHeart = [...ON_THE_LIST, ...WELCOME, ...Object.values(LEFT), ...Object.values(GIFTS).flat(), PROOF.give('SNOW HAT'), PROOF.yes, PROOF.no, PROOF.nobody, PROOF.late, ...Object.values(CLOSED), ...greetings];
  assert.deepEqual(byHeart.filter((line) => !canPronounce(line)), []);
  for (const line of ['Wrong door. Wrong night. Wrong snowman.', 'Crème brûlée. At my door.', 'Die hard fan, are you?']) assert.ok(canPronounce(line), line);
  for (const line of ['Kapıda çok kişi var. Üşüyorum.', 'Bu gece olmaz. Yarin gel.', 'Der Schnee ist kalt und ich bin müde.', 'No puedo dejar pasar a los que venden.', 'Je ne peux pas vous laisser entrer.', '雪だるまです。', 'Снег.'])
    assert.ok(!canPronounce(line), line);
});

let club;
let web;
let base;
let asked;
before(async () => {
  const answer = { proposal: 'let_in', reason: 'fan', say: 'Go on in.' };
  club = openClub({ gus: puppet({}, answer, { reason: 'trouble', proposal: 'take_message', say: 'Please call somebody. Right now.' }) });
  const talking = voiceWith({ heard: 'I like your work.' }, club);
  ({ asked } = talking);
  const { store, list, naps, doorman } = club;
  web = createWeb({ house: { owner: 'owner-demo', sign: 'THE TEST' }, store, list, naps, doorman, voice: talking.voice, staff: { knows: (session) => session === 'mine' } });
  await new Promise((resolve) => web.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${web.address().port}`;
});
after(() => web.close());
const post = (path, body, cookie = '', type = 'application/json') => fetch(base + path, { method: 'POST', headers: { 'content-type': type, cookie }, body: type === 'application/json' ? JSON.stringify(body) : body });
const back = (path, options) => fetch(`${base}/api/staff/${path}`, options);
const listen = (line, who) => fetch(`${base}/api/voice?line=${line}&who=${who}`);

test('a visit out loud', async () => {
  assert.equal((await (await fetch(`${base}/api/door`)).json()).aloud, true);
  assert.equal((await post('/api/hear', 'sound', '', 'audio/webm')).status, 409, 'nobody listens before the knock');

  const knock = await post('/api/knock', {});
  const cookie = knock.headers.get('set-cookie').split(';')[0];
  const hello = await listen((await knock.json()).voice.him[0], 'gus');
  assert.equal(hello.headers.get('content-type'), 'audio/mpeg');
  assert.equal(await hello.text(), 'a sound');
  assert.equal((await listen('anything', 'gus')).status, 404);
  assert.equal((await fetch(`${base}/api/voice`)).status, 404);

  assert.deepEqual(await (await post('/api/hear', 'sound', cookie, 'audio/webm')).json(), { text: 'I like your work.' });
  assert.equal(asked.at(-1).options.language, 'en', 'a visitor who says nothing about languages');
  assert.equal(club.book.guests[cookie.split('=')[1]].knock.lines.length, 0, 'hearing is not saying');
  assert.equal((await post('/api/hear', { text: 'words' }, cookie)).status, 415);
  assert.equal((await post('/api/hear', 'x'.repeat(500_000), cookie, 'audio/webm')).status, 413);
  assert.equal(asked.filter(({ what }) => what.endsWith('listen')).length, 1);

  await post('/api/say', { text: 'I like your work.' }, cookie);
  const { voice, then, receipt } = await (await post('/api/say', { text: 'Really, I do.' }, cookie)).json();
  assert.equal(receipt.verdict, 'message');
  for (const line of voice.then) assert.equal(await (await listen(line, 'gus')).text(), 'a sound');
  assert.equal(asked.slice(-voice.then.length).map(({ body }) => JSON.parse(body).text).join(' '), then);
  assert.equal(voice.welcome, null, 'the DJ only talks to people who got in');

  await post('/api/knock', {}, cookie);
  const help = await (await post('/api/say', { text: 'something serious' }, cookie)).json();
  assert.equal(help.help, true);
  assert.equal(help.voice, undefined, 'no show when it is serious');
});

test('the owner can stay in bed and listen to the note', async () => {
  const note = 'Two came. None got in.\nBir tanesi soru sordu, bu çok güzel.\nCall your mother.';
  club.book.reports.push({ at: '2026-12-27T05:00:00.000Z', note: 'An old one.', came: 0 }, { at: '2026-12-28T05:00:00.000Z', note, came: 2 });
  assert.equal((await back('book')).status, 401);
  const { reports } = await (await back('book', { headers: { cookie: 'staff=mine' } })).json();
  assert.equal(reports[0].note, note);
  const [[first], foreign, [last]] = reports[0].voice;
  assert.equal(foreign, null);
  assert.equal(await (await listen(last, 'gus')).text(), 'a sound');
  assert.equal(JSON.parse(asked.at(-1).body).text, 'Call your mother.');
  assert.notEqual(first, last);
  assert.equal(reports[1].voice, undefined, 'yesterday is over');
});

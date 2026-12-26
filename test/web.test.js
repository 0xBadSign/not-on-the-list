import assert from 'node:assert/strict';
import { get } from 'node:http';
import { after, before, test } from 'node:test';
import { Pockets } from '../src/pockets.js';
import { Morning } from '../src/report.js';
import { Staff } from '../src/staff.js';
import { Patience, addressOf, createWeb } from '../src/web.js';
import { openClub } from './club.js';

let club;
let web;
let base;

before(async () => {
  club = openClub();
  const { store, list, github, naps, doorman, now } = club;
  club.staff = new Staff(store);
  web = createWeb({
    house: { owner: 'owner-demo', sign: 'THE TEST' },
    store,
    list,
    naps,
    doorman,
    staff: club.staff,
    morning: new Morning({ store, zone: 'UTC', now }),
    instructions: 'You are Gus.',
    pockets: new Pockets({ folders: [], list, github, naps, instructions: 'You are Gus.', env: { HOME: '/home/gus' }, fetch: () => Promise.reject(new Error('locked')) }),
  });
  await new Promise((resolve) => web.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${web.address().port}`;
});
after(() => web.close());

const post = (path, body = {}, headers = {}) =>
  fetch(base + path, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: typeof body === 'string' ? body : JSON.stringify(body) });
const cookieOf = (response) => response.headers.get('set-cookie')?.split(';')[0];

test('looking at the door leaves no cookie, knocking does', async () => {
  const look = await fetch(`${base}/api/door`);
  assert.equal(look.headers.get('set-cookie'), null);
  assert.equal((await look.json()).sign, 'THE TEST');
  const knock = await post('/api/knock');
  assert.match(knock.headers.get('set-cookie'), /^face=[0-9a-f]{32}; Path=\/; HttpOnly; SameSite=Lax/);
  assert.equal('face' in (await knock.json()), false, 'the number stays in the cookie');
});

test('a whole visit over the wire', async () => {
  const cookie = cookieOf(await post('/api/knock'));
  const { receipt } = await (await post('/api/say', { text: 'The timer is broken and I know why' }, { cookie })).json();
  assert.equal(receipt.verdict, 'message');
  assert.equal((await (await post('/api/leave', { reply: 'me@somewhere' }, { cookie })).json()).left, true);
  const door = await (await fetch(`${base}/api/door`, { headers: { cookie } })).json();
  assert.equal(door.you.last, 'message');
  const forgotten = await post('/api/forget', {}, { cookie });
  assert.match(forgotten.headers.get('set-cookie'), /Max-Age=0/);
});

test('odd letters are turned away politely', async () => {
  assert.equal((await post('/api/say', '{')).status, 400);
  assert.equal((await post('/api/say', '7')).status, 400);
  assert.equal((await post('/api/say', { text: 'x'.repeat(5000) })).status, 413);
  assert.equal((await post('/api/knock', {}, { 'content-type': 'text/plain' })).status, 415);
  assert.equal((await post('/api/knock', {}, { 'sec-fetch-site': 'cross-site' })).status, 403);
  assert.equal((await fetch(`${base}/api/door`, { method: 'DELETE' })).status, 405);
  assert.equal((await fetch(`${base}/%zz`)).status, 400);
  for (const path of ['/../package.json', '/%2e%2e/package.json', '/..%2fpackage.json', '/nothing.js', '/brain']) assert.equal((await fetch(base + path)).status, 404, path);
});

test('a shared link brings a picture along, and nobody can smuggle anything into the address', async () => {
  const picture = (headers) =>
    new Promise((resolve, reject) => {
      get(base, { headers }, async (response) => {
        let page = '';
        for await (const chunk of response) page += chunk;
        resolve(page.match(/og:image" content="(.*?)">/)[1]);
      }).on('error', reject);
    });
  assert.equal(await picture({ host: 'gus.example', 'x-forwarded-proto': 'https' }), 'https://gus.example/preview.jpg');
  assert.equal(await picture({ host: 'x"><script>' }), '/preview.jpg');
  const response = await fetch(`${base}/preview.jpg`);
  assert.equal(response.headers.get('content-type'), 'image/jpeg');
});

test('the staff entrance needs the key', async () => {
  const key = club.staff.newKey();
  assert.equal((await fetch(`${base}/api/staff/book`)).status, 401);
  assert.equal((await post('/api/staff/expect', { name: 'Me' })).status, 401);
  assert.equal((await post('/api/staff/in', { key: 'wrong' })).status, 403);
  const entered = await post('/api/staff/in', { key });
  assert.match(entered.headers.get('set-cookie'), /HttpOnly; SameSite=Strict/);
  const cookie = cookieOf(entered);
  assert.ok(!cookie.includes(key));
  assert.ok(!JSON.stringify(club.book).includes(key), 'only the fingerprint is kept');

  const book = await (await post('/api/staff/expect', { name: 'Grandma', days: 2 }, { cookie })).json();
  assert.match(book.list[0].word, /^[A-Z]+ [A-Z]+ \d\d$/);
  assert.equal((await (await post('/api/staff/strike', { id: book.list[0].id }, { cookie })).json()).list.length, 0);
  assert.equal((await post('/api/staff/expect', { name: ' ' }, { cookie })).status, 400);

  assert.equal((await post('/api/staff/fresh')).status, 401);
  await post('/api/staff/expect', { name: 'Grandma' }, { cookie });
  const visitor = cookieOf(await post('/api/knock'));
  await post('/api/say', { text: 'I found a bug in your parser, line 42.' }, { cookie: visitor });
  assert.ok((await (await fetch(`${base}/api/staff/book`, { headers: { cookie } })).json()).inbox.length > 0);
  const fresh = await (await post('/api/staff/fresh', {}, { cookie })).json();
  assert.deepEqual([fresh.inbox.length, fresh.list.length], [0, 1]);
  assert.equal((await (await fetch(`${base}/api/door`, { headers: { cookie: visitor } })).json()).you, null, 'he does not know them any more');

  club.staff.newKey();
  assert.equal((await fetch(`${base}/api/staff/book`, { headers: { cookie } })).status, 401, 'a new key throws everybody out');
});

test('his pockets are searched live', async () => {
  const { found } = await (await post('/api/pockets')).json();
  const by = Object.fromEntries(found.map(({ what, ...rest }) => [what, rest]));
  assert.equal(by.pockets.keys, 0);
  assert.equal(by.street.ok, true);
  assert.equal(by.hatch.answered, true);
});

test('ten wrong keys an hour are enough', async () => {
  let last;
  for (let i = 0; i < 12; i++) last = await post('/api/staff/in', { key: `guess ${i}` }, { 'x-forwarded-for': '203.0.113.7' });
  assert.equal(last.status, 429);
  assert.equal((await post('/api/staff/in', { key: 'guess' }, { 'x-forwarded-for': '203.0.113.8' })).status, 403);
});

test('a caller cannot pick an address, and nobody pays for a missing one', () => {
  const from = (headers, remoteAddress = '10.0.0.9') => addressOf({ headers, socket: { remoteAddress } });
  assert.equal(from({ 'x-forwarded-for': '198.51.100.1, 203.0.113.7' }), '203.0.113.7', 'the first one is only a claim');
  assert.equal(from({ 'x-forwarded-for': '203.0.113.7, 172.19.0.2' }), '203.0.113.7', 'the last one is a machine of Fly');
  assert.equal(from({ 'fly-client-ip': '2001:db8::7' }, 'fdaa::3'), '2001:db8::7');
  assert.equal(from({}, '203.0.113.7'), '203.0.113.7');
  assert.equal(from({}), null);

  const patience = new Patience(2);
  const knocks = (address, times) => Array.from({ length: times }, () => patience.allows(address)).filter(Boolean).length;
  assert.equal(knocks('203.0.113.7', 9), 2);
  assert.equal(knocks(null, 9), 9);
  assert.equal(knocks(null, 99), 71);
});

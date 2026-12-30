// The web server: the page, the door and the staff entrance. It checks who is calling and how often, nothing more.

import { readFile, stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { WELCOME, pick } from '../public/brain/lines.js';
import { DAY, HOUR } from './clock.js';

const PUBLIC = fileURLToPath(new URL('../public', import.meta.url));
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
};
const HEADERS = {
  'content-security-policy':
    "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data: blob:; connect-src 'self'; media-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'no-referrer',
};

const RECORDING = 400_000; // twelve seconds, also from a browser that does not care about size
const CROWD = 40; // so many visitors may stand behind a missing address

/** At most `limit` times per `span` for each address. */
export class Patience {
  #seen = new Map();

  constructor(limit, span = HOUR) {
    Object.assign(this, { limit, span });
  }

  allows(address, now = Date.now()) {
    const times = (this.#seen.get(address) ?? []).filter((at) => now - at < this.span);
    if (times.length >= this.limit * (address ? 1 : CROWD)) return false;
    this.#seen.set(address, [...times, now]);
    if (this.#seen.size > 5000) this.#seen.delete(this.#seen.keys().next().value);
    return true;
  }
}

class WebError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const AT_HOME = /^(::ffff:)?(127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)|^(::1$|f[cde])/i;

/**
 * Where a call comes from: the last stop on its way that is not one of Fly's own machines. The stops before that one are
 * only what the caller says. Null when nobody tells, because then everybody would look like the same visitor.
 */
export function addressOf({ headers, socket }) {
  const way = [headers['fly-client-ip'], ...(headers['x-forwarded-for'] ?? '').split(','), socket.remoteAddress];
  return way.map((stop) => stop?.trim()).findLast((stop) => stop && !AT_HOME.test(stop)) ?? null;
}

const cookiesOf = ({ headers }) =>
  Object.fromEntries(
    (headers.cookie ?? '')
      .split(';')
      .map((part) => part.trim().split('='))
      .filter(([name, value]) => name && value),
  );

async function readBytes(request, type, limit) {
  const site = request.headers['sec-fetch-site'];
  if (site && site !== 'same-origin' && site !== 'none') throw new WebError(403, 'Use the front door.');
  if (!request.headers['content-type']?.startsWith(type)) throw new WebError(415, 'He did not understand a word.');
  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > limit) throw new WebError(413, 'Too long. He has a short attention span.');
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

async function readBody(request) {
  const bytes = await readBytes(request, 'application/json', 4096);
  try {
    const body = JSON.parse(bytes.toString('utf8'));
    if (typeof body === 'object' && body !== null) return body;
  } catch {
    // answered below, like everything else that is not an object
  }
  throw new WebError(400, 'He did not understand a word.');
}

const originOf = ({ headers }) => (/^[\w.:-]+$/.test(headers.host ?? '') ? `${headers['x-forwarded-proto'] === 'https' ? 'https' : 'http'}://${headers.host}` : '');

export function createWeb({ house, doorman, pockets, staff, list, morning, naps, store, instructions, voice = null, demo = false }) {
  const patience = {
    knock: new Patience(30),
    say: new Patience(90),
    prove: new Patience(10),
    proved: new Patience(20),
    pockets: new Patience(12),
    key: new Patience(10),
    voice: new Patience(500),
    hear: new Patience(40),
  };
  let lastSearch = { at: 0, result: null };

  const send = (response, status, body, headers = {}) => {
    response.writeHead(status, { ...HEADERS, 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers });
    response.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body));
  };

  const cookie = (request, name, value, seconds, site = 'Lax') =>
    `${name}=${value}; Path=/; HttpOnly; SameSite=${site}; Max-Age=${seconds}${request.headers['x-forwarded-proto'] === 'https' ? '; Secure' : ''}`;

  const slowDown = (what, request) => {
    if (!patience[what].allows(addressOf(request))) throw new WebError(429, 'Slow down. He is made of snow.');
  };

  /** With a voice, everything he says comes with tickets to hear it. Not when somebody needs help: then the show is over. */
  const withTickets = (answer) => {
    if (!voice || !answer.him || answer.help) return answer;
    const { him, then, receipt } = answer;
    const welcome = receipt?.verdict === 'in' ? pick(WELCOME, receipt.no) : null;
    return { ...answer, voice: { him: voice.tickets(him), then: voice.tickets(then), welcome: voice.tickets(welcome) } };
  };

  /** Everybody may come in here. `face` is the cookie, `body` what was sent. */
  const visitors = {
    'GET /api/door': ({ face }) => ({ ...doorman.view(face), sign: house.sign, owner: house.owner, source: house.source, aloud: Boolean(voice), demo }),
    'GET /api/instructions': () => ({ text: instructions }),
    'POST /api/knock': ({ face, request }) => {
      slowDown('knock', request);
      const { face: id, ...answer } = doorman.knock(face);
      return [answer, { 'set-cookie': cookie(request, 'face', id, (30 * DAY) / 1000) }];
    },
    'POST /api/say': ({ face, body, request }) => {
      slowDown('say', request);
      return doorman.say(face, body.text);
    },
    'POST /api/gift': ({ face, body }) => doorman.gift(face, body.what),
    'POST /api/prove': ({ face, body, request }) => {
      slowDown('prove', request);
      return doorman.prove(face, body.login);
    },
    'POST /api/proved': ({ face, request }) => {
      slowDown('proved', request);
      return doorman.proved(face);
    },
    'POST /api/leave': ({ face, body }) => doorman.leave(face, body),
    'POST /api/forget': ({ face, request }) => [doorman.forget(face), { 'set-cookie': cookie(request, 'face', '', 0) }],
    'POST /api/pockets': async ({ request }) => {
      if (Date.now() - lastSearch.at > 15_000) {
        slowDown('pockets', request);
        lastSearch = { at: Date.now(), result: pockets.search() };
      }
      return { at: new Date(lastSearch.at).toISOString(), found: await lastSearch.result };
    },
    'GET /api/voice': async ({ query, request }) => {
      slowDown('voice', request);
      const sound = await voice?.say(query.get('line'), query.get('who')).catch((error) => console.error(`no voice: ${error.message}`));
      if (!sound) throw new WebError(404, 'He has nothing to say.');
      return [sound, { 'content-type': 'audio/mpeg', 'cache-control': 'private, max-age=86400' }];
    },
    'POST /api/hear': async ({ face, body, request }) => {
      if (!voice || !doorman.isTalkingTo(face)) throw new WebError(409, 'Knock first.');
      slowDown('hear', request);
      try {
        return { text: await voice.hear(body, request.headers['content-type'], request.headers['accept-language']) };
      } catch (error) {
        console.error(`deaf: ${error.message}`);
        throw new WebError(503, 'I have snow in my ears. Write it down for me.');
      }
    },
    'POST /api/staff/in': ({ body, request }) => {
      slowDown('key', request);
      const session = staff.enter(body.key);
      if (!session) throw new WebError(403, 'Wrong key.');
      return [{ ok: true }, { 'set-cookie': cookie(request, 'staff', session, (30 * DAY) / 1000, 'Strict') }];
    },
  };

  /** With a voice, the newest note can also be listened to, line by line. */
  const readable = (report, i) => (voice && i === 0 ? { ...report, voice: report.note.split('\n').map((line) => voice.tickets(line)) } : report);

  const book = () => ({
    owner: house.owner,
    sign: house.sign,
    inbox: store.book.inbox.slice(-100).reverse().map(({ face, ...message }) => message),
    list: list.view(),
    reports: store.book.reports.slice(-7).reverse().map(readable),
    saved: store.book.saved,
  });
  /** Only for the owner. */
  const employees = {
    'GET /api/staff/book': book,
    'POST /api/staff/expect': ({ body }) => {
      if (typeof body.name !== 'string' || !body.name.trim()) throw new WebError(400, 'Who is coming?');
      list.add({ name: body.name, github: body.github || null, word: body.word || null, days: Number(body.days) || 7 });
      return book();
    },
    'POST /api/staff/strike': ({ body }) => (list.strike(body.id), book()),
    'POST /api/staff/read': ({ body }) => {
      const message = store.book.inbox.find(({ id }) => id === body.id);
      if (message) message.read = true;
      store.save();
      return book();
    },
    'POST /api/staff/report': async () => (await morning.write(), book()),
    'POST /api/staff/fresh': async () => (await store.startOver(), book()),
    'POST /api/staff/out': ({ session, request }) => (staff.leave(session), [{ ok: true }, { 'set-cookie': cookie(request, 'staff', '', 0, 'Strict') }]),
  };

  async function serveFile(request, response, path) {
    const page = { '/': 'index.html', '/staff': 'staff.html' }[path] ?? path;
    const file = normalize(join(PUBLIC, page));
    const type = TYPES[extname(file)];
    const info = file.startsWith(PUBLIC + sep) && type ? await stat(file).catch(() => null) : null;
    if (!info?.isFile()) return send(response, 404, 'Nobody lives here.', { 'content-type': 'text/plain; charset=utf-8' });
    const etag = `"${info.size.toString(36)}-${Math.floor(info.mtimeMs).toString(36)}"`;
    const headers = { 'content-type': type, 'cache-control': 'no-cache', etag };
    if (request.headers['if-none-match'] === etag) return send(response, 304, '', headers);
    if (request.method === 'HEAD') return send(response, 200, '', headers);
    // whoever shares the link wants a picture with it, and that needs the whole address
    const content = file === join(PUBLIC, 'index.html') ? (await readFile(file, 'utf8')).replaceAll('{{origin}}', originOf(request)) : await readFile(file);
    return send(response, 200, content, headers);
  }

  const web = createServer(async (request, response) => {
    try {
      naps.tick(); // this may be the call that woke him
      const { pathname, searchParams: query } = new URL(request.url, 'http://door');
      const route = `${request.method} ${pathname}`;
      const { face, staff: session } = cookiesOf(request);
      const forStaff = Object.hasOwn(employees, route);
      if (!forStaff && !Object.hasOwn(visitors, route)) {
        if (request.method === 'GET' || request.method === 'HEAD') return await serveFile(request, response, decodeURIComponent(pathname));
        throw new WebError(405, 'Not through this door.');
      }
      if (forStaff && !staff.knows(session)) throw new WebError(401, 'Staff only.');
      const body = request.method !== 'POST' ? null : route === 'POST /api/hear' ? await readBytes(request, 'audio/', RECORDING) : await readBody(request);
      const [answer, headers] = [await (forStaff ? employees : visitors)[route]({ request, face, session, query, body })].flat();
      return send(response, 200, forStaff || Buffer.isBuffer(answer) ? answer : withTickets(answer), headers);
    } catch (error) {
      const status = error instanceof URIError ? 400 : (error.status ?? 500);
      if (!(error instanceof WebError) && status >= 500) console.error(error);
      return send(response, status, { error: error instanceof WebError ? error.message : 'Something cracked. It was not him.' });
    }
  });
  // a visitor who stands in the open door keeps him awake, and that costs money
  Object.assign(web, { headersTimeout: 10_000, requestTimeout: 15_000, keepAliveTimeout: 5_000 });
  return web;
}

// The staff entrance. One long random key, made on the Sprite and shown once. Only its fingerprint is kept.

import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';

const SESSIONS = 5;
const fingerprint = (secret) => createHash('sha256').update(String(secret)).digest('hex');
const same = (a, b) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

export class Staff {
  constructor(store) {
    this.store = store;
  }

  /** Makes a new key. The old one and everybody who came in with it are out. */
  newKey(key = randomBytes(24).toString('base64url')) {
    this.store.book.staff = { key: fingerprint(key), sessions: [] };
    this.store.save();
    return key;
  }

  /** @returns {string | null} a session for the cookie, so that the key itself stays out of it */
  enter(key) {
    const { staff } = this.store.book;
    if (!staff || typeof key !== 'string' || !same(fingerprint(key), staff.key)) return null;
    const session = randomBytes(24).toString('base64url');
    staff.sessions = [...staff.sessions, fingerprint(session)].slice(-SESSIONS);
    this.store.save();
    return session;
  }

  knows(session) {
    if (typeof session !== 'string') return false;
    const print = fingerprint(session);
    return Boolean(this.store.book.staff?.sessions.some((known) => same(known, print)));
  }

  leave(session) {
    const { staff } = this.store.book;
    if (staff) staff.sessions = staff.sessions.filter((known) => known !== fingerprint(session));
    this.store.save();
  }
}

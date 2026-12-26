// Settings come from the environment. On the Sprite they are in a file next to his memory, which is not in git.

import { resolve } from 'node:path';

const env = (name, otherwise) => process.env[name] || otherwise;

/** Where the bell behind the counter hangs. */
export const bellPath = () => (process.platform === 'win32' ? '\\\\.\\pipe\\not-on-the-list' : '/tmp/not-on-the-list.sock');

/** 0xBadSign → BAD SIGN */
export const signFor = (owner) =>
  owner
    .replace(/^0x(?=[a-z])/i, '')
    .replace(/([a-z\d])([A-Z])/g, '$1 $2')
    .replaceAll('-', ' ')
    .toUpperCase()
    .slice(0, 18);

export const readConfig = () => ({
  owner: env('OWNER'),
  sign: env('SIGN'),
  zone: env('ZONE', 'UTC'),
  port: Number(env('PORT', 8080)),
  data: resolve(env('DATA', '.data')),
  githubUrl: env('GITHUB_URL', 'https://api.github.com'),
  claudeUrl: env('CLAUDE_URL'),
  model: env('MODEL', 'claude-opus-5-6'),
  dailyDollars: Number(env('DAILY_DOLLARS', 1)),
  ring: env('RING_URL') ? { url: env('RING_URL'), body: env('RING_BODY') } : null,
  standing: env('STANDING', '')
    .split('|')
    .map((line) => line.trim())
    .filter(Boolean),
});

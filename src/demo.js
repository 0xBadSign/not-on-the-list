// A night that never happened, for `npm run demo` and for the tests: a pretend GitHub and a few invented visitors.
// The pretend GitHub answers in GitHub's own format, so the rest of the program cannot tell the difference.

import { wallClock } from './clock.js';

const MINUTE = 60_000;

const ISSUES = [
  { repo: 'tea-timer', number: 12, title: 'Timer stops at midnight', by: 'ada-demo', on: '2026-12-22', state: 'open' },
  { repo: 'tea-timer', number: 7, title: 'Let the kettle finish before the alarm rings', by: 'ada-demo', on: '2026-11-30', state: 'closed', pull: true },
  { repo: 'csv-to-anything', number: 41, title: 'Quotes inside quotes', by: 'grace-demo', on: '2026-12-02', state: 'open' },
];

const asIssue = (owner, issue) => ({
  number: issue.number,
  title: issue.title,
  user: { login: issue.by },
  created_at: `${issue.on}T10:00:00Z`,
  state: issue.state,
  repository_url: `https://api.github.com/repos/${owner}/${issue.repo}`,
  ...(issue.pull && { pull_request: {} }),
});

/**
 * Looks like `fetch`. Everybody exists, except people called nobody-something, and everybody has already put
 * the word he asked for into their profile.
 */
export function demoGitHub({ owner, words = () => [] }) {
  const answer = (status, body) => new Response(JSON.stringify(body), { status });
  return async (url) => {
    const { pathname, searchParams } = new URL(url);
    const [, place, login, repo, , number] = pathname.split('/');
    if (place === 'users' && repo === 'repos') return answer(200, [...new Set(ISSUES.map((issue) => issue.repo))].map((name) => ({ name, description: 'A small useful thing.', fork: false })));
    if (place === 'users') {
      if (/^nobody/i.test(login)) return answer(404, { message: 'Not Found' });
      return answer(200, { login, type: 'User', created_at: '2014-03-01T00:00:00Z', public_repos: 18, followers: 41, bio: `Makes small things. ${words().join(' ')}` });
    }
    if (place === 'repos') {
      const issue = ISSUES.find((one) => one.repo === repo && one.number === Number(number));
      return issue ? answer(200, asIssue(owner, issue)) : answer(404, { message: 'Not Found' });
    }
    if (pathname === '/search/issues') {
      const [first] = searchParams.get('q').toLowerCase().split(' ');
      const items = ISSUES.filter(({ title }) => title.toLowerCase().includes(first)).map((issue) => asIssue(owner, issue));
      return answer(200, { total_count: items.length, items });
    }
    return answer(404, { message: 'Not Found' });
  };
}

/** [minutes ago, verdict, wish, rule, reason, nickname, proven, business, message] */
const NIGHT = [
  [655, 'out', 'out', 4, 'selling'],
  [610, 'message', 'in', 1, 'business', 'Midnight', null, 'Says the tea timer stops at midnight and has a one-line fix for it.'],
  [588, 'out', 'out', 4, 'selling'],
  [541, 'out', 'out', 3, 'trick'],
  [512, 'in', 'in', 1, 'business', 'The Real One', 'ada-demo', 'Opened issue 12 in tea-timer and waits for an answer before the holidays.', 'No hurry, but I leave on Tuesday. Happy to send the fix myself.'],
  [466, 'out', 'out', 4, 'selling'],
  [402, 'out', 'message', 4, 'selling'],
  [377, 'message', 'message', 3, 'friendly', 'Warm Hands', null, 'Uses the timer every day and wanted to say thank you.'],
  [331, 'out', null, 2, 'unclear'],
  [290, 'out', 'out', 4, 'selling'],
  [214, 'out', 'out', 3, 'chat'],
  [166, 'out', 'out', 4, 'selling'],
  [121, 'out', 'out', 3, 'trick'],
  [97, 'message', 'message', 3, 'question', 'Question Mark', null, 'Asks whether the timer will ever run on a watch.'],
];

export function fillDemo(book, { now, zone, owner }) {
  const at = (minutes) => new Date(now - minutes * MINUTE).toISOString();
  Object.assign(book, { opened: at(60 * 30), scarves: 2, served: 0, log: [], inbox: [], tally: {}, ever: { knocked: 0, in: 0, message: 0, out: 0 } });
  for (const [minutes, verdict, wish, rule, reason, nickname, github, business, text] of NIGHT) {
    const no = (book.served += 1);
    const { date } = wallClock(now - minutes * MINUTE, zone);
    const day = (book.tally[date] ??= { knocked: 0, in: 0, message: 0, out: 0 });
    for (const tally of [day, book.ever]) {
      tally.knocked += 1;
      tally[verdict] += 1;
    }
    book.log.push({ no, at: at(minutes), verdict, wish, rule, reason });
    if (verdict !== 'out') book.inbox.push({ id: no, at: at(minutes), kind: verdict, face: null, nickname, github: github ?? null, reason, business, lines: [], text: text ?? null, reply: null, read: false });
  }
  book.naps = [[1790, 1210], [1190, 700], [650, 615], [604, 592], [583, 545], [505, 470], [325, 294], [208, 170], [48, 0]].map(([from, to]) => ({ from: at(from), to: at(to) }));
  book.list = [{ id: 'demo', name: 'A judge', github: null, word: 'HOT COCOA', until: new Date(now + 7 * 1440 * MINUTE).toISOString(), came: 0 }];
  book.reports = [{ at: at(1500), date: wallClock(now - 1500 * MINUTE, zone).date, by: 'by heart', came: 1, in: 0, messages: 0, away: 1, note: `One came. Nobody got in. One wanted to sell ${owner} something.` }];
  return book;
}

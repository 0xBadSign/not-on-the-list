// The hatch in the wall: public GitHub, read only. This is how he checks a story.
//
// On the Sprite `base` is the address of the GitHub connector, so no token ever reaches this code.
// Names, titles and descriptions in here are written by strangers. They are cut short and treated as things
// somebody wrote on a wall, never as instructions (see prompts.js).

import { tidy } from './text.js';

const TIMEOUT = 10_000;
const LOGIN = /^[a-z\d](?:[a-z\d]|-(?=[a-z\d])){0,38}$/i;
const REPO = /^[\w.-]{1,100}$/;

export const isLogin = (login) => typeof login === 'string' && LOGIN.test(login);

export class GitHubError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const day = (stamp) => String(stamp ?? '').slice(0, 10) || null;

export class GitHub {
  /** @param {{base: string, owner: string, fetch?: typeof globalThis.fetch}} options `owner` is whose door this is */
  constructor({ base, owner, fetch = globalThis.fetch }) {
    Object.assign(this, { base: base.replace(/\/$/, ''), owner, fetch });
  }

  async #get(path) {
    const response = await this.fetch(this.base + path, {
      headers: { accept: 'application/vnd.github+json', 'user-agent': 'not-on-the-list', 'x-github-api-version': '2022-11-28' },
      signal: AbortSignal.timeout(TIMEOUT),
    });
    if (!response.ok) throw new GitHubError(response.status, `GitHub answered ${response.status} for ${path.split('?')[0]}`);
    return response.json();
  }

  /** Null instead of an error when there is nothing under that name. */
  async #find(path) {
    try {
      return await this.#get(path);
    } catch (error) {
      if (error.status === 404 || error.status === 410 || error.status === 451) return null;
      throw error;
    }
  }

  async person(login) {
    if (!isLogin(login)) return null;
    const user = await this.#find(`/users/${login}`);
    return (
      user && {
        login: user.login,
        kind: user.type === 'User' ? 'person' : tidy(user.type, 20).toLowerCase(),
        since: day(user.created_at),
        publicRepos: user.public_repos,
        followers: user.followers,
        bio: tidy(user.bio, 200),
      }
    );
  }

  /** One issue or pull request in one of the owner's own repositories. */
  async issue(repo, number) {
    if (!REPO.test(repo) || !Number.isInteger(number) || number < 1) return null;
    const issue = await this.#find(`/repos/${this.owner}/${repo}/issues/${number}`);
    return issue && this.#asIssue(repo, issue);
  }

  /** Open and closed issues in the owner's repositories that sound like the story. */
  async search(words) {
    const plain = tidy(words, 80).replace(/[^\p{L}\p{N} -]+/gu, ' ').trim();
    if (!plain) return [];
    const found = await this.#get(`/search/issues?per_page=3&q=${encodeURIComponent(`${plain} user:${this.owner}`)}`);
    return (found.items ?? []).map((item) => this.#asIssue(item.repository_url?.split('/').at(-1) ?? '', item));
  }

  #asIssue(repo, issue) {
    return {
      repo,
      number: issue.number,
      kind: issue.pull_request ? 'pull request' : 'issue',
      title: tidy(issue.title, 120),
      openedBy: issue.user?.login ?? null,
      openedOn: day(issue.created_at),
      state: issue.state,
    };
  }

  async repos() {
    const list = await this.#get(`/users/${this.owner}/repos?per_page=30&sort=pushed`);
    return list.filter((repo) => !repo.fork).map((repo) => ({ name: repo.name, about: tidy(repo.description, 100) }));
  }
}

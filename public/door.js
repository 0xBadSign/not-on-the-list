// The other side of the door: every call to the snowman's computer goes through here.

export class NoAnswer extends Error {}

async function call(what, body) {
  let response;
  try {
    response = await fetch(`/api/${what}`, body && { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  } catch {
    throw new NoAnswer('Nobody answers. The line is dead, or you are.');
  }
  const answer = await response.json().catch(() => ({}));
  if (!response.ok) throw new NoAnswer(answer.error ?? 'He does not answer.');
  return answer;
}

export const door = {
  look: () => call('door'),
  instructions: () => call('instructions'),
  knock: () => call('knock', {}),
  say: (text) => call('say', { text }),
  gift: (what) => call('gift', { what }),
  prove: (login) => call('prove', { login }),
  proved: () => call('proved', {}),
  leave: (message) => call('leave', message),
  forget: () => call('forget', {}),
  search: () => call('pockets', {}),
};

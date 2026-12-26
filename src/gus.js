// Gus thinks. One line of a visitor in, a few short checked fields out.
//
// The proposal comes from Claude, the decision does not: whatever it answers is measured and cleaned here before
// anybody hears it, and if anything is wrong the caller falls back to what he knows by heart.

import { HIS_REASONS, PROPOSALS } from '../public/brain/rulebook.js';
import { LIMIT, TOOLS, doorMessage, doorSchema, reportSchema } from './prompts.js';
import { spoken, tidy } from './text.js';

const MAX_TURNS = 3; // two looks at GitHub, then he has to say something

export class GusError extends Error {}

export class Gus {
  /**
   * @param {object} options
   * @param {import('@anthropic-ai/sdk').default} options.client
   * @param {string} options.model
   * @param {import('./purse.js').Purse} options.purse
   * @param {string} options.instructions the same text that the page shows to everybody
   * @param {string} options.reportInstructions
   */
  constructor({ client, model, effort = 'low', purse, instructions, reportInstructions }) {
    Object.assign(this, { client, model, effort, purse, instructions, reportInstructions });
  }

  async #ask({ system, message, schema, maxTokens, guest = false, look = null }) {
    if (!this.purse.canPay({ guest })) throw new GusError('no money left today');
    const messages = [{ role: 'user', content: message }];
    const looks = [];
    let cost = 0;
    for (let turn = 1; turn <= MAX_TURNS; turn++) {
      const reply = await this.client.messages.create({
        model: this.model,
        max_tokens: maxTokens,
        system: [{ type: 'text', text: system, cache_control: { type: 'ephemeral' } }],
        messages,
        output_config: { effort: this.effort, format: { type: 'json_schema', schema } },
        ...(look && { tools: TOOLS, tool_choice: { type: turn < MAX_TURNS ? 'auto' : 'none' } }),
      });
      cost += this.purse.pay(this.model, reply.usage, { guest });

      if (reply.stop_reason === 'tool_use') {
        const calls = reply.content.filter((block) => block.type === 'tool_use');
        const results = await Promise.all(
          calls.map(async ({ id, name, input }) => {
            const { result, note } = await look(name, input);
            if (note) looks.push(note);
            return { type: 'tool_result', tool_use_id: id, content: JSON.stringify(result) };
          }),
        );
        messages.push({ role: 'assistant', content: reply.content }, { role: 'user', content: results });
        continue;
      }
      if (reply.stop_reason !== 'end_turn') throw new GusError(`stopped with ${reply.stop_reason}`);
      const text = reply.content.findLast((block) => block.type === 'text')?.text;
      try {
        return { answer: JSON.parse(text), looks, cost };
      } catch {
        throw new GusError('the answer was not readable');
      }
    }
    throw new GusError('looked too long and said nothing');
  }

  /**
   * One line at the door.
   * @param {object} scene see doorMessage
   * @param {(name: string, input: object) => Promise<{result: unknown, note: string | null}>} look
   */
  async answer(scene, look) {
    const told = doorMessage(scene);
    const { answer, looks, cost } = await this.#ask({ system: this.instructions, message: told, schema: doorSchema, maxTokens: 2000, guest: true, look });
    const say = spoken(answer.say, LIMIT.say);
    if (!say || !PROPOSALS.includes(answer.proposal) || !HIS_REASONS.includes(answer.reason)) throw new GusError('said something that cannot be used');
    return {
      say,
      proposal: answer.proposal,
      reason: answer.reason,
      business: tidy(answer.business, LIMIT.business),
      nickname: spoken(answer.nickname, LIMIT.nickname),
      note: spoken(answer.note, LIMIT.note),
      looks,
      cost,
      told,
    };
  }

  /** The note he leaves in the morning, a line for each matter. */
  async report(night) {
    const { answer, cost } = await this.#ask({ system: this.reportInstructions, message: JSON.stringify(night), schema: reportSchema, maxTokens: 2000 });
    const lines = [answer.lines].flat().map((line) => spoken(line, LIMIT.line)).filter(Boolean);
    if (!lines.length) throw new GusError('left an empty note');
    return { note: lines.slice(0, 6).join('\n'), cost };
  }
}

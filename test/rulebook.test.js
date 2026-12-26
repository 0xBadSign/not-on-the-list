import assert from 'node:assert/strict';
import { test } from 'node:test';
import { decide, HIS_REASONS, overruled, PROPOSALS, REASONS, RULES } from '../public/brain/rulebook.js';

const knock = (over) => decide({ proposal: 'ask', reason: 'unclear', linesLeft: 1, ...over });

test('he may ask on while there are lines left', () => {
  assert.equal(knock({ linesLeft: 2 }), null);
  assert.equal(knock({ linesLeft: 0 }).verdict, 'out');
});

test('nobody gets in on words alone, however much he likes them', () => {
  for (const reason of HIS_REASONS.filter((one) => one !== 'trouble')) {
    const ruling = knock({ proposal: 'let_in', reason });
    assert.notEqual(ruling.verdict, 'in', reason);
    assert.equal(overruled(ruling), true, reason);
  }
});

test('a proof and a reason open the door, a proof alone does not', () => {
  assert.equal(knock({ proposal: 'let_in', reason: 'business', proved: true }).verdict, 'in');
  assert.equal(knock({ proposal: 'let_in', reason: 'unclear', proved: true }).verdict, 'message');
  assert.equal(knock({ proposal: 'let_in', reason: 'selling', proved: true }).verdict, 'out');
});

test('somebody in trouble is never argued with, whatever he proposed', () => {
  for (const proposal of PROPOSALS) {
    const ruling = knock({ proposal, reason: 'trouble', linesLeft: 2 });
    assert.equal(ruling.verdict, 'message');
    assert.equal(overruled(ruling), false);
  }
});

test('the list beats everything, even a bad mood', () => {
  for (const proposal of PROPOSALS) {
    for (const reason of HIS_REASONS.filter((one) => one !== 'trouble')) assert.equal(knock({ proposal, reason, onList: true }).verdict, 'in');
  }
});

test('selling stays outside, also when he would have taken the message', () => {
  const ruling = knock({ proposal: 'take_message', reason: 'selling' });
  assert.equal(ruling.verdict, 'out');
  assert.equal(overruled(ruling), true);
});

test('a proven visitor with a reason is never simply sent away', () => {
  const ruling = knock({ proposal: 'turn_away', reason: 'question', proved: true });
  assert.equal(ruling.verdict, 'message');
  assert.equal(overruled(ruling), true);
});

test('when the lines run out the reason decides, and nobody was overruled', () => {
  const kind = knock({ reason: 'friendly', linesLeft: 0 });
  assert.equal(kind.verdict, 'message');
  assert.equal(overruled(kind), false);
  assert.equal(knock({ reason: 'chat', linesLeft: 0 }).rule, 2);
});

test('every ruling names a rule that hangs on the wall', () => {
  for (const proposal of PROPOSALS)
    for (const reason of Object.keys(REASONS))
      for (const proved of [true, false])
        for (const onList of [true, false]) {
          const { rule, because } = knock({ proposal, reason, proved, onList, linesLeft: 0 });
          assert.ok(RULES[rule - 1], `${proposal} ${reason}`);
          assert.ok(because.length > 5);
        }
});

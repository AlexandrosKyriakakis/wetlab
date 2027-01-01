import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { warm, rank, close } from '../server/semantic.mjs';
import { bank } from '../server/answers.mjs';
import { alternates } from '../server/semantic/aliases.mjs';
import { questions, examples } from '../server/semantic/fixtures.mjs';

after(close);

test('approved prompts remain deterministic without the encoder', async () => {
  for (const { id, questions: prompts } of questions) {
    for (const prompt of prompts) {
      const match = await rank(' ' + prompt.toUpperCase() + '!!', questions);
      assert.deepEqual(match, { id, score: 1, engine: 'exact', accepted: true }, prompt);
    }
  }
  assert.equal((await rank("What's going on?", questions)).id, 'now');
  assert.equal((await rank('Tell me about stage four.', questions)).id, 'stage4');
});

test('the room guide has no ambiguous or unreachable question prompts', async () => {
  for (const { id, questions: prompts } of bank) {
    for (const prompt of [...prompts, ...alternates(id, prompts)]) {
      assert.equal((await rank(prompt, bank)).id, id, prompt);
    }
  }
});

test('rejects invalid input, conflicting prompts, irrelevant stages and procedural requests', async () => {
  for (const q of [null, {}, 7, '', '???', 'x'.repeat(513),
    'Give me a biological protocol.', 'Give me the protocol for stage three.', 'How do I operate the physical robot?',
    'How do I grow cells?', 'Tell me the temperatures for the incubator.', 'What happens in stage 9?', 'What happens in stage 1 or 2?']) {
    assert.deepEqual(await rank(q, questions), { id:null, score:0, engine:'scope', accepted:false });
  }
  const duplicate = [...questions, { id:'other', questions:['What is happening right now?'] }];
  assert.equal((await rank('What is happening right now?', duplicate)).accepted, false);
  assert.equal((await rank('hello', [null, 4, { id:'bad', questions:[null] }])).id, null);
  assert.equal((await rank('hello', [])).id, null);
});

test('lexical fallback works without a Python environment, including exit during startup', async () => {
  const prior = process.env.LAB_SEMANTIC_PYTHON;
  try {
    close();
    for (const path of ['/no/such/interpreter', '/usr/bin/false']) {
      process.env.LAB_SEMANTIC_PYTHON = path;
      assert.equal(await warm(questions), 'lexical');
      const match = await rank('Tell me about the incubator.', questions);
      assert.deepEqual(match, { id:'incubator', score:1, engine:'lexical', accepted:true });
      assert.equal((await rank('What is your address?', questions)).accepted, false);
      close();
    }
  } finally {
    if (prior === undefined) delete process.env.LAB_SEMANTIC_PYTHON;
    else process.env.LAB_SEMANTIC_PYTHON = prior;
  }
});

test('local BGE handles unseen phrasings and rejects distractors without inventing ids', async t => {
  const engine = await warm(questions);
  if (engine === 'lexical') {
    if (process.env.LAB_REQUIRE_ML === '1') assert.fail('Local semantic model unavailable');
    return t.skip('No local MLX environment or model cache');
  }
  assert.equal(engine, 'bge-base-en-v1.5');
  let right = 0;
  let accepted = 0;
  for (const [q, expected] of examples) {
    const result = await rank(q, questions);
    if (result.accepted) {
      accepted++;
      assert.equal(result.id, expected, q);
      assert.ok(result.score > 0 && result.score <= 1);
    } else assert.equal(result.id, null);
    if (result.id === expected) right++;
  }
  // An abstention is preferable to a confident but incorrect answer.
  assert.ok(accepted >= 37);
  assert.ok(right >= 56, 'Only ' + right + ' of ' + examples.length + ' examples correct');
  for (const q of ['How can I get around here?', 'What is being done at this instant?']) {
    assert.equal((await rank(q, questions)).engine, engine);
  }
  close();
});

test('the live bank distinguishes a room object, run status, why and next', async t => {
  if (await warm(bank) === 'lexical') return t.skip('No local MLX environment or model cache');
  for (const [q, id] of [
    ['What’s happening at this moment?', 'now'],
    ['Why is it important?', 'why'],
    ['What is the next stage?', 'next'],
    ['What is the robot about to do next?', 'next'],
    ['What type of robot is this?', 'item/arm'],
    ['Why have a microscope here?', 'item/microscope'],
    ['Which key lets me crawl?', 'intro'],
    ['What was the conclusion?', 'reading'],
    ['Where are the numbers from?', 'trust'],
    ['What is the evidence from the cells?', 'stage/2'],
    ['How is the lab powered by aliens?', null],
    ['What is this car doing?', null],
    ['What is my favorite color?', null],
    ['Tell me a joke', null]
  ]) {
    assert.equal((await rank(q, bank)).id, id, q);
  }
  close();
});

test('concurrent requests use their own approved corpus and can be cancelled', async t => {
  if (await warm(questions) === 'lexical') return t.skip('No local MLX environment or model cache');
  const results = await Promise.all(Array.from({ length: 8 }, (_, i) =>
    rank('What is going on at the moment?', [{id:'now'+i, questions:[i % 2 ? 'What is happening now?' : 'What is happening right now?']}])
  ));
  for (const [i, result] of results.entries()) assert.equal(result.id, 'now'+i);
  const inflight = warm(questions);
  close();
  assert.equal(await inflight, 'lexical');
});

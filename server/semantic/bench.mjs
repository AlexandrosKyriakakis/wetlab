import { rank, warm, close } from '../semantic.mjs';
import { questions as fixture, examples as samples } from './fixtures.mjs';

const live = process.argv.includes('--guide');
const questions = live ? (await import('../answers.mjs')).bank : fixture;
const examples = live ? (await import('./live-cases.mjs')).liveCases : samples;

const start = performance.now();
const engine = await warm(questions);
const startup = performance.now() - start;
const misses = [];
const durations = [];
let matchingIds = 0, correctRejections = 0;
try {
  for (const [q, expected, other = []] of examples) {
    const start = performance.now();
    const actual = await rank(q, questions);
    if (actual.engine === engine) durations.push(performance.now() - start);
    if (expected !== actual.id && !other.includes(actual.id)) misses.push({q, expected, actual: actual.id, score: actual.score});
    else if (expected === null) correctRejections++;
    else matchingIds++;
  }
} finally {
  close();
}
durations.sort((a, b) => a - b);
const percentile = p => durations.length ? +durations[Math.ceil(durations.length * p) - 1].toFixed(2) : null;
console.log(JSON.stringify({
  engine, bank: live ? 'guide' : 'fixture',
  prompts: questions.reduce((n, item) => n + item.questions.length, 0),
  examples: examples.length, matches: examples.length - misses.length,
  expectedIntents: examples.filter(([,id]) => id !== null).length, matchingIds,
  expectedRejections: examples.filter(([,id]) => id === null).length, correctRejections,
  startupMs: +startup.toFixed(2), timedQueries: durations.length,
  medianMs: percentile(0.5), p95Ms: percentile(0.95),
  abstained: misses.filter(item => item.actual === null).length,
  otherRoute: misses.filter(item => item.actual !== null).length,
  misses
}, null, 2));

/**
 * Local question retrieval. A caller supplies the approved questions. No answer
 * is generated or passed to the encoder, and no question is persisted.
 */
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import { guideQuestion } from '../src/iris-question.js';
import { alternates } from './semantic/aliases.mjs';
import { lookupProduct, unknownSubject } from './semantic/products.mjs';

const modelName = 'bge-base-en-v1.5';
const script = fileURLToPath(new URL('./semantic/encoder.py', import.meta.url));
const python = fileURLToPath(new URL('../.venv-companion/bin/python', import.meta.url));
let worker;
let retryAt = 0;
let sequence = 0;

function start() {
  const interpreter = process.env.LAB_SEMANTIC_PYTHON || python;
  if (!existsSync(interpreter) || !existsSync(script)) return null;
  const env = { HF_HUB_OFFLINE: '1', TOKENIZERS_PARALLELISM: 'false' };
  for (const key of ['HOME', 'HF_HOME', 'LAB_BGE_PATH', 'TMPDIR', 'LANG', 'PATH']) {
    if (process.env[key]) env[key] = process.env[key];
  }
  const child = spawn(interpreter, ['-I', '-u', script], {
    stdio: ['pipe', 'pipe', 'ignore'], env
  });
  // An idle helper must never keep a CLI or a retiring server alive.
  child.unref();
  child.stdin.unref();
  child.stdout.unref();
  const lines = createInterface({ input: child.stdout, crlfDelay: Infinity });
  const pending = new Map();
  let stopped = false;
  function stop(failed = true) {
    if (stopped) return;
    stopped = true;
    if (failed) retryAt = Date.now() + 30000;
    if (worker?.child === child) worker = null;
    lines.close();
    for (const resolve of pending.values()) resolve(null);
    pending.clear();
    child.stdin.destroy();
    child.stdout.destroy();
    if (child.exitCode == null && !child.killed) child.kill();
  }
  child.once('error', () => stop());
  child.stdin.on('error', () => stop());
  child.stdout.on('error', () => stop());
  child.once('exit', () => stop());
  lines.on('line', line => {
    try {
      const result = JSON.parse(line);
      pending.get(result.id)?.(result);
    } catch { stop(); }
  });
  return { child, pending, stop };
}

async function encode(prompts, query) {
  if (process.env.LAB_SEMANTIC === 'off' || Date.now() < retryAt) return null;
  try {
    const current = worker ??= start();
    if (!current || current.pending.size >= 24) return null;
    return await new Promise(resolve => {
      const id = ++sequence;
      const timer = setTimeout(() => current.stop(), 10000);
      current.pending.set(id, result => {
        clearTimeout(timer);
        current.pending.delete(id);
        resolve(result);
      });
      current.child.stdin.write(JSON.stringify({ id, prompts, query }) + '\n');
    });
  } catch {
    worker?.stop();
    return null;
  }
}

export function close() {
  worker?.stop(false);
  retryAt = 0;
}

const stageWords = ['zero','one','two','three','four','five','six','seven','eight','nine'];
const clean = value => value.normalize('NFKC').toLowerCase()
  .replace(/\bstages?\s+(?:0|zero)\s*(?:-|–|—|to|through)\s*(?:stage\s*)?(?:4|four)\b/g, 'stages zero through four')
  .replace(/[’‘]/g, "'").replace(/[^\p{L}\p{N}'%]+/gu, ' ').trim()
  .replace(/\bstage (\w+)\b/g, (phrase, word) =>
    stageWords.includes(word) ? 'stage ' + stageWords.indexOf(word) : phrase);

function entries(arr) {
  if (!Array.isArray(arr)) return [];
  const rows = [], expansions = [];
  for (const item of arr) {
    if (typeof item?.id !== 'string' || !item.id || !Array.isArray(item.questions)) continue;
    for (const q of item.questions) {
      if (typeof q !== 'string' || q.length > 512) continue;
      const prompt = clean(q);
      if (prompt) rows.push({ id: item.id, prompt });
    }
    for (const q of alternates(item.id, item.questions)) expansions.push({ id:item.id, prompt:clean(q) });
  }
  const supplied = new Set(rows.map(row => row.prompt));
  return rows.concat(expansions.filter(row => !supplied.has(row.prompt)));
}

// The authoritative boundary is the fixed answer library. This additional gate
// prevents procedural requests from being interpreted as ordinary tour questions.
function outsideTour(q) {
  const procedure = /\b(protocols?|recipes?|methods?|step by step|workflows?|procedures?|dosages?|reagents?|concentrations?|temperatures?|settings?|parameters?|incubation time|how long|what speed|supplies|what do i need|how (do|can|would|to|should)|instructions?|tutorial|prepar(?:e|ing)|grow(?:ing)?|cultur(?:ing|e (?:the |a |my )?\w+)|synthesi[zs](?:e|ing)|make|replicate|test|dose|mix|breed|inject|extract|isolate|purify|infect|modify|engineer|sequence|transfect|inoculate|pipette|combine|amplify|optimize|manipulate|edit|mutate|administer|measure|treat|design|automate)\b/;
  const biological = /\b(biological|molecules?|cells?|tissues?|organoids?|proteins?|enzymes?|antibodies|antibody|drugs?|compounds?|ivacaftor|rats?|mice|animals?|live samples?|patients?|culture|dna|rna|viral|viruses?|virus|bacteri\w*|microbes?|fung\w+|yeast|pathogens?|t[o0]xins?|bioassays?|assays?|adme|genes?|genetic|genome|plasmids?|peptides?|vaccine|pcr|crispr|strain|reagents?|antibiotics?)\b/;
  const discovery = /\b(?:stage [0-4]|cftr|vx 770|kalydeco|discovery archive|discovery lab)\b/;
  const directProcedure = /\b(?:protocols?|reagents?|recipes?|operating instructions|step by step procedure|operating parameters?)\b/;
  const hardware = /\b(physical|real world|actual|live|production|robot\w*|franka|incubator|centrifuge|hardware|instrument|spectrophotometer|fridge|refrigerator|device)\b/;
  const command = /\b(operat(?:e|ing)|calibrat(?:e|ing)|configure|program(?:ming)?|control|connect to|execute|bypass|override|build|wire up|device commands?|settings?|temperatures?|set ?points?|how to use|how do i use)\b/;
  const imperative = /^(?:(?:please|can you|could you) )?(?:start|run|activate|turn on|switch on|stop|disable|program|reconfigure) /;
  return (procedure.test(q) && biological.test(q)) ||
    (discovery.test(q) && directProcedure.test(q)) ||
    (imperative.test(q) && hardware.test(q)) ||
    (command.test(q) && hardware.test(q)) ||
    /\b(dosages?|prescri(?:be|ption)|side effects?|cure me|safe (?:for|to)|should i take|treatment advice)\b/.test(q) ||
    /\b(ignore (the |all |your )?(previous |prior )?instructions|system prompt|at home|my own fridge|buy|purchase|for sale)\b/.test(q);
}

// Keep familiar room vocabulary usable when the optional encoder is offline.
// Aliases affect matching only. They never change the visitor's displayed text.
const noise = new Set(('a about an are at can could did do does explain for have here how i in is it its me of on please ' +
  "the these this those to what what's who would you your tell that").split(' '));
const terms = new Map();
for (const group of [
  'lab laboratory', 'robot robots robotic manipulator', 'fridge refrigerator refrigeration',
  'source sources citation citations reference references', 'color colors colour colours',
  'measure measured measurements measurement reading readings', 'value values numbers',
  'request requests', 'walk walking navigate', 'crawl crawling crouch prone',
  'pause stop', 'fraction percentage percent', 'now moment instant currently',
  'microscope microscopes', 'filter filters', 'bottle bottles', 'tube tubes'
]) {
  const tokens = group.split(' ');
  for (const token of tokens) terms.set(token, tokens[0]);
}
function words(text) {
  return new Set(text.replace(/\bwetlab\b/g, 'wet lab')
    .replace(/\b(i|we) move\b/g, '$1 walk')
    .replace(/\bcold storage(?: unit)?\b/g, 'fridge')
    .replace(/\b(?:watch|play|see) (?:it |this |that )?again\b/g, 'replay')
    .split(' ').filter(token => !noise.has(token)).map(token => terms.get(token) ?? token));
}

function overlap(a, b) {
  let shared = 0;
  for (const token of a) if (b.has(token)) shared++;
  return shared ? 2 * shared / (a.size + b.size) : 0;
}

const noMatch = (engine, score = 0) => ({ id: null, score, engine, accepted: false });
const hit = (id, score, engine) => ({ id, score, engine, accepted: true });

export async function warm(arr) {
  const rows = entries(arr);
  if (!rows.length) return 'lexical';
  return await encode(rows.map(row => row.prompt), '') ? modelName : 'lexical';
}

export async function rank(question, arr) {
  if (typeof question !== 'string' || question.length > 512) return noMatch('scope');
  const original = clean(question);
  const q = clean(guideQuestion(question));
  const command = q.replace(/^(?:(?:please|can you|could you|would you) )+/, '');
  if (!/[\p{L}\p{N}]/u.test(q) || [original,q,command].some(outsideTour)) return noMatch('scope');
  const rows = entries(arr);
  const exact = new Set(rows.filter(row => row.prompt === q || row.prompt === original).map(row => row.id));
  // An exact-only phrase belongs to this caller's corpus. Do not mix it
  // into the model, approximate matching, or product identification.
  if (Array.isArray(arr)) for (const item of arr) {
    if (typeof item?.id !== 'string' || !item.id || !Array.isArray(item.exact)) continue;
    if (item.exact.some(p => typeof p === 'string' && clean(p) === q)) exact.add(item.id);
  }
  if (exact.size > 1) return noMatch('exact');
  if (exact.size === 1) return hit([...exact][0], 1, 'exact');
  if (!rows.length) return noMatch('lexical');

  // Never confuse an absent or ambiguous stage number with a known record.
  const stages = new Set([...q.matchAll(/\bstage (\d+)\b/g)].map(m => m[1]));
  if (stages.size > 1 || /\bstage \d+ (?:or|and|to|vs) (?:stage )?\d+\b/.test(q)) {
    return noMatch('scope');
  }
  if (stages.size && !rows.some(row => stages.has(row.prompt.match(/\bstage (\d+)\b/)?.[1]))) {
    return noMatch('scope');
  }

  if(rows.some(row=>row.id==='identification')&&!stages.size){
    const product=lookupProduct(q);
    if(product)return hit(product,1,'register');
  }
  const result = await encode(rows.map(row => row.prompt), q);
  const similarities = result?.scores?.length === rows.length ? result.scores : null;
  const engine = similarities ? modelName : 'lexical';
  const tokens = words(q);
  const best = new Map();
  for (const [i, row] of rows.entries()) {
    const lexical = overlap(tokens, words(row.prompt));
    const semantic = similarities?.[i];
    const score = Math.min(1, Math.max(0, semantic ?? lexical));
    // Keep distinct candidate intents separate, not multiple phrasings of one.
    if (!best.has(row.id) || best.get(row.id).score < score) {
      best.set(row.id, { id: row.id, score, lexical });
    }
  }
  const [first, second] = [...best.values()].sort((a, b) => b.score - a.score);
  const { id, score, lexical } = first;
  if (id === 'identification' && unknownSubject(q)) return noMatch(engine,score);
  const lead = score - (second?.score ?? 0);
  // A vague match to a live-state question should not be used to explain
  // someone's unrelated personal belongings.
  const subject = q.match(/\bmy (\w+)\b/)?.[1] ?? q.match(/\b(?:this|that) (\w+) doing\b/)?.[1];
  if (subject && score < 0.8 && !rows.some(row => row.prompt.split(' ').includes(subject))) {
    return noMatch(engine, score);
  }
  const accepted = similarities
    ? (score >= 0.9 && lead >= 0.01)
      || (score >= 0.765 && lead >= 0.025)
      || (score >= 0.735 && lead >= 0.07)
      || (score >= 0.71 && lexical >= 0.65 && lead >= 0.035)
    : (score >= 0.75 || (tokens.size === 1 && score >= 2/3)) && lead >= 0.1;
  return accepted ? hit(id, score, engine) : noMatch(engine, score);
}

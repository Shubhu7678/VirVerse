import { randomInt } from 'node:crypto';
import C from './c.js';
import PYTHON from './python.js';
import JAVASCRIPT from './javascript.js';

// The daily contest's question bank: 300 easy questions, 100 per language.
// Each entry in the language files is [question, right answer, wrong, wrong, wrong, why].
export const BANK = [
  ...C.map((q) => ['C', q]),
  ...PYTHON.map((q) => ['Python', q]),
  ...JAVASCRIPT.map((q) => ['JavaScript', q]),
].map(([topic, [text, right, ...rest]]) => ({ topic, text, right, wrong: rest.slice(0, -1), explain: rest.at(-1) }));

const PER_DAY = 15;

function shuffle(list, rand = randomInt) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = rand(i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export const TOPICS = ['C', 'Python', 'JavaScript'];

/**
 * A day's questions, in a random order, with the options shuffled so the right answer is not always in the same
 * place. `topic` 'mixed' (the default) takes 5 from each language; 'C', 'Python' or 'JavaScript' takes all 15 from
 * that one. `rand(n)` gives a whole number from 0 to n - 1.
 */
export function pickQuestions(topic = 'mixed', rand = randomInt) {
  const chosen = TOPICS.includes(topic)
    ? shuffle(BANK.filter((q) => q.topic === topic), rand).slice(0, PER_DAY)
    : TOPICS.flatMap((t) => shuffle(BANK.filter((q) => q.topic === t), rand).slice(0, Math.floor(PER_DAY / TOPICS.length)));
  return shuffle(chosen, rand).map((q) => {
    const options = shuffle([q.right, ...q.wrong], rand);
    return { text: q.text, options, answer: options.indexOf(q.right), explain: q.explain, topic: q.topic };
  });
}

/** What a day's questions are about: one language, or 'mixed'. */
export const topicOf = (questions) => {
  const topics = new Set((questions ?? []).map((q) => q.topic).filter(Boolean));
  return topics.size === 1 ? [...topics][0] : 'mixed';
};

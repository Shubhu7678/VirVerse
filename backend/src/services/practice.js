import { PRACTICE } from '../data/practice/index.js';

// Every correct first answer in the Quiz Zone is worth the same small reward (100 questions = 200 points).
export const PRACTICE_POINTS = 2;
// Finishing every question in a section pays this once, on top of the per-question points.
export const SECTION_BONUS = 5;

export const getPractice = (language) => PRACTICE[language] || null;

// Removes everything the student must not see before answering.
export function publicQuestion(q) {
  const { answer, accept, explain, ...rest } = q; // eslint-disable-line no-unused-vars
  return rest;
}

const squash = (text) => String(text).replace(/\s+/g, '').replace(/;+$/, '');
const lines = (text) => String(text).replace(/\r/g, '').split('\n').map((l) => l.trimEnd()).join('\n').trim();

// True when the answer has the right shape and matches. Wrong shapes are simply wrong.
export function checkAnswer(q, answer) {
  switch (q.type) {
    case 'mcq': return Number.isInteger(answer) && answer === q.answer;
    case 'tf': return typeof answer === 'boolean' && answer === q.answer;
    case 'blank': return typeof answer === 'string' && answer.length <= 40 && q.accept.some((a) => squash(a) === squash(answer));
    case 'output': return typeof answer === 'string' && answer.length <= 200 && lines(answer) === lines(q.answer);
    default: return false;
  }
}

// What to show as "the answer" once a question is solved or revealed.
export function answerText(q) {
  switch (q.type) {
    case 'mcq': return q.options[q.answer];
    case 'tf': return q.answer ? 'True' : 'False';
    case 'blank': return q.accept[0];
    default: return q.answer;
  }
}

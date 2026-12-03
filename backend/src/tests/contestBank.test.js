import assert from 'node:assert/strict';
import test from 'node:test';
import { BANK, pickQuestions, topicOf } from '../data/contest/index.js';
import { validateQuestions } from '../services/contestRules.js';

test('the bank has 300 questions, 100 per language, none repeated', () => {
  assert.equal(BANK.length, 300);
  for (const topic of ['C', 'Python', 'JavaScript']) assert.equal(BANK.filter((q) => q.topic === topic).length, 100, topic);
  const texts = BANK.map((q) => `${q.topic}: ${q.text}`);
  assert.equal(new Set(texts).size, texts.length, 'a question appears twice');
});

test('every question is valid: 4 different options, a right answer and an explanation', () => {
  for (const q of BANK) {
    const asked = [{ text: q.text, options: [q.right, ...q.wrong], answer: 0, explain: q.explain }];
    assert.equal(validateQuestions(asked), null, `${q.topic}: ${q.text}`);
    assert.equal(q.wrong.length, 3, q.text);
    assert.ok(q.explain && q.explain.length > 5, q.text);
  }
});

test('a day gets 15 questions, 5 per language, options shuffled with the answer tracked', () => {
  const day = pickQuestions();
  assert.equal(day.length, 15);
  assert.equal(validateQuestions(day), null);
  for (const topic of ['C', 'Python', 'JavaScript']) assert.equal(day.filter((q) => q.topic === topic).length, 5);
  for (const q of day) {
    const source = BANK.find((b) => b.topic === q.topic && b.text === q.text);
    assert.equal(q.options[q.answer], source.right);
  }
  assert.equal(new Set(day.map((q) => q.text)).size, 15);
});

test('different days usually get different questions', () => {
  const a = pickQuestions().map((q) => q.text).join('|');
  const b = pickQuestions().map((q) => q.text).join('|');
  assert.notEqual(a, b);
});

test('a day can be one language only', () => {
  for (const topic of ['C', 'Python', 'JavaScript']) {
    const day = pickQuestions(topic);
    assert.equal(day.length, 15);
    assert.equal(day.every((q) => q.topic === topic), true, topic);
    assert.equal(new Set(day.map((q) => q.text)).size, 15);
    assert.equal(topicOf(day), topic);
  }
  assert.equal(topicOf(pickQuestions()), 'mixed');
  assert.equal(topicOf([]), 'mixed');
});

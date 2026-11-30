import assert from 'node:assert/strict';
import test from 'node:test';
import mongoose from 'mongoose';
import User from '../models/User.js';
import PracticeProgress from '../models/PracticeProgress.js';
import { QUESTIONS, SECTIONS } from '../data/practice/c.js';
import { LESSONS } from '../data/practice/lessons.js';
import { PRACTICE, PRACTICE_LESSONS } from '../data/practice/index.js';
import { SECTION_BONUS, checkAnswer, publicQuestion, answerText } from '../services/practice.js';
import { overview, section, answer, reveal } from '../controllers/practiceController.js';

const res = () => ({ code: 200, body: null, status(c) { this.code = c; return this }, json(b) { this.body = b; return this } });
const find = (type) => QUESTIONS.find((q) => q.type === type);

test('the question bank has 320 well-formed questions in 16 sections of 20', () => {
  assert.equal(QUESTIONS.length, 320);
  assert.equal(SECTIONS.length, 16);
  assert.equal(new Set(QUESTIONS.map((q) => q.id)).size, 320);
  for (const s of SECTIONS) assert.equal(QUESTIONS.filter((q) => q.section === s.slug).length, 20, s.slug);
  const types = new Set(QUESTIONS.map((q) => q.type));
  assert.deepEqual([...types].sort(), ['blank', 'mcq', 'output', 'tf']);
  for (const q of QUESTIONS) {
    assert.ok(q.prompt && q.explain, q.id);
    if (q.type === 'mcq') {
      assert.equal(q.options.length, 4, q.id);
      assert.ok(Number.isInteger(q.answer) && q.answer >= 0 && q.answer < 4, q.id);
      assert.equal(new Set(q.options).size, 4, q.id);
    }
    if (q.type === 'tf') assert.equal(typeof q.answer, 'boolean', q.id);
    if (q.type === 'blank') { assert.ok(q.accept.length > 0 && q.code.includes('___'), q.id) }
    if (q.type === 'output') assert.ok(q.code && q.answer, q.id);
  }
});

test('answers and explanations never leave the server before answering', () => {
  for (const q of QUESTIONS) {
    const out = publicQuestion(q);
    for (const secret of ['answer', 'accept', 'explain']) assert.ok(!(secret in out), `${q.id} leaks ${secret}`);
  }
});

test('checking is forgiving about spaces and strict about the answer', () => {
  const b = QUESTIONS.find((q) => q.id === 'operators-4'); // accepts +=
  assert.ok(checkAnswer(b, '+='));
  assert.ok(checkAnswer(b, ' + = '));
  assert.ok(!checkAnswer(b, '='));
  const kw = QUESTIONS.find((q) => q.id === 'switch-5'); // accepts break
  assert.ok(checkAnswer(kw, 'break;'));
  assert.ok(!checkAnswer(kw, 'Break'));
  const o = QUESTIONS.find((q) => q.id === 'getting-started-10'); // A\nB
  assert.ok(checkAnswer(o, 'A\r\nB \n'));
  assert.ok(!checkAnswer(o, 'A B'));
  const m = find('mcq');
  assert.ok(checkAnswer(m, m.answer));
  assert.ok(!checkAnswer(m, String(m.answer)), 'a string is not an index');
  assert.ok(!checkAnswer(m, undefined));
  const t = find('tf');
  assert.ok(checkAnswer(t, t.answer));
  assert.ok(!checkAnswer(t, String(t.answer)));
});

test('answerText describes each kind of answer', () => {
  assert.equal(answerText(find('tf')).length > 0, true);
  const m = find('mcq');
  assert.equal(answerText(m), m.options[m.answer]);
});

function stubProgress(initial = []) {
  const rows = new Map(initial.map((r) => [r.questionId, { ...r }]));
  const original = { countDocuments: PracticeProgress.countDocuments, findOneAndUpdate: PracticeProgress.findOneAndUpdate, find: PracticeProgress.find, findOne: PracticeProgress.findOne, updateOne: PracticeProgress.updateOne };
  const chain = (v) => ({ lean: async () => v, select() { return this } });
  PracticeProgress.find = () => chain([...rows.values()]);
  PracticeProgress.countDocuments = async (f) => [...rows.values()].filter((r) => f.questionId.$in.includes(r.questionId) && r.correct).length;
  PracticeProgress.findOne = (f) => chain(rows.get(f.questionId) ?? null);
  PracticeProgress.updateOne = async () => ({});
  PracticeProgress.findOneAndUpdate = (filter, update, opts) => {
    const existing = rows.get(filter.questionId);
    if (filter.correct?.$ne && existing?.correct) {
      const err = new Error('dup'); err.code = 11000; return { lean: async () => { throw err } };
    }
    const before = existing ? { ...existing } : null;
    const row = existing || { questionId: filter.questionId, attempts: 0, correct: false };
    row.attempts += update.$inc?.attempts ?? 0;
    if (update.$set?.correct) row.correct = true;
    rows.set(filter.questionId, row);
    return chain(opts.new ? { ...row } : before);
  };
  return { rows, restore() { Object.assign(PracticeProgress, original) } };
}

function stubPoints() {
  const original = User.findOneAndUpdate;
  const calls = [];
  User.findOneAndUpdate = () => { calls.push(1); return { lean: async () => ({ points: 2, level: 1 }) } };
  return { calls, restore() { User.findOneAndUpdate = original } };
}

const student = { _id: new mongoose.Types.ObjectId(), unlockedLanguages: ['c'], proLanguages: [] };
const freeStudent = { _id: new mongoose.Types.ObjectId(), unlockedLanguages: [], proLanguages: [] };
const proStudent = { _id: new mongoose.Types.ObjectId(), unlockedLanguages: [], proLanguages: ['c'] };
const ask = (id, value, extra = {}) => ({ params: { language: 'c', id, ...extra }, body: { answer: value }, user: student });

test('a correct answer pays once; answering again pays nothing', async () => {
  const progress = stubProgress();
  const points = stubPoints();
  try {
    const q = find('tf');
    const first = res();
    await answer(ask(q.id, q.answer), first);
    assert.equal(first.body.correct, true);
    assert.equal(first.body.reward.points, 2);
    assert.ok(first.body.explain);
    const again = res();
    await answer(ask(q.id, q.answer), again);
    assert.equal(again.body.correct, true);
    assert.equal(again.body.alreadyDone, true);
    assert.equal(again.body.reward, undefined);
    assert.equal(points.calls.length, 1);
  } finally { progress.restore(); points.restore() }
});

test('wrong answers hide the answer; "I don\'t know" shows it at any time without paying', async () => {
  const progress = stubProgress();
  const points = stubPoints();
  try {
    const q = find('tf');
    const a = res(); await answer(ask(q.id, !q.answer), a);
    assert.equal(a.body.correct, false);
    assert.ok(!('answer' in a.body) && !('explain' in a.body));
    const shown = res(); await reveal(ask(q.id, null), shown);
    assert.equal(shown.code, 200);
    assert.ok(shown.body.answer && shown.body.explain);
    const fresh = find('mcq');
    const first = res(); await reveal(ask(fresh.id, null), first);
    assert.equal(first.code, 200, 'no wrong tries needed first');
    assert.equal(points.calls.length, 0, 'wrong answers and reveals never pay');
  } finally { progress.restore(); points.restore() }
});

test('every section has a complete lesson, and the section endpoint sends it', async () => {
  for (const s of SECTIONS) {
    const l = LESSONS[s.slug];
    assert.ok(l, `lesson for ${s.slug}`);
    assert.ok(l.intro && l.code && l.tip && l.codeNote, s.slug);
    assert.ok(l.points.length >= 4, s.slug);
  }
  const progress = stubProgress();
  try {
    const r = res(); await section({ params: { language: 'c', section: 'loops' }, user: student }, r);
    assert.equal(r.body.lesson.intro, LESSONS.loops.intro);
  } finally { progress.restore() }
});

test('finishing a whole section pays the 5-point bonus once', async () => {
  const progress = stubProgress();
  const points = stubPoints();
  try {
    const qs = QUESTIONS.filter((q) => q.section === 'switch');
    const correctFor = (q) => (q.type === 'mcq' || q.type === 'tf' ? q.answer : q.type === 'blank' ? q.accept[0] : q.answer);
    const bonuses = [];
    for (const q of qs) {
      const r = res();
      await answer(ask(q.id, correctFor(q)), r);
      assert.equal(r.body.correct, true, q.id);
      if (r.body.bonus) bonuses.push(r.body.bonus);
    }
    assert.equal(bonuses.length, 1, 'bonus appears once, on the last question');
    assert.equal(bonuses[0].points, SECTION_BONUS);
    assert.equal(points.calls.length, qs.length + 1, 'one payment per question plus one bonus');
    const again = res();
    await answer(ask(qs[0].id, correctFor(qs[0])), again);
    assert.equal(again.body.alreadyDone, true);
    assert.equal(points.calls.length, qs.length + 1, 'repeating pays nothing');
    const partial = qs.slice(0, -1).length;
    assert.equal(partial, 19);
  } finally { progress.restore(); points.restore() }
});

test('free students get the first 20 questions; Pro the first 100; Pro Plus everything', async () => {
  const progress = stubProgress();
  const points = stubPoints();
  try {
    const view = async (user) => { const r = res(); await overview({ params: { language: 'c' }, user }, r); return r.body };
    const free = await view(freeStudent);
    assert.deepEqual(free.sections.filter((s) => !s.locked).map((s) => s.slug), ['getting-started']);
    assert.equal(free.openTotal, 20);
    assert.equal((await view(proStudent)).openTotal, 100);
    assert.equal((await view(student)).openTotal, 320);

    // A locked section cannot be opened, answered or revealed.
    const locked = res(); await section({ params: { language: 'c', section: 'variables' }, user: freeStudent }, locked);
    assert.equal(locked.code, 403);
    assert.equal(locked.body.code, 'ACCESS_LOCKED');
    const q = QUESTIONS.find((x) => x.section === 'variables');
    const a = res(); await answer({ ...ask(q.id, q.type === 'tf' ? q.answer : 0), user: freeStudent }, a);
    assert.equal(a.code, 403);
    const r = res(); await reveal({ ...ask(q.id, null), user: freeStudent }, r);
    assert.equal(r.code, 403);
    assert.equal(points.calls.length, 0, 'locked questions never pay');

    // The first section is open, and says what comes next is locked.
    const open = res(); await section({ params: { language: 'c', section: 'getting-started' }, user: freeStudent }, open);
    assert.equal(open.code, 200);
    assert.equal(open.body.next.locked, true);
    const pro = res(); await section({ params: { language: 'c', section: 'if-else' }, user: proStudent }, pro);
    assert.equal(pro.code, 200);
    const beyond = res(); await section({ params: { language: 'c', section: 'switch' }, user: proStudent }, beyond);
    assert.equal(beyond.code, 403);
  } finally { progress.restore(); points.restore() }
});

test('unknown questions and languages are 404', async () => {
  const r = res(); await answer(ask('nope', true), r);
  assert.equal(r.code, 404);
  const r2 = res(); await overview({ params: { language: 'ruby' }, user: student }, r2);
  assert.equal(r2.code, 404);
  const r3 = res(); await section({ params: { language: 'c', section: 'nope' }, user: student }, r3);
  assert.equal(r3.code, 404);
});

test('overview and section report progress without answers', async () => {
  const progress = stubProgress([{ questionId: 'loops-1', correct: true, attempts: 1 }]);
  try {
    const o = res(); await overview({ params: { language: 'c' }, user: student }, o);
    assert.equal(o.body.total, 320);
    assert.equal(o.body.done, 1);
    assert.equal(o.body.sections.find((s) => s.slug === 'loops').done, 1);
    const s = res(); await section({ params: { language: 'c', section: 'loops' }, user: student }, s);
    assert.equal(s.body.questions.length, 20);
    assert.equal(s.body.questions[0].done, true);
    assert.equal(s.body.next.slug, 'patterns');
    assert.ok(s.body.questions.every((q) => !('answer' in q) && !('explain' in q) && !('accept' in q)));
  } finally { progress.restore() }
});

test('JavaScript and Python have their own 200-question zones with lessons', async () => {
  for (const language of ['javascript', 'python']) {
    const bank = PRACTICE[language];
    assert.equal(bank.sections.length, 10, language);
    assert.equal(bank.questions.length, 200, language);
    assert.equal(new Set(bank.questions.map((q) => q.id)).size, 200, language);
    for (const sec of bank.sections) {
      const qs = bank.questions.filter((q) => q.section === sec.slug);
      assert.equal(qs.length, 20, `${language}/${sec.slug}`);
      const l = PRACTICE_LESSONS[language][sec.slug];
      assert.ok(l && l.intro && l.code && l.tip && l.points.length >= 4, `${language} lesson ${sec.slug}`);
    }
    for (const q of bank.questions) {
      assert.ok(q.prompt && q.explain, `${language}/${q.id}`);
      if (q.type === 'mcq') assert.ok(q.options.length === 4 && Number.isInteger(q.answer) && q.answer < 4, q.id);
      if (q.type === 'blank') assert.ok(q.accept.length && q.code.includes('___'), q.id);
      if (q.type === 'output') assert.ok(q.code && q.answer, q.id);
    }
  }
});

test('each language is served, limited and paid separately', async () => {
  const progress = stubProgress();
  const points = stubPoints();
  try {
    const o = res(); await overview({ params: { language: 'python' }, user: freeStudent }, o);
    assert.equal(o.body.total, 200);
    assert.equal(o.body.openTotal, 20);
    // Full access to C does not open Python.
    const cOnly = { _id: new mongoose.Types.ObjectId(), unlockedLanguages: ['c'], proLanguages: [] };
    const py = res(); await overview({ params: { language: 'python' }, user: cOnly }, py);
    assert.equal(py.body.openTotal, 20);
    const lockedPy = res(); await section({ params: { language: 'python', section: 'loops' }, user: cOnly }, lockedPy);
    assert.equal(lockedPy.code, 403);
    const js = res(); await section({ params: { language: 'javascript', section: 'getting-started' }, user: freeStudent }, js);
    assert.equal(js.code, 200);
    assert.ok(js.body.lesson.intro.includes('JavaScript'));
    // Questions of one language are not found under another.
    const jsQ = PRACTICE.javascript.questions[0];
    const wrongLang = res(); await answer({ params: { language: 'python', id: 'nope-1' }, body: { answer: 0 }, user: freeStudent }, wrongLang);
    assert.equal(wrongLang.code, 404);
    // A correct JavaScript answer pays.
    const right = res();
    await answer({ params: { language: 'javascript', id: jsQ.id }, body: { answer: jsQ.type === 'tf' ? jsQ.answer : jsQ.type === 'mcq' ? jsQ.answer : '' }, user: freeStudent }, right);
    assert.equal(right.body.correct, true);
    assert.equal(points.calls.length, 1);
  } finally { progress.restore(); points.restore() }
});

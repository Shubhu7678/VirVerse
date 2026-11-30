import PracticeProgress from '../models/PracticeProgress.js';
import { addPoints } from '../services/gamification.js';
import { practiceLimit } from '../services/learningAccess.js';
import { PRACTICE_LESSONS } from '../data/practice/index.js';
import { PRACTICE_POINTS, SECTION_BONUS, answerText, checkAnswer, getPractice, publicQuestion } from '../services/practice.js';

const findQuestion = (practice, id) => practice.questions.find((q) => q.id === id);

const LOCKED = { message: 'This part of the Quiz Zone is locked. Ask your admin to unlock it for you.', code: 'ACCESS_LOCKED' };
// Questions are numbered in course order, so a limit locks whole sections (they hold 20 each).
const isOpen = (practice, user, language, q) => practice.questions.indexOf(q) < practiceLimit(user, language);
const sectionLocked = (practice, user, language, slug) => {
  const first = practice.questions.find((q) => q.section === slug);
  return !first || !isOpen(practice, user, language, first);
};

async function progressMap(userId, language) {
  const rows = await PracticeProgress.find({ user: userId, language }).select('questionId correct attempts revealed').lean();
  return new Map(rows.map((r) => [r.questionId, r]));
}

// Sections with how many the student has finished.
export async function overview(req, res) {
  const practice = getPractice(req.params.language);
  if (!practice) return res.status(404).json({ message: 'No quiz zone for this language yet.' });
  const progress = await progressMap(req.user._id, req.params.language);
  const sections = practice.sections.map((s) => {
    const questions = practice.questions.filter((q) => q.section === s.slug);
    const counts = questions.reduce((acc, q) => { acc[q.type] = (acc[q.type] || 0) + 1; return acc }, {});
    return { ...s, locked: sectionLocked(practice, req.user, req.params.language, s.slug), total: questions.length, done: questions.filter((q) => progress.get(q.id)?.correct).length, types: counts };
  });
  const open = sections.filter((s) => !s.locked);
  res.json({
    sections,
    total: practice.questions.length,
    openTotal: open.reduce((n, s) => n + s.total, 0),
    done: sections.reduce((n, s) => n + s.done, 0),
    pointsEach: PRACTICE_POINTS,
    sectionBonus: SECTION_BONUS,
  });
}

// The questions of one section, without answers.
export async function section(req, res) {
  const practice = getPractice(req.params.language);
  const info = practice?.sections.find((s) => s.slug === req.params.section);
  if (!info) return res.status(404).json({ message: 'Section not found.' });
  if (sectionLocked(practice, req.user, req.params.language, info.slug)) return res.status(403).json(LOCKED);
  const progress = await progressMap(req.user._id, req.params.language);
  const index = practice.sections.indexOf(info);
  const questions = practice.questions
    .filter((q) => q.section === info.slug)
    .map((q) => {
      const p = progress.get(q.id);
      return { ...publicQuestion(q), done: Boolean(p?.correct), attempts: p?.attempts ?? 0 };
    });
  const next = practice.sections[index + 1];
  res.json({ section: info, lesson: PRACTICE_LESSONS[req.params.language]?.[info.slug], questions, next: next && { slug: next.slug, title: next.title, locked: sectionLocked(practice, req.user, req.params.language, next.slug) }, pointsEach: PRACTICE_POINTS, sectionBonus: SECTION_BONUS });
}

export async function answer(req, res) {
  const practice = getPractice(req.params.language);
  const q = practice && findQuestion(practice, req.params.id);
  if (!q) return res.status(404).json({ message: 'Question not found.' });
  if (!isOpen(practice, req.user, req.params.language, q)) return res.status(403).json(LOCKED);

  const correct = checkAnswer(q, req.body?.answer);
  const key = { user: req.user._id, language: req.params.language, questionId: q.id };

  if (!correct) {
    const row = await PracticeProgress.findOneAndUpdate(key, { $inc: { attempts: 1 } }, { upsert: true, new: true }).lean();
    if (row.correct) return res.json({ correct: false, alreadyDone: true, attempts: row.attempts });
    return res.json({ correct: false, attempts: row.attempts });
  }

  // Claim the question first and pay after, so two requests at once cannot pay twice.
  let before;
  try {
    before = await PracticeProgress.findOneAndUpdate(
      { ...key, correct: { $ne: true } },
      { $set: { correct: true }, $inc: { attempts: 1 } },
      { upsert: true, new: false },
    ).lean();
  } catch (err) {
    if (err?.code !== 11000) throw err;
    // The row exists and is already solved.
    return res.json({ correct: true, alreadyDone: true, answer: answerText(q), explain: q.explain });
  }

  let reward = await addPoints(req.user._id, PRACTICE_POINTS);

  // Was that the last open question of the section? Then pay the section bonus, once.
  let bonus = null;
  const ids = practice.questions.filter((x) => x.section === q.section).map((x) => x.id);
  const solved = await PracticeProgress.countDocuments({ user: req.user._id, language: req.params.language, questionId: { $in: ids }, correct: true });
  if (solved >= ids.length) {
    const bonusKey = { user: req.user._id, language: req.params.language, questionId: `bonus:${q.section}` };
    let claimed = false;
    try {
      const prev = await PracticeProgress.findOneAndUpdate({ ...bonusKey, correct: { $ne: true } }, { $set: { correct: true } }, { upsert: true, new: false }).lean();
      claimed = !prev || !prev.correct;
    } catch (err) {
      if (err?.code !== 11000) throw err; // already paid
    }
    if (claimed) {
      const paid = await addPoints(req.user._id, SECTION_BONUS);
      if (paid) {
        bonus = { points: SECTION_BONUS, section: q.section };
        reward = reward && { ...paid, points: reward.points, levelUp: reward.levelUp || paid.levelUp };
      }
    }
  }

  res.json({
    correct: true,
    alreadyDone: false,
    answer: answerText(q),
    explain: q.explain,
    attempts: (before?.attempts ?? 0) + 1,
    reward: reward && { points: reward.points, totalPoints: reward.totalPoints, level: reward.level, levelUp: reward.levelUp },
    bonus,
  });
}

// "I don't know": shows the answer and explanation at any time. Never counts as solved and pays nothing.
export async function reveal(req, res) {
  const practice = getPractice(req.params.language);
  const q = practice && findQuestion(practice, req.params.id);
  if (!q) return res.status(404).json({ message: 'Question not found.' });
  if (!isOpen(practice, req.user, req.params.language, q)) return res.status(403).json(LOCKED);
  const key = { user: req.user._id, language: req.params.language, questionId: q.id };
  await PracticeProgress.updateOne({ ...key, correct: { $ne: true } }, { $set: { revealed: true } }, { upsert: true }).catch((err) => {
    if (err?.code !== 11000) throw err; // already solved: nothing to mark
  });
  res.json({ answer: answerText(q), explain: q.explain });
}

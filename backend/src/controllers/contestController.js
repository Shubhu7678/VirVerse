import ContestDay from '../models/ContestDay.js';
import ContestEntry from '../models/ContestEntry.js';
import User from '../models/User.js';
import ActivityLog from '../models/ActivityLog.js';
import { addPoints } from '../services/gamification.js';
import {
  istDate, shiftDate, windowOf, phaseOf, startFactor, pointsFor, rankEntries,
  validateQuestions, cleanQuestions, bonusFor, QUESTION_MS, GRACE_MS,
} from '../services/contestRules.js';
import { pickQuestions, topicOf, TOPICS } from '../data/contest/index.js';

// Same rule as the leaderboard: demo accounts and admins play, but are not listed for others.
const rankable = { platformRole: null, isDemo: { $ne: true } };
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const TOP = 20;
const PAST_TOP = 100;
const HISTORY_PAGE = 12;

/**
 * Contests are numbered by the days someone played, oldest first: the first day anyone played is Contest #1.
 * A day nobody played gets no number (and today's gets the next one, as soon as it is shown).
 */
async function playedDates() {
  return (await ContestEntry.distinct('date')).sort();
}
async function contestNumber(date) {
  const dates = await playedDates();
  const i = dates.indexOf(date);
  return i >= 0 ? i + 1 : dates.filter((d) => d < date).length + 1;
}

// Entries of a day ranked for everyone to see (admins and demo accounts are left out), with their users.
async function rankedDay(date) {
  const entries = await ContestEntry.find({ date }).select('user points totalMs startedAt answers finishedAt').lean();
  const users = await User.find({ _id: { $in: entries.map((e) => e.user) } }).select('name avatarUrl platformRole isDemo').lean();
  const byId = new Map(users.map((u) => [String(u._id), u]));
  const listed = entries.filter((e) => {
    const u = byId.get(String(e.user));
    return u && !u.platformRole && !u.isDemo;
  });
  return { entries, listed, ranked: rankEntries(listed), byId };
}

/**
 * A day's questions. The first time a day is asked for, 15 are picked at random from the bank and saved, so
 * everyone gets the same ones. Safe when many learners ask at the same moment: only one pick is kept.
 */
export async function ensureDay(date) {
  const day = await ContestDay.findOne({ date }).select('questions').lean();
  if (day?.questions.length) return day;
  try {
    await ContestDay.updateOne({ date, 'questions.0': { $exists: false } }, { $set: { questions: pickQuestions() } }, { upsert: true });
  } catch (error) {
    if (error?.code !== 11000) throw error; // someone else picked first
  }
  return ContestDay.findOne({ date }).select('questions').lean();
}

/**
 * Closes a run and adds one tenth of its score to the learner's main points, once. Runs when the last question
 * is answered, when the contest ends mid-run, or the next time the learner opens the contest after leaving a run
 * unfinished. Returns the settled entry, or null if it was already settled.
 */
export async function settle(entry) {
  const bonus = bonusFor(entry.points);
  const now = new Date();
  const settled = await ContestEntry.findOneAndUpdate(
    { _id: entry._id, bonusAt: null },
    { $set: { bonus, bonusAt: now, finishedAt: entry.finishedAt ?? now } },
    { returnDocument: 'after' }
  ).lean();
  if (!settled) return null;
  if (bonus > 0) {
    await User.updateOne({ _id: entry.user }, { $inc: { contestPoints: bonus } });
    await addPoints(entry.user, bonus);
    await ActivityLog.create({
      type: 'contest.completed',
      actor: entry.user,
      target: entry.user,
      message: `Finished the daily contest of ${entry.date} with ${entry.points} points (+${bonus} main points)`,
      meta: { date: entry.date, points: entry.points, bonus },
    });
  }
  return settled;
}

/** Settles this learner's runs that ended without being settled: finished ones, and any from earlier days. */
async function settleOpen(userId, today) {
  const open = await ContestEntry.find({ user: userId, bonusAt: null, $or: [{ finishedAt: { $ne: null } }, { date: { $lt: today } }] }).lean();
  for (const entry of open) await settle(entry);
}

const publicEntry = (e) => e && {
  started: true,
  answered: e.answers.length,
  correct: e.answers.filter((a) => a.correct).length,
  points: e.points,
  startFactor: e.startFactor,
  finished: Boolean(e.finishedAt),
  bonus: e.bonusAt ? e.bonus : null,
  answers: e.answers.map(({ choice, correct, ms, points }) => ({ choice, correct, ms, points })),
};

/** Today's contest: when it runs, whether there is one, and where the learner is in it. */
export async function today(req, res) {
  const now = Date.now();
  const date = istDate(now);
  const window = windowOf(date);
  await settleOpen(req.user._id, date);
  const [day, entry] = await Promise.all([
    ensureDay(date),
    ContestEntry.findOne({ date, user: req.user._id }).lean(),
  ]);
  const phase = phaseOf(window, now);
  res.json({
    date,
    number: await contestNumber(date),
    now: new Date(now).toISOString(),
    startsAt: window.startsAt,
    endsAt: window.endsAt,
    lastStartAt: window.lastStartAt,
    phase,
    questionCount: day?.questions.length ?? 0,
    topic: topicOf(day?.questions),
    questionSeconds: QUESTION_MS / 1000,
    startFactorNow: phase === 'open' ? startFactor(window, now) : null,
    entry: publicEntry(entry),
    // Once your run is over you can read every question with its right answer (you cannot play again).
    review: entry?.finishedAt && day
      ? day.questions.map(({ text, options, answer, explain, topic }) => ({ text, options, answer, explain, topic }))
      : undefined,
  });
}

/** Starts today's contest for the learner. Starting again just returns the same entry. */
export async function start(req, res) {
  const now = Date.now();
  const date = istDate(now);
  const window = windowOf(date);
  const phase = phaseOf(window, now);
  if (phase === 'soon') return res.status(409).json({ message: 'The contest has not started yet. It opens at 8 PM.' });
  const existing = await ContestEntry.findOne({ date, user: req.user._id }).lean();
  if (existing) return res.json({ entry: publicEntry(existing) });
  if (phase !== 'open') return res.status(409).json({ message: 'It is too late to start today. Come back tomorrow at 8 PM.' });
  const day = await ensureDay(date);
  if (!day?.questions.length) return res.status(404).json({ message: 'There is no contest today.' });
  try {
    const entry = await ContestEntry.create({ date, user: req.user._id, startedAt: new Date(now), startFactor: startFactor(window, now) });
    res.status(201).json({ entry: publicEntry(entry.toObject()) });
  } catch (error) {
    if (error?.code !== 11000) throw error;
    res.json({ entry: publicEntry(await ContestEntry.findOne({ date, user: req.user._id }).lean()) });
  }
}

/**
 * The contest day a run in progress belongs to. The same as today's date, except in the first minute after
 * midnight: an answer sent at 11:59:59 PM that arrives just after 12 AM still counts for that night's contest.
 * (No contest runs just after midnight, so this cannot mix up two runs.)
 */
const runDate = (now = Date.now()) => istDate(now - QUESTION_MS - GRACE_MS);

const timeout = { choice: null, correct: false, ms: QUESTION_MS, points: 0 };

// Records `answer` for question `index`, only if that question is still the open one. Returns the entry, or null.
async function record(entry, index, answer, total) {
  const done = index + 1 >= total;
  return ContestEntry.findOneAndUpdate(
    { _id: entry._id, answers: { $size: index } },
    {
      $push: { answers: answer },
      $inc: { points: answer.points, totalMs: answer.ms },
      ...(done && { $set: { finishedAt: new Date() } }),
    },
    { returnDocument: 'after' }
  ).lean();
}

/**
 * The question on screen now, served once: its text, options and when its minute ends. Asking again (after a
 * refresh) gives the same question and deadline. A question whose minute ran out unanswered counts as a miss.
 */
export async function next(req, res) {
  const date = runDate();
  const [day, first] = await Promise.all([
    ensureDay(date),
    ContestEntry.findOne({ date, user: req.user._id }).lean(),
  ]);
  if (!first) return res.status(409).json({ message: 'Start the contest first.' });
  const total = day?.questions.length ?? 0;
  const window = windowOf(date);
  let entry = first;
  for (let guard = 0; guard <= total; guard += 1) {
    const index = entry.answers.length;
    if (entry.finishedAt || index >= total) {
      if (!entry.bonusAt) entry = (await settle(entry)) ?? (await ContestEntry.findById(entry._id).lean());
      return res.json({ done: true, entry: publicEntry(entry) });
    }
    const now = Date.now();
    if (entry.servedIndex === index && entry.servedAt) {
      const deadline = entry.servedAt.getTime() + QUESTION_MS;
      if (now <= deadline + GRACE_MS) {
        const q = day.questions[index];
        return res.json({ index, total, text: q.text, options: q.options, topic: q.topic || null, servedAt: entry.servedAt, deadline: new Date(deadline), now: new Date(now) });
      }
      entry = (await record(entry, index, timeout, total)) ?? (await ContestEntry.findById(entry._id).lean());
      continue;
    }
    if (now >= window.endsAt.getTime()) {
      entry = (await settle(entry)) ?? (await ContestEntry.findById(entry._id).lean());
      return res.json({ done: true, entry: publicEntry(entry) });
    }
    const served = await ContestEntry.findOneAndUpdate(
      { _id: entry._id, answers: { $size: index }, servedIndex: { $ne: index } },
      { $set: { servedIndex: index, servedAt: new Date(now) } },
      { returnDocument: 'after' }
    ).lean();
    entry = served ?? (await ContestEntry.findById(entry._id).lean());
  }
  res.status(409).json({ message: 'Please try again.' });
}

/** Answers the question on screen. The time is the server's, from when the question was served. */
export async function answer(req, res) {
  const index = Number(req.body?.index);
  const choice = req.body?.choice;
  const date = runDate();
  const [day, entry] = await Promise.all([
    ensureDay(date),
    ContestEntry.findOne({ date, user: req.user._id }).lean(),
  ]);
  if (!entry || !day) return res.status(409).json({ message: 'Start the contest first.' });
  const total = day.questions.length;
  const q = day.questions[index];
  if (!q || entry.answers.length !== index || entry.servedIndex !== index || !entry.servedAt) {
    return res.status(409).json({ message: 'That question is no longer open.' });
  }
  // `choice: null` means the minute ran out on screen (or they skipped): no points, and the next question is not
  // served yet, so the leaderboard in between does not eat into its minute.
  const skipped = choice === null;
  if (!skipped && (!Number.isInteger(choice) || choice < 0 || choice >= q.options.length)) return res.status(400).json({ message: 'Pick one of the options.' });
  const ms = Date.now() - entry.servedAt.getTime();
  const late = ms > QUESTION_MS + GRACE_MS;
  const correct = !late && !skipped && choice === q.answer;
  const given = late || skipped
    ? { ...timeout, ms: Math.min(ms, QUESTION_MS) }
    : { choice, correct, ms: Math.min(ms, QUESTION_MS), points: pointsFor({ correct, ms, factor: entry.startFactor }) };
  const saved = await record(entry, index, given, total);
  if (!saved) return res.status(409).json({ message: 'That question was already answered.' });
  const settled = saved.finishedAt ? await settle(saved) : null;
  res.json({ ...given, late, answer: q.answer, explain: q.explain, total: saved.points, finished: Boolean(saved.finishedAt), ...(settled && { bonus: settled.bonus }) });
}

/**
 * The day's leaderboard: the top learners, your place, and with ?q=<index> how that question went
 * (how many got it right and who was fastest).
 */
export async function leaderboard(req, res) {
  const todayDate = istDate();
  const date = req.query.date && DATE.test(req.query.date) ? req.query.date : todayDate;
  const past = date < todayDate;
  const [{ entries, listed, ranked, byId }, number, day] = await Promise.all([
    rankedDay(date),
    contestNumber(date),
    ContestDay.findOne({ date }).select('questions.topic').lean(),
  ]);
  const meId = String(req.user._id);
  const row = (e, rank) => {
    const u = byId.get(String(e.user)) ?? req.user;
    return {
      rank,
      id: String(e.user),
      name: u.name,
      avatarUrl: u.avatarUrl ?? null,
      points: e.points,
      answered: e.answers.length,
      correct: e.answers.filter((a) => a.correct).length,
      finished: Boolean(e.finishedAt),
    };
  };
  const myIndex = ranked.findIndex((e) => String(e.user) === meId);
  const mine = entries.find((e) => String(e.user) === meId);
  // Not listed (an admin or demo account): show where they would be.
  const me = mine ? row(mine, myIndex >= 0 ? myIndex + 1 : rankEntries([...listed, mine]).indexOf(mine) + 1) : null;

  let question;
  const q = req.query.q === undefined ? NaN : Number(req.query.q);
  if (Number.isInteger(q) && q >= 0) {
    const answers = listed.map((e) => ({ e, a: e.answers[q] })).filter((x) => x.a);
    const fastest = answers.filter((x) => x.a.correct).sort((x, y) => x.a.ms - y.a.ms)[0];
    question = {
      index: q,
      answered: answers.length,
      correct: answers.filter((x) => x.a.correct).length,
      fastest: fastest ? { ...row(fastest.e, 0), ms: fastest.a.ms } : null,
    };
  }

  res.json({
    date,
    number: entries.length || !past ? number : null,
    topic: topicOf(day?.questions),
    final: past,
    players: listed.length,
    // A finished contest shows its whole board (up to 100); a running one its top 20.
    top: ranked.slice(0, past ? PAST_TOP : TOP).map((e, i) => row(e, i + 1)),
    me,
    ...(question && { question }),
  });
}

/**
 * Past contests, newest first, a page at a time: each one's number, language, how many played, the winner,
 * and your place if you played.
 */
export async function history(req, res) {
  const todayDate = istDate();
  const page = Math.max(1, Math.floor(Number(req.query.page)) || 1);
  const all = await playedDates();
  const past = all.filter((d) => d < todayDate).reverse();
  const dates = past.slice((page - 1) * HISTORY_PAGE, page * HISTORY_PAGE);
  const meId = String(req.user._id);
  const [days, mine] = await Promise.all([
    ContestDay.find({ date: { $in: dates } }).select('date questions.topic').lean(),
    ContestEntry.find({ date: { $in: dates }, user: req.user._id }).select('date points answers').lean(),
  ]);
  const topicByDate = new Map(days.map((d) => [d.date, topicOf(d.questions)]));
  const mineByDate = new Map(mine.map((e) => [e.date, e]));
  const contests = await Promise.all(dates.map(async (date) => {
    const { listed, ranked, byId } = await rankedDay(date);
    const top = ranked[0];
    const winner = top && byId.get(String(top.user));
    const myEntry = mineByDate.get(date);
    const myRank = ranked.findIndex((e) => String(e.user) === meId);
    return {
      date,
      number: all.indexOf(date) + 1,
      topic: topicByDate.get(date) ?? null,
      players: listed.length,
      winner: winner ? { id: String(top.user), name: winner.name, avatarUrl: winner.avatarUrl ?? null, points: top.points } : null,
      me: myEntry ? { rank: myRank >= 0 ? myRank + 1 : null, points: myEntry.points, correct: myEntry.answers.filter((a) => a.correct).length } : null,
    };
  }));
  res.json({ contests, page, pages: Math.max(1, Math.ceil(past.length / HISTORY_PAGE)), total: past.length });
}

/** A past contest's questions with their right answers and explanations, and your answers if you played. */
export async function pastDay(req, res) {
  const { date } = req.params;
  if (!DATE.test(date)) return res.status(400).json({ message: 'Unknown date.' });
  if (date >= istDate()) return res.status(404).json({ message: 'This contest is not over yet.' });
  const [day, entry, played] = await Promise.all([
    ContestDay.findOne({ date }).lean(),
    ContestEntry.findOne({ date, user: req.user._id }).lean(),
    ContestEntry.exists({ date }),
  ]);
  if (!day?.questions.length || !played) return res.status(404).json({ message: 'There was no contest that day.' });
  res.json({
    date,
    number: await contestNumber(date),
    topic: topicOf(day.questions),
    questions: day.questions.map(({ text, options, answer, explain, topic }) => ({ text, options, answer, explain, topic })),
    entry: publicEntry(entry),
  });
}

// ---- Admin: write each day's questions ----

/** The next two weeks and the last week, with how many questions each day has and how many played. */
export async function adminDays(req, res) {
  const todayDate = istDate();
  const dates = Array.from({ length: 22 }, (_, i) => shiftDate(todayDate, i - 7));
  const [days, played] = await Promise.all([
    ContestDay.find({ date: { $in: dates } }).select('date questions.topic updatedAt').lean(),
    ContestEntry.aggregate([{ $match: { date: { $in: dates } } }, { $group: { _id: '$date', n: { $sum: 1 } } }]),
  ]);
  const byDate = new Map(days.map((d) => [d.date, d]));
  const players = new Map(played.map((p) => [p._id, p.n]));
  res.json({
    today: todayDate,
    days: dates.map((date) => ({
      date,
      questions: byDate.get(date)?.questions.length ?? 0,
      topic: byDate.get(date) ? topicOf(byDate.get(date).questions) : null,
      players: players.get(date) ?? 0,
      updatedAt: byDate.get(date)?.updatedAt ?? null,
    })),
  });
}

export async function adminDay(req, res) {
  if (!DATE.test(req.params.date)) return res.status(400).json({ message: 'Unknown date.' });
  const [day, players] = await Promise.all([
    // Today and later: show the 15 that will be asked (picking them now if needed).
    req.params.date >= istDate() ? ensureDay(req.params.date) : ContestDay.findOne({ date: req.params.date }).lean(),
    ContestEntry.countDocuments({ date: req.params.date }),
  ]);
  res.json({ date: req.params.date, questions: day?.questions ?? [], topic: topicOf(day?.questions), players, locked: players > 0 });
}

/** Saves a day's questions. Once someone has played that day they are locked, so the contest stays fair. */
export async function adminSaveDay(req, res) {
  const { date } = req.params;
  if (!DATE.test(date) || date < istDate()) return res.status(400).json({ message: 'Only today or a later day can be changed.' });
  if (await ContestEntry.exists({ date })) return res.status(409).json({ message: 'People have already played this day, so its questions cannot change.' });
  const problem = validateQuestions(req.body?.questions);
  if (problem) return res.status(400).json({ message: problem });
  const day = await ContestDay.findOneAndUpdate(
    { date },
    { $set: { questions: cleanQuestions(req.body.questions).map((q, i) => ({ ...q, topic: req.body.questions[i].topic ?? '' })), updatedBy: req.user._id } },
    { returnDocument: 'after', upsert: true }
  ).lean();
  res.json({ date, questions: day.questions, players: 0, locked: false });
}

/** Picks a fresh random 15 for a day nobody has played yet: from one language ({ topic: 'C' }) or mixed. */
export async function adminShuffleDay(req, res) {
  const { date } = req.params;
  const topic = req.body?.topic ?? 'mixed';
  if (topic !== 'mixed' && !TOPICS.includes(topic)) return res.status(400).json({ message: 'Pick C, Python, JavaScript or mixed.' });
  if (!DATE.test(date) || date < istDate()) return res.status(400).json({ message: 'Only today or a later day can be shuffled.' });
  if (await ContestEntry.exists({ date })) return res.status(409).json({ message: 'People have already played this day, so its questions cannot change.' });
  const day = await ContestDay.findOneAndUpdate(
    { date },
    { $set: { questions: pickQuestions(topic), updatedBy: req.user._id } },
    { returnDocument: 'after', upsert: true }
  ).lean();
  res.json({ date, questions: day.questions, topic: topicOf(day.questions), players: 0, locked: false });
}

/**
 * Plans several days at once: a fresh random 15 from one language (or mixed) for today and the next days.
 * Days someone has already played keep their questions and are reported as skipped.
 */
export async function adminPlanDays(req, res) {
  const topic = req.body?.topic ?? 'mixed';
  const count = Number(req.body?.days);
  if (topic !== 'mixed' && !TOPICS.includes(topic)) return res.status(400).json({ message: 'Pick C, Python, JavaScript or mixed.' });
  if (!Number.isInteger(count) || count < 1 || count > 14) return res.status(400).json({ message: 'Plan between 1 and 14 days.' });
  const first = istDate();
  const dates = Array.from({ length: count }, (_, i) => shiftDate(first, i));
  const played = new Set(await ContestEntry.distinct('date', { date: { $in: dates } }));
  const planned = dates.filter((d) => !played.has(d));
  await Promise.all(planned.map((date) => ContestDay.updateOne(
    { date },
    { $set: { questions: pickQuestions(topic), updatedBy: req.user._id } },
    { upsert: true }
  )));
  res.json({ topic, planned, skipped: dates.filter((d) => played.has(d)) });
}

export async function adminDeleteDay(req, res) {
  const { date } = req.params;
  if (!DATE.test(date) || date < istDate()) return res.status(400).json({ message: 'Only today or a later day can be removed.' });
  if (await ContestEntry.exists({ date })) return res.status(409).json({ message: 'People have already played this day.' });
  await ContestDay.deleteOne({ date });
  res.json({ ok: true });
}


import rateLimit, { ipKeyGenerator } from 'express-rate-limit';

// Shared request limits. Counters live in memory, so on Vercel each running instance keeps its own count:
// they stop scripts and runaway pages, not a determined attacker spread across many machines.

const common = { standardHeaders: true, legacyHeaders: false };
const slowDown = { message: 'Too many requests. Please wait a moment and try again.' };

/**
 * Every /api request, per network address. Generous, because a whole classroom often shares one address;
 * normal use is a few dozen requests a minute per student.
 */
export const apiLimiter = rateLimit({
  ...common,
  windowMs: 60 * 1000,
  limit: 1500,
  message: slowDown,
});

/** Reading pages after sign-in (questions, lessons, leaderboard, history), per account. */
export const readLimiter = rateLimit({
  ...common,
  windowMs: 60 * 1000,
  limit: 150,
  keyGenerator: (req) => String(req.user._id),
  message: slowDown,
});

/** Quiz zone answers and reveals, per account. */
export const answerLimiter = rateLimit({
  ...common,
  windowMs: 60 * 1000,
  limit: 40,
  keyGenerator: (req) => String(req.user._id),
  message: { message: 'You are answering too fast. Please wait a moment.' },
});

/**
 * Password guesses against one account: per address and email together, so one student's typos do not lock
 * out the rest of a classroom that shares the address.
 */
export const accountLoginLimiter = rateLimit({
  ...common,
  windowMs: 15 * 60 * 1000,
  limit: 10,
  keyGenerator: (req) => `${ipKeyGenerator(req.ip)}|${String(req.body?.email ?? '').trim().toLowerCase()}`,
  message: { message: 'Too many sign-in attempts for this account. Please wait 15 minutes or reset your password.' },
});

import crypto from 'node:crypto';
import mongoose from 'mongoose';
import User from '../models/User.js';
import { runStreakReminders, validUnsubscribe } from '../services/streakReminders.js';

const same = (a, b) => {
  const x = Buffer.from(String(a));
  const y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
};

// Called by the daily scheduler. Vercel Cron sends "Authorization: Bearer <CRON_SECRET>" on its own once CRON_SECRET
// is set; any other scheduler can send the same header. Add ?dry=1 to see who would get an email without sending.
export async function runReminders(req, res) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return res.status(503).json({ message: 'CRON_SECRET is not set on the server.' });
  if (!same(req.get('authorization') ?? '', `Bearer ${secret}`)) return res.status(401).json({ message: 'Not allowed.' });
  const result = await runStreakReminders({ dry: req.query.dry === '1' });
  console.log('streak reminders', JSON.stringify(result));
  res.json(result);
}

const page = (title, body) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${title}</title><style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#000;color:#fafafa;font:16px/1.5 -apple-system,system-ui,sans-serif;padding:24px;text-align:center}main{max-width:420px}h1{font-size:22px;margin:0 0 8px}p{color:#a1a1aa;margin:0 0 20px}a{display:inline-block;background:#fafafa;color:#0a0a0a;text-decoration:none;font-weight:600;padding:10px 20px;border-radius:999px}</style></head><body><main><h1>${title}</h1><p>${body}</p><a href="/">Back to VirVerse</a></main></body></html>`;

// The link at the bottom of every reminder. It only works with the signature made for that account.
export async function unsubscribe(req, res) {
  const { u, t } = req.query;
  res.type('html');
  if (!mongoose.isValidObjectId(u) || !validUnsubscribe(String(u), t)) return res.status(400).send(page('This link does not work', 'It may be incomplete. You can also turn reminders off in Settings, under Notifications.'));
  await User.updateOne({ _id: u }, { $set: { streakReminders: false } });
  res.send(page('You are unsubscribed', 'We will not send streak reminders any more. You can turn them back on any time in Settings, under Notifications.'));
}

// A signed-in student turns reminders on or off from Settings.
export async function setNotifications(req, res) {
  if (typeof req.body.streakReminders !== 'boolean') return res.status(400).json({ message: 'streakReminders must be true or false' });
  const user = await User.findByIdAndUpdate(req.user._id, { $set: { streakReminders: req.body.streakReminders } }, { new: true });
  res.json({ user: user.toSafeObject() });
}

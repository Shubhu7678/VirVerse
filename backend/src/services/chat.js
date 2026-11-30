import ChatMessage from '../models/ChatMessage.js';
import { destroyImages } from './cloudinary.js';

// While people are talking the room keeps up to LIVE_LIMIT messages. After IDLE_MS with nobody
// writing, everything but the newest IDLE_KEEP is deleted.
export const LIVE_LIMIT = 100;
export const IDLE_KEEP = 20;
export const IDLE_MS = 30 * 60 * 1000;
export const MAX_LENGTH = 300;

// Deletes everything older than the newest `keep` messages. Messages sort by _id, which grows with time.
export async function trimChat(keep) {
  const [cutoff] = await ChatMessage.find().sort({ _id: -1 }).skip(keep).limit(1).select('_id').lean();
  if (!cutoff) return;
  const withImages = await ChatMessage.find({ _id: { $lte: cutoff._id }, imagePublicId: { $ne: null } }).select('imagePublicId').lean();
  await ChatMessage.deleteMany({ _id: { $lte: cutoff._id } });
  await destroyImages(withImages.map((m) => m.imagePublicId));
}

// The backend runs without timers, so a quiet chat is cleaned the next time anyone looks at it.
export async function expireIfIdle(now = Date.now()) {
  const newest = await ChatMessage.findOne().sort({ _id: -1 }).select('createdAt').lean();
  if (newest && now - new Date(newest.createdAt).getTime() > IDLE_MS) await trimChat(IDLE_KEEP);
}

// Links are blocked so the chat cannot be used to spam or send people off-site.
const LINK = /(https?:\/\/|www\.|\b[a-z0-9-]+\.(com|net|org|io|in|co|me|dev|app|xyz|ly|gg|tv|ru|cn)\b)/i;
export const hasLink = (text) => LINK.test(text);

export const CHANNELS = ['doubts', 'discussion', 'help', 'announcements'];

export const REACTIONS = ['👍', '🔥', '😂', '🎉', '💡', '❤️'];
const MAX_REACTIONS = 200;

// Adds the reaction, or removes it if this person already gave it. Returns false when the message is gone.
export async function toggleReaction(messageId, userId, emoji) {
  const removed = await ChatMessage.updateOne(
    { _id: messageId, reactions: { $elemMatch: { emoji, user: userId } } },
    { $pull: { reactions: { emoji, user: userId } }, $inc: { rev: 1 } },
  );
  if (removed.modifiedCount) return true;
  const added = await ChatMessage.updateOne(
    { _id: messageId, [`reactions.${MAX_REACTIONS}`]: { $exists: false } },
    { $push: { reactions: { emoji, user: userId } }, $inc: { rev: 1 } },
  );
  return added.matchedCount > 0;
}

// How many messages there are and the sum of their `rev`s. If either differs from what a client holds, the client is stale.
export async function roomState() {
  const [state] = await ChatMessage.aggregate([{ $group: { _id: null, total: { $sum: 1 }, rev: { $sum: { $ifNull: ['$rev', 0] } } } }]);
  return { total: state?.total ?? 0, rev: state?.rev ?? 0 };
}

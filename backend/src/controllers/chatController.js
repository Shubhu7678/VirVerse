import mongoose from 'mongoose';
import ChatMessage from '../models/ChatMessage.js';
import User from '../models/User.js';
import { logActivity } from '../services/activity.js';
import { cloudinaryConfigured, destroyImages, isChatImage, uploadSignature } from '../services/cloudinary.js';
import { isAdmin, tierOf } from '../services/learningAccess.js';
import { CHANNELS, LIVE_LIMIT, MAX_LENGTH, REACTIONS, expireIfIdle, hasLink, roomState, toggleReaction, trimChat } from '../services/chat.js';

// Reactions are sent as counts, plus whether the person asking gave each one.
function reactionsOf(m, viewerId) {
  const counts = new Map();
  for (const { emoji, user } of m.reactions ?? []) {
    const entry = counts.get(emoji) ?? { emoji, count: 0, mine: false };
    entry.count += 1;
    if (viewerId && String(user) === String(viewerId)) entry.mine = true;
    counts.set(emoji, entry);
  }
  return [...counts.values()];
}

const view = (m, viewerId) => ({ id: m._id, userId: m.user, name: m.name, avatarUrl: m.avatarUrl ?? null, role: m.role ?? 'student', tier: m.tier ?? 'free', channel: m.channel ?? 'discussion', text: m.text, imageUrl: m.imageUrl ?? null, reactions: reactionsOf(m, viewerId), createdAt: m.createdAt });

const ONLINE_MS = 5 * 60 * 1000;
const ONLINE_SHOWN = 8;

// Returns only what is new since `after`. If anything was removed meanwhile (a trim or an admin delete) the
// client's count no longer adds up, so the whole room is sent instead and the client replaces its copy.
export async function listMessages(req, res) {
  await expireIfIdle();
  const { after, known, rev } = req.query;
  const room = async () => {
    const [all, state] = await Promise.all([ChatMessage.find().sort({ _id: -1 }).limit(LIVE_LIMIT).lean(), roomState()]);
    return res.json({ messages: all.reverse().map((m) => view(m, req.user._id)), full: true, rev: state.rev });
  };
  if (!mongoose.isValidObjectId(after)) return room();

  const [newer, state] = await Promise.all([
    ChatMessage.find({ _id: { $gt: after } }).sort({ _id: 1 }).limit(LIVE_LIMIT).lean(),
    roomState(),
  ]);
  if (state.total !== Number(known) + newer.length || state.rev !== Number(rev)) return room();
  res.json({ messages: newer.map((m) => view(m, req.user._id)), full: false, rev: state.rev });
}

// How many messages from other people arrived after `since` (ms since epoch). Capped, so it stays one cheap query.
export async function unreadCount(req, res) {
  const since = new Date(Number(req.query.since));
  if (Number.isNaN(since.getTime())) return res.status(400).json({ message: 'since is required' });
  const count = await ChatMessage.countDocuments({ createdAt: { $gt: since }, user: { $ne: req.user._id } }).limit(10);
  res.json({ count });
}

export async function sendMessage(req, res) {
  if (req.user.isDemo) return res.status(403).json({ message: 'Create an account to chat. Demo sessions can only read.' });
  if (req.user.chatMutedUntil && req.user.chatMutedUntil > new Date()) {
    return res.status(403).json({ message: 'You are muted in the chat for a while.' });
  }
  const text = String(req.body.text ?? '').replace(/\s+/g, ' ').trim();
  const image = req.body.image ?? null;
  if (image && !isAdmin(req.user)) return res.status(403).json({ message: 'Only admins can post images.' });
  if (image && !isChatImage(image)) return res.status(400).json({ message: 'That image is not valid.' });
  if ((!text && !image) || text.length > MAX_LENGTH) return res.status(400).json({ message: `Write between 1 and ${MAX_LENGTH} characters.` });
  if (hasLink(text)) return res.status(400).json({ message: 'Links are not allowed in the chat.' });

  const channel = req.body.channel ?? 'discussion';
  if (!CHANNELS.includes(channel)) return res.status(400).json({ message: 'Choose a channel from the list.' });
  const admin = isAdmin(req.user);
  if (channel === 'announcements' && !admin) return res.status(403).json({ message: 'Only admins can post announcements.' });

  const message = await ChatMessage.create({ user: req.user._id, name: req.user.name, avatarUrl: req.user.avatarUrl ?? null, role: admin ? 'admin' : 'student', tier: tierOf(req.user), channel, text, ...(image && { imageUrl: image.url, imagePublicId: image.publicId }) });
  await trimChat(LIVE_LIMIT);
  res.status(201).json({ message: view(message, req.user._id) });
}

// Admins can delete any message; everyone else only their own.
export async function deleteMessage(req, res) {
  const existing = await ChatMessage.findById(req.params.id).select('user').lean();
  if (!existing) return res.status(404).json({ message: 'Message not found' });
  const own = String(existing.user) === String(req.user._id);
  if (!own && !isAdmin(req.user)) return res.status(403).json({ message: 'You can only delete your own messages.' });
  const message = await ChatMessage.findByIdAndDelete(req.params.id).lean();
  if (!message) return res.status(404).json({ message: 'Message not found' });
  if (message.imagePublicId) await destroyImages([message.imagePublicId]);
  if (own) return res.json({ ok: true });
  await logActivity({ type: 'chat.deleted', actor: req.user._id, target: message.user, message: `${req.user.name} deleted a chat message from ${message.name}` });
  res.json({ ok: true });
}

export async function muteUser(req, res) {
  const minutes = Math.min(Math.max(Number(req.body?.minutes) || 60, 1), 24 * 60);
  const until = new Date(Date.now() + minutes * 60 * 1000);
  const user = await User.findOneAndUpdate({ _id: req.params.userId, platformRole: null }, { chatMutedUntil: until }, { new: true }).lean();
  if (!user) return res.status(404).json({ message: 'Student not found' });
  await logActivity({ type: 'chat.muted', actor: req.user._id, target: user._id, message: `${req.user.name} muted ${user.name} in the chat for ${minutes} min` });
  res.json({ ok: true, until });
}

// Who is around: head counts plus a few names. "Online" means active in the last five minutes.
export async function presence(_req, res) {
  const since = new Date(Date.now() - ONLINE_MS);
  const learners = { platformRole: null, isDemo: { $ne: true }, disabled: { $ne: true } };
  const [members, online, people] = await Promise.all([
    User.countDocuments(learners),
    User.countDocuments({ ...learners, lastActiveAt: { $gte: since } }),
    User.find({ ...learners, lastActiveAt: { $gte: since } }).sort({ lastActiveAt: -1 }).limit(ONLINE_SHOWN).select('name avatarUrl').lean(),
  ]);
  res.json({ members, online, people: people.map((p) => ({ id: p._id, name: p.name, avatarUrl: p.avatarUrl ?? null })) });
}

// Admin only: a short-lived signature so the browser can upload an image straight to Cloudinary.
export function imageUploadSignature(_req, res) {
  if (!cloudinaryConfigured()) return res.status(503).json({ message: 'Image uploads are not set up yet.' });
  res.json(uploadSignature());
}

export async function reactToMessage(req, res) {
  if (req.user.isDemo) return res.status(403).json({ message: 'Create an account to react. Demo sessions can only read.' });
  if (!REACTIONS.includes(req.body.emoji)) return res.status(400).json({ message: 'Choose a reaction from the list.' });
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ message: 'Message not found' });
  const ok = await toggleReaction(req.params.id, req.user._id, req.body.emoji);
  if (!ok) return res.status(404).json({ message: 'Message not found' });
  res.json({ ok: true });
}

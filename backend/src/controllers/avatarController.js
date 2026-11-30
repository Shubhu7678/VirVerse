import User from '../models/User.js';
import {
  MAX_AVATAR_BYTES, MAX_AVATAR_UPLOADS, avatarUploadSignature, cloudinaryConfigured, destroyImages, fetchImageInfo, isAvatarPublicId,
} from '../services/cloudinary.js';

const usedUp = (user) => (user.avatarUploadCount ?? 0) >= MAX_AVATAR_UPLOADS;
const LIMIT_MESSAGE = `You have used all ${MAX_AVATAR_UPLOADS} profile photo uploads. You can still switch between your photos.`;

// Step 1: permission to upload one photo straight to Cloudinary.
export function avatarSignature(req, res) {
  if (req.user.isDemo) return res.status(403).json({ message: 'Create an account to add a profile photo.' });
  if (!cloudinaryConfigured()) return res.status(503).json({ message: 'Photo uploads are not set up yet.' });
  if (usedUp(req.user)) return res.status(403).json({ message: LIMIT_MESSAGE });
  res.json(avatarUploadSignature(req.user._id));
}

// Step 2: the browser says it uploaded. Cloudinary is asked what is really there before the photo is kept.
export async function addAvatar(req, res) {
  const { publicId } = req.body;
  if (req.user.isDemo) return res.status(403).json({ message: 'Create an account to add a profile photo.' });
  if (!isAvatarPublicId(req.user._id, publicId)) return res.status(400).json({ message: 'That upload is not valid.' });
  if (usedUp(req.user)) {
    await destroyImages([publicId]);
    return res.status(403).json({ message: LIMIT_MESSAGE });
  }

  const info = await fetchImageInfo(publicId);
  if (!info) return res.status(400).json({ message: 'The photo was not uploaded. Please try again.' });
  if (info.bytes > MAX_AVATAR_BYTES) {
    await destroyImages([publicId]);
    return res.status(400).json({ message: 'Photos can be up to 2 MB.' });
  }

  // One atomic update, so two uploads at the same moment can never go past the limit.
  const user = await User.findOneAndUpdate(
    {
      _id: req.user._id,
      // Accounts made before photos existed have no counter stored yet, and `$lt` skips a missing field.
      $or: [{ avatarUploadCount: { $lt: MAX_AVATAR_UPLOADS } }, { avatarUploadCount: { $exists: false } }],
      'avatars.publicId': { $ne: publicId },
    },
    { $push: { avatars: { publicId, url: info.url } }, $inc: { avatarUploadCount: 1 }, $set: { avatarUrl: info.url } },
    { new: true },
  );
  if (!user) {
    await destroyImages([publicId]);
    return res.status(403).json({ message: LIMIT_MESSAGE });
  }
  res.status(201).json({ user: user.toSafeObject() });
}

// Switch to one of your own photos, or to null for the initials avatar.
export async function selectAvatar(req, res) {
  const { publicId } = req.body;
  if (publicId === null) {
    const user = await User.findByIdAndUpdate(req.user._id, { $set: { avatarUrl: null } }, { new: true });
    return res.json({ user: user.toSafeObject() });
  }
  const photo = (req.user.avatars ?? []).find((item) => item.publicId === publicId);
  if (!photo) return res.status(404).json({ message: 'That photo is not in your account.' });
  const user = await User.findByIdAndUpdate(req.user._id, { $set: { avatarUrl: photo.url } }, { new: true });
  res.json({ user: user.toSafeObject() });
}

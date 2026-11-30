import { createHash } from 'node:crypto';

export const CHAT_FOLDER = 'virverse-chat';
const FORMATS = 'jpg,jpeg,png,webp,gif';

const config = () => ({
  cloudName: process.env.CLOUDINARY_CLOUD_NAME,
  apiKey: process.env.CLOUDINARY_API_KEY,
  apiSecret: process.env.CLOUDINARY_API_SECRET,
});

export const cloudinaryConfigured = () => Object.values(config()).every(Boolean);

// Cloudinary signs the request parameters (sorted, joined with &) followed by the API secret, using SHA-1.
export function sign(params, secret) {
  const base = Object.keys(params).sort().map((key) => `${key}=${params[key]}`).join('&');
  return createHash('sha1').update(base + secret).digest('hex');
}

// What the browser needs to upload one image straight to Cloudinary. The file never passes through this
// server, and the signature limits it to our folder and to image formats.
export function uploadSignature(now = Date.now()) {
  const { cloudName, apiKey, apiSecret } = config();
  const timestamp = Math.floor(now / 1000);
  const params = { allowed_formats: FORMATS, folder: CHAT_FOLDER, timestamp };
  return { cloudName, apiKey, timestamp, folder: CHAT_FOLDER, allowedFormats: FORMATS, signature: sign(params, apiSecret) };
}

// Only images that really live in our Cloudinary folder may be attached to a message.
export function isChatImage(image) {
  const { cloudName } = config();
  if (!cloudName || typeof image?.url !== 'string' || typeof image?.publicId !== 'string') return false;
  const urlOk = image.url.startsWith(`https://res.cloudinary.com/${cloudName}/image/upload/`) && /^[\w\-./%:~]+$/.test(image.url.slice(8)) && image.url.length <= 500;
  return urlOk && image.publicId.startsWith(`${CHAT_FOLDER}/`) && /^[\w\-./]+$/.test(image.publicId) && image.publicId.length <= 200;
}

// Frees the storage when a message goes away. Best effort: a failure is logged and never breaks the request.
export async function destroyImages(publicIds) {
  if (!publicIds.length || !cloudinaryConfigured()) return;
  const { cloudName, apiKey, apiSecret } = config();
  await Promise.all(publicIds.map(async (publicId) => {
    try {
      const timestamp = Math.floor(Date.now() / 1000);
      const body = new URLSearchParams({ public_id: publicId, timestamp: String(timestamp), api_key: apiKey, signature: sign({ public_id: publicId, timestamp }, apiSecret) });
      await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/image/destroy`, { method: 'POST', body });
    } catch (err) {
      console.error('Could not delete chat image:', err.message);
    }
  }));
}

// ---- Profile photos ----------------------------------------------------------------------------------------
export const AVATAR_FOLDER = 'virverse-avatars';
export const MAX_AVATAR_BYTES = 2 * 1024 * 1024;
export const MAX_AVATAR_UPLOADS = 3;
const AVATAR_FORMATS = 'jpg,jpeg,png,webp';

// The upload id is fixed by the signature (folder, person and time), so a browser cannot choose another name.
export function avatarUploadSignature(userId, now = Date.now()) {
  const { cloudName, apiKey, apiSecret } = config();
  const timestamp = Math.floor(now / 1000);
  const publicId = `${AVATAR_FOLDER}/${userId}-${timestamp}`;
  const params = { allowed_formats: AVATAR_FORMATS, public_id: publicId, timestamp };
  return { cloudName, apiKey, timestamp, publicId, allowedFormats: AVATAR_FORMATS, signature: sign(params, apiSecret) };
}

export const isAvatarPublicId = (userId, publicId) => typeof publicId === 'string' && new RegExp(`^${AVATAR_FOLDER}/${userId}-\\d{10}$`).test(publicId);

// Asks Cloudinary what was really uploaded (size and address), instead of believing the browser. Null if it is not there.
export async function fetchImageInfo(publicId) {
  const { cloudName, apiKey, apiSecret } = config();
  const response = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/resources/image/upload/${publicId}`, {
    headers: { Authorization: `Basic ${Buffer.from(`${apiKey}:${apiSecret}`).toString('base64')}` },
  });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`Cloudinary answered ${response.status}`);
  const info = await response.json();
  return { bytes: info.bytes, url: info.secure_url };
}

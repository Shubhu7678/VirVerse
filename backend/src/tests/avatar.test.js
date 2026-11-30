import assert from 'node:assert/strict';
import test from 'node:test';
import mongoose from 'mongoose';
import User from '../models/User.js';
import { addAvatar, avatarSignature, selectAvatar } from '../controllers/avatarController.js';
import { avatarUploadSignature, isAvatarPublicId, sign } from '../services/cloudinary.js';

const fakeResponse = () => ({ body: null, code: 200, status(c) { this.code = c; return this }, json(b) { this.body = b; return this } });
const uid = () => new mongoose.Types.ObjectId();

const withCloudinary = (fn) => async () => {
  const saved = ['CLOUDINARY_CLOUD_NAME', 'CLOUDINARY_API_KEY', 'CLOUDINARY_API_SECRET'].map((k) => [k, process.env[k]]);
  Object.assign(process.env, { CLOUDINARY_CLOUD_NAME: 'demo', CLOUDINARY_API_KEY: 'key', CLOUDINARY_API_SECRET: 'secret' });
  const originalFetch = globalThis.fetch;
  try { await fn() } finally {
    globalThis.fetch = originalFetch;
    for (const [k, v] of saved) { if (v === undefined) delete process.env[k]; else process.env[k] = v; }
  }
};

const person = (o = {}) => ({ _id: uid(), isDemo: false, avatarUploadCount: 0, avatars: [], ...o });

test('the upload signature fixes the file name to this person and moment', withCloudinary(() => {
  const user = uid();
  const result = avatarUploadSignature(user, 1_700_000_000_000);
  assert.equal(result.publicId, `virverse-avatars/${user}-1700000000`);
  assert.equal(result.signature, sign({ allowed_formats: 'jpg,jpeg,png,webp', public_id: result.publicId, timestamp: 1_700_000_000 }, 'secret'));
  assert.ok(isAvatarPublicId(user, result.publicId));
  assert.ok(!isAvatarPublicId(uid(), result.publicId), 'someone else\'s upload is not yours');
  assert.ok(!isAvatarPublicId(user, `other-folder/${user}-1700000000`));
}))

test('demo accounts and people who used all 3 uploads get no signature', withCloudinary(() => {
  let response = fakeResponse();
  avatarSignature({ user: person({ isDemo: true }) }, response);
  assert.equal(response.code, 403);
  response = fakeResponse();
  avatarSignature({ user: person({ avatarUploadCount: 3 }) }, response);
  assert.equal(response.code, 403);
  assert.match(response.body.message, /all 3/);
  response = fakeResponse();
  avatarSignature({ user: person({ avatarUploadCount: 2 }) }, response);
  assert.equal(response.code, 200);
}))

test('a photo over 2 MB is refused and deleted from Cloudinary', withCloudinary(async () => {
  const user = person();
  const publicId = `virverse-avatars/${user._id}-1700000000`;
  const calls = [];
  globalThis.fetch = async (url) => {
    calls.push(String(url));
    return String(url).includes('/destroy') ? { ok: true } : { ok: true, status: 200, json: async () => ({ bytes: 3 * 1024 * 1024, secure_url: 'https://res.cloudinary.com/demo/x.png' }) };
  };
  const response = fakeResponse();
  await addAvatar({ user, body: { publicId } }, response);
  assert.equal(response.code, 400);
  assert.match(response.body.message, /2 MB/);
  assert.ok(calls.some((u) => u.includes('/destroy')), 'the oversized file is removed');
}))

test('a good photo is kept, becomes the current one, and counts towards the limit of 3', withCloudinary(async () => {
  const user = person();
  const publicId = `virverse-avatars/${user._id}-1700000000`;
  globalThis.fetch = async () => ({ ok: true, status: 200, json: async () => ({ bytes: 500_000, secure_url: 'https://res.cloudinary.com/demo/image/upload/v1/a.png' }) });
  const original = User.findOneAndUpdate;
  let call;
  User.findOneAndUpdate = async (filter, update) => {
    call = { filter, update };
    return { toSafeObject: () => ({ avatarUrl: update.$set.avatarUrl }) };
  };
  try {
    const response = fakeResponse();
    await addAvatar({ user, body: { publicId } }, response);
    assert.equal(response.code, 201);
    assert.deepEqual(call.filter.$or, [{ avatarUploadCount: { $lt: 3 } }, { avatarUploadCount: { $exists: false } }], 'the limit is checked inside the same update, and older accounts without a counter still match');
    assert.deepEqual(call.update.$inc, { avatarUploadCount: 1 });
    assert.equal(response.body.user.avatarUrl, 'https://res.cloudinary.com/demo/image/upload/v1/a.png');
  } finally { User.findOneAndUpdate = original }
}))

test('an upload that is not yours is rejected', withCloudinary(async () => {
  const response = fakeResponse();
  await addAvatar({ user: person(), body: { publicId: `virverse-avatars/${uid()}-1700000000` } }, response);
  assert.equal(response.code, 400);
}))

test('you can switch between your own photos or back to initials, but not to anyone else\'s', async () => {
  const mine = { publicId: 'virverse-avatars/a-1', url: 'https://res.cloudinary.com/demo/a.png' };
  const original = User.findByIdAndUpdate;
  User.findByIdAndUpdate = async (id, update) => ({ toSafeObject: () => ({ avatarUrl: update.$set.avatarUrl }) });
  try {
    let response = fakeResponse();
    await selectAvatar({ user: person({ avatars: [mine] }), body: { publicId: mine.publicId } }, response);
    assert.equal(response.body.user.avatarUrl, mine.url);
    response = fakeResponse();
    await selectAvatar({ user: person({ avatars: [mine] }), body: { publicId: null } }, response);
    assert.equal(response.body.user.avatarUrl, null);
    response = fakeResponse();
    await selectAvatar({ user: person({ avatars: [mine] }), body: { publicId: 'virverse-avatars/zzz-9' } }, response);
    assert.equal(response.code, 404);
  } finally { User.findByIdAndUpdate = original }
})

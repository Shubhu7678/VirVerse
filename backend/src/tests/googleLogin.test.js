import assert from 'node:assert/strict';
import test from 'node:test';
import User from '../models/User.js';
import PendingSignup from '../models/PendingSignup.js';
import ActivityLog from '../models/ActivityLog.js';
import { googleVerifier } from '../services/googleAuth.js';
import { googleLogin } from '../controllers/authController.js';

process.env.JWT_SECRET ??= 'test-secret-test-secret-test-secret!';

function fakeRes() {
  return {
    statusCode: 200,
    body: null,
    cookies: [],
    status(code) { this.statusCode = code; return this },
    json(body) { this.body = body; return this },
    cookie(name) { this.cookies.push(name); return this },
  }
}

// Runs the handler with the database and Google replaced by stubs, then restores everything.
async function run({ profile, verifyError, byGoogleId = null, byEmail = null, configured = true }, assertions) {
  const original = {
    findOne: User.findOne, create: User.create, deleteOne: PendingSignup.deleteOne,
    exists: ActivityLog.exists, createLog: ActivityLog.create, verify: googleVerifier.verify, clientId: process.env.GOOGLE_CLIENT_ID,
  };
  const calls = { created: null, findFilters: [], pendingDeleted: null };
  if (configured) process.env.GOOGLE_CLIENT_ID = 'test-client.apps.googleusercontent.com'
  else delete process.env.GOOGLE_CLIENT_ID
  googleVerifier.verify = async () => { if (verifyError) throw new Error('bad token'); return profile };
  User.findOne = async (filter) => {
    calls.findFilters.push(filter);
    return 'googleId' in filter ? byGoogleId : byEmail;
  };
  User.create = async (doc) => {
    calls.created = doc;
    return { _id: 'new-id', name: doc.name, email: doc.email, platformRole: null, toSafeObject() { return { id: 'new-id', email: doc.email, name: doc.name } } };
  };
  PendingSignup.deleteOne = async (filter) => { calls.pendingDeleted = filter };
  ActivityLog.exists = async () => true;
  ActivityLog.create = async () => ({});
  try {
    const res = fakeRes();
    await googleLogin({ body: { credential: 'x'.repeat(40) } }, res);
    await assertions(res, calls);
  } finally {
    User.findOne = original.findOne; User.create = original.create; PendingSignup.deleteOne = original.deleteOne;
    ActivityLog.exists = original.exists; ActivityLog.create = original.createLog; googleVerifier.verify = original.verify;
    if (original.clientId === undefined) delete process.env.GOOGLE_CLIENT_ID; else process.env.GOOGLE_CLIENT_ID = original.clientId;
  }
}

const profile = { sub: 'g-123', email: 'Student@Example.com', emailVerified: true, name: 'Sam Student' };
const existingUser = (extra = {}) => ({
  _id: 'u1', name: 'Sam', email: 'student@example.com', googleId: undefined, disabled: false, platformRole: null,
  saved: false, async save() { this.saved = true }, toSafeObject() { return { id: 'u1', email: this.email } }, ...extra,
});

test('Google sign-in is refused when no client id is configured', async () => {
  await run({ profile, configured: false }, (res) => {
    assert.equal(res.statusCode, 503);
    assert.equal(res.cookies.length, 0);
  });
});

test('a token Google does not accept is a 401 and signs nobody in', async () => {
  await run({ profile, verifyError: true }, (res) => {
    assert.equal(res.statusCode, 401);
    assert.equal(res.cookies.length, 0);
  });
});

test('an unverified Google email is never accepted', async () => {
  await run({ profile: { ...profile, emailVerified: false } }, (res, calls) => {
    assert.equal(res.statusCode, 401);
    assert.equal(calls.findFilters.length, 0);
    assert.equal(res.cookies.length, 0);
  });
});

test('a new Google user gets an account with a lowercase email and a random password', async () => {
  await run({ profile }, (res, calls) => {
    assert.equal(res.statusCode, 201);
    assert.equal(res.body.isNew, true);
    assert.equal(calls.created.email, 'student@example.com');
    assert.equal(calls.created.googleId, 'g-123');
    assert.equal(calls.created.password.length, 64);
    assert.deepEqual(calls.pendingDeleted, { email: 'student@example.com' });
    assert.deepEqual(res.cookies, ['token']);
  });
});

test('an existing account with the same email is linked to the Google id', async () => {
  const user = existingUser();
  await run({ profile, byEmail: user }, (res, calls) => {
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.isNew, false);
    assert.equal(user.googleId, 'g-123');
    assert.equal(user.saved, true);
    assert.equal(calls.created, null);
    // Demo accounts are never matched by email.
    assert.deepEqual(calls.findFilters[1], { email: 'student@example.com', isDemo: { $ne: true } });
  });
});

test('a returning Google user is found by Google id and needs no save', async () => {
  const user = existingUser({ googleId: 'g-123' });
  await run({ profile, byGoogleId: user }, (res) => {
    assert.equal(res.statusCode, 200);
    assert.equal(user.saved, false);
  });
});

test('a disabled account cannot sign in with Google', async () => {
  await run({ profile, byEmail: existingUser({ disabled: true }) }, (res) => {
    assert.equal(res.statusCode, 403);
    assert.equal(res.cookies.length, 0);
  });
});

test('an email already linked to a different Google account is refused', async () => {
  await run({ profile, byEmail: existingUser({ googleId: 'someone-else' }) }, (res) => {
    assert.equal(res.statusCode, 409);
    assert.equal(res.cookies.length, 0);
  });
});

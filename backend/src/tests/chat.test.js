import assert from 'node:assert/strict';
import test from 'node:test';
import mongoose from 'mongoose';
import ChatMessage from '../models/ChatMessage.js';
import { deleteMessage, listMessages, reactToMessage, sendMessage } from '../controllers/chatController.js';
import { sign, uploadSignature, isChatImage } from '../services/cloudinary.js';
import { IDLE_KEEP, IDLE_MS, LIVE_LIMIT, expireIfIdle, hasLink } from '../services/chat.js';

const fakeResponse = () => ({ body: null, code: 200, status(c) { this.code = c; return this }, json(b) { this.body = b; return this } });
const id = () => new mongoose.Types.ObjectId();

// An in-memory stand-in for the collection: rows are kept oldest first, and the few query shapes the chat uses work.
function stubChat(rows = []) {
  const original = Object.fromEntries(['find', 'findOne', 'countDocuments', 'deleteMany', 'create', 'findByIdAndDelete', 'findById', 'aggregate', 'updateOne'].map((k) => [k, ChatMessage[k]]));
  const store = { rows: [...rows] };
  const query = (list) => {
    const q = { _list: list, sort() { this._list = [...this._list].reverse(); return this }, skip(n) { this._list = this._list.slice(n); return this }, limit(n) { this._list = this._list.slice(0, n); return this }, select() { return this }, lean: async () => q._list };
    return q;
  };
  ChatMessage.find = (filter) => {
    const matching = filter?._id?.$gt ? store.rows.filter((r) => String(r._id) > String(filter._id.$gt)) : store.rows;
    const q = query(matching);
    // `sort({ _id: 1 })` is already the stored order; `-1` reverses it.
    q.sort = function (spec) { this._list = spec._id === -1 ? [...this._list].reverse() : [...this._list]; return this };
    return q;
  };
  ChatMessage.findOne = () => ({ sort() { return this }, select() { return this }, lean: async () => store.rows.at(-1) ?? null });
  ChatMessage.aggregate = async () => [{ _id: null, total: store.rows.length, rev: store.rows.reduce((n, r) => n + (r.rev ?? 0), 0) }];
  ChatMessage.updateOne = async (filter, update) => {
    const row = store.rows.find((r) => String(r._id) === String(filter._id));
    if (!row) return { matchedCount: 0, modifiedCount: 0 };
    row.reactions ??= [];
    const { emoji, user } = update.$pull?.reactions ?? update.$push.reactions;
    const index = row.reactions.findIndex((x) => x.emoji === emoji && String(x.user) === String(user));
    if (update.$pull) { if (index < 0) return { matchedCount: 0, modifiedCount: 0 }; row.reactions.splice(index, 1) } else row.reactions.push({ emoji, user });
    row.rev = (row.rev ?? 0) + 1;
    return { matchedCount: 1, modifiedCount: 1 };
  };
  ChatMessage.deleteMany = async (filter) => { const max = String(filter._id.$lte); store.rows = store.rows.filter((r) => String(r._id) > max) };
  ChatMessage.create = async (doc) => { const row = { _id: id(), createdAt: new Date(), ...doc }; store.rows.push(row); return row };
  ChatMessage.findByIdAndDelete = (rowId) => ({ lean: async () => { const row = store.rows.find((r) => String(r._id) === String(rowId)); store.rows = store.rows.filter((r) => r !== row); return row ?? null } });
  ChatMessage.findById = (rowId) => ({ select() { return this }, lean: async () => store.rows.find((r) => String(r._id) === String(rowId)) ?? null });
  return { store, restore() { Object.assign(ChatMessage, original) } };
}

const makeRows = (count, createdAt = new Date()) => Array.from({ length: count }, (_, i) => ({ _id: id(), user: id(), name: `S${i}`, text: `m${i}`, createdAt }));
const student = (o = {}) => ({ _id: id(), name: 'Ann', isDemo: false, chatMutedUntil: null, ...o });

test('links are detected', () => {
  for (const text of ['see https://x.com', 'visit www.spam', 'join spam.io now']) assert.ok(hasLink(text), text);
  for (const text of ['how do I use printf?', 'my array.length is 3', 'file main.c fails']) assert.ok(!hasLink(text), text);
})

test('a quiet chat is cut to the newest 20 the next time anyone looks', async () => {
  const old = new Date(Date.now() - IDLE_MS - 1000);
  const stub = stubChat(makeRows(60, old));
  try {
    await expireIfIdle();
    assert.equal(stub.store.rows.length, IDLE_KEEP);
    assert.equal(stub.store.rows.at(-1).text, 'm59');
  } finally { stub.restore() }
})

test('an active chat is not cut down to 20', async () => {
  const stub = stubChat(makeRows(60));
  try {
    await expireIfIdle();
    assert.equal(stub.store.rows.length, 60);
  } finally { stub.restore() }
})

test('sending keeps the room at its live limit', async () => {
  const stub = stubChat(makeRows(LIVE_LIMIT));
  try {
    const response = fakeResponse();
    await sendMessage({ body: { text: '  hello   there ' }, user: student() }, response);
    assert.equal(response.code, 201);
    assert.equal(response.body.message.text, 'hello there');
    assert.equal(stub.store.rows.length, LIVE_LIMIT);
    assert.equal(stub.store.rows.at(-1).text, 'hello there');
  } finally { stub.restore() }
})

test('demo accounts, muted students, links and long messages cannot post', async () => {
  const stub = stubChat();
  try {
    const attempts = [
      [{ body: { text: 'hi' }, user: student({ isDemo: true }) }, 403],
      [{ body: { text: 'hi' }, user: student({ chatMutedUntil: new Date(Date.now() + 60000) }) }, 403],
      [{ body: { text: 'go to https://spam.com' }, user: student() }, 400],
      [{ body: { text: 'x'.repeat(301) }, user: student() }, 400],
      [{ body: { text: '   ' }, user: student() }, 400],
    ];
    for (const [req, code] of attempts) {
      const response = fakeResponse();
      await sendMessage(req, response);
      assert.equal(response.code, code);
    }
    assert.equal(stub.store.rows.length, 0);
  } finally { stub.restore() }
})

test('polling returns only new messages, and the whole room when something was removed', async () => {
  const rows = makeRows(5);
  const stub = stubChat(rows);
  try {
    let response = fakeResponse();
    await listMessages({ query: {}, user: student() }, response);
    assert.equal(response.body.messages.length, 5);
    assert.equal(response.body.full, true);

    stub.store.rows.push({ _id: id(), user: id(), name: 'New', text: 'fresh', createdAt: new Date() });
    response = fakeResponse();
    await listMessages({ query: { after: String(rows[4]._id), known: '5', rev: '0' }, user: student() }, response);
    assert.deepEqual(response.body.messages.map((m) => m.text), ['fresh']);
    assert.equal(response.body.full, false);

    // An admin deletes a message the client still shows: counts no longer add up, so the room is resent.
    stub.store.rows.splice(1, 1);
    response = fakeResponse();
    await listMessages({ query: { after: String(rows[4]._id), known: '5', rev: '0' }, user: student() }, response);
    assert.equal(response.body.full, true);
    assert.equal(response.body.messages.length, 5);
  } finally { stub.restore() }
})

test('announcements are admin only and unknown channels are refused', async () => {
  const stub = stubChat();
  try {
    let response = fakeResponse();
    await sendMessage({ body: { text: 'hi', channel: 'announcements' }, user: student() }, response);
    assert.equal(response.code, 403);
    response = fakeResponse();
    await sendMessage({ body: { text: 'hi', channel: 'nope' }, user: student() }, response);
    assert.equal(response.code, 400);
    response = fakeResponse();
    await sendMessage({ body: { text: 'Welcome!', channel: 'announcements' }, user: student({ platformRole: 'super_admin' }) }, response);
    assert.equal(response.code, 201);
    assert.equal(response.body.message.role, 'admin');
    assert.equal(response.body.message.channel, 'announcements');
  } finally { stub.restore() }
})

test('students can delete their own messages but not other people\'s', async () => {
  const me = student();
  const stub = stubChat([{ _id: id(), user: me._id, name: 'Ann', text: 'mine', createdAt: new Date() }, { _id: id(), user: id(), name: 'Bo', text: 'theirs', createdAt: new Date() }]);
  try {
    const [mine, theirs] = stub.store.rows;
    let response = fakeResponse();
    await deleteMessage({ params: { id: String(theirs._id) }, user: me }, response);
    assert.equal(response.code, 403);
    response = fakeResponse();
    await deleteMessage({ params: { id: String(mine._id) }, user: me }, response);
    assert.equal(response.code, 200);
    assert.equal(stub.store.rows.length, 1);
  } finally { stub.restore() }
})

test('deleting an unknown message is a 404', async () => {
  const stub = stubChat();
  try {
    const response = fakeResponse();
    await deleteMessage({ params: { id: String(id()) }, user: student() }, response);
    assert.equal(response.code, 404);
  } finally { stub.restore() }
})

const withCloudinary = (fn) => async () => {
  const saved = { n: process.env.CLOUDINARY_CLOUD_NAME, k: process.env.CLOUDINARY_API_KEY, s: process.env.CLOUDINARY_API_SECRET };
  Object.assign(process.env, { CLOUDINARY_CLOUD_NAME: 'demo', CLOUDINARY_API_KEY: 'key', CLOUDINARY_API_SECRET: 'secret' });
  try { await fn() } finally {
    for (const [name, value] of [['CLOUDINARY_CLOUD_NAME', saved.n], ['CLOUDINARY_API_KEY', saved.k], ['CLOUDINARY_API_SECRET', saved.s]]) {
      if (value === undefined) delete process.env[name]; else process.env[name] = value;
    }
  }
};
const goodImage = { url: 'https://res.cloudinary.com/demo/image/upload/v1/virverse-chat/a1.png', publicId: 'virverse-chat/a1' };

test('signatures follow Cloudinary\'s rule (sorted params, then the secret, SHA-1)', () => {
  // sha1('public_id=sample&timestamp=1315060510' + 'abcd'), computed independently with shasum.
  assert.equal(sign({ timestamp: 1315060510, public_id: 'sample' }, 'abcd'), 'c3470533147774275dd37996cc4d0e68fd03cd4f');
})

test('only admins get an upload signature, locked to the chat folder', withCloudinary(() => {
  const result = uploadSignature(1_700_000_000_000);
  assert.equal(result.folder, 'virverse-chat');
  assert.equal(result.timestamp, 1_700_000_000);
  assert.equal(result.signature, sign({ allowed_formats: 'jpg,jpeg,png,webp,gif', folder: 'virverse-chat', timestamp: 1_700_000_000 }, 'secret'));
}))

test('only images from our own Cloudinary folder are accepted', withCloudinary(() => {
  assert.ok(isChatImage(goodImage));
  assert.ok(!isChatImage({ ...goodImage, url: 'https://evil.example/virverse-chat/a1.png' }));
  assert.ok(!isChatImage({ ...goodImage, url: 'https://res.cloudinary.com/other/image/upload/v1/virverse-chat/a1.png' }));
  assert.ok(!isChatImage({ ...goodImage, publicId: 'someone-else/a1' }));
  assert.ok(!isChatImage({ url: 5, publicId: 5 }));
}))

test('students cannot post images; admins can post an image with no text', withCloudinary(async () => {
  const stub = stubChat();
  try {
    let response = fakeResponse();
    await sendMessage({ body: { text: 'look', image: goodImage }, user: student() }, response);
    assert.equal(response.code, 403);

    response = fakeResponse();
    await sendMessage({ body: { image: { ...goodImage, url: 'https://evil.example/x.png' } }, user: student({ platformRole: 'super_admin' }) }, response);
    assert.equal(response.code, 400);

    response = fakeResponse();
    await sendMessage({ body: { image: goodImage, channel: 'announcements' }, user: student({ platformRole: 'super_admin' }) }, response);
    assert.equal(response.code, 201);
    assert.equal(response.body.message.imageUrl, goodImage.url);
    assert.equal(response.body.message.text, '');
  } finally { stub.restore() }
}))

test('reactions toggle, show counts and "mine", and make a poll resend the room', async () => {
  const rows = makeRows(3);
  const stub = stubChat(rows);
  const ann = student();
  const bob = student({ name: 'Bob' });
  try {
    let response = fakeResponse();
    await reactToMessage({ params: { id: String(rows[1]._id) }, body: { emoji: '🔥' }, user: ann }, response);
    await reactToMessage({ params: { id: String(rows[1]._id) }, body: { emoji: '🔥' }, user: bob }, response);
    assert.equal(response.code, 200);

    response = fakeResponse();
    await listMessages({ query: {}, user: ann }, response);
    assert.deepEqual(response.body.messages[1].reactions, [{ emoji: '🔥', count: 2, mine: true }]);
    assert.equal(response.body.rev, 2);

    // A client that already holds every message but an older rev is told to refresh.
    response = fakeResponse();
    await listMessages({ query: { after: String(rows[2]._id), known: '3', rev: '0' }, user: ann }, response);
    assert.equal(response.body.full, true);
    response = fakeResponse();
    await listMessages({ query: { after: String(rows[2]._id), known: '3', rev: '2' }, user: ann }, response);
    assert.equal(response.body.full, false);

    // Reacting again with the same emoji takes it back.
    response = fakeResponse();
    await reactToMessage({ params: { id: String(rows[1]._id) }, body: { emoji: '🔥' }, user: ann }, response);
    response = fakeResponse();
    await listMessages({ query: {}, user: ann }, response);
    assert.deepEqual(response.body.messages[1].reactions, [{ emoji: '🔥', count: 1, mine: false }]);
  } finally { stub.restore() }
})

test('reactions are limited to the allowed list and to real accounts', async () => {
  const stub = stubChat(makeRows(1));
  try {
    const target = String(stub.store.rows[0]._id);
    let response = fakeResponse();
    await reactToMessage({ params: { id: target }, body: { emoji: '💩' }, user: student() }, response);
    assert.equal(response.code, 400);
    response = fakeResponse();
    await reactToMessage({ params: { id: target }, body: { emoji: '🔥' }, user: student({ isDemo: true }) }, response);
    assert.equal(response.code, 403);
    response = fakeResponse();
    await reactToMessage({ params: { id: String(id()) }, body: { emoji: '🔥' }, user: student() }, response);
    assert.equal(response.code, 404);
  } finally { stub.restore() }
})

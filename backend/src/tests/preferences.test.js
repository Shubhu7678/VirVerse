import assert from 'node:assert/strict';
import test from 'node:test';
import User from '../models/User.js';
import { updatePreferences } from '../controllers/authController.js';
import { cleanPalette, parsePreferencePatch } from '../services/preferences.js';

const fakeResponse = () => ({ body: null, code: 200, status(c) { this.code = c; return this }, json(b) { this.body = b; return this } });

test('a palette needs three valid hex colours and is stored in lower case', () => {
  assert.deepEqual(cleanPalette({ id: 'ocean', bg: '#0A1220', text: '#E6F1FF', accent: '#38BDF8' }).value, { id: 'ocean', bg: '#0a1220', text: '#e6f1ff', accent: '#38bdf8' });
  assert.equal(cleanPalette({ bg: '#000', text: '#fff', accent: '#38bdf8' }).ok, false, 'short hex is refused');
  assert.equal(cleanPalette({ bg: 'red', text: '#ffffff', accent: '#38bdf8' }).ok, false);
  assert.equal(cleanPalette({ bg: '#000000', text: '#ffffff' }).ok, false, 'a colour is missing');
  assert.equal(cleanPalette('#000000').ok, false);
  assert.equal(cleanPalette(null).value, null, 'null clears the theme');
})

test('an odd theme id is replaced instead of stored', () => {
  assert.equal(cleanPalette({ id: '<script>', bg: '#000000', text: '#ffffff', accent: '#38bdf8' }).value.id, 'custom');
})

test('only known settings are accepted', () => {
  assert.deepEqual(parsePreferencePatch({ palette: null }), { set: { 'preferences.palette': null } });
  assert.ok(parsePreferencePatch({ isAdmin: true }).error, 'unknown keys are not saved');
  assert.ok(parsePreferencePatch({ palette: { bg: 'x' } }).error);
  assert.ok(parsePreferencePatch(undefined).error);
})

test('saving writes only the preferences path and returns the updated account', async () => {
  const original = User.findByIdAndUpdate;
  let call;
  User.findByIdAndUpdate = async (id, update, options) => {
    call = { id, update, options };
    return { toSafeObject: () => ({ id, preferences: { palette: update.$set['preferences.palette'] } }) };
  };
  try {
    const response = fakeResponse();
    await updatePreferences({ user: { _id: 'u1' }, body: { palette: { id: 'grape', bg: '#120d1f', text: '#efe9ff', accent: '#a78bfa' }, isAdmin: true, points: 999 } }, response);
    assert.deepEqual(Object.keys(call.update.$set), ['preferences.palette'], 'nothing else can be changed through this route');
    assert.equal(response.body.user.preferences.palette.id, 'grape');

    const bad = fakeResponse();
    await updatePreferences({ user: { _id: 'u1' }, body: { palette: { bg: 'nope' } } }, bad);
    assert.equal(bad.code, 400);
  } finally {
    User.findByIdAndUpdate = original;
  }
})

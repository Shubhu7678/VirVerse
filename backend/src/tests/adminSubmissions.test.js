import assert from 'node:assert/strict';
import { mock, test } from 'node:test';
import mongoose from 'mongoose';
import Submission from '../models/Submission.js';
import { listStudentSubmissions } from '../controllers/adminController.js';

const reply = () => ({ body: null, code: 200, status(c) { this.code = c; return this; }, json(b) { this.body = b; return this; } });

test('a student\'s submissions come back one page at a time with a capped page size', async () => {
  const seen = {};
  const chain = { sort: () => chain, skip: (n) => { seen.skip = n; return chain; }, limit: (n) => { seen.limit = n; return chain; }, populate: () => chain, lean: async () => [] };
  mock.method(Submission, 'find', () => chain);
  mock.method(Submission, 'countDocuments', async () => 20);
  const res = reply();
  await listStudentSubmissions({ params: { id: new mongoose.Types.ObjectId().toString() }, query: { page: '3', limit: '500' } }, res);
  assert.deepEqual(seen, { skip: 60, limit: 30 });
  assert.equal(res.body.total, 20);
  assert.equal(res.body.page, 3);
  mock.restoreAll();

  const bad = reply();
  await listStudentSubmissions({ params: { id: 'nope' }, query: {} }, bad);
  assert.equal(bad.code, 404);
});

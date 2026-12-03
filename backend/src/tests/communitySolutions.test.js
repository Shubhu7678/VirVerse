import assert from 'node:assert/strict';
import test from 'node:test';
import { countLines, sortSolutions } from '../services/communitySolutions.js';

const at = (min) => new Date(Date.UTC(2026, 0, 1, 0, min));
const list = [
  { id: 'a', likes: 2, lines: 6, code: 'aaaaaa', at: at(5) },
  { id: 'b', likes: 5, lines: 9, code: 'bbbbbbbbb', at: at(9) },
  { id: 'c', likes: 2, lines: 3, code: 'ccc', at: at(1) },
  { id: 'd', likes: 0, lines: 3, code: 'dd', at: at(7) },
];

test('counts only lines that hold code', () => {
  assert.equal(countLines('#include <stdio.h>\n\nint main() {\n    \n  return 0;\n}\n'), 4);
  assert.equal(countLines(''), 0);
  assert.equal(countLines(undefined), 0);
});

test('most liked first; on a tie, whoever solved it first', () => {
  assert.deepEqual(sortSolutions(list, 'liked').map((s) => s.id), ['b', 'c', 'a', 'd']);
});

test('shortest first by lines, then characters', () => {
  assert.deepEqual(sortSolutions(list, 'short').map((s) => s.id), ['d', 'c', 'a', 'b']);
});

test('newest first, and the input list is left alone', () => {
  assert.deepEqual(sortSolutions(list, 'new').map((s) => s.id), ['b', 'd', 'a', 'c']);
  assert.deepEqual(list.map((s) => s.id), ['a', 'b', 'c', 'd']);
});

// Run: node src/screens/notes/search-ink.test.mjs
// Add --live to also read made-up ink with Google.
import assert from 'node:assert/strict';

import { findMatches, groupLines, readInk, wordBoxes } from './search-ink.ts';

const letters = {
  H: [[0, 0, 0, 20, 0, 40], [20, 0, 20, 20, 20, 40], [0, 20, 10, 20, 20, 20]],
  I: [[10, 0, 10, 20, 10, 40]],
  T: [[0, 0, 12, 0, 24, 0], [12, 0, 12, 20, 12, 40]],
  E: [[0, 0, 0, 20, 0, 40], [0, 0, 10, 0, 20, 0], [0, 20, 9, 20, 18, 20], [0, 40, 10, 40, 20, 40]],
  L: [[0, 0, 0, 20, 0, 40, 10, 40, 20, 40]],
  i: [[10, 20, 10, 30, 10, 40], [10, 8, 11, 9]],
};
const write = (text, x, y) =>
  [...text].flatMap((letter, i) =>
    (letters[letter] ?? []).map((line) => line.map((n, j) => n + (j % 2 ? y : x + i * 30))));

const page = [...write('HIT THE', 50, 100), ...write('TELL', 50, 170)];
const drawing = [0, 0, 300, 300, 0, 600];
const [first, second, ...rest] = groupLines([...page, drawing]);
assert.equal(rest.length, 0);
assert.deepEqual([...first, ...second], page);

// The dot of an i stays with its line.
assert.equal(groupLines(write('iii', 0, 0)).length, 1);
assert.deepEqual(groupLines([]), []);

const words = wordBoxes(first, 2);
assert.deepEqual(words.map(({ left, right }) => [left, right]), [[50, 134], [170, 250]]);
assert.equal(wordBoxes([[0, 0, 90, 9]], 2).length, 2);

const lines = [{ text: 'Hit the', words }, { text: 'tell', words: wordBoxes(second, 1) }];
assert.deepEqual(findMatches(lines, ' HIT '), [[46, 96, 92, 48]]);
assert.deepEqual(findMatches(lines, 'hit  the'), [[46, 96, 208, 48]]);
assert.equal(findMatches(lines, 't').length, 3);
assert.deepEqual(findMatches(lines, 'zoo'), []);
assert.deepEqual(findMatches(lines, ' '), []);

const realFetch = globalThis.fetch;
globalThis.fetch = async () => ({ json: async () => ['FAILED'] });
await assert.rejects(readInk(page));
globalThis.fetch = realFetch;

if (process.argv.includes('--live')) {
  const read = await readInk(page);
  console.log(read.map(({ text }) => text));
  assert.equal(findMatches(read, 'the').length, 1);
  assert.equal(findMatches(read, 'tell').length, 1);
}
console.log('search ok');

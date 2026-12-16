import assert from 'node:assert/strict';
import { matchesFilter, selectQuestions, arrangeForSession, countByType, shuffle } from './Selection.js';

const make = (type, count) =>
  Array.from({ length: count }, (_, index) => ({ type, id: `${type}-${index}` }));

const typesOf = (questions) => questions.map((question) => question.type);

// 75% of 20 = 15, the rest is 5.
const balanced = selectQuestions([...make('pg', 30), ...make('isian', 10)], 20);
assert.equal(balanced.length, 20);
assert.deepEqual(typesOf(balanced), [...Array(15).fill('pg'), ...Array(5).fill('isian')]);

// Short multiple choice stock is filled up with written questions.
const shortPg = selectQuestions([...make('pg', 4), ...make('isian', 40)], 20);
assert.equal(shortPg.length, 20);
assert.deepEqual(typesOf(shortPg), [...Array(4).fill('pg'), ...Array(16).fill('isian')]);

// Short written stock is filled up with multiple choice.
const shortIsian = selectQuestions([...make('pg', 40), ...make('isian', 2)], 10);
assert.equal(shortIsian.length, 10);
assert.deepEqual(typesOf(shortIsian), [...Array(8).fill('pg'), ...Array(2).fill('isian')]);

// A small bank simply returns everything it has, still grouped.
const smallBank = selectQuestions([...make('pg', 4), ...make('isian', 6)], 20);
assert.equal(smallBank.length, 10);
assert.deepEqual(typesOf(smallBank), [...Array(4).fill('pg'), ...Array(6).fill('isian')]);

// Asking for more than the filter holds (Matematika bab 2 with 10 rows).
const filtered = selectQuestions([...make('pg', 8), ...make('isian', 2)], 50);
assert.equal(filtered.length, 10);

assert.deepEqual(typesOf(selectQuestions(make('isian', 6), 10)), Array(6).fill('isian'));
assert.deepEqual(selectQuestions(make('pg', 5), 0), [], 'zero questions means empty session');
assert.deepEqual(selectQuestions(make('pg', 5), Number.NaN), [], 'invalid amount means empty session');
assert.equal(selectQuestions(make('pg', 5), 1).length, 1);
assert.equal(countByType([...make('pg', 3), ...make('isian', 2)]).pg, 3);
assert.equal(countByType([...make('pg', 3), ...make('isian', 2)]).total, 5);

// Repeat-the-wrong keeps the set, only the order changes.
const wrong = [
  { type: 'isian', id: 'i1' },
  { type: 'pg', id: 'p1' },
  { type: 'isian', id: 'i2' },
  { type: 'pg', id: 'p2' },
];
assert.deepEqual(arrangeForSession(wrong).map((question) => question.id), ['p1', 'p2', 'i1', 'i2']);

// Story members stay together, ordered by position, before standalone questions.
const member = (id, storyId, storyPosition, type = 'pg') => ({
  id,
  type,
  storyId,
  storyPosition,
  storyBody: `Cerita ${storyId}.`,
});

const mixed = [
  member('a3', 'A', 3, 'pg'),
  make('pg', 1)[0],
  member('a1', 'A', 1, 'isian'),
  make('isian', 1)[0],
  member('a2', 'A', 2, 'pg'),
];
const mixedSession = selectQuestions(mixed, 10);
assert.deepEqual(
  mixedSession.map((question) => question.id),
  ['a1', 'a2', 'a3', 'pg-0', 'isian-0'],
  'story members are ordered, then standalone PG, then standalone isian'
);

// A block that does not fit the remaining count is skipped, never cut.
const fitting = [
  member('a1', 'A', 1),
  member('a2', 'A', 2),
  member('b1', 'B', 1),
  member('b2', 'B', 2),
  member('b3', 'B', 3),
  member('b4', 'B', 4),
  ...make('pg', 5),
];
const skipSession = selectQuestions(fitting, 5);
assert.deepEqual(skipSession.map((question) => question.id), ['a1', 'a2', 'pg-0', 'pg-1', 'pg-2']);
assert.equal(skipSession.length, 5, 'requested amount is still met');

// Empty session takes the first story whole even when it exceeds the requested amount.
const bigStory = [member('big1', 'BIG', 1), member('big2', 'BIG', 2), member('big3', 'BIG', 3), member('big4', 'BIG', 4)];
const oversized = selectQuestions([...bigStory, ...make('pg', 5)], 3);
assert.deepEqual(oversized.map((question) => question.id), ['big1', 'big2', 'big3', 'big4']);

// A story block never appears partially across a session.
const partial = selectQuestions([...make('pg', 2), ...bigStory], 20);
assert.equal(partial.filter((question) => question.storyId === 'BIG').length, 4, 'all members come in together');

// Repeat helpers keep story blocks ordered, then standalone PG, then isian.
const repeated = arrangeForSession([
  make('isian', 1)[0],
  make('pg', 1)[0],
  member('b2', 'B', 2, 'pg'),
  member('b1', 'B', 1, 'isian'),
]);
assert.deepEqual(repeated.map((question) => question.id), ['b1', 'b2', 'pg-0', 'isian-0']);

// Search also reads the story text.
const withStory = [
  { subject: 'Matematika', grade: 3, prompt: 'Berapa kelereng?', storyBody: 'Kancil membeli kelereng.' },
  { subject: 'Matematika', grade: 3, prompt: 'Hitung jumlah.', storyBody: null },
];
assert.equal(
  withStory.filter((question) => matchesFilter(question, { query: 'kancil' })).length,
  1,
  'search matches the story body as well as the prompt'
);

// One filter for the editor (search) and the quiz (chapter chips).
const questions = [
  { subject: 'Matematika', grade: 3, chapter: 'Pecahan', prompt: '1/2 + 1/2' },
  { subject: 'Matematika', grade: 4, chapter: 'Pecahan', prompt: 'Pecahan senilai' },
  { subject: 'IPA', grade: 3, chapter: 'Wujud Benda', prompt: 'Es mencair' },
];
const matched = (filter) => questions.filter((question) => matchesFilter(question, filter));

assert.equal(matched({}).length, 3, 'empty filter matches everything');
assert.equal(matched({ subject: 'IPA' }).length, 1);
assert.equal(matched({ grade: 3 }).length, 2, 'grade is compared as text');
assert.equal(matched({ grade: '3' }).length, 2);
assert.equal(matched({ chapters: ['Pecahan'] }).length, 2);
assert.equal(matched({ chapters: ['Pecahan', 'Wujud Benda'] }).length, 3);
assert.equal(matched({ query: 'mencair' }).length, 1, 'search reads the prompt');
assert.equal(matched({ query: 'pecahan' }).length, 2, 'search reads the chapter');
assert.equal(matched({ subject: 'IPA', query: 'pecahan' }).length, 0, 'filters combine');

const copy = [{ id: 1 }, { id: 2 }, { id: 3 }];
const shuffled = shuffle(copy);
assert.equal(shuffled.length, copy.length);
assert.deepEqual([...shuffled].sort((a, b) => a.id - b.id), copy, 'shuffle keeps every item');

console.log('Question selection checks passed.');

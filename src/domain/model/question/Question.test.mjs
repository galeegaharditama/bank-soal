import assert from 'node:assert/strict';
import { createQuestion, validateQuestion, optionsOf } from './Question.js';
import { isCorrect, isAnswered } from './Answer.js';

const hasError = (question, fragment) =>
  validateQuestion(question).some((message) => message.includes(fragment));

const base = {
  subject: 'Matematika',
  grade: '3',
  chapter: 'Pecahan',
  type: 'pg',
  prompt: '1/2 + 1/2 = ?',
  optionA: '1',
  optionB: '2',
  answer: 'a',
  explanation: 'Dua setengah kalau digabung menjadi satu.',
  active: true,
};

const choice = createQuestion(base);
assert.equal(choice.grade, 3, 'kelas stored as a number');
assert.equal(choice.chapter, 'Pecahan');
assert.deepEqual(validateQuestion(choice), [], 'active question passes the PRD rules');
assert.equal(isAnswered('   '), false, 'whitespace is not an answer');
assert.equal(isAnswered('4'), true);

assert.equal(isCorrect(choice, 'A'), true, 'answer letter is case-insensitive');
assert.equal(isCorrect(choice, 'a'), true);
assert.equal(isCorrect(choice, 'B'), false);
assert.equal(isCorrect(choice, ''), false, 'empty answer is wrong');
assert.deepEqual(
  optionsOf(choice).map((option) => option.letter),
  ['A', 'B'],
  'only filled options are offered'
);

assert.deepEqual(validateQuestion(createQuestion({})), [], 'draft (active = false) may stay empty');

assert.equal(hasError(createQuestion({ ...base, answer: 'E' }), 'huruf A, B, C'), true);
assert.equal(hasError(createQuestion({ ...base, answer: 'C' }), 'Opsi C belum diisi'), true);
assert.equal(hasError(createQuestion({ ...base, optionB: '' }), 'minimal 2 opsi'), true);
assert.equal(hasError(createQuestion({ ...base, explanation: '  ' }), 'Pembahasan wajib'), true);
assert.equal(hasError(createQuestion({ ...base, grade: 7 }), 'Kelas harus 1 sampai 6'), true);
assert.equal(hasError(createQuestion({ ...base, subject: '' }), 'Mapel wajib'), true);

const short = createQuestion({
  subject: 'IPA',
  grade: 3,
  type: 'isian',
  prompt: 'Es berubah menjadi air disebut...',
  answer: 'mencair|melebur',
  explanation: 'Perubahan dari padat ke cair.',
  active: true,
});

assert.deepEqual(validateQuestion(short), [], 'isian needs no options');
assert.equal(isCorrect(short, 'Melebur'), true, 'accepted alternatives match');
assert.equal(isCorrect(short, '  mencair  '), true, 'surrounding spaces are ignored');
assert.equal(isCorrect(short, 'Mencair.'), true, 'edge punctuation is ignored');
assert.equal(isCorrect(short, 'menguap'), false);
assert.equal(hasError(createQuestion({ ...short, answer: '' }), 'Kunci jawaban isian'), true);

const written = createQuestion({
  subject: 'Matematika',
  grade: 1,
  type: 'isian',
  prompt: '10 + 2 = ...',
  answer: '12',
  explanation: 'Sepuluh ditambah dua sama dengan dua belas.',
  active: true,
});

assert.equal(isCorrect(written, '12'), true);
assert.equal(isCorrect(written, '012'), true, 'leading zeros mean the same number');
assert.equal(isCorrect(written, 'dua belas'), true, 'number words match digits');
assert.equal(isCorrect(written, 'DUA BELAS'), true);
assert.equal(isCorrect(written, 'duabelas'), true, 'run-together number words match');
assert.equal(isCorrect(written, '12,0'), true, 'equal value matches');
assert.equal(isCorrect(createQuestion({ ...written, answer: 'dua belas' }), '12'), true);
assert.equal(isCorrect(createQuestion({ ...written, answer: '1.000' }), 'seribu'), true);
assert.equal(isCorrect(createQuestion({ ...written, answer: '12,5' }), '12.5'), true);
assert.equal(isCorrect(createQuestion({ ...written, answer: '250' }), 'dua ratus lima puluh'), true);
assert.equal(isCorrect(createQuestion({ ...written, answer: '125' }), 'seratus dua puluh lima'), true);
assert.equal(isCorrect(createQuestion({ ...written, answer: '2500' }), 'dua ribu lima ratus'), true);
assert.equal(isCorrect(written, 'sebelas'), false, 'different number is wrong');
assert.equal(isCorrect(written, 'dua kaki'), false, 'words are not parsed inside a sentence');
assert.equal(isCorrect(createQuestion({ ...written, answer: '2' }), 'dua kaki'), false);

// Story membership travels on the question entity.
const member = createQuestion({ ...base, storyId: 'st1', storyPosition: '2', storyBody: '  Cerita.  ' });
assert.equal(member.storyId, 'st1');
assert.equal(member.storyPosition, 2, 'story position stored as a number');
assert.equal(member.storyBody, 'Cerita.', 'story body is display text');
assert.equal(createQuestion({ ...base, storyPosition: 0 }).storyPosition, null, 'position starts at 1');
assert.equal(createQuestion({ ...base, storyPosition: 1.5 }).storyPosition, null, 'position must be whole');
assert.equal(createQuestion(base).storyId, null, 'standalone question has no story');

console.log('Question domain checks passed.');

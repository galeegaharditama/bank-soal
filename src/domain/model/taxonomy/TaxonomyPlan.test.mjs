import assert from 'node:assert/strict';
import { planTaxonomy } from './TaxonomyPlan.js';

const subjects = [{ id: 's1', name: 'Matematika' }];
const chapters = [{ id: 'c1', subjectId: 's1', grade: 3, name: 'Pecahan' }];

const questions = [
  { subject: 'Matematika', grade: 3, chapter: 'Pecahan' },
  { subject: 'matematika', grade: 3, chapter: ' pecahan ' },
  { subject: 'Matematika', grade: 4, chapter: 'Pecahan' },
  { subject: 'IPA', grade: 3, chapter: 'Wujud Benda' },
  { subject: 'IPA', grade: 3, chapter: 'wujud   benda' },
  { subject: 'IPA', grade: 3, chapter: null },
  { subject: '', grade: 3, chapter: 'Tanpa mapel' },
];

const plan = planTaxonomy(questions, subjects, chapters);

assert.deepEqual(plan.missingSubjects, ['IPA'], 'existing mapel is matched case-insensitively');
assert.deepEqual(
  plan.missingChapters.map((chapter) => ({ ...chapter })),
  [
    { subjectName: 'Matematika', grade: 4, name: 'Pecahan' },
    { subjectName: 'IPA', grade: 3, name: 'Wujud Benda' },
  ],
  'one entry per new mapel+kelas+bab, duplicates collapsed'
);

const empty = planTaxonomy([], [], []);
assert.deepEqual(empty, { missingSubjects: [], missingChapters: [] }, 'empty batch plans nothing');

console.log('Taxonomy plan checks passed.');

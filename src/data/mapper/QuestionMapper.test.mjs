import assert from 'node:assert/strict';
import { toEntity, toRow } from './QuestionMapper.js';
import { toQuestionResponse } from '../remote/response/QuestionResponse.js';

const response = toQuestionResponse(
  {
    id: 'q1',
    subjectId: 's1',
    chapterId: null,
    grade: 3,
    type: 'pg',
    prompt: '1 + 1 = ?',
    imagePath: 'gambar.png',
    optionA: '1',
    optionB: '2',
    optionC: null,
    optionD: null,
    answer: 'B',
    explanation: 'Dua.',
    active: true,
  },
  new Map([['s1', 'Matematika']]),
  new Map()
);

const entity = toEntity(response);
assert.equal(entity.id, 'q1');
assert.equal(entity.subjectId, 's1');
assert.equal(entity.subject, 'Matematika', 'mapel name joins from the lookup');
assert.equal(entity.chapter, null);
assert.equal(entity.grade, 3);
assert.equal(entity.type, 'pg');
assert.equal(entity.active, true);

const row = toRow(entity);
assert.equal(row.id, 'q1');
assert.equal(row.subjectId, 's1');
assert.equal(row.subjectName, undefined, 'write row carries no joined display name');
assert.equal(row.answer, 'B');
assert.equal(row.active, true);

const newRow = toRow(toEntity({ ...response, id: null }));
assert.equal('id' in newRow, false, 'a new question sends no id');

const storyResponse = toQuestionResponse(
  { id: 'q2', subjectId: 's1', grade: 3, prompt: 'Siapa?', answer: 'A', active: true, storyId: 'st1', storyPosition: 2 },
  new Map(),
  new Map(),
  new Map([['st1', 'Kisah kancil.']])
);
const storyEntity = toEntity(storyResponse);
assert.equal(storyEntity.storyId, 'st1');
assert.equal(storyEntity.storyPosition, 2);
assert.equal(storyEntity.storyBody, 'Kisah kancil.', 'response carries the joined story body');

const storyRow = toRow(storyEntity);
assert.equal(storyRow.storyId, 'st1');
assert.equal(storyRow.storyPosition, 2);
assert.equal('storyBody' in storyRow, false, 'story body is display-only, never written on the question');

console.log('Question mapper checks passed.');

import assert from 'node:assert/strict';
import { toEntity, toRow } from './StoryMapper.js';
import { toStoryResponse } from '../remote/response/StoryResponse.js';

const response = toStoryResponse({
  id: 'st1',
  subjectId: 's1',
  chapterId: null,
  grade: 3,
  body: 'Kancil menyeberangi sungai.',
});

const entity = toEntity(response);
assert.equal(entity.id, 'st1');
assert.equal(entity.subjectId, 's1');
assert.equal(entity.chapterId, null, 'optional bab stays empty');
assert.equal(entity.grade, 3);
assert.equal(entity.body, 'Kancil menyeberangi sungai.');

const row = toRow(entity);
assert.equal(row.id, 'st1');
assert.equal(row.subjectId, 's1');
assert.equal(row.body, 'Kancil menyeberangi sungai.');
assert.equal(row.createdAt, undefined, 'write row carries no timestamp');

const newRow = toRow(toEntity({ ...response, id: null }));
assert.equal('id' in newRow, false, 'a new story sends no id');

console.log('Story mapper checks passed.');

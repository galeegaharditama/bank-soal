import assert from 'node:assert/strict';
import { createStory, validateStory } from './Story.js';

const hasError = (story, fragment) =>
  validateStory(story).some((message) => message.includes(fragment));

const story = createStory({
  subjectId: 's1',
  chapterId: 'c1',
  grade: '3',
  body: '  Buaya dan kancil berbagi sungai.  ',
});

assert.equal(story.grade, 3, 'kelas stored as a number');
assert.equal(story.body, 'Buaya dan kancil berbagi sungai.', 'body is trimmed');
assert.equal(story.chapterId, 'c1');
assert.deepEqual(validateStory(story), [], 'valid story passes');

const withoutChapter = createStory({ subjectId: 's1', grade: 1, body: 'Cerita.' });
assert.equal(withoutChapter.chapterId, null, 'bab stays optional');
assert.deepEqual(validateStory(withoutChapter), []);

assert.equal(hasError(createStory({ subjectId: '', grade: 3, body: 'Cerita.' }), 'Mapel wajib'), true);
assert.equal(hasError(createStory({ subjectId: 's1', grade: 7, body: 'Cerita.' }), 'Kelas harus 1 sampai 6'), true);
assert.equal(hasError(createStory({ subjectId: 's1', grade: 3, body: '   ' }), 'Teks cerita wajib'), true);

console.log('Story domain checks passed.');

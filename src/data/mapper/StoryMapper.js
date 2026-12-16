import { createStory } from '../../domain/model/story/Story.js';

/** Remote response -> domain entity. */
export const toEntity = (response) =>
  createStory({
    id: response.id,
    subjectId: response.subjectId,
    chapterId: response.chapterId,
    grade: response.grade,
    body: response.body,
  });

/** Domain entity -> logical row for a write. */
export const toRow = (story) => ({
  ...(story.id ? { id: story.id } : {}),
  subjectId: story.subjectId,
  chapterId: story.chapterId,
  grade: story.grade,
  body: story.body,
});

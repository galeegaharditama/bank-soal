import { createQuestion } from '../../domain/model/question/Question.js';

/** Remote response -> domain entity. */
export const toEntity = (response) =>
  createQuestion({
    id: response.id,
    subjectId: response.subjectId,
    chapterId: response.chapterId,
    subject: response.subjectName,
    grade: response.grade,
    chapter: response.chapterName,
    type: response.type,
    prompt: response.prompt,
    imagePath: response.imagePath,
    optionA: response.optionA,
    optionB: response.optionB,
    optionC: response.optionC,
    optionD: response.optionD,
    answer: response.answer,
    explanation: response.explanation,
    active: response.active,
    storyId: response.storyId,
    storyPosition: response.storyPosition,
    storyBody: response.storyBody,
  });

/** Domain entity -> logical row for a write. */
export const toRow = (question) => ({
  ...(question.id ? { id: question.id } : {}),
  subjectId: question.subjectId,
  chapterId: question.chapterId,
  grade: question.grade,
  type: question.type,
  prompt: question.prompt || null,
  imagePath: question.imagePath,
  optionA: question.optionA,
  optionB: question.optionB,
  optionC: question.optionC,
  optionD: question.optionD,
  answer: question.answer || null,
  explanation: question.explanation,
  active: question.active,
  storyId: question.storyId,
  storyPosition: question.storyPosition,
});

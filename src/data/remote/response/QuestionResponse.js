/**
 * Neutral shape every remote question source returns. Field names are camelCase;
 * physical column names stay inside the provider folder.
 * @typedef {Object} QuestionResponse
 * @property {string|null} id
 * @property {string|null} subjectId
 * @property {string|null} chapterId
 * @property {string} subjectName
 * @property {string|null} chapterName
 * @property {number|null} grade
 * @property {'pg'|'isian'} type
 * @property {string} prompt
 * @property {string|null} imagePath
 * @property {string|null} optionA
 * @property {string|null} optionB
 * @property {string|null} optionC
 * @property {string|null} optionD
 * @property {string} answer
 * @property {string|null} explanation
 * @property {boolean} active
 * @property {string|null} storyId
 * @property {number|null} storyPosition
 * @property {string|null} storyBody
 * @property {string|null} updatedAt
 */

/** @returns {QuestionResponse} */
export const toQuestionResponse = (
  row = {},
  subjectNames = new Map(),
  chapterNames = new Map(),
  storyBodies = new Map()
) => ({
  id: row.id ?? null,
  subjectId: row.subjectId ?? null,
  chapterId: row.chapterId ?? null,
  subjectName: subjectNames.get(row.subjectId) ?? '',
  chapterName: chapterNames.get(row.chapterId) ?? null,
  grade: row.grade ?? null,
  type: row.type === 'isian' ? 'isian' : 'pg',
  prompt: row.prompt ?? '',
  imagePath: row.imagePath ?? null,
  optionA: row.optionA ?? null,
  optionB: row.optionB ?? null,
  optionC: row.optionC ?? null,
  optionD: row.optionD ?? null,
  answer: row.answer ?? '',
  explanation: row.explanation ?? null,
  active: Boolean(row.active),
  storyId: row.storyId ?? null,
  storyPosition: row.storyPosition ?? null,
  storyBody: row.storyId ? (storyBodies.get(row.storyId) ?? null) : null,
  updatedAt: row.updatedAt ?? null,
});
